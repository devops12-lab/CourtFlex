import argparse
import asyncio
import json
import subprocess
import sys
import tempfile
from pathlib import Path
import edge_tts
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs" / "user-guide"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# Natural, warm 20-30 male voice (Microsoft Edge Neural TTS)
VOICE = "en-US-AndrewNeural"
VOICE_RATE = "+4%"

FONT_FILE = "C\\:/Windows/Fonts/segoeuib.ttf"
FONT_REG = "C\\:/Windows/Fonts/segoeui.ttf"

DEVICE_PROFILES = {
    "desktop": {
        "label": "Desktop (1920x1080)",
        "manual_name": "CourtFlex-Complete-User-Manual.pdf",
        "width": 1920,
        "height": 1080,
        "dock_h": 104,
        "ass_font": 34,
        "ass_margin_lr": 80,
        "ass_margin_v": 28,
        "max_words": 9,
        "max_chars": 62,
        "card_kicker": 28,
        "card_title": 60,
        "card_sub": 28,
        "card_foot": 22,
    },
    "laptop": {
        "label": "Laptop (1280x800)",
        "manual_name": "CourtFlex-Laptop-User-Manual.pdf",
        "width": 1280,
        "height": 800,
        "dock_h": 88,
        "ass_font": 26,
        "ass_margin_lr": 56,
        "ass_margin_v": 20,
        "max_words": 9,
        "max_chars": 56,
        "card_kicker": 22,
        "card_title": 44,
        "card_sub": 22,
        "card_foot": 17,
    },
    "tablet": {
        "label": "Tablet (820x1180)",
        "manual_name": "CourtFlex-Tablet-User-Manual.pdf",
        "width": 1080,
        "height": 1440,
        "dock_h": 130,
        "ass_font": 32,
        "ass_margin_lr": 48,
        "ass_margin_v": 30,
        "max_words": 8,
        "max_chars": 46,
        "card_kicker": 26,
        "card_title": 46,
        "card_sub": 24,
        "card_foot": 18,
    },
    "mobile": {
        "label": "Mobile (390x844)",
        "manual_name": "CourtFlex-Mobile-User-Manual.pdf",
        "width": 720,
        "height": 1280,
        "dock_h": 130,
        "ass_font": 26,
        "ass_margin_lr": 28,
        "ass_margin_v": 28,
        "max_words": 6,
        "max_chars": 34,
        "card_kicker": 20,
        "card_title": 34,
        "card_sub": 18,
        "card_foot": 15,
    },
}

VIDEOS = [
    ("public", "01-public-pages-guide", "CourtFlex Public Pages Guide", "Court Discovery, Venues, Open Play, Tournaments & Rankings"),
    ("player", "02-player-user-guide", "CourtFlex Player Portal Guide", "Dashboard, Court Booking, Sessions, Clubs, Matches & Profile"),
    ("owner", "03-owner-user-guide", "CourtFlex Owner Portal Guide", "Venues, Court Board, Bookings, Rates, Staff, Settings & Billing"),
    ("staff", "04-staff-user-guide", "CourtFlex Staff Portal Guide", "Front Desk Operations, Walk-ins, Check-in & Role Permissions"),
    ("organizer", "05-organizer-user-guide", "CourtFlex Organizer Portal Guide", "Hosting Open Play, Tournaments, Clubs & Revenue Tracking"),
    ("admin", "06-admin-user-guide", "CourtFlex Admin Portal Guide", "Platform Governance, Users, Billing, Channels, Backups & Settings"),
]


def run(cmd: list[str]):
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        print("FFMPEG FAILED:", " ".join(cmd), file=sys.stderr)
        print(res.stderr[-2500:], file=sys.stderr)
        raise RuntimeError(f"FFmpeg exited with code {res.returncode}")


def escape_drawtext(s: str) -> str:
    return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'").replace("%", "\\%")


def escape_ff_path(p: Path) -> str:
    return p.as_posix().replace(":", "\\:")


