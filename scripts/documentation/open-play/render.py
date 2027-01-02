"""Turns a film from recorder.mjs into an MP4 with a voice, captions (.srt and .vtt) and a poster.

    python render.py <film folder> <output folder>

Only the narration is sent to the text-to-speech service. It holds no real people or accounts.
"""

import asyncio
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("produce_videos", HERE.parent / "produce-videos.py")
voice = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(voice)

W, H, FPS, RATE = 1920, 1080, 30, 48000
NAVY, LIME, GREEN, WHITE, SOFT = (3, 18, 30), (190, 242, 100), (52, 211, 153), (255, 255, 255), (203, 213, 225)
LEAD, TAIL = 0.15, 0.3
CARD = 2.4
WORKERS = 3


@lru_cache(None)
def font(size: int, bold: bool = True):
    return ImageFont.truetype(f"C:/Windows/Fonts/{'segoeuib' if bold else 'segoeui'}.ttf", size)


def wrap(text: str, f, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and f.getlength(trial) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return [*lines, line] if line else lines


# ── Voice ──────────────────────────────────────────────────────────────


def spoken(text: str) -> str:
    """Words the voice would misread."""
    return re.sub(r"\bOK\b", "okay", text).replace("DUPR", "dooper")


async def speak(text: str, cache: Path):
    """The clip as samples, and when each word of the text is said."""
    key = cache / hashlib.md5(f"{voice.VOICE}{voice.VOICE_RATE}{text}".encode()).hexdigest()
    mp3, times = key.with_suffix(".mp3"), key.with_suffix(".json")
    if not times.exists():
        words = await voice.synth_tts_with_words(spoken(text), mp3)
        times.write_text(json.dumps(words))
    raw = subprocess.run(
        [voice.FFMPEG, "-v", "error", "-i", str(mp3), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
        capture_output=True,
        check=True,
    ).stdout
    samples = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    words = json.loads(times.read_text())
    loud = np.nonzero(np.abs(samples) > 0.004)[0]
    end = max((loud[-1] / RATE if len(loud) else 0), words[-1][1] if words else 0) + 0.05
    return samples[: int(end * RATE)], words, end


def captions(text: str, words, end: float, longest: int) -> list[tuple[float, float, str]]:
    """Sentences cut into readable pieces, each shown while it's said. Keeps the punctuation."""
    tokens = text.split()
    # The voice may split or join words, so times are matched by how far along the letters are.
    count = lambda s: len(re.sub(r"\W", "", s))  # noqa: E731
    total = max(1, sum(count(w[2]) for w in words))
    marks, seen = [], 0
    for start, _, word in words:
        marks.append((seen / total, start))
        seen += count(word)
    letters, begins, done = max(1, sum(map(count, tokens))), [], 0
    for token in tokens:
        share = done / letters
        begins.append(next((s for p, s in reversed(marks) if p <= share + 1e-6), 0.0))
        done += count(token)
    pieces, first = [], 0
    while first < len(tokens):
        # A sentence stays whole when it fits. A long one breaks at a comma, else at a word.
        last = next((i for i in range(first, len(tokens)) if tokens[i][-1] in ".?!"), len(tokens) - 1)
        if len(" ".join(tokens[first : last + 1])) > longest:
            fits = [i for i in range(first, last) if len(" ".join(tokens[first : i + 1])) <= longest]
            last = next((i for i in reversed(fits) if tokens[i][-1] in ",:;"), fits[-1])
        pieces.append((begins[first], " ".join(tokens[first : last + 1])))
        first = last + 1
    return [
        (start, pieces[i + 1][0] if i + 1 < len(pieces) else end + 0.2, said)
        for i, (start, said) in enumerate(pieces)
    ]


# ── Picture ────────────────────────────────────────────────────────────


def rounded_mask(size, radius):
    big = Image.new("L", (size[0] * 2, size[1] * 2))
    ImageDraw.Draw(big).rounded_rectangle((0, 0, size[0] * 2 - 1, size[1] * 2 - 1), radius * 2, fill=255)
    return big.resize(size, Image.LANCZOS)


@lru_cache(None)
def pointer(phone: bool):
    if phone:
        big = Image.new("RGBA", (240, 240))
        ImageDraw.Draw(big).ellipse((40, 40, 200, 200), fill=(190, 242, 100, 120), outline=(255, 255, 255, 235), width=10)
        return big.resize((60, 60), Image.LANCZOS), (30, 30)
    big = Image.new("RGBA", (200, 260))
    shape = [(20, 12), (20, 190), (62, 152), (92, 222), (124, 208), (94, 140), (150, 138)]
    d = ImageDraw.Draw(big)
    d.polygon([(x + 6, y + 8) for x, y in shape], fill=(0, 0, 0, 110))
    d.polygon(shape, fill=(255, 255, 255, 255))
    d.line([*shape, shape[0]], fill=(3, 18, 30, 255), width=9, joint="curve")
    return big.resize((50, 65), Image.LANCZOS), (5, 3)


class Stage:
    """Puts one screen, its pointer and its words into a 1920×1080 picture."""

    def __init__(self, folder: Path, film: dict):
        self.folder, self.film = folder, film
        self.phone = film["screen"] == "phone"
        self.scale = film["scale"]
        self.origin = (300, 20) if self.phone else (0, 0)
        self.screen = (520, 1040) if self.phone else (1920, 920)
        self.mask = rounded_mask(self.screen, 44) if self.phone else None

    @lru_cache(24)
    def load(self, file):
        return Image.open(self.folder / file).convert("RGB").resize(self.screen, Image.LANCZOS)

    @lru_cache(12)
    def base(self, file, chapter, title, label, caption):
        img = Image.new("RGB", (W, H), NAVY)
        d = ImageDraw.Draw(img)
        if self.phone:
            x, y = self.origin
            d.rounded_rectangle((x - 9, y - 9, x + 529, y + 1049), 52, fill=(51, 65, 85))
            img.paste(self.load(file), self.origin, self.mask)
            left, width = 920, 860
            d.text((left, 250), chapter.upper(), font=font(26), fill=LIME)
            y = 296
            for line in wrap(title, font(58), width):
                d.text((left, y), line, font=font(58), fill=WHITE)
                y += 72
            d.rectangle((left, y + 18, left + 90, y + 23), fill=GREEN)
            y += 58
            for line in wrap(caption, font(42, False), width):
                d.text((left, y), line, font=font(42, False), fill=SOFT)
                y += 58
        else:
            img.paste(self.load(file), (0, 0))
            d.rectangle((0, 920, W, H), fill=NAVY)
            d.rectangle((0, 920, W, 923), fill=GREEN)
            d.text((48, 938), f"{chapter.upper()}  ·  {title}", font=font(24), fill=LIME)
            if label:
                f = font(24, False)
                d.text((W - 48 - f.getlength(label), 938), label, font=f, fill=SOFT)
            size = 42 if font(42).getlength(caption) <= W - 160 else 36
            lines = wrap(caption, font(size), W - 160)[:2]
            y = 1022 - len(lines) * (size + 10) / 2
            for line in lines:
                d.text((W / 2, y), line, font=font(size), fill=WHITE, anchor="ma")
                y += size + 10
        return img

    def place(self, point):
        return (self.origin[0] + point[0] * self.scale, self.origin[1] + point[1] * self.scale)

    def draw(self, beat, shot, caption):
        img = self.base(shot["file"], beat["chapter"], beat["title"], beat.get("label"), caption).copy()
        if ring := shot.get("ring"):
            (bx, by, bw, bh), strength = ring
            x0, y0 = self.place((bx, by))
            x1, y1 = self.place((bx + bw, by + bh))
            sx, sy = self.origin
            edge = (sx + 3, sy + 3, sx + self.screen[0] - 4, sy + self.screen[1] - 4)
            box = (max(x0 - 9, edge[0]), max(y0 - 9, edge[1]), min(x1 + 9, edge[2]), min(y1 + 9, edge[3]))
            if box[2] - box[0] > 12 and box[3] - box[1] > 12:
                shade = Image.new("L", self.screen, int(105 * strength))
                local = tuple(v - o for v, o in zip(box, (sx, sy, sx, sy)))
                ImageDraw.Draw(shade).rounded_rectangle(local, 18, fill=0)
                if self.mask:
                    shade = Image.composite(shade, Image.new("L", self.screen), self.mask)
                img.paste(NAVY, self.origin, shade)
                line = Image.new("L", self.screen)
                ImageDraw.Draw(line).rounded_rectangle(local, 18, outline=int(255 * strength), width=5)
                img.paste(LIME, self.origin, line)
        x, y = self.place(shot["at"])
        if (r := shot.get("ripple")) is not None:
            size = int(18 + 46 * r)
            wave = Image.new("RGBA", (size * 4, size * 4))
            ImageDraw.Draw(wave).ellipse((6, 6, size * 4 - 7, size * 4 - 7), outline=(*LIME, int(255 * (1 - r))), width=14)
            wave = wave.resize((size * 2, size * 2), Image.LANCZOS)
            img.paste(wave, (int(x - size), int(y - size)), wave)
        if self.phone and not shot.get("touch"):
            return img
        icon, tip = pointer(self.phone)
        img.paste(icon, (int(x - tip[0]), int(y - tip[1])), icon)
        return img


def card(kicker: str, title: str, about: str = "") -> Image.Image:
    img = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 10), fill=GREEN)
    d.text((W / 2, 372), kicker.upper(), font=font(30), fill=LIME, anchor="ma")
    y = 432
    for line in wrap(title, font(84), 1500):
        d.text((W / 2, y), line, font=font(84), fill=WHITE, anchor="ma")
        y += 104
    y += 22
    for line in wrap(about, font(36, False), 1240):
        d.text((W / 2, y), line, font=font(36, False), fill=SOFT, anchor="ma")
        y += 52
    return img


