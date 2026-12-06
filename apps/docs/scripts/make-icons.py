#!/usr/bin/env python3
"""Raster icons for the app, drawn to match src/assets/mark.svg.

No SVG rasteriser on the host, so the geometry is redrawn with Pillow at each
size: super-sampled 4x, then downsampled with LANCZOS.
"""
from pathlib import Path

from PIL import Image, ImageDraw

INK = (14, 14, 16, 255)
PINK = (255, 77, 148, 255)
OUT = Path("public")

SS = 4  # supersample factor


def draw_mark(size: int, rounded: bool = True) -> Image.Image:
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radius = int(s * 0.229) if rounded else 0
    d.rounded_rectangle((0, 0, s - 1, s - 1), radius=radius, fill=INK)

    # keyhole: circle + tapered stem, matching the SVG's 48-unit coordinates
    u = s / 48.0
    cx, cy, r = 24 * u, 20.4 * u, 5.6 * u
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=PINK)

    stem = [
        (21.85 * u, 24.9 * u),
        (26.15 * u, 24.9 * u),
        (27.40 * u, 33.45 * u),
        (24.00 * u, 36.60 * u),
        (20.60 * u, 33.45 * u),
    ]
    d.polygon(stem, fill=PINK)

    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for size, name in [(32, "favicon-32.png"), (180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
        draw_mark(size).save(OUT / name)
        print("wrote", OUT / name)

    # social card: ink background, mark, wordmark, one line of positioning
    w, h = 1200, 630
    card = Image.new("RGB", (w, h), (14, 14, 16))
    d = ImageDraw.Draw(card)

    # faint grid
    for x in range(0, w, 40):
        d.line([(x, 0), (x, h)], fill=(22, 22, 25))
    for y in range(0, h, 40):
        d.line([(0, y), (w, y)], fill=(22, 22, 25))

    mark = draw_mark(132)
    card.paste(mark, (96, 96), mark)

    try:
        from PIL import ImageFont
    except ImportError:  # pragma: no cover
        ImageFont = None

    def font(size: int, bold: bool = False):
        candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/TTF/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
        for candidate in candidates:
            if Path(candidate).exists():
                return ImageFont.truetype(candidate, size)
        return ImageFont.load_default()

    d.text((96, 268), "ownauth", font=font(96, bold=True), fill=(250, 250, 250))
    d.text((100, 388), "Self-hosted auth you own,", font=font(44), fill=(160, 160, 168))
    d.text((100, 444), "with the ergonomics of a hosted product.", font=font(44), fill=(160, 160, 168))
    d.rectangle((100, 540, 100 + 72, 544), fill=PINK)
    d.text((196, 524), "ownauth.tariqjandaly.com", font=font(28), fill=PINK)

    card.save(OUT / "og.png")
    print("wrote", OUT / "og.png")


if __name__ == "__main__":
    main()
