"""Generate CourtFlex official bouncing-pickleball preloader media assets:
  - Animated WebP with transparency (512x512 & 256x256)
  - Seamlessly looping GIFs (dark & light, 512x512)
  - Transparent VP9 WebM (512x512)
  - Master H.264 MP4s (dark & light, 1024x1024)
  - Static PNG fallbacks (dark, light, transparent, 512x512)

Physics: 3.0s seamless loop at 30 FPS (90 frames, 3 identical 1.0s parabolic bounces),
subtle rigid-plastic impact compression (1.06x / 0.94y), dynamic contact shadow,
restrained emerald/teal impact ripple, rotating perforated holes, and official wordmark.
"""

from __future__ import annotations

import math
import shutil
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "apps" / "player" / "public" / "preloader"
LOGO_DARK = ROOT / "packages" / "ui" / "src" / "assets" / "courtflex-logo.png"
LOGO_LIGHT = ROOT / "packages" / "ui" / "src" / "assets" / "courtflex-logo-light.png"

FPS = 30
DURATION_S = 3.0
TOTAL_FRAMES = int(FPS * DURATION_S)  # 90 frames (3 bounces x 30 frames each)

DARK_BG = (15, 23, 42, 255)    # #0F172A Midnight Navy
LIGHT_BG = (248, 250, 252, 255) # #F8FAFC Slate-50

# Perforation hole specs in normalized ball-radius coords (x, y, rx, ry)
HOLES = [
    (-0.39, -0.43, 0.12, 0.11),
    (0.18, -0.53, 0.115, 0.10),
    (0.60, -0.21, 0.09, 0.115),
    (-0.60, 0.07, 0.092, 0.11),
    (-0.07, -0.04, 0.128, 0.128),
    (0.43, 0.28, 0.11, 0.105),
    (-0.29, 0.46, 0.115, 0.10),
    (0.14, 0.63, 0.095, 0.075),
]


def make_pickleball_sprite(diameter: int, angle_deg: float) -> Image.Image:
    """Render an anti-aliased 3D studio-lit golden-yellow perforated pickleball at 2x supersampling."""
    ss = diameter * 2
    r = ss / 2.0
    cx = cy = r
    img = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    px = img.load()
    assert px is not None

    # Pre-rotate holes
    rad = math.radians(angle_deg)
    cos_a, sin_a = math.cos(rad), math.sin(rad)
    rot_holes = []
    for hx, hy, hrx, hry in HOLES:
        rx_pos = hx * cos_a - hy * sin_a
        ry_pos = hx * sin_a + hy * cos_a
        rot_holes.append((cx + rx_pos * (r * 0.92), cy + ry_pos * (r * 0.92), hrx * r, hry * r))

    # Studio-lit 3D sphere shading (#FEF08A -> #FACC15 -> #EAB308 -> #A16207)
    lx, ly = cx - r * 0.28, cy - r * 0.34
    for y in range(ss):
        dy = (y - cy) / r
        dy2 = dy * dy
        if dy2 > 1.0:
            continue
        for x in range(ss):
            dx = (x - cx) / r
            d2 = dx * dx + dy2
            if d2 > 1.0:
                continue
            # Distance from studio key light
            ld = math.hypot((x - lx) / r, (y - ly) / r)
            t = min(1.0, ld / 1.45)
            # Smooth 3-stop gradient
            if t < 0.35:
                u = t / 0.35
                cr = int(254 + (250 - 254) * u)
                cg = int(240 + (204 - 240) * u)
                cb = int(138 + (21 - 138) * u)
            elif t < 0.78:
                u = (t - 0.35) / 0.43
                cr = int(250 + (234 - 250) * u)
                cg = int(204 + (179 - 204) * u)
                cb = int(21 + (8 - 21) * u)
            else:
                u = (t - 0.78) / 0.22
                cr = int(234 + (161 - 234) * u)
                cg = int(179 + (98 - 179) * u)
                cb = int(8 + (7 - 8) * u)

            # Soft top-left specular highlight
            spec = max(0.0, 1.0 - ld * 2.15) ** 2.4
            cr = min(255, int(cr + (255 - cr) * spec * 0.55))
            cg = min(255, int(cg + (255 - cg) * spec * 0.55))
            cb = min(255, int(cb + (255 - cb) * spec * 0.55))

            # Anti-aliased edge
            dist = math.sqrt(d2)
            alpha = 255 if dist < 0.97 else max(0, min(255, int((1.0 - dist) / 0.03 * 255)))
            px[x, y] = (cr, cg, cb, alpha)

    # Draw recessed perforated holes cleanly inside sphere
    draw = ImageDraw.Draw(img)
    for hx, hy, hrx, hry in rot_holes:
        draw.ellipse([hx - hrx + 1.5, hy - hry + 1.5, hx + hrx + 1.5, hy + hry + 1.5], fill=(254, 240, 138, 125))
        draw.ellipse([hx - hrx, hy - hry, hx + hrx, hy + hry], fill=(15, 23, 42, 230))

    # Crisp subtle rim
    draw.ellipse([1, 1, ss - 2, ss - 2], outline=(15, 23, 42, 60), width=2)
    return img.resize((diameter, diameter), Image.Resampling.LANCZOS)


