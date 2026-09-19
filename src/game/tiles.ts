/* ============================================================
 * SCP-5000：绝对排斥 —— 程序化地形贴图（32×32，冷色低饱和）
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

export function initTiles() {
  if ((TILES as any)._inited) return;
  (TILES as any)._inited = true;

  /* ---- 自然地形 ---- */
  TILES.grass = {
    cv: mk((g, r) => {
      g.fillStyle = '#28331f';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#223018', '#2e3b24', '#1f2b16'], 60);
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(r() * 30), y = Math.floor(r() * 30);
        g.fillStyle = '#39482c';
        g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2);
      }
    }),
  };
  TILES.grassTall = {
    encounter: true,
    cv: mk((g, r) => {
      g.fillStyle = '#242f1c';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#1e2a15', '#2a3820'], 50);
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(r() * 31), y = Math.floor(r() * 24);
        g.fillStyle = '#41522f';
        g.fillRect(x, y, 2, 8);
        g.fillStyle = '#4d6038';
        g.fillRect(x, y, 1, 5);
      }
    }),
  };
  TILES.dirt = {
    cv: mk((g, r) => {
      g.fillStyle = '#453c30';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#3c342a', '#4e4437', '#352e25'], 55);
    }),
  };
  TILES.road = {
    cv: mk((g, r) => {
      g.fillStyle = '#34373b';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#2e3135', '#3b3e43'], 40);
      // 裂缝
      g.strokeStyle = '#23262a';
      g.beginPath();
      g.moveTo(4, 2); g.lineTo(10, 12); g.lineTo(8, 24);
      g.moveTo(22, 6); g.lineTo(26, 18);
      g.stroke();
    }),
  };
  TILES.sand = {
    cv: mk((g, r) => {
      g.fillStyle = '#6e6448';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#655c42', '#786d50', '#5d5540'], 55);
      g.strokeStyle = '#7d7355';
      g.beginPath();
      g.moveTo(0, 10); g.quadraticCurveTo(16, 6, 32, 12);
      g.moveTo(0, 24); g.quadraticCurveTo(16, 20, 32, 26);
      g.stroke();
    }),
  };
  TILES.water = {
    fps: 2,
    cv: mk((g, r, f) => {
      g.fillStyle = '#17303d';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#142a36', '#1b3644'], 30);
      g.strokeStyle = '#2b5468';
      g.beginPath();
      const off = f === 0 ? 0 : 6;
      g.moveTo(2, (8 + off) % 32); g.quadraticCurveTo(16, (4 + off) % 32, 30, (8 + off) % 32);
      g.moveTo(2, (22 + off) % 32); g.quadraticCurveTo(16, (18 + off) % 32, 30, (22 + off) % 32);
      g.stroke();
    }, 2),
  };
  TILES.rubble = {
    encounter: true,
    cv: mk((g, r) => {
      g.fillStyle = '#3c3a36';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#35332f', '#44423d'], 45);
      for (let i = 0; i < 7; i++) {
        const x = Math.floor(r() * 26), y = Math.floor(r() * 26);
        g.fillStyle = '#57544d';
        g.fillRect(x, y, 3 + Math.floor(r() * 4), 2 + Math.floor(r() * 3));
        g.fillStyle = '#2a2825';
        g.fillRect(x + 1, y + 1, 2, 2);
      }
    }),
  };
  TILES.rock = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#4a4d52';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#3f4247', '#55585e'], 40);
      g.fillStyle = '#5d6167';
      g.fillRect(0, 0, 32, 5);
      g.fillStyle = '#33363a';
      g.fillRect(0, 27, 32, 5);
    }),
  };

  /* ---- Site 设施 ---- */
  TILES.metal = {
    cv: mk((g, r) => {
      g.fillStyle = '#282f36';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#1f242a';
      g.strokeRect(0.5, 0.5, 31, 31);
      noise(g, r, ['#242a30', '#2c343c'], 22);
      // 铆钉
      g.fillStyle = '#3a434d';
      g.fillRect(2, 2, 2, 2); g.fillRect(27, 2, 2, 2);
      g.fillRect(2, 27, 2, 2); g.fillRect(27, 27, 2, 2);
    }),
  };
  TILES.metalAlt = {
    cv: mk((g, r) => {
      g.fillStyle = '#242a31';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#1c2127';
      g.strokeRect(0.5, 0.5, 31, 31);
      noise(g, r, ['#20262c', '#282f36'], 22);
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
      noise(g, r, ['#1a2026', '#151a1f'], 30);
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
      noise(g, r, ['#2f343a', '#383d42'], 14);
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
      noise(g, r, ['#161b20', '#1e242b'], 26);
      g.fillStyle = '#10141a';
      g.fillRect(0, 29, 32, 3);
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
      noise(g, r, ['#151a1f'], 10);
    }),
  };

  /* ---- 城市 ---- */
  TILES.asphalt = {
    cv: mk((g, r) => {
      g.fillStyle = '#2c2f32';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#27292c', '#323538'], 42);
      g.strokeStyle = '#1f2124';
      g.beginPath();
      g.moveTo(6, 0); g.lineTo(14, 16); g.lineTo(10, 32);
      g.moveTo(24, 0); g.lineTo(28, 20);
      g.stroke();
    }),
  };
  TILES.sidewalk = {
    cv: mk((g, r) => {
      g.fillStyle = '#44474a';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#33363a';
      g.strokeRect(0.5, 0.5, 31, 31);
      g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 32); g.stroke();
      noise(g, r, ['#3f4245', '#494c4f'], 20);
    }),
  };
  TILES.cityWall = {
    solid: true, dark: true,
    cv: mk((g, r) => {
      g.fillStyle = '#33312d';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#45433e';
      g.fillRect(0, 0, 32, 5);
      g.fillStyle = '#3d3b37';
      g.fillRect(0, 5, 32, 3);
      noise(g, r, ['#2d2b28', '#383632', '#4a4842'], 34);
      // 窗户残骸
      g.fillStyle = '#15130f';
      g.fillRect(5, 10, 6, 8);
      g.fillRect(21, 12, 6, 8);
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
      noise(g, r, ['#11161b', '#171d24'], 20);
      g.strokeStyle = '#1d3a3f';
      g.beginPath();
      g.moveTo(0, 16); g.lineTo(16, 16); g.lineTo(16, 32);
      g.stroke();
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
      noise(g, r, ['#0a0e12'], 16);
      g.fillStyle = '#070a0d';
      g.fillRect(0, 29, 32, 3);
    }),
  };
  TILES.voidT = {
    cv: mk((g, r) => {
      g.fillStyle = '#05070a';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 4; i++) {
        if (r() < 0.5) {
          g.fillStyle = r() < 0.3 ? '#8fb8c8' : '#3a4a56';
          g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1);
        }
      }
    }),
  };
  TILES.pitFloor = {
    cv: mk((g, r) => {
      g.fillStyle = '#0a0c10';
      g.fillRect(0, 0, 32, 32);
      noise(g, r, ['#080a0d', '#0d1015'], 16);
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
      noise(g, r, ['#463826', '#54432f'], 24);
    }),
  };
}

/** 绘制单个地砖（带简单缓存索引） */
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
