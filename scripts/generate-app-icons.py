"""Generate CourtFlex favicons, mobile header logo, and PWA icon sets from logo/icon/app_icon.png."""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "logo" / "icon" / "app_icon.png"

PLAYER_ICONS = ROOT / "apps" / "player" / "public" / "icons"
FAVICON_DIRS = [
    ROOT / "apps" / "player" / "public",
    ROOT / "apps" / "portal" / "public",
    ROOT / "apps" / "admin" / "public",
]
MOBILE_LOGO_OUT = ROOT / "packages" / "ui" / "src" / "assets" / "courtflex-ball.png"

PWA_SIZES = [96, 144, 192, 384, 512]


def resize_square(img: Image.Image, size: int) -> Image.Image:
    return img.resize((size, size), Image.Resampling.LANCZOS)


def make_maskable(img: Image.Image, size: int, bg_rgb: tuple[int, int, int]) -> Image.Image:
    # W3C maskable safe zone is an inner circle of diameter 80% of the icon.
    inner = max(1, round(size * 0.80))
    canvas = Image.new("RGB", (size, size), bg_rgb)
    art = resize_square(img, inner)
    offset = (size - inner) // 2
    canvas.paste(art, (offset, offset))
    return canvas


def main() -> None:
    if not SOURCE.exists():
        raise FileNotFoundError(f"Source icon not found: {SOURCE}")

    src = Image.open(SOURCE).convert("RGB")
    # Sample top-left corner pixel so maskable padding matches the icon's outer background seamlessly.
    bg_rgb = src.getpixel((4, 4))
    assert isinstance(bg_rgb, tuple) and len(bg_rgb) == 3

    PLAYER_ICONS.mkdir(parents=True, exist_ok=True)

    # 1. Standard ("any") and adaptive ("maskable") PWA icons
    for size in PWA_SIZES:
        resize_square(src, size).save(PLAYER_ICONS / f"icon-{size}.png", format="PNG", optimize=True)
        make_maskable(src, size, bg_rgb).save(
            PLAYER_ICONS / f"icon-maskable-{size}.png", format="PNG", optimize=True
        )

    # 2. Apple Touch Icon (180x180 opaque RGB; iOS applies its own squircle mask)
    resize_square(src, 180).save(PLAYER_ICONS / "apple-touch-icon.png", format="PNG", optimize=True)

    # 3. Favicons across player (/, /organizer), portal (/owner, /staff), and admin (/admin)
    fav64 = resize_square(src, 64)
    for pub_dir in FAVICON_DIRS:
        pub_dir.mkdir(parents=True, exist_ok=True)
        fav64.save(pub_dir / "favicon.png", format="PNG", optimize=True)
        src.save(
            pub_dir / "favicon.ico",
            format="ICO",
            sizes=[(16, 16), (32, 32), (48, 48)],
        )

    # 4. Mobile header app logo (192x192 Retina PNG for <Wordmark compact /> / <LogoBall />)
    MOBILE_LOGO_OUT.parent.mkdir(parents=True, exist_ok=True)
    resize_square(src, 192).save(MOBILE_LOGO_OUT, format="PNG", optimize=True)

    print(f"Generated icons from {SOURCE} ({src.size[0]}x{src.size[1]}, edge bg={bg_rgb})")


if __name__ == "__main__":
    main()
