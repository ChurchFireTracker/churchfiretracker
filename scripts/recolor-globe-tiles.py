#!/usr/bin/env python3
"""Recolor Natural Earth II tiles into a dark brand globe and rebuild the poster."""

from __future__ import annotations

import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public" / "cesium" / "Assets" / "Textures" / "NaturalEarthII"
DEST = ROOT / "public" / "globe" / "dark-earth"
GLOBE = ROOT / "public" / "globe"

OCEAN = (8, 10, 14)
LAND_DARK = (42, 46, 54)
LAND_LIGHT = (138, 144, 154)


def recolor_pixel(r: int, g: int, b: int) -> tuple[int, int, int]:
    if b > r + 6 and b >= g:
        depth = max(0, min(18, (b - max(r, g)) // 4))
        return (OCEAN[0] + depth // 3, OCEAN[1] + depth // 3, OCEAN[2] + depth // 2)
    lum = 0.30 * r + 0.52 * g + 0.18 * b
    t = max(0.0, min(1.0, (lum - 40) / 170))
    return tuple(int(LAND_DARK[i] + (LAND_LIGHT[i] - LAND_DARK[i]) * t) for i in range(3))


def recolor_image(image: Image.Image) -> Image.Image:
    source = image.convert("RGB")
    pixels = [recolor_pixel(r, g, b) for r, g, b in source.get_flattened_data()]
    out = Image.new("RGB", source.size)
    out.putdata(pixels)
    return out


def write_tiles() -> None:
    if not SOURCE.exists():
        raise SystemExit("Natural Earth II tiles are missing. Run copy-cesium first.")
    if DEST.exists():
        shutil.rmtree(DEST)
    DEST.mkdir(parents=True)
    shutil.copy(SOURCE / "tilemapresource.xml", DEST / "tilemapresource.xml")
    count = 0
    for path in SOURCE.rglob("*.jpg"):
        target = DEST / path.relative_to(SOURCE)
        target.parent.mkdir(parents=True, exist_ok=True)
        recolor_image(Image.open(path)).save(target, quality=82, optimize=True)
        count += 1
    print(f"Wrote {count} dark globe tiles")


def stitch() -> Image.Image:
    mosaic = Image.new("RGB", (8 * 256, 4 * 256))
    root = DEST / "2"
    for x in range(8):
        for y in range(4):
            tile = Image.open(root / str(x) / f"{y}.jpg").convert("RGB")
            mosaic.paste(tile, (x * 256, (3 - y) * 256))
    return mosaic


def sample(mosaic: Image.Image, lon: float, lat: float) -> tuple[int, int, int]:
    width, height = mosaic.size
    x = int(((lon + 180) / 360) * (width - 1))
    y = int(((90 - lat) / 180) * (height - 1))
    return mosaic.getpixel((max(0, min(width - 1, x)), max(0, min(height - 1, y))))


def project(lon: float, lat: float, cx: float, cy: float, radius: float) -> tuple[float, float] | None:
    lon0, lat0 = math.radians(-20), math.radians(18)
    lon_r, lat_r = math.radians(lon), math.radians(lat)
    cos_c = math.sin(lat0) * math.sin(lat_r) + math.cos(lat0) * math.cos(lat_r) * math.cos(lon_r - lon0)
    if cos_c < 0:
        return None
    x = math.cos(lat_r) * math.sin(lon_r - lon0)
    y = math.cos(lat0) * math.sin(lat_r) - math.sin(lat0) * math.cos(lat_r) * math.cos(lon_r - lon0)
    return cx + x * radius, cy - y * radius


def write_poster() -> None:
    width, height = 1920, 1080
    cx, cy, radius = width / 2, height / 2 + 20, 620
    image = Image.new("RGBA", (width, height), (7, 8, 10, 255))
    glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow, "RGBA")
    for pad, alpha in ((70, 22), (36, 36), (14, 54)):
        glow_draw.ellipse(
            (cx - radius - pad, cy - radius - pad, cx + radius + pad, cy + radius + pad),
            fill=(227, 38, 43, alpha),
        )
    image = Image.alpha_composite(image, glow.filter(ImageFilter.GaussianBlur(16)))

    mosaic = stitch()
    globe = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    pixels = globe.load()
    lon0, lat0 = math.radians(-20), math.radians(18)
    for py in range(max(0, int(cy - radius)), min(height, int(cy + radius) + 1)):
        for px in range(max(0, int(cx - radius)), min(width, int(cx + radius) + 1)):
            nx = (px - cx) / radius
            ny = (cy - py) / radius
            rho = math.hypot(nx, ny)
            if rho > 1:
                continue
            c = math.asin(min(1.0, rho))
            if rho < 1e-6:
                lat = lat0
                lon = lon0
            else:
                lat = math.asin(math.cos(c) * math.sin(lat0) + (ny * math.sin(c) * math.cos(lat0) / rho))
                lon = lon0 + math.atan2(
                    nx * math.sin(c),
                    rho * math.cos(lat0) * math.cos(c) - ny * math.sin(lat0) * math.sin(c),
                )
            color = sample(mosaic, math.degrees(lon), math.degrees(lat))
            limb = 0.62 + 0.38 * math.cos(math.asin(min(1.0, rho)))
            pixels[px, py] = (int(color[0] * limb), int(color[1] * limb), int(color[2] * limb), 255)
    image = Image.alpha_composite(image, globe)

    lines = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(lines, "RGBA")
    for lon in range(-180, 180, 30):
        points = []
        for lat in range(-80, 81, 4):
            point = project(lon, lat, cx, cy, radius)
            if point:
                points.append(point)
            elif len(points) > 1:
                draw.line(points, fill=(183, 189, 199, 38), width=1)
                points = []
        if len(points) > 1:
            draw.line(points, fill=(183, 189, 199, 38), width=1)
    for lat in range(-60, 61, 30):
        points = []
        for lon in range(-180, 181, 4):
            point = project(lon, lat, cx, cy, radius)
            if point:
                points.append(point)
            elif len(points) > 1:
                draw.line(points, fill=(183, 189, 199, 38), width=1)
                points = []
        if len(points) > 1:
            draw.line(points, fill=(183, 189, 199, 38), width=1)
    image = Image.alpha_composite(image, lines).convert("RGB")

    GLOBE.mkdir(parents=True, exist_ok=True)
    png = GLOBE / "poster.png"
    image.save(png, "PNG")
    subprocess.check_call(
        ["ffmpeg", "-y", "-i", str(png), "-c:v", "libwebp", "-quality", "72", str(GLOBE / "poster.webp")],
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
            "36",
            str(GLOBE / "poster.avif"),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    png.unlink()
    print("Wrote dark globe poster")


def main() -> None:
    write_tiles()
    write_poster()


if __name__ == "__main__":
    main()
