#!/usr/bin/env python3
"""Build transparent logo, icons, lockup, poster, and social templates from the master logo."""

from __future__ import annotations

import json
import math
import subprocess
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
MASTER = Path("/cursor/stores/bot/churchfiretracker/brand/logo-master.png")
BRAND = ROOT / "public" / "brand"
ICONS = ROOT / "public" / "icons"
GLOBE = ROOT / "public" / "globe"
SNAPSHOT = ROOT / "public" / "data" / "incidents.geojson"

NEAR_BLACK = 18
TYPE_COLORS = {
    "fire": (242, 106, 27, 255),
    "explosion": (227, 38, 43, 255),
    "vandalism": (86, 180, 233, 255),
    "break_in_theft": (61, 220, 151, 255),
}


def knock_out_background(src: Image.Image) -> Image.Image:
    image = src.convert("RGBA")
    width, height = image.size
    pixels = image.load()
    seen = [[False] * width for _ in range(height)]
    queue: deque[tuple[int, int]] = deque()

    def is_background(x: int, y: int) -> bool:
        r, g, b, _a = pixels[x, y]
        return r <= NEAR_BLACK and g <= NEAR_BLACK and b <= NEAR_BLACK

    for x in range(width):
        queue.append((x, 0))
        queue.append((x, height - 1))
    for y in range(height):
        queue.append((0, y))
        queue.append((width - 1, y))

    while queue:
        x, y = queue.popleft()
        if x < 0 or y < 0 or x >= width or y >= height or seen[y][x]:
            continue
        seen[y][x] = True
        if not is_background(x, y):
            continue
        pixels[x, y] = (0, 0, 0, 0)
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    # Soften the cut edge so the mark does not show a black halo.
    alpha = image.getchannel("A").filter(ImageFilter.GaussianBlur(0.6))
    image.putalpha(alpha)
    return image


def fit_mark(mark: Image.Image, size: int, pad_ratio: float = 0.08) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = int(size * (1 - pad_ratio * 2))
    fitted = mark.copy()
    fitted.thumbnail((inner, inner), Image.Resampling.LANCZOS)
    x = (size - fitted.width) // 2
    y = (size - fitted.height) // 2
    canvas.paste(fitted, (x, y), fitted)
    return canvas


def maskable(mark: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (7, 8, 10, 255))
    inner = int(size * 0.72)
    fitted = mark.copy()
    fitted.thumbnail((inner, inner), Image.Resampling.LANCZOS)
    x = (size - fitted.width) // 2
    y = (size - fitted.height) // 2
    canvas.paste(fitted, (x, y), fitted)
    return canvas


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/usr/share/fonts/truetype/macos/Inter-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def write_lockup(mark: Image.Image) -> None:
    height = 128
    icon = fit_mark(mark, height, 0.02)
    font = load_font(54)
    text = "ChurchFireTracker"
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    bbox = probe.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    width = height + 18 + text_w + 12
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    canvas.paste(icon, (0, 0), icon)
    draw = ImageDraw.Draw(canvas)
    draw.text((height + 16, 34), text, font=font, fill=(245, 246, 248, 255))
    canvas.save(BRAND / "lockup.png")

    light = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    light.paste(icon, (0, 0), icon)
    ImageDraw.Draw(light).text((height + 16, 34), text, font=font, fill=(18, 20, 26, 255))
    light.save(BRAND / "lockup-light.png")


def write_social(mark: Image.Image) -> None:
    canvas = Image.new("RGB", (1200, 630), (7, 8, 10))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((0, 0, 1200, 8), fill=(227, 38, 43))
    icon = fit_mark(mark, 280, 0.04)
    canvas.paste(icon, (72, 175), icon)
    title = load_font(64)
    body = load_font(28)
    draw.text((390, 210), "ChurchFireTracker", font=title, fill=(245, 246, 248))
    draw.text(
        (390, 300),
        "A source-backed record of churches",
        font=body,
        fill=(183, 189, 199),
    )
    draw.text(
        (390, 340),
        "damaged or destroyed since 2000.",
        font=body,
        fill=(183, 189, 199),
    )
    canvas.save(BRAND / "og-default.png", optimize=True)
    canvas.save(ROOT / "public" / "og-default.png", optimize=True)


def project(lon: float, lat: float, size: int) -> tuple[float, float] | None:
    lon0, lat0 = math.radians(-20), math.radians(18)
    lon, lat = math.radians(lon), math.radians(lat)
    cos_c = math.sin(lat0) * math.sin(lat) + math.cos(lat0) * math.cos(lat) * math.cos(lon - lon0)
    if cos_c < 0:
        return None
    x = math.cos(lat) * math.sin(lon - lon0)
    y = math.cos(lat0) * math.sin(lat) - math.sin(lat0) * math.cos(lat) * math.cos(lon - lon0)
    radius = size * 0.38
    return size / 2 + x * radius, size / 2 - y * radius


