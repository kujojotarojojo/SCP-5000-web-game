/* ============================================================
 * SCP-5000：绝对排斥 —— 程序化地形贴图（32×32，冷色低饱和 · 增强版）
 * ============================================================ */

import { mulberry } from './core';

export interface TileDef {
  solid?: boolean;        // 阻挡
  encounter?: boolean;    // 随机遇敌区
  dark?: boolean;         // 阻挡光照（墙体）
  cv: HTMLCanvasElement[]; // 动画帧
  fps?: number;
}

export const TILES: Record<string, TileDef> = {};

function mk(draw: (g: CanvasRenderingContext2D, rnd: () => number, frame: number) => void, frames = 1): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let f = 0; f < frames; f++) {
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    const g = cv.getContext('2d')!;
    draw(g, mulberry(1234 + f * 77), f);
    out.push(cv);
  }
  return out;
}

function noise(g: CanvasRenderingContext2D, rnd: () => number, colors: string[], n = 40, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), size, size);
  }
}

/** 草叶（带帧偏移的摆动） */
function blades(g: CanvasRenderingContext2D, rnd: () => number, n: number, frame: number) {
  const sway = frame === 1 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * 30), y = Math.floor(rnd() * 24);
    const h = 3 + Math.floor(rnd() * 3);
    g.fillStyle = '#39482c';
    g.fillRect(x + sway, y, 1, h);
    g.fillStyle = '#46583a';
    g.fillRect(x + 1 + sway, y + 1, 1, h - 1);
    if (rnd() < 0.25) { g.fillStyle = '#546a3f'; g.fillRect(x + sway, y - 1, 1, 1); }
  }
}