def wrap_text_lines(text: str, max_len: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur: list[str] = []
    for w in words:
        cand = " ".join(cur + [w])
        if cur and len(cand) > max_len:
            lines.append(" ".join(cur))
            cur = [w]
        else:
            cur.append(w)
    if cur:
        lines.append(" ".join(cur))
    return lines[:3]


async def synth_tts_with_words(text: str, out_mp3: Path) -> list[tuple[float, float, str]]:
    last_err = None
    for attempt in range(1, 9):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=VOICE_RATE, boundary="WordBoundary")
            words: list[tuple[float, float, str]] = []
            audio_chunks = bytearray()
            async for msg in comm.stream():
                if msg["type"] == "audio":
                    audio_chunks.extend(msg["data"])
                elif msg["type"] == "WordBoundary":
                    start_s = msg["offset"] / 10_000_000.0
                    end_s = (msg["offset"] + msg["duration"]) / 10_000_000.0
                    words.append((start_s, end_s, msg["text"]))
            out_mp3.write_bytes(bytes(audio_chunks))
            return words
        except Exception as err:
            last_err = err
            print(f"  [TTS retry {attempt}/8] {err}", flush=True)
            await asyncio.sleep(3.0 * attempt)
    raise RuntimeError(f"TTS failed after 8 attempts: {last_err}")


def group_words_to_phrases(
    words: list[tuple[float, float, str]],
    max_words: int = 9,
    max_chars: int = 62,
) -> list[tuple[float, float, str]]:
    if not words:
        return []
    phrases: list[tuple[float, float, str]] = []
    buf: list[tuple[float, float, str]] = []

    def flush():
        if not buf:
            return
        phrases.append((buf[0][0], buf[-1][1], " ".join(w[2] for w in buf)))
        buf.clear()

    for w in words:
        if buf:
            gap = w[0] - buf[-1][1]
            candidate = " ".join(x[2] for x in buf) + " " + w[2]
            prev_ends_sentence = buf[-1][2].endswith((".", "!", "?", "—"))
            if len(buf) >= max_words or len(candidate) > max_chars or gap > 0.42 or prev_ends_sentence:
                flush()
        buf.append(w)
    flush()
    return phrases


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


