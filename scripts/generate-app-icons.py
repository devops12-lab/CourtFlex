"""Generate every CourtFlex favicon and app icon from the official mark.

Sources of truth (decision 5 of docs/MASTER_ENHANCEMENT_PLAN.md):
  - logo/courtflexnew/courtflex-app-icon.webp  the green ball mark
  - packages/ui/src/assets/courtflex-logo.png       wordmark for dark backgrounds
  - packages/ui/src/assets/courtflex-logo-light.png wordmark for light backgrounds

Run from the repository root:  python scripts/generate-app-icons.py
  --wordmarks  also rewrite the splash wordmarks in each app's public/brand
  --og         also redraw the badge on apps/player/public/og-image.png
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BACKEND_ROOT = ROOT.parent / "pickleball-booking-app"

SOURCE_ICON = ROOT / "logo" / "courtflexnew" / "courtflex-app-icon.webp"
WORDMARK_DARK = ROOT / "packages" / "ui" / "src" / "assets" / "courtflex-logo.png"
WORDMARK_LIGHT = ROOT / "packages" / "ui" / "src" / "assets" / "courtflex-logo-light.png"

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
    import sys

    if not SOURCE_ICON.exists():
        raise FileNotFoundError(f"Source icon not found: {SOURCE_ICON}")

    icon_src = trim_alpha(remove_outer_white_background(Image.open(SOURCE_ICON)))

    # 1. Installed-app icons. "any" icons sit on the brand navy; maskable icons
    #    keep the mark inside the 80% safe circle that launchers may crop to.
    PLAYER_ICONS.mkdir(parents=True, exist_ok=True)
    for size in PWA_SIZES:
        fit_square_opaque(icon_src, size, NAVY_BG, fill_ratio=0.80).save(PLAYER_ICONS / f"icon-{size}.png", format="PNG")
        fit_square_opaque(icon_src, size, NAVY_BG, fill_ratio=0.62).save(
            PLAYER_ICONS / f"icon-maskable-{size}.png", format="PNG"
        )
    fit_square_opaque(icon_src, 180, NAVY_BG, fill_ratio=0.78).save(PLAYER_ICONS / "apple-touch-icon.png", format="PNG")

    # 2. Browser favicons: one .ico with 16, 32 and 48, and a 96 px PNG.
    #    Google Search wants a square icon in a multiple of 48 px.
    fav_base = fit_square_rgba(icon_src, 256, fill_ratio=0.96)
    fav96 = fit_square_rgba(icon_src, 96, fill_ratio=0.96)
    targets = [*FAVICON_DIRS, BACKEND_ROOT / "public"] if BACKEND_ROOT.exists() else FAVICON_DIRS
    for pub_dir in targets:
        pub_dir.mkdir(parents=True, exist_ok=True)
        fav_base.save(pub_dir / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
        fav96.save(pub_dir / "favicon.png", format="PNG")

    # 3. The compact mark used by <Wordmark compact />.
    UI_ASSETS.mkdir(parents=True, exist_ok=True)
    fit_square_rgba(icon_src, 256, fill_ratio=0.92).save(UI_ASSETS / "courtflex-ball.png", format="PNG")

    # 4. Backend pages and email. The System Admin panel and docs pages switch
    #    between light and dark, so their small logo slot uses the mark.
    if BACKEND_ROOT.exists():
        backend_pub = BACKEND_ROOT / "public"
        (backend_pub / "images").mkdir(parents=True, exist_ok=True)
        (backend_pub / "brand").mkdir(parents=True, exist_ok=True)
        fit_square_rgba(icon_src, 256, fill_ratio=0.96).save(backend_pub / "images" / "courtflex_logo.png", format="PNG")
        fit_square_opaque(icon_src, 180, NAVY_BG, fill_ratio=0.78).save(
            backend_pub / "brand" / "apple-touch-icon.png", format="PNG"
        )
        # Emails use a dark card, so they embed the wordmark made for dark backgrounds.
        resize_logo(Image.open(WORDMARK_DARK), 480).save(backend_pub / "brand" / "courtflex-logo-email.png", format="PNG")

    # 5. Optional: splash wordmarks, from the UI package's official wordmarks.
    if "--wordmarks" in sys.argv:
        for brand_dir in SPLASH_BRAND_DIRS:
            brand_dir.mkdir(parents=True, exist_ok=True)
            resize_logo(Image.open(WORDMARK_DARK), 1200).save(brand_dir / "logo.webp", format="WEBP", quality=92, method=4)
            resize_logo(Image.open(WORDMARK_LIGHT), 1200).save(
                brand_dir / "logo-light.webp", format="WEBP", quality=92, method=4
            )

    # 6. Optional: the share card's badge.
    if "--og" in sys.argv:
        update_og_image(icon_src)

    print(f"Generated icons and favicons from {SOURCE_ICON.name} ({icon_src.size[0]}x{icon_src.size[1]}).")


if __name__ == "__main__":
    main()
