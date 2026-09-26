#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
战斗立绘生成器 v2 —— 参考 SCP Wiki 经典艺术形象，程序化构造像素字符画
输出: src/game/battle_art.ts（行宽严格一致，供 sprites.ts 导入注册）
"""
import random

class Cvs:
    """字符画布：所有形状绘制到网格，最后统一输出"""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [['.'] * w for _ in range(h)]

    def put(self, x, y, ch):
        if 0 <= x < self.w and 0 <= y < self.h:
            if self.g[y][x] == '.' or self.g[y][x] == 'k' and ch != 'k':
                pass
            self.g[y][x] = ch

    def force(self, x, y, ch):
        """无条件覆盖"""
        if 0 <= x < self.w and 0 <= y < self.h:
            self.g[y][x] = ch

    def fill(self, x, y, ch):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.g[y][x] = ch

    def rect(self, x0, y0, x1, y1, ch):
        for y in range(max(0, y0), min(self.h, y1 + 1)):
            for x in range(max(0, x0), min(self.w, x1 + 1)):
                self.g[y][x] = ch

    def hline(self, x0, x1, y, ch):
        for x in range(max(0, min(x0, x1)), min(self.w, max(x0, x1) + 1)):
            self.g[y][x] = ch

    def vline(self, x, y0, y1, ch):
        for y in range(max(0, min(y0, y1)), min(self.h, max(y0, y1) + 1)):
            self.g[y][x] = ch

    def ellipse(self, cx, cy, rx, ry, ch):
        for y in range(max(0, int(cy - ry)), min(self.h, int(cy + ry + 1))):
            for x in range(max(0, int(cx - rx)), min(self.w, int(cx + rx + 1))):
                dx = (x - cx) / max(rx, 0.001)
                dy = (y - cy) / max(ry, 0.001)
                if dx * dx + dy * dy <= 1.02:
                    self.g[y][x] = ch

    def ellipse_h(self, cx, cy, rx, ry, ch, hi_dir='topleft'):
        """带高光的椭圆（左上高光）"""
        self.ellipse(cx, cy, rx, ry, ch)
        n = 0
        for y in range(max(0, int(cy - ry)), min(self.h, int(cy + ry + 1))):
            for x in range(max(0, int(cx - rx)), min(self.w, int(cx + rx + 1))):
                dx = (x - cx) / max(rx, 0.001)
                dy = (y - cy) / max(ry, 0.001)
                d = dx * dx + dy * dy
                if d <= 1.02:
                    if hi_dir == 'topleft' and dx < -0.25 and dy < -0.3 and d > 0.05:
                        self.g[y][x] = ch.upper() if ch.islower() else ch
                    n += 0

    def poly(self, pts, ch):
        """多边形填充（扫描线）"""
        ys = [p[1] for p in pts]
        for y in range(max(0, int(min(ys))), min(self.h, int(max(ys)) + 1)):
            xs = []
            for i in range(len(pts)):
                x0, y0 = pts[i]
                x1, y1 = pts[(i + 1) % len(pts)]
                if y0 == y1:
                    continue
                if y + 0.5 >= min(y0, y1) and y + 0.5 < max(y0, y1):
                    t = (y + 0.5 - y0) / (y1 - y0)
                    xs.append(x0 + t * (x1 - x0))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                self.hline(int(round(xs[i])), int(round(xs[i + 1])), y, ch)

    def line(self, x0, y0, x1, y1, ch, thick=1):
        """粗线段"""
        import math
        d = math.hypot(x1 - x0, y1 - y0)
        if d < 0.01:
            self.rect(x0 - thick + 1, y0 - thick + 1, x0 + thick - 1, y0 + thick - 1, ch)
            return
        steps = int(d * 2) + 1
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            self.rect(int(round(x)) - thick + 1, int(round(y)) - thick + 1,
                      int(round(x)) + thick - 1, int(round(y)) + thick - 1, ch)

    def curve(self, pts, ch, thick=1):
        """Catmull-Rom 平滑曲线"""
        import math
        def cr(p0, p1, p2, p3, t):
            return (
                0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
                       (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t * t +
                       (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t * t * t),
                0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
                       (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t * t +
                       (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t * t * t),
            )
        pts = [pts[0]] + pts + [pts[-1]]
        for i in range(len(pts) - 3):
            for k in range(24):
                t = k / 24
                x, y = cr(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], t)
                self.rect(int(round(x)) - thick + 1, int(round(y)) - thick + 1,
                          int(round(x)) + thick - 1, int(round(y)) + thick - 1, ch)

    def speckle(self, x0, y0, x1, y1, ch, density, seed):
        rnd = random.Random(seed)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < self.w and 0 <= y < self.h:
                    c = self.g[y][x]
                    if c not in ('.', 'k') and rnd.random() < density:
                        self.g[y][x] = ch

    def replace_in(self, x0, y0, x1, y1, frm, to):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < self.w and 0 <= y < self.h and self.g[y][x] == frm:
                    self.g[y][x] = to

    def outline(self):
        """自动描边：空像素若邻接实心像素 → k"""
        out = [row[:] for row in self.g]
        for y in range(self.h):
            for x in range(self.w):
                if self.g[y][x] != '.':
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h:
                        c = self.g[ny][nx]
                        if c != '.' and c != 'k':
                            out[y][x] = 'k'
                            break
        self.g = out

    def outline_keep(self, keep=()):
        """描边但保留指定字符不作为边源"""
        out = [row[:] for row in self.g]
        for y in range(self.h):
            for x in range(self.w):
                if self.g[y][x] != '.':
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h:
                        c = self.g[ny][nx]
                        if c != '.' and c != 'k' and c not in keep:
                            out[y][x] = 'k'
                            break
        self.g = out

    def rows(self):
        return [''.join(row).rstrip('.') or '.' * 0 or ''.join(row) for row in self.g]


def emit(name, cv, f, header, footer):
    rows = cv.rows()
    w = max(len(r) for r in rows)
    rows = [r.ljust(w, '.') for r in rows]
    f.write(f'export const {name} = [\n')
    for r in rows:
        f.write(f"  '{r}',\n")
    f.write('];\n\n')
    print(f'  {name}: {w}x{len(rows)}')


# ============================================================
# SCP-682 不灭孽蜥 —— 鳄形重甲巨兽（Wiki 经典：装甲鳞壳/背棘/血红眼/巨口利齿）
# ============================================================

def draw_682(mouth_open):
    cv = Cvs(56, 30)
    # ---- 尾巴（右上扬起，尖端收细）----
    if mouth_open:
        cv.curve([(46, 16), (50, 13), (52, 9), (54, 5)], 'z', thick=3)
        cv.curve([(46, 14), (49, 11), (51, 7), (53, 3)], 'Z', thick=2)
    else:
        cv.curve([(46, 16), (50, 13), (52, 9), (54, 5)], 'z', thick=3)
        cv.curve([(46, 14), (49, 11), (51, 7), (53, 3)], 'Z', thick=2)
    # ---- 躯体 ----
    cv.ellipse(35, 14, 13, 7, 'z')
    cv.ellipse(32, 12, 10, 4, 'Z')          # 背部亮鳞
    cv.ellipse(33, 18, 10, 4, 'D')          # 腹侧暗纹
    # 腹甲横板
    for i, x in enumerate(range(24, 44, 3)):
        cv.rect(x, 18 + (i % 2), x + 2, 20, 'Z')
    # ---- 背棘 ----
    for i, sx in enumerate(range(26, 47, 4)):
        top = 5 if i < 4 else 6
        cv.line(sx, 8, sx, top + (i % 2), 'V', thick=1)
        cv.force(sx, top + (i % 2) - 1, 'V')
    # ---- 头部（朝左）----
    # 颅顶
    cv.poly([(6, 5), (20, 6), (22, 11), (18, 13), (6, 12)], 'z')
    cv.hline(8, 19, 7, 'Z')
    # 吻部
    if mouth_open:
        # 张开的口腔
        cv.poly([(3, 12), (17, 13), (16, 17), (4, 18)], 'A')
        cv.poly([(5, 15), (15, 15), (14, 17), (6, 17)], 'Q')
        # 上齿列（下垂）
        for x in range(4, 17, 3):
            cv.poly([(x, 12), (x + 1, 12), (x, 14)], 'B')
        # 下齿列（上指）
        for x in range(5, 16, 3):
            cv.poly([(x, 18), (x + 1, 18), (x, 16)], 'B')
        # 下颌
        cv.poly([(3, 18), (17, 18), (20, 21), (16, 23), (4, 21)], 'z')
        cv.hline(6, 16, 20, 'D')
    else:
        # 闭口：上下颌咬合
        cv.poly([(2, 7), (20, 8), (21, 13), (16, 15), (2, 14)], 'z')
        cv.hline(4, 18, 9, 'Z')
        # 嘴缝
        cv.hline(3, 18, 13, 'k')
        # 上颚突出的獠牙（上下交错）
        for x in (5, 10, 15):
            cv.poly([(x, 13), (x + 1, 13), (x, 15)], 'B')
        # 厚实下颌缘
        cv.poly([(3, 14), (18, 15), (19, 17), (15, 18), (3, 17)], 'z')
        cv.hline(5, 16, 16, 'D')
        # 下颌獠牙
        for x in (7, 12, 16):
            cv.poly([(x, 15), (x + 1, 15), (x + 1, 14)], 'B')
    # 眼睛（血红）
    cv.rect(11, 7, 14, 9, 'k')
    cv.rect(12, 8, 13, 8, 'E')
    cv.force(12, 8, 'R')
    # 眉骨怒纹
    cv.line(10, 6, 15, 6, 'D', 1)
    # 鼻孔
    cv.force(4, 8, 'k')
    # 吻部皱褶
    cv.force(8, 11, 'D'); cv.force(12, 11, 'D')
    # ---- 战疤（GOC 炮火）----
    cv.line(28, 9, 33, 12, 'b', 1)
    cv.line(29, 9, 34, 13, 'b', 1)
    cv.line(38, 16, 42, 14, 'b', 1)
    # ---- 前腿 / 后腿 ----
    for lx0, lx1, lx in ((24, 30, 0), (37, 45, 0)):
        cv.poly([(lx0, 17), (lx1, 17), (lx1 - 1, 27), (lx0 + 1, 27)], 'z')
        cv.ellipse(lx0 + 2, 19, 3, 3, 'Z')   # 肌股
        # 腿纹
        cv.hline(lx0 + 1, lx1 - 1, 22, 'D')
        cv.hline(lx0 + 1, lx1 - 1, 24, 'D')
        # 爪
        for cx in range(lx0 + 1, lx1 - 1, 2):
            cv.rect(cx, 27, cx, 28, 'L')
    # ---- 鳞甲散纹 ----
    cv.speckle(22, 8, 46, 18, 'D', 0.10, 682)
    cv.speckle(24, 9, 44, 17, 'C', 0.07, 683)
    cv.outline()
    # 内部压暗上轮廓
    return cv


# ============================================================
# SCP-096 羞怯者 —— 平静帧：坐地捂脸（Wiki：苍白/瘦削/超长手臂）
# ============================================================

def draw_096_calm():
    cv = Cvs(30, 36)
    # 后脑与头（低头，面部被双手覆盖）
    cv.ellipse(15, 8, 7, 6, 'w')
    cv.ellipse(17, 10, 5, 4, 'W')            # 后脑阴影
    # 肩（瘦削、一侧耸起）
    cv.curve([(4, 14), (9, 11), (15, 13), (21, 11), (26, 14)], 'w', 2)
    cv.curve([(5, 16), (10, 13), (15, 15), (20, 13), (25, 16)], 'W', 1)
    # 躯干（细窄）
    cv.poly([(7, 14), (23, 14), (22, 25), (8, 25)], 'w')
    cv.vline(19, 15, 24, 'W')
    # 脊柱沟
    cv.vline(15, 15, 23, 'W')
    # ---- 超长手臂：从肩垂下包住脸 ----
    # 左臂
    cv.curve([(5, 13), (3, 18), (6, 22), (10, 18)], 'w', 2)
    # 右臂
    cv.curve([(25, 13), (27, 18), (24, 22), (20, 18)], 'w', 2)
    # 双手覆面（窄于肩，只盖住脸）
    cv.ellipse(15, 11, 5, 4, 'w')
    cv.ellipse(15, 12, 5, 3, 'W')
    # 手指缝（f 阴影竖线）
    for x in (13, 15, 17):
        cv.vline(x, 8, 14, 'f')
    # 指节
    cv.hline(12, 18, 9, 'W')
    cv.hline(12, 18, 13, 'W')
    # 耳朵（桃红，苍白皮肤仅有的血色）
    cv.force(9, 9, 'H'); cv.force(21, 9, 'H')
    # ---- 抱膝：大腿贴胸 ----
    cv.poly([(7, 20), (23, 20), (22, 27), (8, 27)], 'w')
    cv.hline(9, 21, 23, 'W')
    cv.hline(9, 21, 25, 'W')
    # 小腿折叠
    cv.poly([(9, 27), (21, 27), (20, 33), (10, 33)], 'w')
    cv.vline(12, 28, 32, 'W'); cv.vline(18, 28, 32, 'W')
    # 赤足（细长苍白）
    cv.rect(8, 33, 13, 34, 'w')
    cv.rect(17, 33, 22, 34, 'w')
    cv.hline(8, 13, 34, 'W'); cv.hline(17, 22, 34, 'W')
    # 背部肋骨隐约
    cv.hline(9, 12, 17, 'W'); cv.hline(18, 21, 17, 'W')
    cv.outline()
    return cv


# ============================================================
# SCP-096 暴怒帧：下颌脱臼巨口（同人名场面）
# ============================================================

def draw_096_rage():
    cv = Cvs(32, 40)
    # 头（面部朝前，巨口占据下半）
    cv.ellipse(16, 9, 8, 7, 'w')
    cv.ellipse(19, 7, 5, 4, 'W')
    # 空洞眼窝（无眼球）
    cv.ellipse(12, 6, 2, 2, 'k')
    cv.ellipse(21, 6, 2, 2, 'k')
    # 眼窝流血痕
    cv.vline(12, 8, 10, 'r'); cv.vline(21, 8, 10, 'r')
    # ---- 脱臼巨口 ----
    cv.poly([(8, 9), (24, 9), (23, 17), (9, 17)], 'A')
    cv.poly([(10, 13), (22, 13), (21, 16), (11, 16)], 'Q')   # 咽喉深处
    # 上齿列
    for x in range(9, 23, 2):
        cv.poly([(x, 9), (x + 1, 9), (x, 11)], 'B')
    # 下齿列
    for x in range(10, 22, 2):
        cv.poly([(x, 17), (x + 1, 17), (x, 15)], 'B')
    # 嘴角撕裂
    cv.line(8, 9, 6, 7, 'r', 1)
    cv.line(24, 9, 26, 7, 'r', 1)
    # 皱起的鼻/眉
    cv.hline(11, 21, 4, 'W')
    cv.force(15, 4, 'k'); cv.force(17, 4, 'k')
    # ---- 长颈 ----
    cv.poly([(13, 17), (19, 17), (19, 22), (13, 22)], 'w')
    cv.vline(17, 18, 21, 'W')
    # ---- 瘦削躯干（肋骨）----
    cv.poly([(9, 22), (23, 22), (22, 33), (10, 33)], 'w')
    for y in (24, 26, 28):
        cv.hline(11, 20, y, 'W')
    cv.vline(19, 23, 32, 'W')
    # ---- 双臂向两侧伸展（著名姿态）----
    # 左臂
    cv.curve([(9, 23), (4, 26), (1, 30), (2, 34)], 'w', 2)
    cv.curve([(9, 25), (5, 28), (3, 31), (3, 35)], 'W', 1)
    # 右臂
    cv.curve([(23, 23), (28, 26), (31, 30), (30, 34)], 'w', 2)
    cv.curve([(23, 25), (27, 28), (29, 31), (29, 35)], 'W', 1)
    # 细长手指（下垂）
    for i, x in enumerate((1, 3, 5)):
        cv.vline(x, 34 + i % 2, 38, 'w')
    for i, x in enumerate((27, 29, 31)):
        cv.vline(x, 34 + i % 2, 38, 'w')
    # ---- 长腿（站姿微曲）----
    cv.poly([(11, 33), (15, 33), (15, 39), (11, 39)], 'w')
    cv.poly([(17, 33), (21, 33), (21, 39), (17, 39)], 'w')
    cv.vline(13, 34, 38, 'W'); cv.vline(19, 34, 38, 'W')
    # 赤足
    cv.rect(9, 39, 14, 39, 'w')
    cv.rect(17, 39, 22, 39, 'w')
    cv.outline()
    return cv


# ============================================================
# MTF 士兵 —— 战术头盔+绿色目镜+防弹背心+步枪（朝镜头下方）
# ============================================================

def draw_mtf(visor='e', armor='g', armor_hi='G', trim=None, elite=False):
    cv = Cvs(26, 30)
    trim = trim or armor_hi
    # ---- 头盔 ----
    cv.ellipse(13, 6, 6, 5, armor)
    cv.ellipse(12, 5, 4, 3, armor_hi)
    cv.hline(8, 18, 1, 'k')
    # 盔沿
    cv.hline(7, 19, 9, armor_hi)
    cv.hline(8, 18, 10, armor)
    # ---- 面罩区（防毒面具风）----
    cv.rect(9, 10, 17, 14, 'v')
    # 目镜（发光横条 · 单色 + 高光点）
    cv.rect(10, 11, 16, 12, visor)
    cv.force(11, 11, 'c')
    cv.force(15, 11, 'c')
    # 滤毒罐（下巴凸起）
    cv.ellipse(13, 14, 2, 2, armor)
    cv.force(13, 14, 'k')
    # 呼气孔
    cv.force(12, 13, 'k'); cv.force(14, 13, 'k')
    # ---- 肩甲 ----
    cv.ellipse(4, 16, 3, 3, armor)
    cv.ellipse(22, 16, 3, 3, armor)
    cv.hline(3, 6, 14, armor_hi)
    cv.hline(20, 23, 14, armor_hi)
    if elite:
        # 精英：肩甲红条 + 金饰
        cv.hline(3, 6, 13, 'E')
        cv.hline(20, 23, 13, 'E')
        cv.force(4, 15, 'i'); cv.force(22, 15, 'i')
    # ---- 躯干 + 战术背心 ----
    cv.poly([(7, 15), (19, 15), (18, 25), (8, 25)], armor)
    cv.rect(9, 16, 16, 24, armor_hi)
    # 背心主体
    cv.rect(10, 16, 15, 23, armor)
    # 弹匣袋 ×3
    for x in (10, 13, 16):
        cv.rect(x, 18, x + 1, 21, 'k')
        cv.force(x, 18, trim)
    # 扣带交叉
    cv.line(9, 16, 16, 24, 'k', 1)
    cv.line(16, 16, 10, 24, 'k', 1)
    # 队徽
    cv.force(15, 17, 'E')
    # ---- 步枪（水平端持，指向画面左侧）----
    # 枪身
    cv.rect(4, 19, 21, 21, 'I')
    cv.hline(4, 21, 19, 'K')
    # 枪托（右端）
    cv.poly([(19, 18), (23, 18), (23, 22), (19, 22)], 'I')
    cv.hline(20, 22, 19, 'K')
    # 弹匣（下垂）
    cv.poly([(12, 21), (15, 21), (14, 24), (11, 24)], 'I')
    cv.force(13, 23, 'K')
    # 握把
    cv.poly([(16, 21), (18, 21), (17, 23), (15, 23)], 'k')
    # 枪口制退器
    cv.rect(2, 19, 4, 21, 'K')
    cv.force(1, 20, 'k')
    # 准星
    cv.force(5, 18, 'K')
    cv.force(20, 18, 'K')
    # 持枪手（手套）
    cv.ellipse(6, 20, 1, 1, 'k')
    cv.ellipse(16, 20, 1, 1, 'k')
    # ---- 腿 ----
    cv.poly([(9, 25), (13, 25), (13, 28), (9, 28)], armor)
    cv.poly([(13, 25), (17, 25), (17, 28), (13, 28)], armor)
    # 护膝
    cv.rect(9, 25, 12, 26, armor_hi)
    cv.rect(14, 25, 17, 26, armor_hi)
    # 靴
    cv.rect(8, 28, 13, 29, 'k')
    cv.rect(13, 28, 18, 29, 'k')
    cv.outline()
    return cv


# ============================================================
# Zeta-19 队长 —— 黑红重甲 + 战术目镜 + 长枪
# ============================================================

def draw_sigma():
    cv = Cvs(28, 33)
    # 头盔（更凶）
    cv.ellipse(14, 6, 6, 5, 'q')
    cv.ellipse(13, 5, 4, 3, 'M')
    # 盔冠饰线
    cv.hline(10, 18, 2, 'E')
    # 宽幅战术目镜（红）
    cv.rect(9, 9, 19, 12, 'v')
    cv.rect(10, 10, 18, 11, 'E')
    # 目镜扫描高光
    cv.hline(11, 14, 10, 'R')
    # 下颚呼吸器
    cv.rect(11, 13, 17, 14, 'k')
    cv.force(13, 13, 'E'); cv.force(15, 13, 'E')
    # ---- 宽肩甲（红缘金饰）----
    cv.ellipse(4, 17, 4, 4, 'q')
    cv.ellipse(24, 17, 4, 4, 'q')
    cv.hline(2, 7, 15, 'E')
    cv.hline(21, 26, 15, 'E')
    cv.force(4, 18, 'i'); cv.force(24, 18, 'i')
    # ---- 战术风衣躯干 ----
    cv.poly([(7, 16), (21, 16), (20, 27), (8, 27)], 'q')
    cv.rect(10, 17, 18, 26, 'M')
    # 胸甲板
    cv.rect(11, 17, 17, 22, 'q')
    cv.hline(12, 16, 19, 'E')
    cv.force(14, 20, 'i')
    # 弹链
    cv.line(10, 17, 18, 24, 'l', 1)
    cv.line(18, 17, 10, 24, 'l', 1)
    # ---- 长枪（横持）----
    cv.line(3, 21, 25, 21, 'I', 2)
    cv.hline(3, 25, 20, 'K')
    # 两脚架
    cv.force(8, 22, 'K'); cv.force(9, 22, 'K')
    # 大弹匣
    cv.poly([(14, 22), (17, 22), (16, 25), (13, 25)], 'I')
    # 枪口
    cv.rect(2, 20, 3, 22, 'K')
    # ---- 风衣下摆（开衩）----
    cv.poly([(8, 27), (13, 27), (12, 32), (9, 32)], 'q')
    cv.poly([(15, 27), (20, 27), (19, 32), (16, 32)], 'q')
    cv.vline(10, 28, 31, 'k'); cv.vline(18, 28, 31, 'k')
    # ---- 腿甲 + 靴 ----
    cv.rect(9, 27, 12, 31, 'G')
    cv.rect(16, 27, 19, 31, 'G')
    cv.rect(8, 31, 13, 32, 'k')
    cv.rect(15, 31, 20, 32, 'k')
    cv.outline()
    return cv


# ============================================================
# 闪烁者 —— MTF 制服混凝土石像：空眼窝 + 刀锋臂（SCP-5000 原著形象）
# ============================================================

def draw_flickerer():
    cv = Cvs(28, 30)
    # 石像头（MTF 头盔轮廓，混凝土）
    cv.ellipse(14, 7, 6, 5, 's')
    cv.ellipse(13, 6, 4, 3, 'S')
    # 空眼窝（黑洞）
    cv.ellipse(11, 7, 2, 2, 'k')
    cv.ellipse(17, 7, 2, 2, 'k')
    # 眼窝风化缘
    cv.force(10, 9, 'f'); cv.force(18, 9, 'f')
    # 面部裂纹
    cv.line(14, 5, 13, 10, 'f', 1)
    cv.line(18, 8, 20, 11, 'f', 1)
    # ---- 肩 ----
    cv.ellipse(5, 15, 3, 3, 's')
    cv.ellipse(23, 15, 3, 3, 's')
    cv.hline(4, 8, 13, 'S')
    cv.hline(20, 24, 13, 'S')
    # ---- 躯干（制服轮廓石化）----
    cv.poly([(8, 15), (20, 15), (19, 25), (9, 25)], 's')
    cv.rect(10, 16, 17, 24, 'S')
    # 制服褶皱
    cv.line(11, 16, 11, 24, 'f', 1)
    cv.line(16, 16, 16, 24, 'f', 1)
    cv.hline(11, 17, 19, 'f')
    # 纵向大裂纹（从肩到腰）
    cv.curve([(13, 15), (12, 19), (14, 22), (12, 25)], 'f', 1)
    # ---- 刀锋手臂（双臂被刻成刃，斜向下交叉）----
    # 左刃
    cv.curve([(5, 16), (2, 20), (1, 25), (3, 29)], 'S', 2)
    cv.curve([(5, 17), (3, 20), (2, 24), (4, 28)], 'w', 1)
    # 右刃
    cv.curve([(23, 16), (26, 20), (27, 25), (25, 29)], 'S', 2)
    cv.curve([(23, 17), (25, 20), (26, 24), (24, 28)], 'w', 1)
    # 刃尖高光
    cv.force(3, 29, 'w'); cv.force(25, 29, 'w')
    # ---- 腿 ----
    cv.poly([(9, 25), (13, 25), (13, 29), (9, 29)], 's')
    cv.poly([(15, 25), (19, 25), (19, 29), (15, 29)], 's')
    cv.line(11, 25, 11, 29, 'f', 1)
    cv.line(17, 25, 17, 29, 'f', 1)
    # ---- 底部碎石基座 ----
    cv.hline(6, 22, 29, 's')
    cv.force(8, 29, 'S'); cv.force(13, 29, 'S'); cv.force(19, 29, 'S')
    # 苔藓（时间感）
    cv.force(9, 24, 't'); cv.force(10, 25, 't'); cv.force(19, 22, 't')
    cv.outline()
    return cv


# ============================================================
# 异常实体 —— 多眼肉团
# ============================================================

def draw_blob():
    cv = Cvs(26, 21)
    cv.ellipse(13, 10, 11, 8, 'T')
    cv.ellipse(11, 8, 7, 5, 't')
    # 蠕动不规则底缘
    cv.hline(4, 21, 18, 'T')
    for x in range(4, 21, 4):
        cv.vline(x, 18, 19, 't')
    # 三只眼（一大两小）
    cv.ellipse(9, 8, 2, 2, 'w')
    cv.force(9, 8, 'k')
    cv.ellipse(16, 7, 1, 1, 'w')
    cv.force(16, 7, 'k')
    cv.ellipse(15, 12, 1, 1, 'W')   # 半闭眼
    # 嘴（困惑的）
    cv.hline(10, 13, 14, 'k')
    cv.force(11, 14, 'w')
    # 气泡
    cv.force(6, 5, 'w'); cv.force(18, 10, 'w')
    cv.speckle(3, 3, 22, 17, 't', 0.12, 7)
    cv.outline()
    return cv


# ============================================================
# 心智回响 —— 玩家自己的苍白残影（护具轮廓的幽灵）
# ============================================================

def draw_echo():
    cv = Cvs(18, 24)
    # 头（护具圆盔轮廓但褪色）
    cv.ellipse(9, 5, 4, 4, 'W')
    cv.ellipse(8, 4, 2, 2, 'w')
    # 面罩辉光失真
    cv.rect(7, 4, 10, 6, 'W')
    cv.force(8, 5, 'c'); cv.force(10, 5, 'x')
    # 躯干（Wilson 护具轮廓）
    cv.poly([(5, 9), (13, 9), (12, 17), (6, 17)], 'W')
    cv.vline(9, 10, 16, 'w')
    # 胸前指示灯失明
    cv.force(9, 12, 'v')
    # 手臂
    cv.line(5, 10, 3, 15, 'W', 1)
    cv.line(13, 10, 15, 15, 'W', 1)
    # 下半身溶解成虚线（幽灵感）
    for x in (6, 8, 10, 12):
        cv.vline(x, 17, 19, 'W')
    for x in (7, 9, 11):
        cv.vline(x, 19, 21, 'W')
    cv.outline_keep('W')
    return cv


# ============================================================
# 被拉伸的人 —— 空间拉伸 · 直角下颌 · 黑色间隙之翼（原著）
# ============================================================

def draw_slender():
    cv = Cvs(28, 37)
    # 黑色间隙翼（背景）
    cv.poly([(13, 8), (1, 2), (0, 16), (10, 13)], 'q')
    cv.poly([(15, 8), (27, 2), (28, 16), (18, 13)], 'q')
    # ---- 小头 ----
    cv.ellipse(14, 6, 4, 4, 'w')
    cv.ellipse(15, 5, 2, 2, 'W')
    # 无面容：仅一道竖直阴影
    cv.vline(14, 4, 8, 'k')
    # ---- 直角下颌（朝侧面翻开 90°）----
    cv.poly([(11, 8), (17, 8), (17, 9), (21, 12), (12, 12)], 'w')
    cv.hline(12, 20, 11, 'W')
    cv.force(21, 12, 'w')
    # 下颌与颈的直角折缝
    cv.line(17, 9, 21, 12, 'k', 1)
    # ---- 瘦长躯干 ----
    cv.poly([(10, 12), (18, 12), (17, 24), (11, 24)], 'w')
    cv.vline(15, 13, 23, 'W')
    cv.vline(12, 13, 23, 'W')
    # ---- 过长手臂（垂到地面）----
    cv.line(10, 13, 6, 30, 'w', 2)
    cv.line(18, 13, 22, 30, 'w', 2)
    cv.line(7, 15, 5, 29, 'W', 1)
    cv.line(21, 15, 23, 29, 'W', 1)
    # 手（碰地）
    cv.hline(5, 8, 31, 'w')
    cv.hline(20, 23, 31, 'w')
    # ---- 长腿（占身长 60%）----
    cv.poly([(11, 24), (14, 24), (14, 36), (11, 36)], 'w')
    cv.poly([(15, 24), (18, 24), (18, 36), (15, 36)], 'w')
    cv.vline(12, 25, 35, 'W')
    cv.vline(17, 25, 35, 'W')
    # 膝反折阴影
    cv.hline(11, 14, 30, 'W')
    cv.hline(15, 18, 30, 'W')
    # 脚
    cv.rect(10, 36, 14, 36, 'w')
    cv.rect(15, 36, 19, 36, 'w')
    cv.outline_keep('q')
    return cv


# ============================================================
# 普纽玛之影 —— 布满眼睛与嘴的影子团块
# ============================================================

def draw_shadow():
    cv = Cvs(34, 28)
    # 影子主体
    cv.ellipse(17, 13, 15, 11, 'q')
    cv.ellipse(17, 12, 12, 8, 'k')
    # 边缘溶解触须
    for x, y in ((3, 16), (5, 20), (28, 15), (30, 19), (16, 24), (12, 25), (22, 24)):
        cv.vline(x, y, y + 2, 'q')
    # ---- 眼睛群（大小不一，8 只）----
    eyes = [(8, 8, 2), (15, 6, 2), (23, 9, 3), (11, 13, 1),
            (18, 14, 2), (26, 15, 2), (7, 18, 2), (21, 20, 1), (14, 19, 2)]
    for ex, ey, r in eyes:
        cv.ellipse(ex, ey, r, r, 'w')
        cv.force(ex, ey, 'k')
        if r >= 2:
            cv.force(ex - r + 1, ey - r + 1, 'c')
    # 一只红瞳（注视感）
    cv.force(23, 9, 'E')
    # ---- 嘴（低语的）----
    for mx, my, w in ((9, 11, 3), (19, 10, 4), (13, 16, 3)):
        cv.hline(mx, mx + w, my, 'A')
        cv.force(mx + 1, my, 'B')
        cv.force(mx + w - 1, my, 'B')
    # 上升微尘
    for x, y in ((6, 4), (27, 6), (16, 2)):
        cv.force(x, y, 'W')
    cv.outline_keep('q')
    return cv


# ============================================================
# SCP-1048 造物熊 —— 纽扣眼 + 缝线 + 抱着迷你熊
# ============================================================

def draw_bear():
    cv = Cvs(26, 27)
    # 耳朵（一只补丁耳=不同材质）
    cv.ellipse(7, 4, 2, 2, 'w')
    cv.ellipse(18, 4, 2, 2, 'N')
    cv.force(7, 4, 'W'); cv.force(18, 4, 'n')
    # 头
    cv.ellipse(13, 8, 7, 5, 'w')
    cv.ellipse(11, 6, 4, 2, 'W')
    # 纽扣眼（十字缝线）
    cv.force(10, 7, 'k'); cv.force(16, 7, 'k')
    cv.force(9, 7, 'f'); cv.force(11, 7, 'f')
    cv.force(15, 7, 'f'); cv.force(17, 7, 'f')
    # 鼻 + 嘴缝线
    cv.force(13, 9, 'k')
    cv.line(13, 10, 11, 11, 'f', 1)
    cv.line(13, 10, 15, 11, 'f', 1)
    # 身体
    cv.ellipse(13, 17, 8, 7, 'w')
    cv.ellipse(11, 15, 5, 4, 'W')
    # 腹部手术缝线
    cv.hline(9, 17, 18, 'f')
    for x in (9, 12, 15, 17):
        cv.vline(x, 17, 19, 'f')
    # 左臂抱着迷你熊
    cv.curve([(6, 13), (5, 17), (8, 20)], 'w', 2)
    # 迷你熊（手里的造物）
    cv.ellipse(6, 19, 2, 2, 'w')
    cv.force(5, 18, 'k'); cv.force(7, 18, 'k')
    # 右臂向侧上方举起（打招呼 · 明显离开躯干）
    cv.curve([(20, 14), (24, 12), (25, 8)], 'w', 2)
    cv.ellipse(25, 6, 2, 2, 'w')
    cv.force(24, 5, 'W')
    # 短腿
    cv.ellipse(9, 24, 3, 2, 'w')
    cv.ellipse(17, 24, 3, 2, 'w')
    cv.outline()
    return cv


# ============================================================
# SCP-610 腐肉之憎 —— 蠕动肉块：多嘴 + 疖子 + 滴落
# ============================================================

def draw_flesh():
    cv = Cvs(28, 23)
    # 主体肉团
    cv.ellipse(14, 11, 12, 9, 'r')
    cv.ellipse(12, 9, 8, 6, 'H')
    # 肉褶
    cv.curve([(5, 8), (10, 6), (16, 8), (22, 6)], 'b', 1)
    cv.curve([(4, 13), (11, 15), (19, 13), (24, 15)], 'b', 1)
    # ---- 三张嘴 ----
    # 大嘴（中央）
    cv.poly([(9, 11), (19, 11), (18, 14), (10, 14)], 'A')
    cv.hline(10, 17, 12, 'Q')
    for x in range(10, 18, 2):
        cv.poly([(x, 11), (x + 1, 11), (x, 12)], 'B')
    for x in range(11, 18, 2):
        cv.poly([(x, 14), (x + 1, 14), (x, 13)], 'B')
    # 侧嘴
    cv.hline(5, 8, 9, 'A'); cv.force(6, 9, 'B'); cv.force(8, 9, 'B')
    cv.hline(20, 23, 10, 'A'); cv.force(21, 10, 'B')
    # ---- 疖子 ----
    for x, y in ((7, 5), (21, 7), (16, 4), (11, 18)):
        cv.ellipse(x, y, 1, 1, 'Q')
        cv.force(x, y, 'b')
    # ---- 独眼 ----
    cv.ellipse(20, 14, 1, 1, 'w')
    cv.force(20, 14, 'k')
    # 底部触须垂坠
    for x in (6, 10, 15, 20):
        cv.vline(x, 19, 21, 'b')
        cv.force(x, 22, 'r')
    # 滴落
    cv.force(12, 22, 'r'); cv.force(17, 21, 'b')
    cv.speckle(4, 3, 24, 19, 'b', 0.10, 61)
    cv.outline()
    return cv


# ============================================================
# SCP-3199 非人 —— 卵形头 + 关节反向 + 脚边有卵
# ============================================================

def draw_eggman():
    cv = Cvs(26, 33)
    # 卵形头（上大下小）
    cv.ellipse(13, 7, 6, 7, 'w')
    cv.ellipse(11, 5, 3, 4, 'W')
    # 黑色眼窝（狭长）
    cv.hline(9, 11, 6, 'k')
    cv.hline(15, 17, 6, 'k')
    cv.force(10, 5, 'k'); cv.force(16, 5, 'k')
    # 无鼻薄唇
    cv.hline(12, 14, 11, 'k')
    # 异常细长颈
    cv.poly([(12, 13), (15, 13), (15, 17), (12, 17)], 'w')
    cv.vline(14, 14, 16, 'W')
    # 瘦躯干
    cv.poly([(9, 17), (18, 17), (17, 26), (10, 26)], 'w')
    cv.vline(15, 18, 25, 'W')
    # 肋线
    cv.hline(11, 16, 19, 'W')
    # ---- 手臂（肘部折角向后）----
    cv.line(9, 18, 4, 22, 'w', 2)
    cv.line(4, 22, 6, 27, 'w', 2)     # 反折
    cv.line(18, 18, 23, 22, 'w', 2)
    cv.line(23, 22, 21, 27, 'w', 2)
    cv.force(4, 22, 'W'); cv.force(23, 22, 'W')
    # 细指
    for x in (5, 6, 7):
        cv.vline(x, 27, 28, 'w')
    for x in (19, 20, 21):
        cv.vline(x, 27, 28, 'w')
    # ---- 腿（膝关节反向弯曲）----
    cv.line(11, 26, 9, 29, 'w', 2)
    cv.line(9, 29, 12, 32, 'w', 2)    # 反向小腿
    cv.line(16, 26, 18, 29, 'w', 2)
    cv.line(18, 29, 15, 32, 'w', 2)
    cv.force(9, 29, 'W'); cv.force(18, 29, 'W')
    # 细足
    cv.hline(10, 13, 32, 'w')
    cv.hline(14, 17, 32, 'w')
    # ---- 脚边的卵 ----
    cv.ellipse(3, 30, 2, 2, 'B')
    cv.ellipse(23, 31, 2, 2, 'W')
    cv.force(3, 29, 'w'); cv.force(23, 30, 'w')
    cv.outline()
    return cv


# ============================================================
# SCP-1440 无处老人 —— 褴褛黑袍 + 长须 + 骨牌 + 虚空侵蚀
# ============================================================

def draw_oldman():
    cv = Cvs(28, 31)
    # ---- 白色长发（披散）----
    cv.ellipse(14, 6, 5, 4, 'w')
    cv.curve([(9, 5), (7, 10), (8, 14)], 'w', 2)
    cv.curve([(19, 5), (21, 10), (20, 14)], 'w', 2)
    # 面部（苍老）
    cv.ellipse(14, 7, 3, 3, 'h')
    # 深陷的眼
    cv.force(12, 6, 'k'); cv.force(16, 6, 'k')
    cv.force(12, 5, 'W'); cv.force(16, 5, 'W')
    # 皱纹
    cv.hline(12, 16, 8, 'n')
    # 长须
    cv.poly([(11, 9), (17, 9), (16, 16), (12, 16)], 'w')
    cv.force(13, 12, 'W')
    # ---- 褴褛黑袍 ----
    cv.poly([(7, 12), (21, 12), (23, 24), (5, 24)], 'q')
    cv.vline(14, 13, 23, 'k')
    # 领口
    cv.hline(9, 19, 12, 'k')
    # 下摆撕裂成条
    for x0, x1 in ((5, 8), (9, 12), (14, 17), (18, 21), (22, 24)):
        cv.poly([(x0, 24), (x1, 24), (x1 - 1, 29), (x0 + 1, 29)], 'q')
    # 袍上补丁
    cv.rect(8, 16, 11, 18, 'k')
    cv.force(8, 16, 'M')
    # ---- 手臂 ----
    # 左手拄杖
    cv.line(7, 14, 3, 24, 'q', 2)
    cv.line(2, 12, 2, 29, 'n', 1)     # 手杖
    cv.ellipse(2, 11, 1, 1, 'n')
    cv.ellipse(3, 24, 1, 1, 'h')      # 枯手
    # 右手牌
    cv.line(21, 14, 25, 21, 'q', 2)
    cv.ellipse(24, 21, 1, 1, 'h')
    # ---- 骨牌（扇形）----
    cv.ellipse(23, 17, 3, 3, 'B')
    cv.force(21, 15, 'i'); cv.force(25, 16, 'i'); cv.force(23, 14, 'i')
    cv.force(23, 17, 'i')
    # ---- 赤脚（袍下露出）----
    cv.rect(9, 29, 12, 30, 'h')
    cv.rect(16, 29, 19, 30, 'h')
    # ---- 脚下虚空侵蚀 ----
    for x, y in ((6, 29), (12, 28), (19, 29), (24, 28), (9, 30)):
        cv.force(x, y, 'p')
    cv.hline(5, 23, 30, 'q')
    cv.outline()
    return cv


def main():
    out = '/home/z/my-project/src/game/battle_art.ts'
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* ============================================================\n')
        f.write(' * 战斗立绘 v2 —— 参考 SCP Wiki 经典艺术形象（程序化生成 · scripts/gen_battle_art.py）\n')
        f.write(' * 682:重甲鳄蜥 096:苍白捂脸/暴怒巨口 MTF:战术步枪兵 闪烁者:刀锋石像 等\n')
        f.write(' * ============================================================ */\n\n')
        print('生成中...')
        emit('B682_A', draw_682(False), f, '', '')
        emit('B682_B', draw_682(True), f, '', '')
        emit('B096_A', draw_096_calm(), f, '', '')
        emit('B096_R', draw_096_rage(), f, '', '')
        emit('MTF_B2', draw_mtf(), f, '', '')
        emit('ELITE_B2', draw_mtf(visor='E', armor='q', armor_hi='M', elite=True), f, '', '')
        emit('SIGMA_B2', draw_sigma(), f, '', '')
        emit('FLICKERER_B2', draw_flickerer(), f, '', '')
        emit('BLOB_B2', draw_blob(), f, '', '')
        emit('ECHO_B2', draw_echo(), f, '', '')
        emit('SLENDER_B2', draw_slender(), f, '', '')
        emit('SHADOW_B2', draw_shadow(), f, '', '')
        emit('BEAR_B2', draw_bear(), f, '', '')
        emit('FLESH_B2', draw_flesh(), f, '', '')
        emit('EGGMAN_B2', draw_eggman(), f, '', '')
        emit('OLDMAN_B2', draw_oldman(), f, '', '')
    print(f'\n已写入 {out}')


if __name__ == '__main__':
    main()