def render_frame(
    size: int,
    frame_idx: int,
    mode: str,
    wordmark: Image.Image,
) -> Image.Image:
    """Render one frame of the 3.0s seamless loop for mode in {'transparent', 'dark', 'light'}."""
    bg = (0, 0, 0, 0) if mode == "transparent" else (DARK_BG if mode == "dark" else LIGHT_BG)
    canvas = Image.new("RGBA", (size, size), bg)
    draw = ImageDraw.Draw(canvas)

    # Phase within one 1.0s bounce (0.0 = apex, 0.5 = impact, 1.0 = apex)
    cycle_t = (frame_idx % FPS) / float(FPS)
    # Parabolic gravity: h = 1 - (2*u - 1)^2 where u=0.5 is ground (h=0), u=0/1 is apex (h=1)
    # Using u = abs(cycle_t - 0.5) * 2 -> 1 at apex, 0 at impact; y_height = 1 - (1 - u)^2 = parabolic!
    u = abs(cycle_t - 0.5) * 2.0  # 1 at apex, 0 at impact
    height_norm = 1.0 - (1.0 - u) ** 2  # 0 at impact, 1 at apex (exact gravity acceleration)

    # Subtle rigid-plastic micro-compression only within +/-0.07s of impact
    impact_dist = abs(cycle_t - 0.5)
    if impact_dist < 0.07:
        k = math.cos((impact_dist / 0.07) * (math.pi / 2.0))
        sx = 1.0 + 0.06 * k
        sy = 1.0 - 0.06 * k
    else:
        sx = sy = 1.0

    # Court geometry
    cx = size * 0.5
    ground_y = size * 0.60
    apex_lift = size * 0.27
    ball_d = max(16, int(size * 0.19))

    # Minimalist perspective court markings beneath the ball
    court_stroke = (5, 150, 105, 115) if mode == "light" else (45, 212, 191, 120)
    court_fill = (5, 150, 105, 22) if mode == "light" else (13, 148, 136, 28)
    poly = [
        (size * 0.22, size * 0.55),
        (size * 0.78, size * 0.55),
        (size * 0.88, size * 0.67),
        (size * 0.12, size * 0.67),
    ]
    draw.polygon(poly, fill=court_fill, outline=court_stroke)
    lw = max(1, round(size / 256))
    draw.line([(size * 0.18, size * 0.60), (size * 0.82, size * 0.60)], fill=court_stroke, width=lw)
    draw.line([(cx, size * 0.60), (cx, size * 0.67)], fill=court_stroke, width=lw)

    # Restrained emerald/teal circular impact ripple (expands right after t=0.5)
    if cycle_t >= 0.48:
        rt = (cycle_t - 0.48) / 0.48
        if 0.0 <= rt <= 1.0:
            ripple_rx = size * (0.055 + 0.14 * rt)
            ripple_ry = ripple_rx * 0.30
            ripple_alpha = int(175 * (1.0 - rt) ** 1.4)
            ripple_rgb = (5, 150, 105) if mode == "light" else (45, 212, 191)
            draw.ellipse(
                [cx - ripple_rx, ground_y - ripple_ry, cx + ripple_rx, ground_y + ripple_ry],
                outline=(*ripple_rgb, ripple_alpha),
                width=max(2, round(size / 220)),
            )

    # Dynamic contact shadow (wider & softer at apex, smaller & sharper on impact)
    shadow_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow_layer)
    sh_rx = size * (0.068 + 0.042 * height_norm)
    sh_ry = size * (0.022 + 0.008 * height_norm)
    sh_alpha = int(150 - 95 * height_norm)
    sdraw.ellipse([cx - sh_rx, ground_y - sh_ry, cx + sh_rx, ground_y + sh_ry], fill=(2, 6, 23, sh_alpha))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=max(1.5, size * (0.008 + 0.012 * height_norm))))
    canvas.alpha_composite(shadow_layer)

    # Bouncing perforated pickleball (continuous 360-deg rotation over 90 frames = 3s)
    angle_deg = (frame_idx / float(TOTAL_FRAMES)) * 360.0
    ball = make_pickleball_sprite(ball_d, angle_deg)
    bw = max(1, round(ball_d * sx))
    bh = max(1, round(ball_d * sy))
    ball_sq = ball.resize((bw, bh), Image.Resampling.LANCZOS)
    ball_bottom_y = ground_y - height_norm * apex_lift
    bx = int(round(cx - bw / 2.0))
    by = int(round(ball_bottom_y - bh))
    canvas.alpha_composite(ball_sq, (bx, by))

    # Official CourtFlex wordmark positioned cleanly beneath the court
    wm_x = int(round((size - wordmark.width) / 2.0))
    wm_y = int(round(size * 0.72))
    canvas.alpha_composite(wordmark, (wm_x, wm_y))

    return canvas


