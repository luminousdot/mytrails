"""Contact sheet of out/sheet-light/*.png, 4 per row, on a mid grey (dev only)."""
import pathlib, sys
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
files = sorted((ROOT / "tools/exercise-loops/out/sheet-light").glob("*.png"))
S = 240
cols = 4
sheet = Image.new("RGBA", (S * cols, S * ((len(files) + cols - 1) // cols)), (236, 233, 226, 255))
for i, f in enumerate(files):
    im = Image.open(f).convert("RGBA").resize((S, S))
    sheet.alpha_composite(im, ((i % cols) * S, (i // cols) * S))
sheet.save(sys.argv[1])