# ── Timing ─────────────────────────────────────────────────────────────

ease = lambda t: t * t * (3 - 2 * t)  # noqa: E731


def lengths(events, needed):
    """How long each event takes. Whatever the voice needs on top goes to the things it explains."""
    base = []
    for e in events:
        if e["kind"] == "move":
            far = ((e["to"][0] - e["from"][0]) ** 2 + (e["to"][1] - e["from"][1]) ** 2) ** 0.5
            base.append(0.12 if far < 4 else min(0.75, 0.35 + far / 1600))
        elif e["kind"] == "play":
            base.append(sum(s for _, s in e["seq"]))
        else:
            base.append({"click": 0.34, "ring": 1.0, "hold": 0.25}[e["kind"]])
    spare = needed - sum(base)
    if spare > 0:
        rings = [i for i, e in enumerate(events) if e["kind"] == "ring"]
        if rings:
            for i in rings:
                base[i] += spare / len(rings)
        else:
            # No highlight: let each result be seen, and the last one longest.
            stops = [i for i, e in enumerate(events) if e["kind"] == "play" and i < len(events) - 1]
            for i in stops:
                base[i] += spare * 0.5 / len(stops)
            base[-1] += spare * (0.5 if stops else 1)
    return base


def shot_at(events, spans, t, start_at):
    at = start_at
    for e, span in zip(events, spans):
        if t < span or e is events[-1]:
            p = min(1, t / span) if span else 1
            if e["kind"] == "move":
                k = ease(p)
                return {"file": e["file"], "at": tuple(a + (b - a) * k for a, b in zip(e["from"], e["to"])), "touch": True}
            if e["kind"] == "click":
                return {"file": e["file"], "at": tuple(e["at"]), "ripple": p, "touch": True}
            if e["kind"] == "ring":
                strength = min(1, t / 0.2, max(0, (span - t) / 0.2))
                return {"file": e["file"], "at": tuple(e["at"]), "ring": (e["box"], round(strength, 2))}
            if e["kind"] == "play":
                gone = 0
                for file, s in e["seq"]:
                    gone += s
                    if t < gone:
                        break
                return {"file": file, "at": at}
            return {"file": e["file"], "at": at}
        t -= span
        at = tuple(e.get("to") or e.get("at") or at)
    raise ValueError("no events")


