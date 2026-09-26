#!/usr/bin/env python3
# 将 battle.ts 的 drawBullets 替换为 v2 版本，并追加 drawEnemyDecor / drawAtkBanner
import re

P = '/home/z/my-project/src/game/battle.ts'
src = open(P, encoding='utf-8').read()

start = src.index('  private drawBullets(g: CanvasRenderingContext2D) {')
end = src.index('  private drawBottomUI(g: CanvasRenderingContext2D) {')
old_block = src[start:end]

NEW = r'''  /* ---------------- v2 弹幕绘制（辉光+拖尾+新弹型） ---------------- */

  private drawBullets(g: CanvasRenderingContext2D) {
    const now = Date.now();
    const PI2 = Math.PI * 2;
    for (const b of this.bullets) {
      const warning = b.t < (b.warn || 0);
      const glow = b.glow || b.color;
      const seed = b.seed || (b.seed = Math.floor(rng() * 1000));
      /* ★ 辉光底（廉价径向模拟，不用 shadowBlur） */
      if (!warning && b.type !== 'word' && b.type !== 'ring') {
        g.globalAlpha = 0.18;
        g.fillStyle = glow;
        g.beginPath(); g.arc(b.x, b.y, b.r * 2.1, 0, PI2); g.fill();
        g.globalAlpha = 1;
      }
      /* ★ 拖尾 */
      if (b.trail && b.trail.length > 1 && !warning && b.type !== 'ring') {
        for (let k = 1; k < Math.min(b.trail.length, 6); k++) {
          const tp = b.trail[k];
          g.globalAlpha = 0.28 * (1 - k / 6);
          g.fillStyle = glow;
          const rr = Math.max(1.5, b.r * (1 - k * 0.13));
          g.beginPath(); g.arc(tp.x, tp.y, rr, 0, PI2); g.fill();
        }
        g.globalAlpha = 1;
      }
      g.save();
      switch (b.type) {
        case 'circle':
        case 'orb': {
          if (warning) {
            g.globalAlpha = 0.35 + Math.sin(now / 55 + seed) * 0.12;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, PI2); g.stroke();
            g.fillStyle = b.color;
            g.beginPath(); g.arc(b.x, b.y, 2, 0, PI2); g.fill();
          } else {
            const grd = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.15, b.x, b.y, b.r);
            grd.addColorStop(0, '#ffffff');
            grd.addColorStop(0.5, b.color);
            grd.addColorStop(1, b.color);
            g.fillStyle = grd;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, PI2); g.fill();
            if (b.type === 'orb') {
              g.strokeStyle = 'rgba(255,255,255,0.65)';
              g.lineWidth = 1.5;
              g.beginPath(); g.arc(b.x, b.y, b.r + 3 + Math.sin(now / 90 + seed) * 1.2, 0, PI2); g.stroke();
            }
          }
          break;
        }
        case 'shard': {
          const a = Math.atan2(b.vy, b.vx);
          g.translate(b.x, b.y);
          g.rotate(a);
          if (warning) {
            g.globalAlpha = 0.4;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -6); g.lineTo(-7, 6); g.closePath(); g.stroke();
          } else {
            // 晶体主体
            g.fillStyle = b.color;
            g.beginPath();
            g.moveTo(10, 0); g.lineTo(-7, -6); g.lineTo(-7, 6);
            g.closePath(); g.fill();
            // 棱面高光
            g.fillStyle = 'rgba(255,255,255,0.65)';
            g.beginPath();
            g.moveTo(10, 0); g.lineTo(-7, -2); g.lineTo(-7, 1);
            g.closePath(); g.fill();
            // 尾尖暗面
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.beginPath();
            g.moveTo(-7, 3); g.lineTo(-7, 6); g.lineTo(0, 2);
            g.closePath(); g.fill();
          }
          break;
        }
        case 'beam': {
          g.translate(b.x, b.y);
          g.rotate(b.angle || 0);
          const bw = b.w || 10, bh = b.h || 10;
          if (warning) {
            g.globalAlpha = 0.55 + Math.sin(now / 50 + seed) * 0.25;
            g.strokeStyle = b.color;
            g.lineWidth = 1.5;
            g.setLineDash([5, 4]);
            g.strokeRect(-bw / 2, -bh / 2, bw, bh);
            g.setLineDash([]);
          } else {
            // 外层
            g.fillStyle = b.color;
            g.fillRect(-bw / 2, -bh / 2, bw, bh);
            // 中层
            g.fillStyle = 'rgba(255,255,255,0.42)';
            g.fillRect(-bw / 2, -bh / 4, bw, bh / 2);
            // 白芯
            g.fillStyle = 'rgba(255,255,255,0.9)';
            g.fillRect(-bw / 2, -Math.max(1.5, bh * 0.12), bw, Math.max(3, bh * 0.24));
            // 边缘电花
            if (Math.floor(now / 45 + seed) % 3 === 0) {
              g.fillStyle = '#ffffff';
              g.fillRect(-bw / 2 + rng() * bw, -bh / 2 - 2, 2, 2);
              g.fillRect(-bw / 2 + rng() * bw, bh / 2, 2, 2);
            }
          }
          break;
        }
        case 'static': {
          const w = b.w || 12, h = b.h || 12;
          if (warning) {
            g.strokeStyle = 'rgba(232,230,221,0.55)';
            g.lineWidth = 1.5;
            g.strokeRect(b.x - w / 2, b.y - h / 2, w, h);
          } else {
            g.fillStyle = b.color;
            g.fillRect(b.x - w / 2, b.y - h / 2, w, h);
            // 闪电裂纹
            g.strokeStyle = Math.floor(now / 40 + seed) % 2 === 0 ? '#ffffff' : '#9a9890';
            g.lineWidth = 1.5;
            g.beginPath();
            const x0 = b.x - w / 2 + 2;
            const y0 = b.y - h / 2 + 2;
            g.moveTo(x0 + (seed % 5), y0);
            g.lineTo(x0 + ((seed * 7) % 9), y0 + h / 2);
            g.lineTo(x0 + ((seed * 3) % 9), y0 + h - 2);
            g.stroke();
          }
          break;
        }
        case 'tent': {
          const w = b.w || 20, h = b.h || 20;
          if (warning) {
            g.strokeStyle = 'rgba(232,230,221,0.7)';
            g.lineWidth = 2;
            g.setLineDash([6, 4]);
            g.strokeRect(b.x - w / 2, b.y - h / 2, w, h);
            g.setLineDash([]);
          } else {
            // 主体
            g.fillStyle = '#14171c';
            g.fillRect(b.x - w / 2, b.y - h / 2, w, h);
            g.strokeStyle = '#3a4048';
            g.lineWidth = 2;
            g.strokeRect(b.x - w / 2, b.y - h / 2, w, h);
            // 吸盘（呼吸）
            g.globalAlpha = 0.7;
            g.fillStyle = '#58606c';
            for (let sx = -w / 2 + 5; sx < w / 2 - 2; sx += 8) {
              for (let sy = -h / 2 + 5; sy < h / 2 - 2; sy += 8) {
                g.beginPath();
                g.arc(b.x + sx, b.y + sy, 1.6 + Math.sin(now / 120 + sx + sy) * 0.5, 0, PI2);
                g.fill();
              }
            }
            g.globalAlpha = 1;
          }
          break;
        }
        case 'word': {
          const jx = Math.sin(now / 95 + seed) * 1.5;
          const jy = Math.cos(now / 120 + seed) * 1.2;
          g.globalAlpha = warning ? 0.42 : 1;
          // 辉光字
          g.globalAlpha *= 1;
          drawText(g, b.word || '?', b.x - 8 + jx + 1, b.y - 9 + jy + 1, glow, 16, true);
          drawText(g, b.word || '?', b.x - 8 + jx, b.y - 9 + jy, b.color, 16, true);
          g.globalAlpha = 1;
          break;
        }
        case 'hand': {
          g.translate(b.x, b.y);
          const wig = Math.sin(now / 70 + seed) * 0.25;
          g.rotate(wig * 0.3);
          g.fillStyle = b.color;
          // 掌
          g.beginPath(); g.arc(0, 0, b.r, 0, PI2); g.fill();
          // 五指（摆动）
          g.strokeStyle = b.color;
          g.lineWidth = 2.5;
          g.lineCap = 'round';
          for (let k = -2; k <= 2; k++) {
            const fa = -Math.PI / 2 + k * 0.42 + wig * (k % 2 ? 1 : -1);
            g.beginPath();
            g.moveTo(Math.cos(fa) * b.r * 0.7, Math.sin(fa) * b.r * 0.7);
            g.lineTo(Math.cos(fa) * (b.r + 8), Math.sin(fa) * (b.r + 8));
            g.stroke();
          }
          g.lineCap = 'butt';
          // 掌心纹
          g.strokeStyle = 'rgba(0,0,0,0.3)';
          g.lineWidth = 1;
          g.beginPath(); g.arc(0, 1, b.r * 0.45, 0.4, Math.PI - 0.4); g.stroke();
          break;
        }
        /* ---------------- v2 新弹型 ---------------- */
        case 'bone': {
          g.translate(b.x, b.y);
          g.rotate(b.angle ?? Math.atan2(b.vy, b.vx));
          const L = b.w || 26, R = (b.h || 8) / 2;
          if (warning) {
            g.globalAlpha = 0.5;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.strokeRect(-L / 2, -R - 2, L, R * 2 + 4);
          } else {
            // 骨干
            g.fillStyle = b.color;
            g.fillRect(-L / 2 + R * 0.8, -R * 0.55, L - R * 1.6, R * 1.1);
            // 四个骨节球
            const knob = (kx: number, ky: number) => {
              g.beginPath(); g.arc(kx, ky, R * 0.72, 0, PI2); g.fill();
            };
            knob(-L / 2 + R * 0.8, -R * 0.62);
            knob(-L / 2 + R * 0.8, R * 0.62);
            knob(L / 2 - R * 0.8, -R * 0.62);
            knob(L / 2 - R * 0.8, R * 0.62);
            // 高光
            g.fillStyle = 'rgba(255,255,255,0.75)';
            g.fillRect(-L / 2 + R, -R * 0.5, L - R * 2, R * 0.34);
          }
          break;
        }
        case 'ring': {
          if (warning) {
            g.globalAlpha = 0.4 + Math.sin(now / 50 + seed) * 0.2;
            g.fillStyle = b.color;
            g.beginPath(); g.arc(b.x, b.y, 3 + Math.sin(now / 60) * 1.5, 0, PI2); g.fill();
            g.strokeStyle = b.color; g.lineWidth = 1;
            g.beginPath(); g.arc(b.x, b.y, 9, 0, PI2); g.stroke();
          } else {
            // 主环
            g.strokeStyle = b.color;
            g.lineWidth = 5;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, PI2); g.stroke();
            // 内亮环
            g.strokeStyle = 'rgba(255,255,255,0.75)';
            g.lineWidth = 1.5;
            g.beginPath(); g.arc(b.x, b.y, b.r - 2, 0, PI2); g.stroke();
            // 外淡环
            g.globalAlpha = 0.3;
            g.strokeStyle = b.color;
            g.lineWidth = 2;
            g.beginPath(); g.arc(b.x, b.y, b.r + 5, 0, PI2); g.stroke();
            g.globalAlpha = 1;
          }
          break;
        }
        case 'saw': {
          g.translate(b.x, b.y);
          g.rotate(b.angle || 0);
          if (warning) {
            g.globalAlpha = 0.45 + Math.sin(now / 45 + seed) * 0.2;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.setLineDash([6, 5]);
            g.beginPath(); g.arc(0, 0, b.r + 4, 0, PI2); g.stroke();
            g.setLineDash([]);
          } else {
            // 锯齿盘
            g.fillStyle = b.color;
            g.beginPath();
            const teeth = 9;
            for (let k = 0; k < teeth * 2; k++) {
              const aa = (k / (teeth * 2)) * PI2;
              const rr = k % 2 === 0 ? b.r * 1.22 : b.r * 0.88;
              const px = Math.cos(aa) * rr, py = Math.sin(aa) * rr;
              if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.closePath(); g.fill();
            // 中孔 + 阴影
            g.fillStyle = 'rgba(0,0,0,0.4)';
            g.beginPath(); g.arc(0, 0, b.r * 0.34, 0, PI2); g.fill();
            g.fillStyle = 'rgba(255,255,255,0.8)';
            g.fillRect(-1.5, -b.r * 0.75, 3, b.r * 0.4);
          }
          break;
        }
        case 'eye': {
          if (warning) {
            g.globalAlpha = 0.5;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, PI2); g.stroke();
          } else {
            // 眼球
            g.fillStyle = '#e8e6dd';
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, PI2); g.fill();
            // 血丝
            g.strokeStyle = 'rgba(200,60,60,0.5)';
            g.lineWidth = 1;
            for (let k = 0; k < 3; k++) {
              const aa = seed * 0.7 + k * 2.1;
              g.beginPath();
              g.moveTo(b.x + Math.cos(aa) * b.r, b.y + Math.sin(aa) * b.r);
              g.lineTo(b.x + Math.cos(aa) * b.r * 0.55, b.y + Math.sin(aa) * b.r * 0.55);
              g.stroke();
            }
            // 瞳孔追踪灵魂
            const dx = this.soul.x - b.x, dy = this.soul.y - b.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            const px = b.x + (dx / d) * b.r * 0.4, py = b.y + (dy / d) * b.r * 0.4;
            g.fillStyle = b.color;
            g.beginPath(); g.arc(px, py, b.r * 0.5, 0, PI2); g.fill();
            g.fillStyle = '#0a0e12';
            g.beginPath(); g.arc(px, py, b.r * 0.26, 0, PI2); g.fill();
            // 眨眼（每 2.4s 一次）
            const blinkP = (now / 240 + seed) % 1;
            if (blinkP < 0.09) {
              g.fillStyle = '#c9b8a8';
              g.beginPath(); g.arc(b.x, b.y, b.r + 1, 0, PI2); g.fill();
            }
          }
          break;
        }
        case 'cross': {
          g.translate(b.x, b.y);
          g.rotate(b.angle || 0);
          const s = b.r * 0.9;
          if (warning) {
            g.globalAlpha = 0.5;
            g.strokeStyle = b.color; g.lineWidth = 1.5;
            g.strokeRect(-s, -s, s * 2, s * 2);
          } else {
            g.fillStyle = b.color;
            g.fillRect(-s, -s * 0.34, s * 2, s * 0.68);
            g.fillRect(-s * 0.34, -s, s * 0.68, s * 2);
            g.fillStyle = 'rgba(255,255,255,0.7)';
            g.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.fillRect(-s, s * 0.2, s * 2, s * 0.14);
          }
          break;
        }
      }
      g.restore();
    }
  }

  /* ---------------- v2 敌人环境装饰（活着的感觉） ---------------- */

  private drawEnemyDecor(g: CanvasRenderingContext2D, e: BattleEnemy, x: number, y: number, spr: HTMLCanvasElement) {
    const now = Date.now();
    const h = spr.height, w = spr.width;
    switch (e.def.id) {
      case 'scp096': {
        // 泪流（两道，从面部滑落）
        g.fillStyle = '#bfe8f0';
        for (let k = 0; k < 2; k++) {
          const lx = x - 6 + k * 12;
          const ph = ((now / 420 + k * 0.5) % 1);
          const ly = y - h * 0.78 + ph * h * 0.34;
          g.globalAlpha = 0.85 - ph * 0.7;
          g.fillRect(lx, ly, 2, 4);
          g.fillRect(lx - 1, ly + 5, 1, 2);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'scp682': {
        // 吻部热气（呼吸节律）
        const mx = x - w * 0.34, my = y - h * 0.42;
        for (let k = 0; k < 3; k++) {
          const ph = ((now / 1600 + k * 0.33) % 1);
          g.globalAlpha = 0.16 * (1 - ph);
          g.fillStyle = '#d8e2e6';
          g.beginPath();
          g.arc(mx - ph * 14, my - ph * 16, 3 + ph * 5, 0, Math.PI * 2);
          g.fill();
        }
        // 眼睛红光（周期闪）
        const gl = (now / 2600) % 1;
        if (gl < 0.12) {
          g.globalAlpha = 0.9;
          g.fillStyle = '#ff4a5a';
          g.fillRect(x - w * 0.26, y - h * 0.72, 3, 2);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'flickerer': {
        // 风化落尘
        g.fillStyle = '#8f9aa3';
        for (let k = 0; k < 4; k++) {
          const ph = ((now / 1900 + k * 0.25) % 1);
          g.globalAlpha = 0.35 * (1 - ph);
          g.fillRect(x - w * 0.4 + k * 11, y - h + 10 + ph * h, 2, 2);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'scp610': {
        // 蝇群环绕
        g.fillStyle = '#3a3020';
        for (let k = 0; k < 2; k++) {
          const aa = now / 300 + k * Math.PI;
          g.globalAlpha = 0.8;
          g.fillRect(x + Math.cos(aa) * w * 0.42 - 1, y - h * 0.5 + Math.sin(aa * 1.7) * 12 - 1, 2, 2);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'scp1440': {
        // 虚空浮尘（从脚下升起）
        g.fillStyle = '#b06fd8';
        for (let k = 0; k < 5; k++) {
          const ph = ((now / 2100 + k * 0.2) % 1);
          g.globalAlpha = 0.5 * (1 - ph);
          g.fillRect(x - w * 0.4 + k * 9, y - 6 - ph * h * 0.8, 2, 2);
        }
        // 一张漂浮的骨牌
        const cy = y - h * 0.92 + Math.sin(now / 500) * 3;
        g.globalAlpha = 0.9;
        g.fillStyle = '#e8ddc0';
        g.fillRect(x + w * 0.42, cy, 7, 9);
        g.fillStyle = '#c8a03a';
        g.fillRect(x + w * 0.42 + 1, cy + 1, 5, 7);
        g.globalAlpha = 1;
        break;
      }
      case 'shadow': {
        // 眼睛眨闪（随机位置）
        const ph = Math.floor(now / 650);
        for (let k = 0; k < 2; k++) {
          const s1 = (ph * 37 + k * 91) % 100 / 100;
          const s2 = (ph * 61 + k * 17) % 100 / 100;
          if (s1 > 0.55) {
            g.globalAlpha = 0.9;
            g.fillStyle = '#ffffff';
            g.fillRect(x - w * 0.3 + s2 * w * 0.6, y - h * 0.85 + s1 * h * 0.6, 2, 2);
          }
        }
        g.globalAlpha = 1;
        break;
      }
      case 'mtf': case 'elite': case 'sigma': {
        // 目镜扫光（周期掠过）
        const ph = (now / 2400) % 1;
        if (ph < 0.18) {
          g.globalAlpha = 0.9;
          g.fillStyle = '#ffffff';
          const vx = x - 8 + (ph / 0.18) * 16;
          g.fillRect(vx, y - h * 0.74, 3, 2);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'scp3199': {
        // 脚边卵泡
        g.fillStyle = '#d8e2e6';
        const ph = (now / 1100) % 1;
        if (ph < 0.5) {
          g.globalAlpha = 0.6;
          g.beginPath(); g.arc(x + w * 0.42, y - 5 - Math.sin(now / 300) * 2, 2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'blob': {
        // 表面气泡
        const ph = (now / 1300) % 1;
        g.globalAlpha = 0.7 * (1 - ph);
        g.fillStyle = '#e8e6dd';
        g.beginPath();
        g.arc(x + w * 0.2, y - h * (0.55 + ph * 0.3), 1.5 + ph * 2, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        break;
      }
    }
  }

  /* ---------------- v2 招式名横幅 ---------------- */

  private drawAtkBanner(g: CanvasRenderingContext2D) {
    const b = this.atkBanner!;
    const total = 1.35;
    const t = total - b.t;                 // 已进行时间
    const fadeIn = clamp(t / 0.12, 0, 1);
    const fadeOut = clamp(b.t / 0.3, 0, 1);
    const a = Math.min(fadeIn, fadeOut);
    g.globalAlpha = a;
    // 滑入位移
    const slide = (1 - fadeIn) * 140;
    const cx = W / 2 + slide * 0.4;
    const cy = 196;
    // 背景条
    const bw = 320;
    g.fillStyle = 'rgba(2,3,4,0.72)';
    g.fillRect(cx - bw / 2, cy - 4, bw, 34);
    // 双斜线装饰
    g.strokeStyle = b.color;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx - bw / 2 - 26, cy + 26); g.lineTo(cx - bw / 2 + 2, cy - 4);
    g.moveTo(cx + bw / 2 + 26, cy + 26); g.lineTo(cx + bw / 2 - 2, cy - 4);
    g.stroke();
    // 主题色小方块
    g.fillStyle = b.color;
    g.fillRect(cx - bw / 2 + 8, cy + 6, 14, 14);
    g.fillStyle = '#0a0e12';
    g.fillRect(cx - bw / 2 + 11, cy + 9, 8, 8);
    // 招式名
    const name = b.name || '???';
    drawText(g, name, cx - name.length * 12 + 22, cy + 5, b.color, 22, true);
    // 前冲阶段的冲击线
    if (t < 0.5) {
      g.globalAlpha = a * (1 - t / 0.5);
      g.strokeStyle = b.color;
      g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        const ly = cy + 4 + k * 8;
        const lx = cx - bw / 2 - 40 - k * 14 + t * 260;
        g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + 26, ly); g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

'''

src = src[:start] + NEW + src[end:]
open(P, 'w', encoding='utf-8').write(src)
print('drawBullets replaced + decor/banner added. New line count:', len(src.splitlines()))
