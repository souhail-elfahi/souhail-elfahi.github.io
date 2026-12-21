"""Draws the LinkedIn images and the previews shown when a page of the site is shared.
They follow the project miniatures of the LinkedIn profile: same grid, fonts, colours and layout.
Usage: python tools/cards.py <folder of the original miniatures> <output folder for the LinkedIn files>
Needs Pillow, Node, and the Windows fonts Georgia, Consolas and Segoe UI."""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).parent.parent
kit, out = Path(sys.argv[1]), Path(sys.argv[2])
img = root / "static/img"
BG, DOT, SIG, NOI, INK, OFF = "#081825", "#1c4249", "#6be6da", "#ffad68", "#fdf6e3", "#122c3a"
S = 3  # drawn three times larger, then reduced, for smooth edges
bits = json.loads(subprocess.run(["node", "tools/share_image.mjs"], cwd=root, capture_output=True, text=True, check=True).stdout)
font = lambda name, size: ImageFont.truetype(f"C:/Windows/Fonts/{name}.ttf", round(size * S))


def canvas(w, h):
    im = Image.new("RGB", (w * S, h * S), BG)
    d = ImageDraw.Draw(im)
    for x in range(22, w, 36):
        for y in range(22, h, 36):
            d.ellipse([(x - 1.6) * S, (y - 1.6) * S, (x + 1.6) * S, (y + 1.6) * S], fill=DOT)
    return im, d


def text(d, x, base, s, name, size, fill):
    d.text((x * S, base * S), s, font=font(name, size), fill=fill, anchor="ls")


def grid(d, x0, y0, cols, w, pitch, h, row, gap):
    """The home page figure: one column per simulated dataset, a filled cell is a variable LASSO kept."""
    d.rectangle([(x0 - 6) * S, (y0 - 6) * S, (x0 + cols * pitch) * S, (y0 + 9 * row + gap) * S], fill=BG)
    for c in range(cols):
        b = bits[c]
        for j in range(9):
            on = b >> j & 1
            col = OFF if not on else INK if b == 15 else SIG if j < 4 else NOI
            x, y = x0 + c * pitch, y0 + j * row + (gap if j > 3 else 0)
            d.rectangle([x * S, y * S, (x + w) * S - 1, (y + h) * S - 1], fill=col)


def card(path, tag, title, sub, motif=None):
    im, d = canvas(1200, 630)
    if motif is None:
        grid(d, 672, 86, 27, 13, 20, 38, 48, 26)
    x = 88
    for i, t in enumerate(tag):
        text(d, x, 111, t, "consola", 31.4, SIG)
        x += len(t) * 17.27 + 72
        if i < len(tag) - 1:
            text(d, x, 111, "/", "consola", 31.4, SIG)
            x += 17.27 + 72
    for i, line in enumerate(title):
        text(d, 85, 248 + 100 * i, line, "georgia", 86, INK)
    d.rectangle([88 * S, 439 * S, 151 * S, 443 * S], fill=NOI)
    text(d, 88, 512, sub, "segoeuisl", 40, INK)
    im = im.resize((1200, 630), Image.LANCZOS)
    if motif:
        src, left = motif
        im.paste(Image.open(kit / src).convert("RGB").crop((left, 0, 1200, 630)), (left, 0))
    im.save(path, optimize=True)


def banner(path):
    im, d = canvas(1584, 396)
    grid(d, 1244, 48, 18, 13, 20, 26, 32, 18)
    text(d, 572, 92, "DATA SCIENCE  /  ECONOMETRICS", "consola", 34, SIG)
    text(d, 568, 196, "Signal", "georgia", 94, INK)
    text(d, 852, 196, "&", "georgiai", 86, NOI)
    text(d, 944, 196, "Noise", "georgiai", 94, INK)
    d.rectangle([572 * S, 240 * S, 636 * S, 244 * S], fill=NOI)
    text(d, 572, 310, "souhail-elfahi.github.io", "segoeuisl", 46, INK)
    im.resize((1584, 396), Image.LANCZOS).save(path, optimize=True)


card(out / "miniature-portfolio.png", ["PORTFOLIO", "DÉMOS"], ["Testez mes", "projets"], "Trois projets, code ouvert")
banner(out / "banniere.png")
card(img / "share.png", ["PORTFOLIO", "LIVE DEMOS"], ["Try my", "projects"], "Three projects, open code")
card(img / "share-fremtpl2-insurance.png", ["SQL", "GLM"], ["167 or 228", "a year?"], "678,013 car policies", ("projet-0.png", 600))
card(img / "share-stagehunt.png", ["PYTHON", "API"], ["StageHunt", "in Python"], "Automated job watch", ("projet-3.png", 640))
card(img / "share-lasso-ridge.png", ["R", "ECONOMETRICS"], ["Ridge or", "LASSO?"], "5,600 simulations", ("projet-4.png", 660))