def write_srt_and_ass(events: list[tuple[float, float, str]], srt_path: Path, ass_path: Path, profile: dict):
    cleaned: list[tuple[float, float, str]] = []
    for start_s, end_s, text in sorted(events, key=lambda x: x[0]):
        if cleaned and start_s < cleaned[-1][1]:
            prev_s, _, prev_t = cleaned[-1]
            cleaned[-1] = (prev_s, max(prev_s + 0.15, start_s - 0.03), prev_t)
        cleaned.append((start_s, max(start_s + 0.25, end_s + 0.12), text))

    srt_lines = []
    for idx, (s, e, t) in enumerate(cleaned, start=1):
        srt_lines.append(f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{t}\n")
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")

    w, h = profile["width"], profile["height"]
    fs = profile["ass_font"]
    mlr = profile["ass_margin_lr"]
    mv = profile["ass_margin_v"]
    ass_header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Segoe UI,{fs},&H00FFFFFF,&H0064F2BE,&H001E1203,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,2,{mlr},{mlr},{mv},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_lines = [ass_header]
    for s, e, t in cleaned:
        safe = t.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")
        ass_lines.append(f"Dialogue: 0,{fmt_ass_time(s)},{fmt_ass_time(e)},Default,,0,0,0,,{safe}")
    ass_path.write_text("\n".join(ass_lines) + "\n", encoding="utf-8")


def get_duration(media_path: Path) -> float:
    res = subprocess.run([FFMPEG, "-i", str(media_path)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


def make_card(out_path: Path, title: str, subtitle: str, profile: dict, duration: float = 3.0):
    w, h = profile["width"], profile["height"]
    kicker_fs = profile["card_kicker"]
    title_fs = profile["card_title"]
    sub_fs = profile["card_sub"]
    foot_fs = profile["card_foot"]

    title_max_chars = 24 if w <= 720 else (34 if w <= 1080 else 44)
    sub_max_chars = 36 if w <= 720 else (48 if w <= 1080 else 68)
    title_lines = wrap_text_lines(title, title_max_chars)
    sub_lines = wrap_text_lines(subtitle, sub_max_chars)

    center_y = int(h * 0.42)
    filters = [
        f"drawbox=x=0:y=0:w={w}:h=10:color=#bef264:t=fill",
        f"drawtext=fontfile='{FONT_FILE}':text='COURTFLEX PICKLEBALL':fontcolor=#bef264:fontsize={kicker_fs}:x=(w-text_w)/2:y={center_y - int(title_fs * 1.5)}",
    ]
    y_cursor = center_y
    for line in title_lines:
        filters.append(
            f"drawtext=fontfile='{FONT_FILE}':text='{escape_drawtext(line)}':fontcolor=#ffffff:fontsize={title_fs}:x=(w-text_w)/2:y={y_cursor}"
        )
        y_cursor += int(title_fs * 1.25)

    y_cursor += int(sub_fs * 0.9)
    for line in sub_lines:
        filters.append(
            f"drawtext=fontfile='{FONT_REG}':text='{escape_drawtext(line)}':fontcolor=#cbd5e1:fontsize={sub_fs}:x=(w-text_w)/2:y={y_cursor}"
        )
        y_cursor += int(sub_fs * 1.35)

    foot_text = f"Interactive User Guide • {profile['label']}"
    filters.append(
        f"drawtext=fontfile='{FONT_REG}':text='{escape_drawtext(foot_text)}':fontcolor=#64748b:fontsize={foot_fs}:x=(w-text_w)/2:y={int(h * 0.86)}"
    )

    run([
        FFMPEG, "-y",
        "-f", "lavfi", "-i", f"color=c=#03121e:s={w}x{h}:r=30:d={duration}",
        "-f", "lavfi", "-i", f"anullsrc=channel_layout=stereo:sample_rate=48000:d={duration}",
        "-vf", ",".join(filters),
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "22",
        "-c:a", "aac", "-b:a", "192k", "-shortest",
        str(out_path),
    ])


def body_video_filter(profile: dict) -> str:
    w, h, dock_h = profile["width"], profile["height"], profile["dock_h"]
    content_h = h - dock_h
    return (
        f"scale={w}:{content_h}:force_original_aspect_ratio=decrease,"
        f"pad={w}:{h}:(ow-iw)/2:({content_h}-ih)/2:color=#03121e,setsar=1,fps=30,"
        f"drawbox=x=0:y={content_h}:w={w}:h={dock_h}:color=#03121e@0.96:t=fill,"
        f"drawbox=x=0:y={content_h}:w={w}:h=3:color=#bef264@0.85:t=fill"
    )


def mix_voice_and_subtitles(
    clips: list[tuple[float, Path, list[tuple[float, float, str]]]],
    total_duration: float,
    out_audio: Path,
) -> list[tuple[float, float, str]]:
    scheduled: list[tuple[int, Path, list[tuple[float, float, str]]]] = []
    cursor_ms = 0
    for start_sec, clip_path, phrases in clips:
        dur_ms = int(get_duration(clip_path) * 1000)
        start_ms = max(int(start_sec * 1000), cursor_ms + 250)
        scheduled.append((start_ms, clip_path, phrases))
        cursor_ms = start_ms + dur_ms

    final_dur = max(total_duration, (cursor_ms + 800) / 1000.0)
    cmd = [FFMPEG, "-y", "-f", "lavfi", "-i", f"anullsrc=channel_layout=stereo:sample_rate=48000:d={final_dur:.2f}"]
    for _, clip_path, _ in scheduled:
        cmd.extend(["-i", str(clip_path)])

    filter_parts = []
    mix_inputs = ["[0:a]"]
    synced_subtitles: list[tuple[float, float, str]] = []

    for idx, (delay_ms, _, phrases) in enumerate(scheduled, start=1):
        filter_parts.append(
            f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={delay_ms}|{delay_ms}[a{idx}]"
        )
        mix_inputs.append(f"[a{idx}]")
        offset_s = delay_ms / 1000.0
        for p_start, p_end, p_text in phrases:
            synced_subtitles.append((offset_s + p_start, offset_s + p_end, p_text))

    mix_str = "".join(mix_inputs)
    filter_parts.append(
        f"{mix_str}amix=inputs={len(mix_inputs)}:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]"
    )

    cmd.extend([
        "-filter_complex", ";".join(filter_parts),
        "-map", "[aout]",
        "-c:a", "aac", "-b:a", "192k",
        str(out_audio),
    ])
    run(cmd)
    return synced_subtitles


async def convert_role_video(
    device: str,
    profile: dict,
    videos_out_dir: Path,
    results_dir: Path,
    role_folder: str,
    name: str,
    title: str,
    subtitle: str,
    resume: bool,
) -> Path:
    src = results_dir / "raw-videos" / role_folder / f"{name}.webm"
    if not src.exists():
        # Legacy fallback path
        src = DOCS / "videos" / role_folder / f"{name}.webm"
    if not src.exists():
        raise FileNotFoundError(f"Missing Playwright recording for {device}/{role_folder}: {src}")

    narration_file = results_dir / f"{role_folder}-narration.json"
    narration_data = json.loads(narration_file.read_text(encoding="utf-8")) if narration_file.exists() else {"cues": []}

    videos_out_dir.mkdir(parents=True, exist_ok=True)
    out_mp4 = videos_out_dir / f"{name}.mp4"
    out_srt = videos_out_dir / f"{name}.srt"
    if resume and out_mp4.exists() and out_srt.exists() and out_srt.stat().st_mtime > src.stat().st_mtime:
        size_mb = out_mp4.stat().st_size / (1024 * 1024)
        dur_s = get_duration(out_mp4)
        print(f"[{device}] Reusing {out_mp4.name} ({size_mb:.2f} MB, {dur_s:.1f}s)", flush=True)
        return out_mp4

    intro_dur = 3.0
    outro_dur = 2.8

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        intro = tmp_dir / "intro.mp4"
        body_silent = tmp_dir / "body_silent.mp4"
        outro = tmp_dir / "outro.mp4"
        concat_list = tmp_dir / "list.txt"
        merged_video = tmp_dir / "merged_video.mp4"
        mixed_audio = tmp_dir / "mixed_audio.m4a"
        ass_path = tmp_dir / "subs.ass"

        make_card(intro, title, subtitle, profile, duration=intro_dur)
        make_card(outro, f"{title} — Complete", f"See {profile['manual_name']} for full reference", profile, duration=outro_dur)

        run([
            FFMPEG, "-y",
            "-i", str(src),
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-vf", body_video_filter(profile),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac", "-b:a", "192k", "-shortest",
            str(body_silent),
        ])

        concat_list.write_text(
            f"file '{intro.as_posix()}'\nfile '{body_silent.as_posix()}'\nfile '{outro.as_posix()}'\n",
            encoding="utf-8",
        )
        run([
            FFMPEG, "-y",
            "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-c", "copy",
            str(merged_video),
        ])

        total_vid_dur = get_duration(merged_video)
        clips: list[tuple[float, Path, list[tuple[float, float, str]]]] = []
        intro_mp3 = tmp_dir / "cue_00_intro.mp3"
        intro_words = await synth_tts_with_words(f"{title}.", intro_mp3)
        clips.append((0.35, intro_mp3, group_words_to_phrases(intro_words, profile["max_words"], profile["max_chars"])))

        for idx, cue in enumerate(narration_data.get("cues", []), start=1):
            mp3_path = tmp_dir / f"cue_{idx:02d}.mp3"
            words = await synth_tts_with_words(cue["script"], mp3_path)
            clips.append((
                intro_dur + float(cue["startSec"]),
                mp3_path,
                group_words_to_phrases(words, profile["max_words"], profile["max_chars"]),
            ))

        synced_subs = mix_voice_and_subtitles(clips, total_vid_dur, mixed_audio)
        write_srt_and_ass(synced_subs, out_srt, ass_path, profile)

        audio_dur = get_duration(mixed_audio)
        pad_extra = max(0.0, audio_dur - total_vid_dur + 0.5)
        ass_escaped = escape_ff_path(ass_path)
        vf_final = f"tpad=stop_mode=clone:stop_duration={pad_extra:.2f},ass='{ass_escaped}'" if pad_extra > 0.1 else f"ass='{ass_escaped}'"

        run([
            FFMPEG, "-y",
            "-i", str(merged_video),
            "-i", str(mixed_audio),
            "-vf", vf_final,
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest",
            str(out_mp4),
        ])

    size_mb = out_mp4.stat().st_size / (1024 * 1024)
    dur_s = get_duration(out_mp4)
    print(f"[{device}] Generated {out_mp4.name} + {out_srt.name} ({size_mb:.2f} MB, {dur_s:.1f}s)", flush=True)
    return out_mp4


async def build_overview_video(
    device: str,
    profile: dict,
    videos_out_dir: Path,
    results_dir: Path,
    role_mp4s: list[tuple[str, str, Path]],
):
    out_mp4 = videos_out_dir / "00-courtflex-overview.mp4"
    out_srt = videos_out_dir / "00-courtflex-overview.srt"
    overview_scripts = [
        "First, Public Pages let anyone discover pickleball venues, inspect live court availability, browse open play and tournaments, and check rankings before signing up.",
        "Next, the Player Portal gives players a smooth web and mobile app to book courts, track check-in codes, join clubs, log matches, and climb regional leaderboards.",
        "The Owner Portal puts venue owners in full control—manage today's court board, walk-in bookings, hourly pricing rules, staff roles, payments, and facility settings from one screen.",
        "The Staff Portal gives Front Desk teams a clean, role-scoped workspace to book walk-ins, check players in, and collect on-site payments without risking owner settings.",
        "The Organizer Portal helps club managers host drop-in open play sessions, create and run pickleball tournaments with brackets, and track session collections.",
        "Finally, the Super Admin Portal empowers platform administrators to oversee venues, users, organizer approvals, subscription billing, payment channels, backups, and system settings.",
    ]

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        parts: list[Path] = []
        all_subs: list[tuple[float, float, str]] = []
        timeline_s = 0.0

        intro_mp3 = tmp_dir / "00_intro.mp3"
        intro_text = f"Welcome to the CourtFlex {device.title()} Overview! Let's take a quick tour of every portal—from public discovery to players, owners, staff, organizers, and platform admins."
        intro_words = await synth_tts_with_words(intro_text, intro_mp3)
        intro_dur = max(4.5, get_duration(intro_mp3) + 0.8)
        intro_v = tmp_dir / "00_intro_v.mp4"
        intro_final = tmp_dir / "00_intro_final.mp4"
        make_card(
            intro_v,
            f"CourtFlex {device.title()} Overview",
            "Public Discovery • Player • Owner • Staff • Organizer • Admin",
            profile,
            duration=intro_dur,
        )
        run([
            FFMPEG, "-y", "-i", str(intro_v), "-i", str(intro_mp3),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy",
            "-af", "aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", "192k", "-shortest",
            str(intro_final),
        ])
        for ps, pe, pt in group_words_to_phrases(intro_words, profile["max_words"], profile["max_chars"]):
            all_subs.append((timeline_s + ps, timeline_s + pe, pt))
        timeline_s += get_duration(intro_final)
        parts.append(intro_final)

        raw_sources = [results_dir / "raw-videos" / r / f"{n}.webm" for r, n, _, _ in VIDEOS]
        for idx, ((label, desc, _), src_webm, script) in enumerate(zip(role_mp4s, raw_sources, overview_scripts), start=1):
            nar_mp3 = tmp_dir / f"{idx:02d}_nar.mp3"
            words = await synth_tts_with_words(script, nar_mp3)
            clip_dur = max(9.0, get_duration(nar_mp3) + 1.0)

            card = tmp_dir / f"{idx:02d}_card.mp4"
            make_card(card, f"Part {idx}: {label}", desc, profile, duration=1.8)
            timeline_s += get_duration(card)
            parts.append(card)

            clip = tmp_dir / f"{idx:02d}_clip.mp4"
            src_dur = get_duration(src_webm)
            start_offset = min(2.0 if idx == 1 else 10.0, max(0.0, src_dur - clip_dur - 1.0))
            run([
                FFMPEG, "-y",
                "-ss", f"{start_offset:.1f}", "-t", f"{clip_dur:.2f}",
                "-i", str(src_webm),
                "-i", str(nar_mp3),
                "-vf", body_video_filter(profile),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
                "-af", "aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11",
                "-c:a", "aac", "-b:a", "192k", "-shortest",
                str(clip),
            ])
            for ps, pe, pt in group_words_to_phrases(words, profile["max_words"], profile["max_chars"]):
                all_subs.append((timeline_s + ps, timeline_s + pe, pt))
            timeline_s += get_duration(clip)
            parts.append(clip)

        outro_mp3 = tmp_dir / "99_outro.mp3"
        outro_text = "Thanks for watching! Check out each individual role guide video and the complete PDF user manual for step-by-step instructions."
        outro_words = await synth_tts_with_words(outro_text, outro_mp3)
        outro_dur = max(4.0, get_duration(outro_mp3) + 0.8)
        outro_v = tmp_dir / "99_outro_v.mp4"
        outro_final = tmp_dir / "99_outro_final.mp4"
        make_card(
            outro_v,
            "Thank You for Watching",
            f"Watch role tutorials 01–06 or open {profile['manual_name']}",
            profile,
            duration=outro_dur,
        )
        run([
            FFMPEG, "-y", "-i", str(outro_v), "-i", str(outro_mp3),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy",
            "-af", "aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", "192k", "-shortest",
            str(outro_final),
        ])
        for ps, pe, pt in group_words_to_phrases(outro_words, profile["max_words"], profile["max_chars"]):
            all_subs.append((timeline_s + ps, timeline_s + pe, pt))
        parts.append(outro_final)

        ass_path = tmp_dir / "overview.ass"
        write_srt_and_ass(all_subs, out_srt, ass_path, profile)
        ass_escaped = escape_ff_path(ass_path)

        cmd = [FFMPEG, "-y"]
        for p in parts:
            cmd.extend(["-i", str(p)])
        n = len(parts)
        streams = "".join(f"[{i}:v:0][{i}:a:0]" for i in range(n))
        cmd.extend([
            "-filter_complex", f"{streams}concat=n={n}:v=1:a=1[vcat][aout];[vcat]ass='{ass_escaped}'[vout]",
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
            str(out_mp4),
        ])
        run(cmd)

    size_mb = out_mp4.stat().st_size / (1024 * 1024)
    dur_s = get_duration(out_mp4)
    print(f"[{device}] Generated {out_mp4.name} + {out_srt.name} ({size_mb:.2f} MB, {dur_s:.1f}s)", flush=True)


async def main():
    parser = argparse.ArgumentParser(description="Produce CourtFlex narrated MP4 + SRT guides per device.")
    parser.add_argument("--device", choices=list(DEVICE_PROFILES.keys()), default="desktop")
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()

    device = args.device
    profile = DEVICE_PROFILES[device]
    videos_out_dir = DOCS / "videos" / device
    results_dir = DOCS / "test-results" / device

    print(f"[{device}] Using FFmpeg: {FFMPEG}", flush=True)
    print(f"[{device}] Profile: {profile['label']} -> Canvas {profile['width']}x{profile['height']}", flush=True)
    role_mp4s = []
    for role_folder, name, title, subtitle in VIDEOS:
        mp4 = await convert_role_video(device, profile, videos_out_dir, results_dir, role_folder, name, title, subtitle, args.resume)
        role_mp4s.append((title.replace("CourtFlex ", ""), subtitle, mp4))
    await build_overview_video(device, profile, videos_out_dir, results_dir, role_mp4s)
    print(f"[{device}] All 7 voice-synced MP4 videos and SRT subtitle files produced successfully.", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
