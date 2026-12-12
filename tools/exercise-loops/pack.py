"""Pack rendered frames into looping animated WebPs + a still (dev only).

tools/exercise-loops/out/<loop>-<theme>/NNN.png
  -> public/exercises/<loop>-<theme>.webp   (animated, loops forever)
  -> public/exercises/<loop>-<theme>-still.webp  (frame `--still`, for reduced motion)

Run from the repo root:  python3 tools/exercise-loops/pack.py stepdown --still 70
"""

import argparse
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
FPS = 24
STEP = 2  # keep every 2nd frame: 12 fps is smooth enough for slow lifts, half the size
OUT = 256  # px; shown at 128 css px (2x)

ap = argparse.ArgumentParser()
ap.add_argument("loop")
ap.add_argument("--still", type=int, default=0, help="frame index for the reduced-motion still")
args = ap.parse_args()

dest = ROOT / "public" / "exercises"
dest.mkdir(parents=True, exist_ok=True)
for theme in ("light", "dark"):
    files = sorted((ROOT / "tools" / "exercise-loops" / "out" / f"{args.loop}-{theme}").glob("*.png"))
    frames = [Image.open(f).convert("RGBA") for f in files]
    # Crop every frame to the union of their visible pixels (plus a margin), so no space is wasted.
    box = frames[0].getbbox()
    for f in frames[1:]:
        b = f.getbbox()
        box = (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    w, h = frames[0].size
    side = min(w, h, max(box[2] - box[0], box[3] - box[1]) + 8)
    cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
    left, top = max(0, min(w - side, cx - side // 2)), max(0, min(h - side, cy - side // 2))
    crop = (left, top, left + side, top + side)
    frames = [f.crop(crop).resize((OUT, OUT), Image.LANCZOS) for f in frames]
    out = dest / f"{args.loop}-{theme}.webp"
    still = frames[args.still]
    frames = frames[::STEP]
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=round(1000 / FPS * STEP), loop=0, quality=70, method=4)
    still.save(dest / f"{args.loop}-{theme}-still.webp", quality=85, method=6)
    print(out.relative_to(ROOT), f"{out.stat().st_size // 1024} KB")
