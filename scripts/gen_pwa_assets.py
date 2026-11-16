#!/usr/bin/env python3
"""Generate PWA icons (192/512 + maskable) and OG share image (1200x630).

Emblem geometry reuses gen_scp_favicon.py parameters (ring + 3 arrows + dot).
Run from repo root:  python scripts/gen_pwa_assets.py
"""
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
os.makedirs(PUBLIC, exist_ok=True)

BG = "#0A0E13"
EMBLEM = "#E8E6E1"
AMBER = "#D8A43A"
CYAN = "#58D6C8"


def draw_emblem(draw: ImageDraw.ImageDraw, cx, cy, scale, color=EMBLEM):
    """SCP emblem: ring + three inward arrows + center dot. scale=1 -> 64px design."""
    ring_r, ring_w = 23.5 * scale, 3.2 * scale
    dot_r, tip_r, barb_r, tail_r = 5.6 * scale, 10.2 * scale, 16.5 * scale, 21.8 * scale
    shaft_hw, head_hw = 1.9 * scale, 5.0 * scale

    def pt(r, s, ang):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        px, py = -math.sin(a), math.cos(a)
        return cx + r * ux + s * px, cy + r * uy + s * py

    draw.ellipse([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r],
                 outline=color, width=max(1, round(ring_w)))
    draw.ellipse([cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r], fill=color)
    for ang in (-90.0, 30.0, 150.0):
        pts = [pt(tail_r, -shaft_hw, ang), pt(barb_r, -head_hw, ang),
               pt(tip_r, 0, ang), pt(barb_r, head_hw, ang), pt(tail_r, shaft_hw, ang)]
        draw.polygon(pts, fill=color)


def gen_icon(size: int, maskable: bool = False):
    img = Image.new("RGB", (size, size), BG)
    d = ImageDraw.Draw(img)
    # maskable keeps 20% safe zone: emblem fits in inner 60%
    s = (size / 64.0) * (0.6 if maskable else 0.92)
    cx = cy = size / 2
    draw_emblem(d, cx, cy, s)
    path = os.path.join(PUBLIC, f"icon-{'maskable-' if maskable else ''}{size}.png")
    img.save(path)
    print("wrote", os.path.relpath(path, ROOT))


def gen_og():
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), "#04060a")
    d = ImageDraw.Draw(img)
    # ambient glow bands
    for i in range(h):
        alpha = int(26 * (1 - abs(i - h * 0.62) / (h * 0.62)))
        d.line([(0, i), (w, i)], fill=(216, 164, 58, 0) if False else (10 + alpha, 12 + alpha // 2, 16, 255))
    # grid lines (subtle)
    for x in range(0, w, 60):
        d.line([(x, 0), (x, h)], fill=(14, 19, 25))
    for y in range(0, h, 60):
        d.line([(0, y), (w, y)], fill=(14, 19, 25))

    # emblem (left)
    draw_emblem(d, 190, 315, 5.2, EMBLEM)

    # title
    def text_cjk(x, y, s, size, color, bold=True):
        try:
            from PIL import ImageFont
            for name in ("msyhbd.ttc", "msyh.ttc", "simhei.ttf", "simsun.ttc"):
                try:
                    f = ImageFont.truetype(name, size)
                    break
                except OSError:
                    continue
            else:
                f = ImageFont.load_default()
            d.text((x, y), s, font=f, fill=color)
        except Exception as e:  # noqa
            print("font fallback:", e)
            d.text((x, y), s, fill=color)

    text_cjk(380, 200, "SCP-5000", 110, AMBER)
    text_cjk(385, 330, "绝 对 排 斥", 74, EMBLEM)
    d.line([(390, 445), (830, 445)], fill=(74, 59, 28), width=3)
    text_cjk(392, 470, "WHY DID YOU DO IT?  ·  传说之下式像素 RPG", 34, (139, 148, 160))
    text_cjk(392, 540, "弹幕回合战斗 · 多结局叙事 · 全程可饶恕 · 网页即开即玩", 30, (88, 214, 200))

    path = os.path.join(PUBLIC, "og.png")
    img.save(path)
    print("wrote", os.path.relpath(path, ROOT))


gen_icon(192)
gen_icon(512)
gen_icon(512, maskable=True)
gen_og()
print("done")
