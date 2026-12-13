#!/usr/bin/env python3
"""Bake the keycap-koi swim loop into a compact inline TS data module.

Source: 64 portrait frames (1080x1350) of the ascii-magic Keycap ASCII koi
video, extracted at 4fps (see niche-tasks/023-ascii-bloom-grids). We isolate
the single main koi per frame (largest connected lit-keycap component),
rotate the pond 90 degrees into landscape, and resample onto a coarse keycap
grid with uniform scale (no squash). Output is a base64-packed sparse cell
list per frame: each cell is 18 bits = col(6) row(5) lum(5) tone(2), exactly
3 base64 chars. Re-run: python3 scripts/bake-koi.py
"""
import subprocess, glob, os, sys
from collections import deque

FRAMES_DIR = "/home/liz/dev/niche-tasks/023-ascii-bloom-grids/assets/frames"
OUT_TS = os.path.join(os.path.dirname(__file__), "..", "src", "generated", "koiFrames.ts")

SRC_W, SRC_H = 1080, 1350
COL_PITCH, ROW_PITCH = 15.0, 21.75
SRC_COLS, SRC_ROWS = 72, 62

# Target landscape pond grid. Cells render at ~11x16px (same tall aspect as source keycaps).
GRID_W, GRID_H = 56, 20
SCALE = 0.35  # uniform: 810px max fish length -> 283px < 320px pond height, no clipping

def isolate_main_koi(data):
    cells = {}
    for r in range(SRC_ROWS):
        cy = int((r + 0.5) * ROW_PITCH)
        if cy >= SRC_H: continue
        for c in range(SRC_COLS):
            cx = int((c + 0.5) * COL_PITCH)
            if cx >= SRC_W: continue
            mr = mg = mb = mx = 0; n = 0
            for dy in range(-4, 5):
                for dx in range(-3, 4):
                    off = ((cy + dy) * SRC_W + (cx + dx)) * 3
                    R, G, B = data[off], data[off+1], data[off+2]
                    mr += R; mg += G; mb += B; n += 1
                    mx = max(mx, R, G, B)
            mr //= n; mg //= n; mb //= n
            if mx > 68 and (mr + mg + mb) > 90:
                cells[(c, r)] = True
    visited = set(); comps = []
    for k in cells:
        if k in visited: continue
        q = deque([k]); visited.add(k); comp = []
        while q:
            cc, rr = q.popleft(); comp.append((cc, rr))
            for dc in (-1, 0, 1):
                for dr in (-1, 0, 1):
                    nb = (cc + dc, rr + dr)
                    if nb in cells and nb not in visited:
                        visited.add(nb); q.append(nb)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    main = set(comps[0]) if comps else set()
    # Reattach detached tail-fin fragments near the body, but never the stray
    # second fish that enters at the right edge in early frames.
    for comp in comps[1:]:
        if len(comp) < 4: continue
        if min(abs(c - mc) + abs(r - mr) for c, r in comp for mc, mr in main) <= 4:
            main.update(comp)
    return main

def tone_of(mr, mg, mb):
    if mb > 130 and mr > 135: return 3  # pearl/white highlight
    if mg > 120: return 2               # golden amber
    if mr > 135: return 1               # bright vermilion coral
    return 0                            # deep ember

def main():
    files = sorted(f for f in glob.glob(os.path.join(FRAMES_DIR, "f*.webp"))
                   if os.path.basename(f)[1].isdigit())
    if not files:
        sys.exit("no frames found")
    pw, ph = GRID_W * 11.0, GRID_H * 16.0
    # Rotated (90 deg CCW) union bounds across the loop, measured previously:
    rx_mid, ry_mid = (87 + 1174) / 2.0, (15 + 825) / 2.0
    b64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    frame_strs = []
    counts = []
    tone_rgb_sum = [[0,0,0,0] for _ in range(4)]
    for f in files:
        data = subprocess.check_output(["ffmpeg", "-v", "quiet", "-i", f, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
        mset = isolate_main_koi(data)
        out = []
        for gr in range(GRID_H):
            ty = (gr + 0.5) * 16.0
            for gc in range(GRID_W):
                tx = (gc + 0.5) * 11.0
                rx = rx_mid + (tx - pw / 2.0) / SCALE
                ry = ry_mid + (ty - ph / 2.0) / SCALE
                ox = 1080.0 - ry
                oy = rx
                oc = int(ox // COL_PITCH); orow = int(oy // ROW_PITCH)
                if not any((oc + dc, orow + dr) in mset for dc in (-1, 0, 1) for dr in (-1, 0, 1)):
                    continue
                ix, iy = int(round(ox)), int(round(oy))
                if not (10 <= ix < SRC_W - 10 and 10 <= iy < SRC_H - 10):
                    continue
                # average roughly one source keycap patch (15x21) around the point
                mr = mg = mb = mx = 0; n = 0
                for dy in range(-10, 11, 2):
                    for dx in range(-7, 8, 2):
                        off = ((iy + dy) * SRC_W + (ix + dx)) * 3
                        R, G, B = data[off], data[off+1], data[off+2]
                        mr += R; mg += G; mb += B; n += 1
                        mx = max(mx, R, G, B)
                mr //= n; mg //= n; mb //= n
                if mx > 64 and (mr + mg + mb) > 88:
                    lum = int(0.3 * mr + 0.59 * mg + 0.11 * mb)
                    tone = tone_of(mr, mg, mb)
                    tone_rgb_sum[tone][0] += mr; tone_rgb_sum[tone][1] += mg; tone_rgb_sum[tone][2] += mb; tone_rgb_sum[tone][3] += 1
                    bits = (gc << 12) | (gr << 7) | ((lum >> 3) << 2) | tone
                    out.append(b64[(bits >> 12) & 63] + b64[(bits >> 6) & 63] + b64[bits & 63])
        frame_strs.append("".join(out))
        counts.append(len(out))
    palette = []
    for t in range(4):
        s = tone_rgb_sum[t]
        if s[3]:
            palette.append("#%02x%02x%02x" % (s[0]//s[3], s[1]//s[3], s[2]//s[3]))
        else:
            palette.append("#000000")
    ts = "// generated by scripts/bake-koi.py - do not edit\n"
    ts += "// cell bits: col(6) row(5) lum5(5) tone(2), 3 base64 chars per cell, row-major scan order per frame\n"
    ts += "export const KOI_GRID_W = %d;\nexport const KOI_GRID_H = %d;\n" % (GRID_W, GRID_H)
    ts += "export const KOI_FRAME_COUNT = %d;\n" % len(frame_strs)
    ts += "// mean source rgb per tone class: 0 ember, 1 vermilion, 2 amber, 3 pearl\n"
    ts += "export const KOI_SOURCE_PALETTE = %s as const;\n" % str(palette).replace("'", '"')
    ts += "export const KOI_FRAMES = [\n"
    for s in frame_strs:
        ts += '  "%s",\n' % s
    ts += "] as const;\n"
    with open(OUT_TS, "w") as fh:
        fh.write(ts)
    print("frames:", len(frame_strs), "cells/frame min/avg/max:", min(counts), sum(counts)//len(counts), max(counts))
    print("palette:", palette)
    print("bytes:", os.path.getsize(OUT_TS))

if __name__ == "__main__":
    main()
