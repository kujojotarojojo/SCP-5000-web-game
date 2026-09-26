#!/usr/bin/env python3
"""Generate SCP Foundation emblem favicon (SVG + source PNG for ICO).

Emblem: outer ring + three inward-pointing arrows at 120° spacing + center dot.
White on dark rounded tile — matches the game's dark UI aesthetic and stays
legible at 16×16 in both light and dark browser themes.
"""
import math

CX = CY = 32.0
RING_R = 23.5
RING_W = 3.2
DOT_R = 5.6
TIP_R = 10.2       # arrow tip radius (gap to center dot)
BARB_R = 16.5      # where arrowhead barbs sit
TAIL_R = 21.8      # arrow tail (touches ring inner edge)
SHAFT_HW = 1.9     # shaft half-width
HEAD_HW = 5.0      # arrowhead half-width
EMBLEM = "#E8E6E1"  # warm white
BG = "#0A0E13"     # near-black matching game theme


def pt(r, s, ang_deg):
    """Point at radius r, perpendicular offset s, at angle ang_deg (screen coords)."""
    a = math.radians(ang_deg)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -math.sin(a), math.cos(a)
    return CX + r * ux + s * px, CY + r * uy + s * py


def arrow_polygon(ang_deg):
    pts = [
        pt(TAIL_R, -SHAFT_HW, ang_deg),
        pt(BARB_R, -HEAD_HW, ang_deg),
        pt(TIP_R, 0.0, ang_deg),
        pt(BARB_R, +HEAD_HW, ang_deg),
        pt(TAIL_R, +SHAFT_HW, ang_deg),
    ]
    return " ".join(f"{x:.2f},{y:.2f}" for x, y in pts)


ARROWS = [-90.0, 30.0, 150.0]  # top (pointing down), lower-right, lower-left

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="13" fill="{BG}"/>
  <circle cx="{CX}" cy="{CY}" r="{RING_R}" fill="none" stroke="{EMBLEM}" stroke-width="{RING_W}"/>
  <circle cx="{CX}" cy="{CY}" r="{DOT_R}" fill="{EMBLEM}"/>
  {''.join(f'<polygon points="{arrow_polygon(a)}" fill="{EMBLEM}"/>' for a in ARROWS)}
</svg>
"""

with open("/home/z/my-project/public/favicon.svg", "w") as f:
    f.write(svg)
print("wrote public/favicon.svg")
print(svg)
