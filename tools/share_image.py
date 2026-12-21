"""Draws static/img/share.png, the preview shown when the site is shared. Needs Pillow and fonttools.
Usage: python tools/share_image.py <commit-mono-latin-400-normal.woff from the @fontsource/commit-mono package>"""
import io, json, subprocess, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
root = Path(__file__).parent.parent
f = TTFont(sys.argv[1]); f.flavor = None
buf = io.BytesIO(); f.save(buf)
font = lambda size: ImageFont.truetype(io.BytesIO(buf.getvalue()), size)
bits = json.loads(subprocess.run(["node", "tools/share_image.mjs"], cwd=root, capture_output=True, text=True, check=True).stdout)
im = Image.new("RGB", (1200, 630), "#18191b"); d = ImageDraw.Draw(im)
d.text((72, 62), "Souhail Elfahi", font=font(60), fill="#eceae5")
d.text((72, 146), "Data science student in Lille", font=font(30), fill="#a5a39d")
for c, b in enumerate(bits):
    for j in range(9):
        on = b >> j & 1
        col = "#26272a" if not on else "#eceae5" if b == 15 else "#7db0ff" if j < 4 else "#f07b45"
        x, y = 72 + c * 12, 262 + j * 31 + (18 if j > 3 else 0)
        d.rectangle([x, y, x + 8, y + 25], fill=col)
im.save(root / "static/img/share.png", optimize=True)
