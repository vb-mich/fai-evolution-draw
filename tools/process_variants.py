#!/usr/bin/env python3
"""Key out a style's generated safe variants into the game asset folder and build a review sheet.
Usage: python tools/process_variants.py <style-folder> <set-key>
  e.g. python tools/process_variants.py B-candy-clay B"""
import os, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keyout import keyout

style, key = sys.argv[1], sys.argv[2]
os.makedirs(f"game/assets/img/safes-{key}", exist_ok=True)
tiles = []
for n in range(2, 7):
    found = None
    for kc in ("magenta", "green"):
        p = f"references/style-explorations/{style}/variants/safe{n}-{kc}.png"
        if os.path.exists(p): found = (p, kc); break
    if not found:
        print("missing variant", n); continue
    dst = f"game/assets/img/safes-{key}/safe{n}.png"
    keyout(found[0], dst, key=found[1])
    im = Image.open(dst).convert("RGBA"); im.thumbnail((420, 420))
    chk = Image.new("RGBA", (440, 440), (110, 110, 110, 255)); d = ImageDraw.Draw(chk)
    for y in range(0, 440, 20):
        for x in range(0, 440, 20):
            if (x // 20 + y // 20) % 2 == 0: d.rectangle([x, y, x + 19, y + 19], fill=(150, 150, 150, 255))
    chk.alpha_composite(im, ((440 - im.width) // 2, (440 - im.height) // 2)); tiles.append(chk)
if tiles:
    sheet = Image.new("RGBA", (440 * len(tiles), 440))
    for i, t in enumerate(tiles): sheet.paste(t, (i * 440, 0))
    sheet.convert("RGB").save(f"references/_extracted/variants-{key}.png"); print("sheet", sheet.size)
