import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs" / "user-guide"
VIDEOS_DIR = DOCS / "videos"
RESULTS_DIR = DOCS / "test-results"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

ROLE_VIDEOS = [
    ("owner", "03-owner-user-guide", "CourtFlex Owner Portal Guide."),
    ("staff", "04-staff-user-guide", "CourtFlex Staff Portal Guide."),
    ("organizer", "05-organizer-user-guide", "CourtFlex Organizer Portal Guide."),
    ("admin", "06-admin-user-guide", "CourtFlex Admin Portal Guide."),
]

OVERVIEW_SCRIPTS = [
    "Welcome to the CourtFlex Complete Application Overview! Let's take a quick tour of every portal—from public discovery to players, owners, staff, organizers, and platform admins.",
    "First, Public Pages let anyone discover pickleball venues, inspect live court availability, browse open play and tournaments, and check rankings before signing up.",
    "Next, the Player Portal gives players a smooth web and mobile app to book courts, track check-in codes, join clubs, log matches, and climb regional leaderboards.",
    "The Owner Portal puts venue owners in full control—manage today's court board, walk-in bookings, hourly pricing rules, staff roles, payments, and facility settings from one screen.",
    "The Staff Portal gives Front Desk teams a clean, role-scoped workspace to book walk-ins, check players in, and collect on-site payments without risking owner settings.",
    "The Organizer Portal helps club managers host drop-in open play sessions, create and run pickleball tournaments with brackets, and track session collections.",
    "Finally, the Super Admin Portal empowers platform administrators to oversee venues, users, organizer approvals, subscription billing, payment channels, backups, and system settings.",
    "Thanks for watching! Check out each individual role guide video and the complete PDF user manual for step-by-step instructions.",
]


def run(cmd: list[str]):
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        print("FFMPEG FAILED:", " ".join(cmd), file=sys.stderr)
        print(res.stderr[-2500:], file=sys.stderr)
        raise RuntimeError(f"FFmpeg exited with code {res.returncode}")
    return res.stderr


def escape_ff_path(p: Path) -> str:
    return p.as_posix().replace(":", "\\:")