export function initTiles() {
  if ((TILES as any)._inited) return;
  (TILES as any)._inited = true;

  /* ---- 自然地形 ---- */
  TILES.grass = {
    fps: 1,
    cv: mk((g, r, f) => {
      // 底色微渐变
      const grd = g.createLinearGradient(0, 0, 0, 32);
      grd.addColorStop(0, '#2a3521');
      grd.addColorStop(1, '#243019');
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#223018', '#2e3b24', '#1f2b16', '#31402a'], 46);
      blades(g, r, 6, f);
      // 小花点
      if (r() < 0.5) {
        g.fillStyle = '#58683c';
        const fx = 2 + Math.floor(r() * 28), fy = 2 + Math.floor(r() * 28);
        g.fillRect(fx, fy, 1, 1); g.fillRect(fx - 1, fy + 1, 1, 1); g.fillRect(fx + 1, fy + 1, 1, 1);
      }
    }, 2),
  };
  TILES.grassTall = {
    encounter: true,
    fps: 2,
    cv: mk((g, r, f) => {
      g.fillStyle = '#242f1c';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#1e2a15', '#2a3820'], 42);
      const sway = f === 1 ? 1 : 0;
      for (let i = 0; i < 13; i++) {
        const x = Math.floor(r() * 30), y = Math.floor(r() * 20);
        const h = 9 + Math.floor(r() * 5);
        g.fillStyle = '#3d4f2b';
        g.fillRect(x, y, 2, h);
        g.fillStyle = '#4d6038';
        g.fillRect(x, y, 1, h - 3);
        g.fillStyle = '#5d7242';
        g.fillRect(x + sway, y, 1, 2);
      }
    }, 2),
  };
  TILES.dirt = {
    cv: mk((g, r) => {
      g.fillStyle = '#453c30';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#3c342a', '#4e4437', '#352e25', '#524838'], 50);
      // 小石子
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#5a5142';
        g.fillRect(Math.floor(r() * 30), Math.floor(r() * 30), 2, 1);
      }
    }),
  };
  TILES.road = {
    cv: mk((g, r) => {
      g.fillStyle = '#34373b';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#2e3135', '#3b3e43', '#292c30'], 38);
      // 修补沥青块
      if (r() < 0.35) {
        const px = Math.floor(r() * 20), py = Math.floor(r() * 20);
        g.fillStyle = '#31343a';
        g.fillRect(px, py, 8 + Math.floor(r() * 6), 6 + Math.floor(r() * 5));
        g.strokeStyle = '#25282c';
        g.strokeRect(px + 0.5, py + 0.5, 8, 6);
      }
      // 裂缝
      g.strokeStyle = '#23262a';
      g.beginPath();
      g.moveTo(4, 2); g.lineTo(10, 12); g.lineTo(8, 24);
      g.moveTo(22, 6); g.lineTo(26, 18);
      g.stroke();
      // 褪色中线（每 4 块出现一段）
      if (r() < 0.3) {
        g.fillStyle = 'rgba(190,170,90,0.28)';
        g.fillRect(6, 14, 10, 2);
        g.fillRect(20, 14, 6, 2);
      }
      // 轮胎磨痕
      g.fillStyle = 'rgba(40,43,47,0.6)';
      g.fillRect(0, 13, 32, 2); g.fillRect(0, 20, 32, 2);
      // 碎石
      if (r() < 0.4) { g.fillStyle = '#4a4e54'; g.fillRect(Math.floor(r() * 30), Math.floor(r() * 30), 1, 1); }
    }),
  };
  TILES.sand = {
    cv: mk((g, r) => {
      g.fillStyle = '#6e6448';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#655c42', '#786d50', '#5d5540', '#7d7355'], 46);
      // 沙纹
      g.strokeStyle = 'rgba(125,115,85,0.7)';
      g.beginPath();
      g.moveTo(0, 10); g.quadraticCurveTo(16, 6, 32, 12);
      g.moveTo(0, 24); g.quadraticCurveTo(16, 20, 32, 26);
      g.stroke();
      // 风滚草刺
      if (r() < 0.3) {
        g.fillStyle = '#57503a';
        const bx = Math.floor(r() * 28), by = Math.floor(r() * 28);
        g.fillRect(bx, by, 3, 1); g.fillRect(bx + 1, by - 1, 1, 3);
      }
    }),
  };
  TILES.water = {
    fps: 4,
    cv: mk((g, r, f) => {
      const grd = g.createLinearGradient(0, 0, 0, 32);
      grd.addColorStop(0, '#17313e');
      grd.addColorStop(1, '#12293a');
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#142a36', '#1b3644'], 24);
      g.strokeStyle = '#2b5468';
      g.lineWidth = 1;
      g.beginPath();
      const off = [0, 4, 8, 12][f];
      g.moveTo(2, (8 + off) % 32); g.quadraticCurveTo(16, (4 + off) % 32, 30, (8 + off) % 32);
      g.moveTo(2, (22 + off) % 32); g.quadraticCurveTo(16, (18 + off) % 32, 30, (22 + off) % 32);
      g.stroke();
      // 浪尖亮线
      g.strokeStyle = 'rgba(140,200,220,0.25)';
      g.beginPath();
      g.moveTo(4, (7 + off) % 32); g.quadraticCurveTo(16, (3 + off) % 32, 28, (7 + off) % 32);
      g.stroke();
      // 高光碎点
      g.fillStyle = 'rgba(120,180,200,0.4)';
      g.fillRect((5 + off * 3) % 30, (15 + off) % 30, 2, 1);
      if (r() < 0.5) g.fillRect((22 + off * 2) % 30, (25 + off) % 30, 1, 1);
    }, 4),
  };
  TILES.rubble = {
    encounter: true,
    cv: mk((g, r) => {
      g.fillStyle = '#3c3a36';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#35332f', '#44423d', '#2f2d2a'], 40);
      for (let i = 0; i < 8; i++) {
        const x = Math.floor(r() * 25), y = Math.floor(r() * 25);
        const w = 3 + Math.floor(r() * 5), h = 2 + Math.floor(r() * 4);
        g.fillStyle = '#57544d';
        g.fillRect(x, y, w, h);
        g.fillStyle = '#67645c';
        g.fillRect(x, y, w, 1);
        g.fillStyle = '#2a2825';
        g.fillRect(x + 1, y + h - 1, w - 2, 1);
      }
    }),
  };
  TILES.rock = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#4a4d52';
      g.fillRect(0, 0, 32, 32);
      // 顶部受光面
      const grd = g.createLinearGradient(0, 0, 0, 32);
      grd.addColorStop(0, 'rgba(120,126,134,0.5)');
      grd.addColorStop(0.3, 'rgba(90,95,102,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#3f4247', '#55585e', '#3a3d42'], 36);
      // 地质层理
      g.strokeStyle = '#3d4046';
      g.beginPath();
      g.moveTo(0, 14); g.lineTo(32, 12);
      g.moveTo(0, 22); g.lineTo(32, 24);
      g.stroke();
      g.fillStyle = '#5d6167';
      g.fillRect(0, 0, 32, 3);
      g.fillStyle = '#33363a';
      g.fillRect(0, 29, 32, 3);
    }),
  };

  /* ---- Site 设施 ---- */
  TILES.metal = {
    cv: mk((g, r) => {
      g.fillStyle = '#282f36';
      g.fillRect(0, 0, 32, 32);
      // 面板拼缝
      g.strokeStyle = '#1f242a';
      g.strokeRect(0.5, 0.5, 31, 31);
      g.beginPath(); g.moveTo(0, 16.5); g.lineTo(32, 16.5); g.stroke();
      noise(g, r, ['#242a30', '#2c343c', '#2a3139'], 20);
      // 铆钉 + 磨损
      g.fillStyle = '#3a434d';
      g.fillRect(2, 2, 2, 2); g.fillRect(27, 2, 2, 2);
      g.fillRect(2, 27, 2, 2); g.fillRect(27, 27, 2, 2);
      g.fillStyle = '#454f5a';
      g.fillRect(2, 2, 2, 1); g.fillRect(27, 2, 2, 1);
      if (r() < 0.3) { g.fillStyle = 'rgba(60,68,78,0.5)'; g.fillRect(Math.floor(r() * 24) + 4, 18, 3, 6); }
    }),
  };
  TILES.metalAlt = {
    cv: mk((g, r) => {
      g.fillStyle = '#242a31';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#1c2127';
      g.strokeRect(0.5, 0.5, 31, 31);
      noise(g, r, ['#20262c', '#282f36', '#262d34'], 22);
      // 十字加固筋
      g.strokeStyle = '#2a323b';
      g.beginPath();
      g.moveTo(16, 0); g.lineTo(16, 32); g.moveTo(0, 16); g.lineTo(32, 16);
      g.stroke();
    }),
  };
  TILES.metalWall = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#171c21';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#2c343d';
      g.fillRect(0, 0, 32, 6);
      g.fillStyle = '#3d4750';
      g.fillRect(0, 6, 32, 2);
      // 顶缘灯带（微弱）
      g.fillStyle = 'rgba(120,180,190,0.12)';
      g.fillRect(0, 8, 32, 1);
      // 竖向筋
      for (let x = 3; x < 32; x += 8) {
        g.fillStyle = '#1d242b';
        g.fillRect(x, 10, 2, 19);
        g.fillStyle = '#232b33';
        g.fillRect(x + 2, 10, 1, 19);
      }
      noise(g, r, ['#1a2026', '#151a1f', '#20272e'], 26);
      // 铆钉
      g.fillStyle = '#333d47';
      for (let x = 6; x < 32; x += 12) g.fillRect(x, 13, 2, 2);
      g.fillStyle = '#10141a';
      g.fillRect(0, 29, 32, 3);
    }),
  };
  TILES.labFloor = {
    cv: mk((g, r) => {
      g.fillStyle = '#33383d';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#262a2e';
      g.strokeRect(0.5, 0.5, 15, 15);
      g.strokeRect(16.5, 0.5, 15, 15);
      g.strokeRect(0.5, 16.5, 15, 15);
      g.strokeRect(16.5, 16.5, 15, 15);
      // 高光缝
      g.strokeStyle = '#3b4147';
      g.beginPath(); g.moveTo(1, 1); g.lineTo(15, 1); g.stroke();
      noise(g, r, ['#2f343a', '#383d42', '#31363c'], 12);
      // 磨损刮痕
      if (r() < 0.25) { g.strokeStyle = 'rgba(45,50,56,0.8)'; g.beginPath(); const sx = Math.floor(r() * 20) + 4; g.moveTo(sx, 20); g.lineTo(sx + 6, 26); g.stroke(); }
    }),
  };
  TILES.labWall = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#1a2027';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#39434d';
      g.fillRect(0, 0, 32, 4);
      // 警示斜纹
      for (let i = -32; i < 32; i += 8) {
        g.fillStyle = (Math.floor(i / 8) % 2 === 0) ? '#8f7a26' : '#15181c';
        g.save();
        g.beginPath();
        g.rect(0, 4, 32, 6);
        g.clip();
        g.fillRect(i, 4, 4, 6);
        g.restore();
      }
      noise(g, r, ['#161b20', '#1e242b'], 24);
      // 底部踢脚 + 阴影
      g.fillStyle = '#10141a';
      g.fillRect(0, 27, 32, 5);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(0, 10, 32, 2);
    }),
  };
  TILES.hazard = {
    cv: mk((g, r) => {
      g.fillStyle = '#282f36';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#242a30', '#2c343c'], 18);
      for (let i = -32; i < 32; i += 8) {
        g.fillStyle = (Math.floor(i / 8) % 2 === 0) ? '#a08a2c' : '#10141a';
        g.fillRect(i, 12, 4, 8);
        g.fillRect(i + 32, 12, 4, 8);
      }
    }),
  };
  TILES.grate = {
    cv: mk((g, r) => {
      g.fillStyle = '#191e24';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#2a323b';
      for (let y = 2; y < 32; y += 6) g.fillRect(2, y, 28, 3);
      g.fillStyle = '#39434d';
      for (let y = 2; y < 32; y += 6) g.fillRect(2, y, 28, 1);
      noise(g, r, ['#151a1f'], 8);
    }),
  };
  /* 餐厅地板（黑白格 · 磨损） */
  TILES.cafeFloor = {
    cv: mk((g, r) => {
      const light = '#4a4c4e', dark = '#33353a';
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          g.fillStyle = (x + y) % 2 === 0 ? light : dark;
          g.fillRect(x * 16, y * 16, 16, 16);
        }
      }
      g.strokeStyle = '#26282c';
      g.strokeRect(0.5, 0.5, 31, 31);
      g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 32); g.moveTo(0, 16); g.lineTo(32, 16); g.stroke();
      noise(g, r, ['#404246', '#37393e', '#44464a'], 14);
      // 磨损斑
      if (r() < 0.4) { g.fillStyle = 'rgba(60,62,66,0.5)'; g.fillRect(Math.floor(r() * 24), Math.floor(r() * 24), 5, 4); }
    }),
  };
  /* 厨房地砖 */
  TILES.kitchen = {
    cv: mk((g, r) => {
      g.fillStyle = '#3d4348';
      g.fillRect(0, 0, 32, 32);
      // 网格小砖
      g.strokeStyle = '#2e343a';
      for (let y = 0.5; y < 32; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(32, y); g.stroke(); }
      for (let x = 0.5; x < 32; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 32); g.stroke(); }
      noise(g, r, ['#393f45', '#42484e'], 14);
      // 油渍
      if (r() < 0.3) { g.fillStyle = 'rgba(50,45,30,0.35)'; g.beginPath(); g.arc(8 + r() * 16, 8 + r() * 16, 3 + r() * 3, 0, 7); g.fill(); }
    }),
  };

  /* ---- 城市 ---- */
  TILES.asphalt = {
    cv: mk((g, r) => {
      g.fillStyle = '#2c2f32';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#27292c', '#323538', '#242629'], 40);
      g.strokeStyle = '#1f2124';
      g.beginPath();
      g.moveTo(6, 0); g.lineTo(14, 16); g.lineTo(10, 32);
      g.moveTo(24, 0); g.lineTo(28, 20);
      g.stroke();
      // 碎玻璃反光
      if (r() < 0.2) { g.fillStyle = 'rgba(150,170,180,0.25)'; g.fillRect(Math.floor(r() * 28), Math.floor(r() * 28), 2, 2); }
    }),
  };
  TILES.sidewalk = {
    cv: mk((g, r) => {
      g.fillStyle = '#44474a';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#33363a';
      g.strokeRect(0.5, 0.5, 31, 31);
      g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 32); g.stroke();
      noise(g, r, ['#3f4245', '#494c4f', '#3b3e41'], 18);
      // 裂缝
      if (r() < 0.4) { g.strokeStyle = '#35383c'; g.beginPath(); g.moveTo(Math.floor(r() * 12), 4); g.lineTo(Math.floor(r() * 20) + 12, 28); g.stroke(); }
    }),
  };
  TILES.cityWall = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#33312d';
      g.fillRect(0, 0, 32, 32);
      // 砖层
      for (let y = 0; y < 32; y += 8) {
        g.strokeStyle = '#28261f';
        g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(32, y + 0.5); g.stroke();
        const off = (y / 8) % 2 === 0 ? 0 : 8;
        for (let x = off; x < 32; x += 16) {
          g.beginPath(); g.moveTo(x + 0.5, y); g.lineTo(x + 0.5, y + 8); g.stroke();
        }
      }
      g.fillStyle = '#45433e';
      g.fillRect(0, 0, 32, 4);
      // 黑窗
      g.fillStyle = '#15130f';
      g.fillRect(5, 10, 6, 8);
      g.fillRect(21, 12, 6, 8);
      // 窗内微光
      if (r() < 0.3) { g.fillStyle = 'rgba(120,110,70,0.25)'; g.fillRect(21, 12, 3, 3); }
      noise(g, r, ['#2d2b28', '#383632', '#2a2825'], 26);
      g.fillStyle = '#10141a';
      g.fillRect(0, 29, 32, 3);
    }),
  };

  /* ---- 深层设施（Site-62C） ---- */
  TILES.coreFloor = {
    cv: mk((g, r) => {
      g.fillStyle = '#141a20';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#0f1318';
      g.strokeRect(0.5, 0.5, 31, 31);
      noise(g, r, ['#11161b', '#171d24'], 18);
      // 发光回路
      g.strokeStyle = '#1d3a3f';
      g.beginPath();
      g.moveTo(0, 16); g.lineTo(16, 16); g.lineTo(16, 32);
      g.moveTo(16, 0); g.lineTo(32, 0 + 16);
      g.stroke();
      g.fillStyle = '#2a5a5c';
      if (r() < 0.5) g.fillRect(Math.floor(r() * 28), Math.floor(r() * 28), 2, 2);
    }),
  };
  TILES.coreWall = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#0c1014';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#1c4a4a';
      g.beginPath();
      g.moveTo(4, 0); g.lineTo(4, 32);
      g.moveTo(28, 0); g.lineTo(28, 32);
      g.stroke();
      g.fillStyle = '#12403f';
      g.fillRect(10, 12, 12, 3);
      // 符文刻痕
      if (r() < 0.5) {
        g.strokeStyle = '#1a4040';
        g.beginPath();
        const cx2 = 8 + Math.floor(r() * 16);
        g.moveTo(cx2, 20); g.lineTo(cx2 + 3, 24); g.lineTo(cx2 - 1, 27);
        g.stroke();
      }
      noise(g, r, ['#0a0e12'], 14);
      g.fillStyle = '#070a0d';
      g.fillRect(0, 29, 32, 3);
    }),
  };
  TILES.voidT = {
    fps: 2,
    cv: mk((g, r, f) => {
      g.fillStyle = '#05070a';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 6; i++) {
        if (r() < 0.55) {
          g.fillStyle = r() < 0.3 ? '#8fb8c8' : r() < 0.6 ? '#3a4a56' : '#5a7a86';
          g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1);
        }
      }
      // 星光呼吸：偶数帧局部提亮（星图闪烁感）
      if (f === 1) {
        g.fillStyle = 'rgba(160,200,215,0.5)';
        for (let i = 0; i < 3; i++) {
          if (r() < 0.5) g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1);
        }
      }
      // 空间涟漪
      if (r() < 0.3) {
        g.strokeStyle = f === 0 ? 'rgba(90,140,160,0.15)' : 'rgba(120,170,190,0.22)';
        g.beginPath(); g.arc(Math.floor(r() * 32), Math.floor(r() * 32), 3 + r() * 4, 0, 7); g.stroke();
      }
    }, 2),
  };
  TILES.pitFloor = {
    cv: mk((g, r) => {
      g.fillStyle = '#0a0c10';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#080a0d', '#0d1015', '#0b0e12'], 16);
      // 裂纹
      if (r() < 0.4) { g.strokeStyle = '#101520'; g.beginPath(); g.moveTo(4, 4); g.lineTo(12 + r() * 8, 20 + r() * 8); g.stroke(); }
    }),
  };
  TILES.plank = {
    cv: mk((g, r) => {
      g.fillStyle = '#4c3d2c';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#3a2f22';
      g.beginPath();
      g.moveTo(0, 10.5); g.lineTo(32, 10.5);
      g.moveTo(0, 21.5); g.lineTo(32, 21.5);
      g.stroke();
      noise(g, r, ['#463826', '#54432f', '#43352a'], 22);
      // 木节
      if (r() < 0.4) {
        const kx = 4 + Math.floor(r() * 24), ky = 3 + Math.floor(r() * 26);
        g.fillStyle = '#3a2e20';
        g.fillRect(kx, ky, 2, 2);
        g.fillStyle = '#2e2418';
        g.fillRect(kx, ky, 1, 1);
      }
    }),
  };
}

/** 绘制单个地砖（带动画帧） */
export function drawTile(
  g: CanvasRenderingContext2D, id: string, x: number, y: number, time: number,
) {
  const t = TILES[id];
  if (!t) { g.fillStyle = '#000'; g.fillRect(x, y, 32, 32); return; }
  let idx = 0;
  if (t.cv.length > 1) {
    const fps = t.fps || 2;
    idx = Math.floor(time * fps) % t.cv.length;
  }
  g.drawImage(t.cv[idx], x, y);
}
