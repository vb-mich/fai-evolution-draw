#!/usr/bin/env python3
"""gen_image.py - OpenAI gpt-image generate/edit. Key from $OPENAI_API_KEY.
Usage:
  python3 gen_image.py --prompt "..." --out out.png [--size 1024x1024] [--quality medium]
      [--background auto|transparent|opaque] [--model gpt-image-2] [--n 1]
      [--ref a.png --ref b.png] [--mask m.png] [--style style.md]
  python3 gen_image.py --batch jobs.json [--skip-existing]
  jobs.json = [{"prompt":..., "out":..., "size":..., "quality":..., "background":..., "ref":[...], "mask":..., "n":...}]
"""
import argparse, base64, json, mimetypes, os, sys, time, uuid, urllib.request, urllib.error

BASE = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")

def multipart(fields, files):
    b = uuid.uuid4().hex
    out = []
    for k, v in fields.items():
        out += [f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()]
    for name, path in files:
        mt = mimetypes.guess_type(path)[0] or "application/octet-stream"
        out += [f"--{b}\r\nContent-Disposition: form-data; name=\"{name}\"; filename=\"{os.path.basename(path)}\"\r\nContent-Type: {mt}\r\n\r\n".encode(), open(path, "rb").read(), b"\r\n"]
    out.append(f"--{b}--\r\n".encode())
    return b"".join(out), f"multipart/form-data; boundary={b}"

def run(job, style):
    key = os.environ.get("OPENAI_API_KEY") or sys.exit("OPENAI_API_KEY not set")
    out = job.get("out") or f"generated/{int(time.time())}.png"
    ext = os.path.splitext(out)[1].lower()
    fmt = "jpeg" if ext in (".jpg", ".jpeg") else "webp" if ext == ".webp" else "png"
    fields = {"model": job.get("model", "gpt-image-2"), "prompt": style + job["prompt"],
              "n": int(job.get("n", 1)), "size": job.get("size", "1024x1024"),
              "quality": job.get("quality", "medium"), "background": job.get("background", "auto"),
              "output_format": fmt}
    refs = job.get("ref") or []
    refs = [refs] if isinstance(refs, str) else refs
    hdr = {"Authorization": f"Bearer {key}"}
    if refs:
        files = [("image[]", r) for r in refs] + ([("mask", job["mask"])] if job.get("mask") else [])
        body, ct = multipart(fields, files)
        url = f"{BASE}/images/edits"
    else:
        body, ct, url = json.dumps(fields).encode(), "application/json", f"{BASE}/images/generations"
    hdr["Content-Type"] = ct
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, hdr), timeout=300) as r:
                data = json.load(r)
            break
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:500]
            if e.code != 429 and e.code < 500 or attempt == 3:
                raise SystemExit(f"API {e.code}: {msg}")
        except urllib.error.URLError as e:
            if attempt == 3: raise SystemExit(f"network error: {e.reason}")
        except Exception as e:  # timeouts, dropped connections
            if attempt == 3: raise SystemExit(f"network error: {e}")
        time.sleep(5 * 3 ** attempt)
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    imgs = data.get("data", [])
    written = []
    for i, img in enumerate(imgs):
        p = out if len(imgs) == 1 else f"{os.path.splitext(out)[0]}_{i+1}{ext}"
        open(p, "wb").write(base64.b64decode(img["b64_json"]))
        written.append(p)
    print("wrote", ", ".join(written))

ap = argparse.ArgumentParser()
for a in ("--prompt", "--out", "--size", "--quality", "--background", "--model", "--mask", "--style", "--batch"):
    ap.add_argument(a)
ap.add_argument("--ref", action="append")
ap.add_argument("--n", type=int)
ap.add_argument("--skip-existing", action="store_true")
a = ap.parse_args()
style = (open(a.style).read().strip() + "\n\n") if a.style else ""
jobs = json.load(open(a.batch)) if a.batch else [{k: v for k, v in vars(a).items() if v is not None and k in ("prompt", "out", "size", "quality", "background", "model", "mask", "ref", "n")}]
for j in jobs:
    if a.skip_existing and j.get("out") and os.path.exists(j["out"]):
        print("skip", j["out"]); continue
    try:
        run(j, style)
    except SystemExit as e:
        if len(jobs) == 1: raise
        print("failed", j.get("out"), e, file=sys.stderr)