def get_duration(media_path: Path) -> float:
    res = subprocess.run([FFMPEG, "-i", str(media_path)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


def detect_speech_segments(mp4_path: Path, expected_count: int) -> list[tuple[float, float]]:
    """Detects exact non-silent speech windows from the MP4's audio track and groups them to match expected cues."""
    total_dur = get_duration(mp4_path)
    stderr = run([FFMPEG, "-i", str(mp4_path), "-af", "silencedetect=noise=-45dB:d=0.35", "-f", "null", "-"])

    silences: list[tuple[float, float]] = []
    cur_start = None
    for line in stderr.splitlines():
        m_start = re.search(r"silence_start:\s*([0-9.]+)", line)
        m_end = re.search(r"silence_end:\s*([0-9.]+)", line)
        if m_start:
            cur_start = float(m_start.group(1))
        elif m_end and cur_start is not None:
            silences.append((cur_start, float(m_end.group(1))))
            cur_start = None
    if cur_start is not None:
        silences.append((cur_start, total_dur))

    # Invert silences into raw speech segments
    speech: list[tuple[float, float]] = []
    pos = 0.0
    for s_start, s_end in silences:
        if s_start - pos > 0.15:
            speech.append((pos, s_start))
        pos = max(pos, s_end)
    if total_dur - pos > 0.15:
        speech.append((pos, total_dur))

    # Iteratively merge the pair of adjacent speech segments separated by the smallest gap
    # until we match expected_count exactly (intra-cue pauses are always shorter than inter-cue gaps!)
    while len(speech) > expected_count:
        best_idx = 0
        best_gap = float("inf")
        for i in range(len(speech) - 1):
            gap = speech[i + 1][0] - speech[i][1]
            if gap < best_gap:
                best_gap = gap
                best_idx = i
        speech[best_idx] = (speech[best_idx][0], speech[best_idx + 1][1])
        speech.pop(best_idx + 1)

    return speech


def split_script_into_phrases(script: str, start_s: float, end_s: float, max_words: int = 9, max_chars: int = 62) -> list[tuple[float, float, str]]:
    """Splits a spoken cue into readable phrases timed proportionally across [start_s, end_s]."""
    words = script.strip().split()
    if not words:
        return []
    phrases: list[str] = []
    buf: list[str] = []
    for w in words:
        if buf:
            cand = " ".join(buf) + " " + w
            prev_end = buf[-1].endswith((".", "!", "?", "—", ","))
            if len(buf) >= max_words or len(cand) > max_chars or (prev_end and len(buf) >= 5):
                phrases.append(" ".join(buf))
                buf = []
        buf.append(w)
    if buf:
        phrases.append(" ".join(buf))

    weights = [max(4, len(p)) for p in phrases]
    total_w = sum(weights)
    dur = max(0.4, end_s - start_s)
    out: list[tuple[float, float, str]] = []
    cur = start_s
    for p, w in zip(phrases, weights):
        seg_dur = dur * (w / total_w)
        out.append((cur, cur + seg_dur, p))
        cur += seg_dur
    return out


def fmt_srt_time(sec: float) -> str:
    ms = max(0, int(round(sec * 1000)))
    h = ms // 3_600_000
    m = (ms % 3_600_000) // 60_000
    s = (ms % 60_000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def fmt_ass_time(sec: float) -> str:
    cs = max(0, int(round(sec * 100)))
    h = cs // 360_000
    m = (cs % 360_000) // 6000
    s = (cs % 6000) // 100
    rem = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{rem:02d}"


def write_srt_and_ass(events: list[tuple[float, float, str]], srt_path: Path, ass_path: Path):
    cleaned: list[tuple[float, float, str]] = []
    for start_s, end_s, text in sorted(events, key=lambda x: x[0]):
        if cleaned and start_s < cleaned[-1][1]:
            prev_s, _, prev_t = cleaned[-1]
            cleaned[-1] = (prev_s, max(prev_s + 0.15, start_s - 0.02), prev_t)
        cleaned.append((start_s, max(start_s + 0.25, end_s), text))

    srt_lines = [
        f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{t}\n"
        for idx, (s, e, t) in enumerate(cleaned, start=1)
    ]
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")

    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Segoe UI,34,&H00FFFFFF,&H0064F2BE,&H001E1203,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,2,80,80,32,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_lines = [ass_header]
    for s, e, t in cleaned:
        safe = t.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")
        ass_lines.append(f"Dialogue: 0,{fmt_ass_time(s)},{fmt_ass_time(e)},Default,,0,0,0,,{safe}")
    ass_path.write_text("\n".join(ass_lines) + "\n", encoding="utf-8")


def burn_synced_subtitles(mp4_path: Path, srt_path: Path, scripts: list[str], intro_guard_s: float = 3.0):
    total_dur = get_duration(mp4_path)
    segments = detect_speech_segments(mp4_path, len(scripts))
    if len(segments) != len(scripts):
        print(f"  [Note] {mp4_path.name}: detected {len(segments)} speech blocks for {len(scripts)} scripts; aligning proportionally.", flush=True)

    events: list[tuple[float, float, str]] = []
    for idx, script in enumerate(scripts):
        if idx < len(segments):
            s_start, s_end = segments[idx]
        else:
            s_start = (total_dur / len(scripts)) * idx
            s_end = (total_dur / len(scripts)) * (idx + 1)
        events.extend(split_script_into_phrases(script, s_start, s_end))

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        ass_path = tmp_dir / "subs.ass"
        tmp_out = tmp_dir / "out.mp4"
        write_srt_and_ass(events, srt_path, ass_path)
        ass_esc = escape_ff_path(ass_path)

        # Cover the old static DOM caption strip cleanly with a broadcast-style dark navy dock + lime accent
        # during the body of the video (between intro card and outro card), then burn synced ASS subtitles!
        outro_start = max(intro_guard_s + 1.0, total_dur - 2.9)
        vf = (
            f"drawbox=x=0:y=976:w=1920:h=104:color=#03121e@0.96:t=fill:enable='between(t,{intro_guard_s:.2f},{outro_start:.2f})',"
            f"drawbox=x=0:y=976:w=1920:h=3:color=#bef264@0.85:t=fill:enable='between(t,{intro_guard_s:.2f},{outro_start:.2f})',"
            f"ass='{ass_esc}'"
        )
        run([
            FFMPEG, "-y",
            "-i", str(mp4_path),
            "-vf", vf,
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
            "-c:a", "copy", "-movflags", "+faststart",
            str(tmp_out),
        ])
        mp4_path.write_bytes(tmp_out.read_bytes())

    size_mb = mp4_path.stat().st_size / (1024 * 1024)
    print(f"Synced {mp4_path.name} + {srt_path.name} ({size_mb:.2f} MB, {total_dur:.1f}s, {len(events)} synced subtitle phrases)", flush=True)


def main():
    for role_folder, name, intro_title in ROLE_VIDEOS:
        mp4 = VIDEOS_DIR / f"{name}.mp4"
        srt = VIDEOS_DIR / f"{name}.srt"
        nar_file = RESULTS_DIR / f"{role_folder}-narration.json"
        cues = json.loads(nar_file.read_text(encoding="utf-8")).get("cues", [])
        scripts = [intro_title] + [c["script"] for c in cues]
        burn_synced_subtitles(mp4, srt, scripts, intro_guard_s=3.0)

    # Also sync 00-courtflex-overview.mp4
    ov_mp4 = VIDEOS_DIR / "00-courtflex-overview.mp4"
    ov_srt = VIDEOS_DIR / "00-courtflex-overview.srt"
    burn_synced_subtitles(ov_mp4, ov_srt, OVERVIEW_SCRIPTS, intro_guard_s=0.0)
    print("All remaining 5 MP4 videos and SRT files synced to voice successfully!", flush=True)


if __name__ == "__main__":
    main()
