"""Turn the cut-out portrait into a flat, layered vector illustration (SVG).

The photo is smoothed and split into regions (skin, shirt, hair and blazer, facial
features), each with a few flat tones, like a screen print. Every tone is traced into
smooth paths and filled with a CSS variable, so the site can recolour the illustration
(palettes) and move the layers (parallax).

Usage: python3 vectorize_portrait.py SRC.png OUT.svg
"""
import sys

import cv2
import numpy as np

STYLE = (":where(.vp){--skin:#C98B62;--skin-hi:#E6B38E;--skin-sh:#9A5E3E;--shirt:#fff;--shirt-sh:#DDE3EE;"
         "--suit:#1A2142;--suit-hi:#2E3A6B;--hair:#141C3A;--feat:#2A1A1E}"
         ".vp-base{fill:var(--suit)}.vp-skin{fill:var(--skin)}.vp-skin-hi{fill:var(--skin-hi)}.vp-skin-sh{fill:var(--skin-sh)}"
         ".vp-shirt{fill:var(--shirt)}.vp-shirt-sh{fill:var(--shirt-sh)}.vp-suit{fill:var(--suit)}.vp-suit-hi{fill:var(--suit-hi)}"
         ".vp-hair{fill:var(--hair)}.vp-feat{fill:var(--feat)}")
SCALE = 0.75          # work at 3/4 size: smoother shapes, smaller file
MIN_AREA = 40         # drop specks smaller than this (px at working size)


def chaikin(pts, rounds=2):
    for _ in range(rounds):
        q = 0.75 * pts + 0.25 * np.roll(pts, -1, axis=0)
        r = 0.25 * pts + 0.75 * np.roll(pts, -1, axis=0)
        pts = np.empty((len(pts) * 2, 2))
        pts[0::2], pts[1::2] = q, r
    return pts


def trace(mask, eps=0.9, min_area=MIN_AREA):
    cnts, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in cnts:
        if abs(cv2.contourArea(c)) < min_area:
            continue
        c = cv2.approxPolyDP(c, eps, True).reshape(-1, 2).astype(float)
        if len(c) < 3:
            continue
        c = chaikin(c, 2) / SCALE
        parts.append("M" + " ".join(f"{x:.1f} {y:.1f}" for x, y in c) + "Z")
    return "".join(parts)


def clean(m, k=3, med=5):
    kern = np.ones((k, k), np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, kern)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kern)
    return cv2.medianBlur(m, med) if med else m


def main(src, dst):
    im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    h0, w0 = im.shape[:2]
    im = cv2.resize(im, (int(w0 * SCALE), int(h0 * SCALE)), interpolation=cv2.INTER_AREA)
    H, W = im.shape[:2]
    bgr, alpha = im[:, :, :3], im[:, :, 3]
    sil = clean((alpha > 128).astype(np.uint8) * 255, 5, 0)

    flat = bgr.copy()
    for _ in range(3):
        flat = cv2.bilateralFilter(flat, 9, 35, 9)
    flat = cv2.edgePreservingFilter(flat, flags=1, sigma_s=30, sigma_r=0.3)
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV).astype(np.float32)
    S, V = hsv[:, :, 1] / 255, hsv[:, :, 2] / 255
    yy = np.repeat(np.arange(H)[:, None], W, axis=1) / H
    on = sil > 0

    dark = on & (V < 0.30)
    shirt = on & ~dark & (S < 0.16) & (V > 0.62) & (yy > 0.52)
    skin = on & ~dark & ~shirt

    # face box: where the skin is, above the collar
    ys, xs = np.where(skin & (yy < 0.62))
    fy0, fy1, fx0, fx1 = ys.min(), ys.max(), xs.min(), xs.max()
    face = np.zeros_like(sil, bool)
    face[fy0:fy1, fx0:fx1] = True

    sv = V[skin]
    q1, q2 = np.quantile(sv, [0.30, 0.72])
    skin_sh = skin & (V < q1)
    skin_hi = skin & (V > q2)
    dv = V[dark & ~face]
    dark_hi = dark & ~face & (V > np.quantile(dv, 0.70)) & (yy > 0.5)
    shirt_sh = shirt & (V < np.quantile(V[shirt], 0.35))
    # facial features: the darkest bits inside the face, kept finer
    # hair: the big dark shape on top; features: the other dark bits inside the face
    top_dark = (dark & (yy < 0.55)).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(top_dark, 8)
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA])) if n > 1 else 0
    hair = lab == big
    feat = face & on & (V < 0.36) & ~hair

    u8 = lambda m: m.astype(np.uint8) * 255
    layers = [
        ("base", trace(sil, 1.2)),                                   # whole silhouette, suit colour
        ("skin", trace(cv2.dilate(u8(skin | feat), np.ones((5, 5), np.uint8)) & sil & ~cv2.dilate(u8(shirt), np.ones((7, 7), np.uint8)), 1.0)),
        ("skin-hi", trace(clean(u8(skin_hi)), 1.0)),
        ("skin-sh", trace(clean(u8(skin_sh)), 1.0)),
        ("shirt", trace(clean(u8(shirt), 3, 7), 1.0)),
        ("shirt-sh", trace(clean(u8(shirt_sh), 3, 7), 1.0)),
        ("suit", trace(clean(u8(dark & (yy > 0.5) & ~face), 3, 7), 1.0)),
        ("suit-hi", trace(clean(u8(dark_hi), 3, 7), 1.0)),
        ("hair", trace(cv2.dilate(clean(u8(hair), 3, 5), np.ones((7, 7), np.uint8)) & sil & ~u8(skin & ~cv2.dilate(u8(hair), np.ones((7, 7), np.uint8)).astype(bool)), 0.9)),
        ("feat", trace(clean(u8(feat), 2, 3), 0.6, 12)),
    ]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w0}" height="{h0}" viewBox="0 0 {w0} {h0}" class="vp" role="img" aria-label="Illustration of Raihan Ahmed">',
           "<style>" + STYLE + "</style>"]
    for name, d in layers:
        out.append(f'<path class="vp-{name}" fill-rule="evenodd" d="{d}"/>')
    out.append("</svg>")
    open(dst, "w").write("\n".join(out))
    print("wrote", dst, sum(len(d) for _, d in layers) // 1024, "KB of paths")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
