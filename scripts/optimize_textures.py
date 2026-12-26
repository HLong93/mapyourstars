#!/usr/bin/env python3
"""
MapYourStars V5 — WebP Texture Optimization Pipeline

Converts the 5 high-resolution source Earth textures in `public/textures/`
into 6 crisp, GPU-friendly WebP assets (total <= 650 KB, down from ~3,434 KB):

  - earth-night.webp          2048x1024 RGB  (q=80, method=4)
  - earth-clouds.webp         2048x1024 L    (alpha channel of earth-clouds.png, q=70, method=4)
  - earth-clouds-mobile.webp  1024x512  L    (alpha channel of earth-clouds.png, q=75, method=4)
  - earth-topology.webp       2048x1024 L    (q=75, method=4)
  - earth-water.webp          1600x800  L    (q=72, method=4)
  - earth-blue-marble.webp    2048x1024 RGB  (q=72, method=4)

Usage:
  python scripts/optimize_textures.py [--delete-sources]
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
import sys
from PIL import Image, ImageStat

TEXTURES_DIR = Path(__file__).resolve().parent.parent / "public" / "textures"
MAX_TOTAL_BYTES = 650 * 1024  # 650 KB budget


@dataclass(frozen=True)
class TextureSpec:
    source: str
    output: str
    size: tuple[int, int]
    mode: str  # "RGB" or "L"
    extract_alpha: bool
    quality: int
    method: int = 4


SPECS: tuple[TextureSpec, ...] = (
    TextureSpec(
        source="earth-night.jpg",
        output="earth-night.webp",
        size=(2048, 1024),
        mode="RGB",
        extract_alpha=False,
        quality=80,
        method=4,
    ),
    TextureSpec(
        source="earth-clouds.png",
        output="earth-clouds.webp",
        size=(2048, 1024),
        mode="L",
        extract_alpha=True,
        quality=70,
        method=4,
    ),
    TextureSpec(
        source="earth-clouds.png",
        output="earth-clouds-mobile.webp",
        size=(1024, 512),
        mode="L",
        extract_alpha=True,
        quality=75,
        method=4,
    ),
    TextureSpec(
        source="earth-topology.png",
        output="earth-topology.webp",
        size=(2048, 1024),
        mode="L",
        extract_alpha=False,
        quality=75,
        method=4,
    ),
    TextureSpec(
        source="earth-water.png",
        output="earth-water.webp",
        size=(1600, 800),
        mode="L",
        extract_alpha=False,
        quality=72,
        method=4,
    ),
    TextureSpec(
        source="earth-blue-marble.jpg",
        output="earth-blue-marble.webp",
        size=(2048, 1024),
        mode="RGB",
        extract_alpha=False,
        quality=72,
        method=4,
    ),
)

LEGACY_SOURCES: tuple[str, ...] = (
    "earth-blue-marble.jpg",
    "earth-night.jpg",
    "earth-clouds.png",
    "earth-topology.png",
    "earth-water.png",
)


def convert_texture(spec: TextureSpec) -> int:
    src_path = TEXTURES_DIR / spec.source
    dst_path = TEXTURES_DIR / spec.output

    if not src_path.exists():
        raise FileNotFoundError(f"Missing source texture: {src_path}")

    with Image.open(src_path) as img:
        if spec.extract_alpha:
            # earth-clouds.png is paletted with transparency where RGB is solid white
            # and cloud density lives strictly in the alpha channel.
            rgba = img.convert("RGBA")
            processed = rgba.getchannel("A")
        else:
            processed = img.convert(spec.mode)

        if processed.size != spec.size:
            processed = processed.resize(spec.size, Image.Resampling.LANCZOS)

        processed.save(
            dst_path,
            format="WEBP",
            quality=spec.quality,
            method=spec.method,
        )

    # Verify generated WebP opens cleanly, has expected dimensions, and non-zero variance/extrema
    with Image.open(dst_path) as check:
        check.load()
        if check.size != spec.size:
            raise ValueError(
                f"{spec.output}: expected size {spec.size}, got {check.size}"
            )
        verify_img = check.convert(spec.mode)
        extrema = verify_img.getextrema()
        stat = ImageStat.Stat(verify_img)
        max_stddev = max(stat.stddev)
        if spec.mode == "L":
            lo, hi = extrema
            if hi <= lo or max_stddev <= 0.0:
                raise ValueError(
                    f"{spec.output}: degenerate grayscale texture (extrema={extrema}, stddev={max_stddev:.3f})"
                )
        else:
            if all(hi <= lo for lo, hi in extrema) or max_stddev <= 0.0:
                raise ValueError(
                    f"{spec.output}: degenerate RGB texture (extrema={extrema}, stddev={max_stddev:.3f})"
                )

    size_bytes = dst_path.stat().st_size
    print(
        f"OK  {spec.output:<26} {spec.size[0]}x{spec.size[1]:<4} "
        f"{spec.mode:<3} q={spec.quality:<2} {size_bytes / 1024:6.1f} KB "
        f"({size_bytes:>7} B)  stddev={max_stddev:.1f}  extrema={extrema}"
    )
    return size_bytes


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize Earth textures to WebP.")
    parser.add_argument(
        "--delete-sources",
        action="store_true",
        help="Delete the 5 legacy .jpg/.png files after verifying all 6 WebP outputs.",
    )
    args = parser.parse_args()

    orig_total = sum(
        (TEXTURES_DIR / name).stat().st_size
        for name in LEGACY_SOURCES
        if (TEXTURES_DIR / name).exists()
    )

    total_webp = 0
    for spec in SPECS:
        total_webp += convert_texture(spec)

    print("-" * 78)
    print(
        f"TOTAL WebP: {total_webp / 1024:.1f} KB ({total_webp} bytes) "
        f"| Budget: {MAX_TOTAL_BYTES / 1024:.0f} KB"
    )
    if orig_total > 0:
        savings_pct = (1.0 - total_webp / orig_total) * 100.0
        print(
            f"ORIGINAL:   {orig_total / 1024:.1f} KB ({orig_total} bytes) "
            f"| Savings: -{savings_pct:.1f}%"
        )

    if total_webp > MAX_TOTAL_BYTES:
        print(
            f"ERROR: Total WebP size ({total_webp / 1024:.1f} KB) exceeds "
            f"{MAX_TOTAL_BYTES / 1024:.0f} KB budget!",
            file=sys.stderr,
        )
        return 1

    if args.delete_sources:
        for name in LEGACY_SOURCES:
            p = TEXTURES_DIR / name
            if p.exists():
                p.unlink()
                print(f"DELETED legacy texture: {name}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
