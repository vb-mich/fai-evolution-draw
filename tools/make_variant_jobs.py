#!/usr/bin/env python3
"""Build a gen_image batch that turns a style's base safe (on green) into the five per-game colour variants.
Usage: python tools/make_variant_jobs.py <style-folder> <out.json>
  e.g. python tools/make_variant_jobs.py A-velluto-oro tools/jobs-variants-A.json"""
import json, sys
style, out = sys.argv[1], sys.argv[2]
ref = f"references/style-explorations/{style}/safe-front-green.png"
colors = {2: "warm chocolate brown", 3: "fresh leaf green", 4: "bright sky blue", 5: "vivid tangerine orange", 6: "cherry red"}
common = ("Use the reference image as the exact model: the same cartoon 3D safe, same shape and proportions, same gold rim, "
          "wheel, dial, hinge strip and rivets, same strict frontal camera, same lighting, same materials, and the same pure "
          "bright green (#00FF00) flat background filling the whole frame with nothing else in it. No text, no logos. ")
jobs = []
for n, col in colors.items():
    if n == 3:  # a green door cannot be keyed on green: use a magenta key for this one
        prompt = common.replace("same pure bright green (#00FF00) flat background", "a completely flat, uniform, pure bright magenta (#FF00FF) background instead of the green one,") + \
                 f"Change only one other thing: the flat door panel colour becomes {col}; the rim and all metal parts stay gold."
        size = "1024x1024"
    elif n < 6:
        prompt = common + f"Change only one thing: the flat door panel colour becomes {col}; the rim and all metal parts stay gold."
        size = "1024x1024"
    else:
        prompt = common + (f"Change: make it a wide double-door version of the same safe, about twice as wide as tall, with two door "
                           f"panels meeting at a vertical gold seam in the middle, each door with its own gold wheel, the dial only on the "
                           f"left door, hinge strips on both outer edges; the door panels are {col}; the rim and all metal parts stay gold.")
        size = "1536x1024"
    key = "magenta" if n == 3 else "green"
    jobs.append({"out": f"references/style-explorations/{style}/variants/safe{n}-{key}.png", "size": size, "quality": "high",
                 "ref": [ref], "prompt": prompt})
json.dump(jobs, open(out, "w"), indent=2)
print(out, len(jobs), "jobs")