def render_part(job):
    """One stretch of the film as its own silent clip."""
    folder, film, parts, out = job
    stage = Stage(Path(folder), film)
    encoder = subprocess.Popen(
        [voice.FFMPEG, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
         "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-tune", "animation", "-pix_fmt", "yuv420p",
         "-g", "150", "-threads", "3", out],
        stdin=subprocess.PIPE,
    )  # fmt: skip
    for part in parts:
        last, data = None, b""
        for n in range(part["frames"]):
            if "card" in part:
                key = "card"
            else:
                t = n / FPS
                shot = shot_at(part["beat"]["events"], part["spans"], t, part["from"])
                text = next((c[2] for c in reversed(part["captions"]) if c[0] + LEAD <= t), part["captions"][0][2])
                key = (json.dumps(shot), text)
            if key != last:
                img = card(*part["card"]) if "card" in part else stage.draw(part["beat"], shot, text)
                data, last = img.tobytes(), key
            encoder.stdin.write(data)
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError(f"encoding failed: {out}")
    return out


def stamp(seconds: float, comma: bool) -> str:
    ms = round(seconds * 1000)
    text = f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"
    return text.replace(".", ",") if comma else text


async def main(folder: Path, out: Path):
    film = json.loads((folder / "film.json").read_text(encoding="utf-8"))
    cache = folder.parent / "voice"
    cache.mkdir(exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    chapters = [b["card"] for b in film["beats"] if "card" in b]
    items = [{"card": ("CourtFlex", film["title"], film["about"]), "say": f"{film['title']}. {film['about']}"}]
    for b in film["beats"]:
        if "card" in b:
            items.append({"card": (f"Part {chapters.index(b['card']) + 1} of {len(chapters)}", b["card"]), "say": f"{b['card']}."})
        else:
            items.append({"beat": b, "say": b["say"]})
    items.append({"card": ("CourtFlex", film["ending"], film["ending_about"]), "say": f"{film['ending']}. {film['ending_about']}"})

    parts, clips, subs, clock, at = [], [], [], 0, (720, 400)
    index = []
    gate = asyncio.Semaphore(4)

    async def one(item):
        async with gate:
            return await speak(item["say"], cache)

    voices = await asyncio.gather(*(one(i) for i in items))
    for item, (samples, words, end) in zip(items, voices):
        needed = LEAD + end + TAIL
        cues = captions(item["say"], words, end, 112)
        if "card" in item:
            part = {"card": item["card"], "frames": round(max(CARD, needed) * FPS)}
            index.append((clock / FPS, item["card"][1]))
        else:
            events = item["beat"]["events"]
            spans = lengths(events, needed)
            part = {"beat": item["beat"], "spans": spans, "captions": cues, "from": at, "frames": round(sum(spans) * FPS)}
            for e in events:
                at = tuple(e.get("to") or e.get("at") or at)
        start = clock / FPS + LEAD
        clips.append((start, samples))
        subs += [(start + a, start + b, text) for a, b, text in cues]
        parts.append(part)
        clock += part["frames"]

    # Even shares of the film, drawn side by side.
    jobs, share, size = [], [], 0
    for part in parts:
        share.append(part)
        size += part["frames"]
        if size >= clock / WORKERS / 2:
            jobs.append(share)
            share, size = [], 0
    if share:
        jobs.append(share)
    names = [str(folder / f"part{i:02}.mp4") for i in range(len(jobs))]
    with ProcessPoolExecutor(WORKERS) as pool:
        list(pool.map(render_part, [(str(folder), film, j, n) for j, n in zip(jobs, names)]))

    track = np.zeros(int((clock / FPS + 0.5) * RATE), np.float32)
    for start, samples in clips:
        i = int(start * RATE)
        track[i : i + len(samples)] += samples[: len(track) - i]
    (folder / "voice.pcm").write_bytes((np.clip(track, -1, 1) * 32767).astype(np.int16).tobytes())
    (folder / "parts.txt").write_text("".join(f"file '{Path(n).name}'\n" for n in names))
    target = out / f"{film['name']}.mp4"
    voice.run([
        voice.FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", str(folder / "parts.txt"),
        "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", str(folder / "voice.pcm"),
        "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(RATE),
        "-c:a", "aac", "-b:a", "112k", "-t", f"{clock / FPS:.3f}", "-movflags", "+faststart", str(target),
    ])  # fmt: skip
    rows = [(a, min(b, subs[i + 1][0]) if i + 1 < len(subs) else b, t) for i, (a, b, t) in enumerate(subs)]
    (out / f"{film['name']}.srt").write_text(
        "\n".join(f"{i}\n{stamp(a, True)} --> {stamp(b, True)}\n{t}\n" for i, (a, b, t) in enumerate(rows, 1)), "utf-8"
    )
    (out / f"{film['name']}.vtt").write_text(
        "WEBVTT\n\n" + "\n".join(f"{stamp(a, False)} --> {stamp(b, False)}\n{t}\n" for a, b, t in rows), "utf-8"
    )
    card("CourtFlex", film["title"], film["about"]).resize((1280, 720), Image.LANCZOS).save(
        out / f"{film['name']}.jpg", quality=84
    )
    (folder / "chapters.json").write_text(json.dumps(index))
    print(f"{target.name}: {clock / FPS / 60:.1f} min, {target.stat().st_size / 1e6:.1f} MB")
    for t, title in index:
        print(f"  {int(t) // 60}:{int(t) % 60:02} {title}")


if __name__ == "__main__":
    asyncio.run(main(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()))
