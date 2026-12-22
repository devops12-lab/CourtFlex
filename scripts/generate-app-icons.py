"""Generate all CourtFlex official favicons, mobile/desktop PWA icons, compact brand icon,
and SEO Open Graph share card icon from:
  - logo/courtflexnew/courtflex-emerald-icon.png
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BACKEND_ROOT = ROOT.parent / "pickleball-booking-app"

SOURCE_ICON = ROOT / "logo" / "courtflexnew" / "courtflex-emerald-icon.png"
SOURCE_LOGO = ROOT / "logo" / "courtflexnew" / "courtflex-emerald-logo.png"

PLAYER_ICONS = ROOT / "apps" / "player" / "public" / "icons"
FAVICON_DIRS = [
    ROOT / "apps" / "player" / "public",
    ROOT / "apps" / "portal" / "public",
    ROOT / "apps" / "admin" / "public",
]
SPLASH_BRAND_DIRS = [
    ROOT / "apps" / "player" / "public" / "brand",
    ROOT / "apps" / "portal" / "public" / "brand",
    ROOT / "apps" / "admin" / "public" / "brand",
]
UI_ASSETS = ROOT / "packages" / "ui" / "src" / "assets"
OG_IMAGE_PATH = ROOT / "apps" / "player" / "public" / "og-image.png"

PWA_SIZES = [96, 144, 192, 384, 512]
NAVY_BG = (15, 23, 42)  # #0F172A Midnight Navy


def remove_outer_white_background(img: Image.Image) -> Image.Image:
    """Flood-fill opaque outer white background to transparent while preserving interior whites."""
    rgba = img.convert("RGBA")
    pixels = rgba.load()
    assert pixels is not None
    w, h = rgba.size

    corners = [pixels[0, 0], pixels[w - 1, 0], pixels[0, h - 1], pixels[w - 1, h - 1]]
    if all(c[3] < 16 for c in corners):
        return rgba

    visited = bytearray(w * h)
    stack: list[tuple[int, int]] = []

    def push(px: int, py: int) -> None:
        idx = py * w + px
        if not visited[idx]:
            visited[idx] = 1
            stack.append((px, py))

    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)

    while stack:
        x, y = stack.pop()
        r, g, b, a = pixels[x, y]
        if a < 16 or (r > 238 and g > 238 and b > 238):
            pixels[x, y] = (0, 0, 0, 0)
            if x > 0:
                push(x - 1, y)
            if x + 1 < w:
                push(x + 1, y)
            if y > 0:
                push(x, y - 1)
            if y + 1 < h:
                push(x, y + 1)

    return rgba


def trim_alpha(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    bbox = rgba.getbbox()
    return rgba.crop(bbox) if bbox else rgba


def fit_square_rgba(img: Image.Image, size: int, fill_ratio: float = 0.90) -> Image.Image:
    trimmed = trim_alpha(img)
    inner = max(1, round(size * fill_ratio))
    scale = min(inner / trimmed.width, inner / trimmed.height)
    w = max(1, round(trimmed.width * scale))
    h = max(1, round(trimmed.height * scale))
    resized = trimmed.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(resized, ((size - w) // 2, (size - h) // 2), resized)
    return canvas


def fit_square_opaque(img: Image.Image, size: int, bg_rgb: tuple[int, int, int], fill_ratio: float) -> Image.Image:
    trimmed = trim_alpha(img)
    inner = max(1, round(size * fill_ratio))
    scale = min(inner / trimmed.width, inner / trimmed.height)
    w = max(1, round(trimmed.width * scale))
    h = max(1, round(trimmed.height * scale))
    resized = trimmed.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (*bg_rgb, 255))
    canvas.paste(resized, ((size - w) // 2, (size - h) // 2), resized)
    return canvas.convert("RGB")


def resize_logo(img: Image.Image, max_width: int) -> Image.Image:
    trimmed = trim_alpha(img)
    scale = max_width / trimmed.width
    w = max_width
    h = max(1, round(trimmed.height * scale))
    return trimmed.resize((w, h), Image.Resampling.LANCZOS)


def make_dark_mode_logo(logo_rgba: Image.Image) -> Image.Image:
    """Create a high-contrast dark-mode variant:
    converts the deep Midnight Navy fills of `COURT` and `BOOK • PLAY • SCORE • COMPETE`
    (to the right of the left Paddle-C emblem) into crisp white (#F8FAFC) so the wordmark
    is effortlessly readable on Midnight Navy (#0F172A / #020617) surfaces.
    """
    rgba = trim_alpha(logo_rgba).copy()
    pixels = rgba.load()
    assert pixels is not None
    w, h = rgba.size

    # `COURT` and tagline start to the right of the Paddle-C emblem (~27% width).
    x_min = int(w * 0.27)
    for y in range(h):
        for x in range(x_min, w):
            r, g, b, a = pixels[x, y]
            if a < 24:
                continue
            # Dark navy / charcoal lettering pixels (distinct from vibrant green/emerald `FLEX` where g > r + 25)
            if r < 95 and g < 110 and b < 135 and (g - r) < 22:
                pixels[x, y] = (248, 250, 252, a)

    return rgba


def update_og_image(icon_img: Image.Image) -> None:
    if not OG_IMAGE_PATH.exists():
        return

    og = Image.open(OG_IMAGE_PATH).convert("RGBA")
    badge_x, badge_y, badge_size = 86, 184, 262
    draw = ImageDraw.Draw(og)
    draw.rectangle([badge_x - 2, badge_y - 2, badge_x + badge_size + 2, badge_y + badge_size + 2], fill=(*NAVY_BG, 255))
    draw.rounded_rectangle(
        [badge_x, badge_y, badge_x + badge_size, badge_y + badge_size],
        radius=36,
        fill=(30, 41, 59, 255),
        outline=(52, 211, 153, 180),
        width=3,
    )
    icon_badge = fit_square_rgba(icon_img, badge_size - 28, fill_ratio=0.92)
    og.paste(icon_badge, (badge_x + 14, badge_y + 14), icon_badge)
    og.convert("RGB").save(OG_IMAGE_PATH, format="PNG")


def main() -> None:
    if not SOURCE_ICON.exists():
        raise FileNotFoundError(f"Source icon not found: {SOURCE_ICON}")

    icon_src = trim_alpha(remove_outer_white_background(Image.open(SOURCE_ICON)))

    # ── 1. Mobile & Desktop PWA App Icons ───────────────────────────────
    PLAYER_ICONS.mkdir(parents=True, exist_ok=True)
    for size in PWA_SIZES:
        fit_square_rgba(icon_src, size, fill_ratio=0.90).save(
            PLAYER_ICONS / f"icon-{size}.png", format="PNG"
        )
        fit_square_opaque(icon_src, size, NAVY_BG, fill_ratio=0.76).save(
            PLAYER_ICONS / f"icon-maskable-{size}.png", format="PNG"
        )

    fit_square_opaque(icon_src, 180, NAVY_BG, fill_ratio=0.80).save(
        PLAYER_ICONS / "apple-touch-icon.png", format="PNG"
    )

    # ── 2. Favicons across all frontend apps + Laravel backend ──────────
    fav64 = fit_square_rgba(icon_src, 64, fill_ratio=0.94)
    fav_ico_base = fit_square_rgba(icon_src, 256, fill_ratio=0.94)
    for pub_dir in FAVICON_DIRS:
        pub_dir.mkdir(parents=True, exist_ok=True)
        fav64.save(pub_dir / "favicon.png", format="PNG")
        fav_ico_base.save(
            pub_dir / "favicon.ico",
            format="ICO",
            sizes=[(16, 16), (32, 32), (48, 48)],
        )

    if BACKEND_ROOT.exists():
        fav_ico_base.save(
            BACKEND_ROOT / "public" / "favicon.ico",
            format="ICO",
            sizes=[(16, 16), (32, 32), (48, 48)],
        )

    # ── 3. Compact Brand Icon (<LogoBall /> / <Wordmark compact />) ─────
    UI_ASSETS.mkdir(parents=True, exist_ok=True)
    fit_square_rgba(icon_src, 192, fill_ratio=0.92).save(
        UI_ASSETS / "courtflex-ball.png", format="PNG"
    )

    # ── 4. Official Wordmark Logos (Dark + Light + Splash + Backend) ────
    if SOURCE_LOGO.exists():
        logo_light_src = trim_alpha(remove_outer_white_background(Image.open(SOURCE_LOGO)))
        logo_dark_src = make_dark_mode_logo(logo_light_src)

        logo_dark_1200 = resize_logo(logo_dark_src, 1200)
        logo_dark_640 = resize_logo(logo_dark_src, 640)
        logo_light_1200 = resize_logo(logo_light_src, 1200)
        logo_light_640 = resize_logo(logo_light_src, 640)

        logo_dark_1200.save(UI_ASSETS / "courtflex-logo.png", format="PNG")
        logo_dark_1200.save(UI_ASSETS / "courtflex-logo.webp", format="WEBP", quality=92, method=4)
        logo_light_1200.save(UI_ASSETS / "courtflex-logo-light.png", format="PNG")
        logo_light_1200.save(UI_ASSETS / "courtflex-logo-light.webp", format="WEBP", quality=92, method=4)

        for brand_dir in SPLASH_BRAND_DIRS:
            brand_dir.mkdir(parents=True, exist_ok=True)
            logo_dark_640.save(brand_dir / "logo.webp", format="WEBP", quality=92, method=4)
            logo_light_640.save(brand_dir / "logo-light.webp", format="WEBP", quality=92, method=4)

        if BACKEND_ROOT.exists():
            backend_pub = BACKEND_ROOT / "public"
            (backend_pub / "brand").mkdir(parents=True, exist_ok=True)
            (backend_pub / "images").mkdir(parents=True, exist_ok=True)
            # Transactional email uses dark Midnight Navy (#0F172A / #1E293B), so embed the bright dark-mode logo
            resize_logo(logo_dark_src, 480).save(backend_pub / "brand" / "courtflex-logo-email.png", format="PNG")
            # Light-background documents/invoices use the Midnight Navy light-mode logo
            logo_light_640.save(backend_pub / "images" / "courtflex_logo.png", format="PNG")

    # ── 5. SEO Open Graph Share Card (og-image.png) ─────────────────────
    update_og_image(icon_src)

    print(f"Generated Emerald/Teal icons ({icon_src.size[0]}x{icon_src.size[1]}), dark/light logos, & SEO OG card successfully.")


if __name__ == "__main__":
    main()
