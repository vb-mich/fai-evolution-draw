#!/usr/bin/env python3
"""Chroma-key a flat key-colour background to transparency, with soft edges and despill.
Usage: python tools/keyout.py in.png out.png [--key green|magenta] [--notrim]"""
import sys
from PIL import Image
import numpy as np

def keyout(src, dst, key="green", trim=True, pad=24):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if key == "green":
        k = g - np.maximum(r, b)                    # how much green exceeds the others
        core = (g > 200) & (r < 90) & (b < 90)
    else:  # magenta
        k = np.minimum(r, b) - g
        core = (r > 200) & (b > 200) & (g < 90)
    alpha = np.clip((110.0 - k) / 70.0, 0.0, 1.0)   # soft band 40..110
    alpha[core] = 0.0
    spill = np.clip(k, 0, None)
    if key == "green":
        g2 = np.where(spill > 0, np.maximum(r, b) + spill * 0.15, g); r2, b2 = r, b
    else:
        lim = g + spill * 0.15
        r2 = np.where(spill > 0, np.minimum(r, lim + (r - np.minimum(r, b))), r)
        b2 = np.where(spill > 0, np.minimum(b, lim + (b - np.minimum(r, b))), b)
        g2 = g
    out = np.stack([r2, g2, b2, alpha * 255.0], axis=-1).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(out, "RGBA")
    if trim:
        bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        if bbox:
            x0, y0, x1, y1 = bbox
            img = img.crop((max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad)))
    img.save(dst, optimize=True)
    print(dst, img.size)

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    key = "magenta" if "--key" in sys.argv and sys.argv[sys.argv.index("--key") + 1] == "magenta" else "green"
    keyout(args[0], args[1], key=key, trim="--notrim" not in sys.argv)