def load_wordmark(path: Path, target_width: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    scale = target_width / im.width
    return im.resize((target_width, max(1, round(im.height * scale))), Image.Resampling.LANCZOS)


def encode_ffmpeg(frames_dir: Path, out_path: Path, args: list[str]) -> None:
    cmd = ["ffmpeg", "-y", "-framerate", str(FPS), "-i", str(frames_dir / "frame_%03d.png"), *args, str(out_path)]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    has_ffmpeg = shutil.which("ffmpeg") is not None

    # 1. Transparent 512x512 frames (used for Animated WebP 512, Animated WebP 256, VP9 WebM, Static PNG)
    wm_dark_512 = load_wordmark(LOGO_DARK, int(512 * 0.62))
    wm_light_512 = load_wordmark(LOGO_LIGHT, int(512 * 0.62))

    frames_trans_512 = [render_frame(512, i, "transparent", wm_dark_512) for i in range(TOTAL_FRAMES)]
    frames_trans_512[15].save(OUT_DIR / "courtflex-preloader-transparent-512.png", format="PNG")

    # Animated WebP 512x512 (transparent, seamless loop)
    frames_trans_512[0].save(
        OUT_DIR / "courtflex-preloader-transparent-512.webp",
        save_all=True,
        append_images=frames_trans_512[1:],
        duration=int(1000 / FPS),
        loop=0,
        lossless=False,
        quality=82,
        method=4,
    )

    # Compact Animated WebP 256x256 (transparent)
    frames_trans_256 = [f.resize((256, 256), Image.Resampling.LANCZOS) for f in frames_trans_512]
    frames_trans_256[0].save(
        OUT_DIR / "courtflex-preloader-transparent-256.webp",
        save_all=True,
        append_images=frames_trans_256[1:],
        duration=int(1000 / FPS),
        loop=0,
        lossless=False,
        quality=80,
        method=4,
    )

    # 2. Dark & Light 512x512 frames (GIFs + Static PNGs)
    frames_dark_512 = [render_frame(512, i, "dark", wm_dark_512) for i in range(TOTAL_FRAMES)]
    frames_light_512 = [render_frame(512, i, "light", wm_light_512) for i in range(TOTAL_FRAMES)]
    frames_dark_512[15].save(OUT_DIR / "courtflex-preloader-dark-512.png", format="PNG")
    frames_light_512[15].save(OUT_DIR / "courtflex-preloader-light-512.png", format="PNG")

    for label, flist in [("dark", frames_dark_512), ("light", frames_light_512)]:
        pal = [f.convert("RGB").quantize(colors=128, method=Image.Quantize.MEDIANCUT) for f in flist]
        pal[0].save(
            OUT_DIR / f"courtflex-preloader-{label}-512.gif",
            save_all=True,
            append_images=pal[1:],
            duration=int(1000 / FPS),
            loop=0,
            optimize=True,
        )

    # 3. Transparent VP9 WebM (512) & Master 1024x1024 MP4s (Dark & Light) via FFmpeg
    if has_ffmpeg:
        with tempfile.TemporaryDirectory() as tmp:
            tdir = Path(tmp)
            # Transparent WebM (512x512)
            tr_dir = tdir / "trans"
            tr_dir.mkdir()
            for i, f in enumerate(frames_trans_512):
                f.save(tr_dir / f"frame_{i:03d}.png")
            encode_ffmpeg(
                tr_dir,
                OUT_DIR / "courtflex-preloader-transparent-512.webm",
                ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "450k", "-auto-alt-ref", "0"],
            )

            # Master 1024x1024 Dark & Light MP4s
            wm_dark_1024 = load_wordmark(LOGO_DARK, int(1024 * 0.62))
            wm_light_1024 = load_wordmark(LOGO_LIGHT, int(1024 * 0.62))
            for label, wm in [("dark", wm_dark_1024), ("light", wm_light_1024)]:
                mdir = tdir / label
                mdir.mkdir()
                for i in range(TOTAL_FRAMES):
                    render_frame(1024, i, label, wm).convert("RGB").save(mdir / f"frame_{i:03d}.png")
                encode_ffmpeg(
                    mdir,
                    OUT_DIR / f"courtflex-preloader-{label}-1024.mp4",
                    ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart"],
                )

    print("Generated all CourtFlex preloader media assets:")
    for f in sorted(OUT_DIR.iterdir()):
        print(f" - {f.name}: {f.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
