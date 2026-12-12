"""Draws the Routinely icon set (sunrise logo). Usage: python scripts/make-icon.py assets/images"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

OUT = Path(sys.argv[1])
SS = 4
STOPS = [(0.0, (167, 139, 250)), (0.45, (124, 58, 237)), (1.0, (219, 39, 119))]  # violet-400 → violet-600 → pink-600
WHITE = (255, 255, 255, 255)


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def gradient(size):
    small = 256
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            t = (x * 0.55 + y) / (small * 1.55)
            for (t0, c0), (t1, c1) in zip(STOPS, STOPS[1:]):
                if t <= t1:
                    px[x, y] = lerp(c0, c1, (t - t0) / (t1 - t0))
                    break
    img = img.resize((size, size), Image.BICUBIC)
    glow = Image.new("L", (size, size), 0)
    ImageDraw.Draw(glow).ellipse([-size * 0.3, -size * 0.5, size * 0.75, size * 0.42], fill=85)
    img.paste((255, 255, 255), (0, 0), glow.filter(ImageFilter.GaussianBlur(size * 0.13)))
    return img


def glyph(size, scale, mono=False):
    """Sun rising over a horizon. `scale` is the glyph's width as a share of the canvas."""
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = big * scale / 0.65  # the drawing below is 0.65 units wide, centred on (0.5, 0.535)

    def P(x, y):
        return (big / 2 + (x - 0.5) * k, big / 2 + (y - 0.535) * k)

    def stroke(a, b, w, fill):
        w = w * k
        d.line([a, b], fill=fill, width=round(w))
        for x, y in (a, b):
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=fill)

    hy, r = 0.6, 0.17
    sun = Image.new("L", (big, big), 0)
    sd = ImageDraw.Draw(sun)
    (x0, y0), (x1, y1) = P(0.5 - r, hy - r), P(0.5 + r, hy + r)
    sd.ellipse([x0, y0, x1, y1], fill=255)
    sd.rectangle([0, P(0, hy - 0.012)[1], big, big], fill=0)
    img.paste(WHITE, (0, 0), sun)
    for i in range(-2, 3):
        a = math.radians(-90 + i * 32)
        stroke(P(0.5 + r * 1.38 * math.cos(a), hy + r * 1.38 * math.sin(a)),
               P(0.5 + r * 1.78 * math.cos(a), hy + r * 1.78 * math.sin(a)), 0.04, WHITE)
    stroke(P(0.2, hy + 0.06), P(0.8, hy + 0.06), 0.05, WHITE)
    stroke(P(0.32, hy + 0.15), P(0.68, hy + 0.15), 0.05, WHITE if mono else (255, 255, 255, 150))
    return img.resize((size, size), Image.LANCZOS)


def rounded(img, ratio=0.235):
    size = img.size[0]
    mask = Image.new("L", (size * SS, size * SS), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size * SS - 1, size * SS - 1], radius=size * SS * ratio, fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask.resize((size, size), Image.LANCZOS))
    return out


def with_shadow(base, g):
    shadow = Image.new("RGBA", g.size, (0, 0, 0, 0))
    shadow.paste((25, 10, 70, 110), (0, 0), g.split()[3])
    shadow = shadow.filter(ImageFilter.GaussianBlur(g.size[0] * 0.02))
    base.alpha_composite(shadow, (0, round(g.size[0] * 0.018)))
    base.alpha_composite(g)
    return base


S = 1024
bg = gradient(S)
bg.save(OUT / "android-icon-background.png")
fg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
with_shadow(fg, glyph(S, 0.5))
fg.save(OUT / "android-icon-foreground.png")
glyph(S, 0.5, mono=True).save(OUT / "android-icon-monochrome.png")

full = with_shadow(bg.convert("RGBA"), glyph(S, 0.65))
full.convert("RGB").save(OUT / "icon.png")
rounded(full.copy()).resize((48, 48), Image.LANCZOS).save(OUT / "favicon.png")
splash = Image.new("RGBA", (S, S), (0, 0, 0, 0))
splash.paste(rounded(full.copy()).resize((600, 600), Image.LANCZOS), (212, 212))
splash.save(OUT / "splash-icon.png")
