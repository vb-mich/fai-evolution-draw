#!/usr/bin/env python3
"""coins_tile.py - turn generated coin-stash images (transparent background) into seamless horizontal tiles.

  prep   raw.png shifted.png mask.png [--band 0.22]
         shifts the image by half its width (wrap-around) so the two outer edges meet in the middle, and writes a
         mask whose transparent band marks that seam for inpainting (OpenAI edits endpoint); the frame keeps its
         size, so empty side margins become a gap in the middle that the inpainting fills with coins
  finish inpainted.png out.webp [--quality 86]
         drops the empty rows under the pile so the coins rest on the doorway floor, saves the result as WebP and
         reports how well the left and right edges match
  preview out.jpg stash.webp ... [--sizes WxH,...] [--scale 1.0]
         renders each stash repeated across the given doorway sizes (height-fitted, bottom-anchored) for review
"""
import argparse, sys
from PIL import Image, ImageChops

def alpha_bbox(im, thr=24):
    a = im.getchannel('A').point(lambda v: 255 if v > thr else 0)
    return a.getbbox()

def prep(raw, shifted, mask, band):
    im = Image.open(raw).convert('RGBA')
    bb = alpha_bbox(im)
    if bb is None: sys.exit('empty image')
    w, h = im.size
    half = w // 2
    out = Image.new('RGBA', (w, h))
    out.paste(im.crop((half, 0, w, h)), (0, 0))
    out.paste(im.crop((0, 0, half, h)), (w - half, 0))
    out.save(shifted)
    m = Image.new('RGBA', (w, h), (0, 0, 0, 255))
    bw = int(w * band)
    m.paste((0, 0, 0, 0), (w // 2 - bw // 2, 0, w // 2 + bw // 2, h))
    m.save(mask)
    print(f'prep: {w}x{h}, side margins {bb[0]} / {w - bb[2]} px now meet in the middle, seam band {bw}px')

def finish(src, out, quality):
    im = Image.open(src).convert('RGBA')
    bb = alpha_bbox(im)
    if bb and bb[3] < im.height: im = im.crop((0, 0, im.width, bb[3]))
    im.save(out, 'WEBP', quality=quality, method=6)
    l = im.crop((0, 0, 1, im.height)); r = im.crop((im.width - 1, 0, im.width, im.height))
    diff = ImageChops.difference(l.convert('RGB'), r.convert('RGB'))
    la, ra = l.getchannel('A'), r.getchannel('A')
    cov = sum(1 for y in range(im.height) if la.getpixel((0, y)) > 24 or ra.getpixel((0, y)) > 24)
    mean = sum(diff.getpixel((0, y))[0] + diff.getpixel((0, y))[1] + diff.getpixel((0, y))[2] for y in range(im.height)) / (3 * im.height)
    print(f'finish: {out} {im.size}, edge rows with coins {cov}/{im.height}, mean edge colour difference {mean:.1f}/255')

def preview(out, stashes, sizes, scale):
    tiles = []
    for p in stashes:
        im = Image.open(p).convert('RGBA')
        for (W, H) in sizes:
            th = int(H * scale); tw = max(1, round(im.width * th / im.height))
            t = im.resize((tw, th), Image.LANCZOS)
            box = Image.new('RGBA', (W, H), (28, 16, 4, 255))
            x = (W - tw) // 2
            while x > 0: x -= tw
            while x < W:
                box.alpha_composite(t, (x, H - th)); x += tw
            tiles.append(box)
    cw = max(t.width for t in tiles); ch = sum(t.height for t in tiles) + 8 * len(tiles)
    sheet = Image.new('RGB', (cw, ch), (60, 60, 60)); y = 0
    for t in tiles: sheet.paste(t.convert('RGB'), (0, y)); y += t.height + 8
    sheet.save(out, quality=90); print('preview', out, sheet.size)

ap = argparse.ArgumentParser(); ap.add_argument('cmd'); ap.add_argument('args', nargs='*')
ap.add_argument('--band', type=float, default=0.22); ap.add_argument('--quality', type=int, default=86)
ap.add_argument('--sizes', default='274x108,770x108,254x259,460x256'); ap.add_argument('--scale', type=float, default=1.0)
a = ap.parse_args()
if a.cmd == 'prep': prep(a.args[0], a.args[1], a.args[2], a.band)
elif a.cmd == 'finish': finish(a.args[0], a.args[1], a.quality)
elif a.cmd == 'preview': preview(a.args[0], a.args[1:], [tuple(int(v) for v in s.split('x')) for s in a.sizes.split(',')], a.scale)
else: sys.exit(__doc__)
