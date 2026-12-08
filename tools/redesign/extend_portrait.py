"""Widen the cut-out portrait so the blazer's shoulders continue past the photo's edges.

The photo is cropped through both shoulders. This adds a rounded shoulder on each side,
textured with the blazer's own pixels from next to the edge, so the dot portrait shows
the full blazer. Usage: python3 extend_portrait.py SRC DST [PAD]
"""
import math
import random
import sys

from PIL import Image, ImageFilter


def top_of(alpha, x, h):
    for y in range(h):
        if alpha.getpixel((x, y)) > 128:
            return y
    return h


def main(src, dst, pad=200):
    random.seed(7)
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    out = Image.new("RGBA", (w + 2 * pad, h), (0, 0, 0, 0))
    out.paste(im, (pad, 0))
    a = im.getchannel("A")
    px = im.load()
    op = out.load()

    for side in (-1, 1):
        edge = 0 if side < 0 else w - 1
        ye = top_of(a, edge, h)
        # slope of the shoulder just inside the edge, to continue it smoothly
        yin = top_of(a, edge - side * 40, h)
        slope = max(0.35, min(1.2, (ye - yin) / 40))
        rx = 290.0
        ry = rx * 1.55
        u0 = slope / math.sqrt((ry / rx) ** 2 + slope ** 2)   # where the ellipse has this slope
        cy = ye + ry * math.sqrt(1 - u0 * u0)
        band = [edge - side * k for k in range(4, 70)]         # blazer pixels to borrow texture from
        for d in range(1, pad + 1):
            u = u0 + d / rx
            if u >= 1:
                break
            ytop = cy - ry * math.sqrt(1 - u * u)
            x = pad + edge + side * d
            shade = 1 - 0.28 * (d / pad) ** 1.4                 # the far side of the arm falls into shadow
            for y in range(max(0, int(ytop) - 1), h):
                cover = min(1.0, max(0.0, y + 1 - ytop))        # soft top edge
                yy = min(h - 1, max(int(ytop) + 6, y))
                sx = random.choice(band)
                sy = min(h - 1, max(0, yy + random.randint(-3, 3)))
                r, g, b, al = px[sx, sy]
                if al < 200:
                    r, g, b = 18, 22, 38
                op[x, y] = (int(r * shade), int(g * shade), int(b * shade), int(255 * cover))
    # blend the seam a touch so no hard line shows
    seam = out.filter(ImageFilter.GaussianBlur(1.2))
    sp = seam.load()
    for side_x in (pad, pad + w - 1):
        for x in range(side_x - 3, side_x + 4):
            for y in range(h):
                if op[x, y][3] > 0:
                    op[x, y] = sp[x, y]
    out.save(dst, optimize=True)
    print("wrote", dst, out.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 200)
