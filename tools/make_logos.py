#!/usr/bin/env python3
"""Build the single-colour Fai logo sets (red, navy) as SVG from the official Fai3/Fai4 vector parts:
white silhouette, letters, swirl, orange ring, digit. Digits 3 and 4 come from the official files; 2, 5 and 6 are
Fredoka 700 glyphs scaled to the official digit height. Also builds the round master mark for each colour.
Usage: python tools/make_logos.py   (writes game/assets/img/logos/{red,navy}/ and docs/logo-review.html)"""
import os, re
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
COLORS = {"red": "#E8401F", "navy": "#153D8A"}
NAVY, ORANGE, WHITE = "#153D8A", "#EF7D00", "#FFFFFF"
RING_C, DIGIT_H = (107.5, 37.0), 40.0   # ring centre and official digit height in the 145x74 box

def paths_of(file):
    s = open(file, encoding="utf-8").read()
    out = []
    for p in re.findall(r"<path[^>]*>", s):
        d = re.search(r'd="([^"]+)"', p).group(1)
        fill = (re.search(r'fill="([^"]+)"', p) or [None, None])[1]
        out.append((d, fill))
    return out

p3 = paths_of("references/legal-logos/fai3-logo-on-dark.svg")
p4 = paths_of("references/legal-logos/fai4-logo-on-dark.svg")
SIL, SWIRL, RING, D3 = p3[0][0], p3[1][0], p3[2][0], p3[3][0]
LETTERS = [p3[4][0], p3[5][0], p3[6][0]]
D4 = p4[6][0]

# Fredoka 700 glyphs for the digits
font = TTFont("game/assets/fonts/fredoka-700.woff2")
if "fvar" in font: font = instantiateVariableFont(font, {"wght": 700})
gs, cmap = font.getGlyphSet(), font.getBestCmap()

def glyph_path(ch, height=DIGIT_H, center=RING_C):
    g = gs[cmap[ord(ch)]]
    bp = BoundsPen(gs); g.draw(bp); x0, y0, x1, y1 = bp.bounds
    k = height / (y1 - y0)
    tx = center[0] - k * (x0 + x1) / 2
    ty = center[1] + k * (y0 + y1) / 2
    sp = SVGPathPen(gs)
    g.draw(TransformPen(sp, (k, 0, 0, -k, tx, ty)))
    return sp.getCommands()

DIGITS = {"2": glyph_path("2"), "3": D3, "4": D4, "5": glyph_path("5"), "6": glyph_path("6")}
FREDOKA = {ch: glyph_path(ch) for ch in "23456"}

def game_logo(n, color):
    letters = "".join(f'<path d="{d}"/>' for d in LETTERS)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 145 74" width="145" height="74">'
            f'<path d="{SIL}" fill="{WHITE}"/><g fill="{color}">{letters}</g>'
            f'<path d="{SWIRL}" fill="{NAVY}"/><path d="{RING}" fill="{ORANGE}"/>'
            f'<path d="{DIGITS[str(n)]}" fill="{NAVY}"/></svg>')

def master_logo(color):
    import math
    r = 41.5; cx = cy = 50
    a0, a1 = math.radians(-14), math.radians(286)   # gap at the top right, where the swirl sits
    sx, sy = cx + r * math.cos(a0), cy + r * math.sin(a0)
    ex, ey = cx + r * math.cos(a1), cy + r * math.sin(a1)
    # letters + swirl: official box x 4.4..73.9, y 6.8..73.9 -> scale into the disc
    k = 0.90; tx = 50 - k * (4.4 + 73.9) / 2; ty = 52.5 - k * (6.8 + 73.9) / 2
    letters = "".join(f'<path d="{d}"/>' for d in LETTERS)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">'
            f'<circle cx="50" cy="50" r="49" fill="{WHITE}"/>'
            f'<path d="M{sx:.2f} {sy:.2f}A{r} {r} 0 1 1 {ex:.2f} {ey:.2f}" fill="none" stroke="{ORANGE}" stroke-width="5.6" stroke-linecap="round"/>'
            f'<g transform="translate({tx:.3f} {ty:.3f}) scale({k})"><g fill="{color}">{letters}</g><path d="{SWIRL}" fill="{NAVY}"/></g></svg>')

for key, color in COLORS.items():
    d = f"game/assets/img/logos/{key}"; os.makedirs(d, exist_ok=True)
    for n in range(2, 7):
        open(f"{d}/fai{n}.svg", "w", encoding="utf-8").write(game_logo(n, color))
    open(f"{d}/master.svg", "w", encoding="utf-8").write(master_logo(color))
    print("wrote", d)

# review page: designer PNGs vs generated sets, on dark and light, plus digit comparison
rows = ""
for n in range(2, 7):
    rows += f'<div class="r"><img src="../game/assets/img/logos/fai{n}.png"><img src="../game/assets/img/logos/navy/fai{n}.svg"><img src="../game/assets/img/logos/red/fai{n}.svg"></div>'
cmp_ = "".join(f'<svg viewBox="70 0 75 74" width="150" height="148"><path d="{RING}" fill="{ORANGE}"/><path d="{FREDOKA[c]}" fill="{NAVY}"/></svg>' for c in "23456")
cmp2 = "".join(f'<svg viewBox="70 0 75 74" width="150" height="148"><path d="{RING}" fill="{ORANGE}"/><path d="{d}" fill="{NAVY}"/></svg>' for d in (D3, D4))
html = f"""<!doctype html><meta charset="utf-8"><title>logo review</title>
<style>body{{margin:0;font:14px system-ui;color:#fff}} .bg{{padding:24px;display:flex;flex-direction:column;gap:14px}} .dark{{background:#5a1a08}} .light{{background:#f3e6d2;color:#222}}
.r{{display:flex;gap:40px;align-items:center}} .r img{{height:90px;width:auto}} h3{{margin:0}} .m img{{height:150px}}</style>
<div class="bg dark"><h3>designer PNG · navy · red (on dark)</h3>{rows}<div class="r m"><img src="../game/assets/img/logos/navy/master.svg"><img src="../game/assets/img/logos/red/master.svg"></div></div>
<div class="bg light"><h3>on light</h3>{rows}<div class="r m"><img src="../game/assets/img/logos/navy/master.svg"><img src="../game/assets/img/logos/red/master.svg"></div>
<h3>digits: Fredoka 2 3 4 5 6 · official 3 4</h3><div class="r">{cmp_}</div><div class="r">{cmp2}</div></div>"""
open("docs/logo-review.html", "w", encoding="utf-8").write(html)
print("review: docs/logo-review.html")