def stitch_natural_earth() -> Image.Image | None:
    root = ROOT / "public" / "cesium" / "Assets" / "Textures" / "NaturalEarthII" / "2"
    if not root.exists():
        return None
    # Geodetic TMS at zoom 2: 8 tiles across, 4 tiles down, origin at the south-west.
    mosaic = Image.new("RGB", (8 * 256, 4 * 256))
    for x in range(8):
        for y in range(4):
            tile_path = root / str(x) / f"{y}.jpg"
            if not tile_path.exists():
                return None
            tile = Image.open(tile_path).convert("RGB")
            mosaic.paste(tile, (x * 256, (3 - y) * 256))
    return mosaic


def sample_equirect(mosaic: Image.Image, lon: float, lat: float) -> tuple[int, int, int]:
    width, height = mosaic.size
    x = int(((lon + 180) / 360) * (width - 1))
    y = int(((90 - lat) / 180) * (height - 1))
    return mosaic.getpixel((max(0, min(width - 1, x)), max(0, min(height - 1, y))))


def write_poster() -> None:
    size = 1400
    image = Image.new("RGBA", (size, size), (7, 8, 10, 255))
    draw = ImageDraw.Draw(image, "RGBA")
    cx = cy = size / 2
    radius = size * 0.38
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow, "RGBA")
    for pad, alpha in ((78, 18), (48, 28), (22, 40)):
        glow_draw.ellipse(
            (cx - radius - pad, cy - radius - pad, cx + radius + pad, cy + radius + pad),
            fill=(227, 38, 43, alpha),
        )
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    image = Image.alpha_composite(image, glow)
    draw = ImageDraw.Draw(image, "RGBA")

    mosaic = stitch_natural_earth()
    globe = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pixels = globe.load()
    lon0, lat0 = math.radians(-20), math.radians(18)
    for py in range(int(cy - radius), int(cy + radius) + 1):
        for px in range(int(cx - radius), int(cx + radius) + 1):
            nx = (px - cx) / radius
            ny = (cy - py) / radius
            rho = math.hypot(nx, ny)
            if rho > 1:
                continue
            # Inverse orthographic projection.
            c = math.asin(min(1.0, rho))
            if rho < 1e-6:
                lat = lat0
                lon = lon0
            else:
                lat = math.asin(
                    math.cos(c) * math.sin(lat0) + (ny * math.sin(c) * math.cos(lat0) / rho)
                )
                lon = lon0 + math.atan2(
                    nx * math.sin(c),
                    rho * math.cos(lat0) * math.cos(c) - ny * math.sin(lat0) * math.sin(c),
                )
            if mosaic is None:
                shade = int(28 + 40 * (1 - rho))
                color = (shade, shade + 6, shade + 14)
            else:
                color = sample_equirect(mosaic, math.degrees(lon), math.degrees(lat))
                # Cool the imagery toward the brand graphite without losing continents.
                color = (
                    int(color[0] * 0.58),
                    int(color[1] * 0.60),
                    int(color[2] * 0.70),
                )
            limb = 0.55 + 0.45 * math.cos(math.asin(min(1.0, rho)))
            pixels[px, py] = (
                int(color[0] * limb),
                int(color[1] * limb),
                int(color[2] * limb),
                255,
            )
    image = Image.alpha_composite(image, globe)
    draw = ImageDraw.Draw(image, "RGBA")

    image = image.convert("RGB")
    png = GLOBE / "poster.png"
    GLOBE.mkdir(parents=True, exist_ok=True)
    image.save(png, "PNG")
    subprocess.check_call(
        ["ffmpeg", "-y", "-i", str(png), "-c:v", "libwebp", "-quality", "74", str(GLOBE / "poster.webp")],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(png),
            "-c:v",
            "libaom-av1",
            "-still-picture",
            "1",
            "-crf",
            "34",
            str(GLOBE / "poster.avif"),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    png.unlink()


def main() -> None:
    if not MASTER.exists():
        raise SystemExit(f"Missing master logo at {MASTER}")
    BRAND.mkdir(parents=True, exist_ok=True)
    ICONS.mkdir(parents=True, exist_ok=True)

    master = Image.open(MASTER)
    mark = knock_out_background(master)
    mark.save(BRAND / "logo.png")

    fit_mark(mark, 32, 0.04).save(ICONS / "favicon-32.png")
    fit_mark(mark, 48, 0.04).save(ICONS / "favicon-48.png")
    fit_mark(mark, 180, 0.06).save(ICONS / "apple-touch-icon.png")
    maskable(mark, 192).save(ICONS / "icon-192.png")
    maskable(mark, 512).save(ICONS / "icon-512.png")
    fit_mark(mark, 192, 0.08).save(ICONS / "icon-192-any.png")
    fit_mark(mark, 512, 0.08).save(ICONS / "icon-512-any.png")

    ico = fit_mark(mark, 48, 0.04)
    ico.save(ROOT / "public" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

    write_lockup(mark)
    write_social(mark)
    write_poster()
    print("Wrote brand assets, icons, lockup, social card, and globe poster")


if __name__ == "__main__":
    main()
