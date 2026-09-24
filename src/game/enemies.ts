/* ============================================================
 * SCP-5000：绝对排斥 —— 敌人定义 & 弹幕模式（传说之下式）
 * ============================================================ */

import { pick, rng, clamp } from './core';

/* ---------------- 弹幕结构 ---------------- */

export interface Bullet {
  x: number; y: number;
  vx: number; vy: number;
  r: number;                 // 半径（碰撞）
  dmg: number;
  color: string;
  type: 'circle' | 'shard' | 'beam' | 'static' | 'tent' | 'word' | 'orb' | 'hand';
  t: number;
  active: boolean;
  warn: number;              // 预警时间（>0 时无伤害）
  angle?: number;
  spin?: number;
  w?: number; h?: number;
  word?: string;
  grav?: number;
  life?: number;             // 存活时间
  bounces?: boolean;
  update?: (b: Bullet, bf: BF, dt: number) => void;
  hitOnce?: boolean;
  hasHit?: boolean;
}

export interface BFBox { x: number; y: number; w: number; h: number; tw: number; th: number; }

/** 战斗场 API（由 battle.ts 实现） */
export interface BF {
  box: BFBox;
  soul: { x: number; y: number };
  t: number;
  dt: number;
  state: Record<string, any>;
  spawn(b: Partial<Bullet>): Bullet;
  staticFx: number;          // 0~1 静电强度（被拉伸的人）
  flash: number;             // 黑闪
}

export interface Pattern {
  dur: number;
  boxW?: number;
  boxH?: number;
  init?: (bf: BF) => void;
  update: (bf: BF) => void;
}

/* ---------------- 弹幕工具 ---------------- */

function every(bf: BF, key: string, interval: number, fn: () => void, first = interval) {
  if (bf.state[key] === undefined) bf.state[key] = bf.t + first;
  while (bf.state[key] <= bf.t) {
    fn();
    bf.state[key] += interval;
  }
}

function aimed(bf: BF, from: { x: number; y: number }, spd: number): { vx: number; vy: number } {
  const a = Math.atan2(bf.soul.y - from.y, bf.soul.x - from.x);
  return { vx: Math.cos(a) * spd, vy: Math.sin(a) * spd };
}

/* ============================================================
 * 普通敌人
 * ============================================================ */

export interface ActDef {
  name: string;
  id: string;
  run: (e: BattleEnemy) => string | void;
}

export interface BattleEnemy {
  id: string;
  def: EnemyDef;
  hp: number;
  maxhp: number;
  dispHp: number;        // 血条显示值（缓动）
  pacified: number;
  turn: number;
  mood: number;
  flash: number;
  shake: number;
  dead: boolean;
  deadT: number;         // 死亡溶解计时
  spared: boolean;
  hpbarT: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  atk: number;
  def: number;
  sprite: string;
  yoff?: number;
  checkText: string;
  flavor: string[];
  talk: string[];
  acts: ActDef[];
  spareAt: number;
  patterns: Pattern[];
  noKill?: boolean;
  dust: string;
  onSpareText: string;
  onKillText: string;
}

/* ---------------- 闪烁者 ---------------- */

const flickererPatterns: Pattern[] = [
  { // 碎石雨
    dur: 6.5, boxW: 230, boxH: 150,
    update(bf) {
      every(bf, 'shard', 0.38, () => {
        for (let i = 0; i < 3; i++) {
          bf.spawn({
            x: bf.box.x + 14 + rng() * (bf.box.w - 28), y: bf.box.y - 6,
            vx: (rng() - 0.5) * 50, vy: 130 + rng() * 70,
            r: 5, dmg: 3, color: '#b9c2c9', type: 'shard', warn: 0.25,
          });
        }
      });
    },
  },
  { // 眨眼齐射
    dur: 7, boxW: 250, boxH: 140,
    update(bf) {
      every(bf, 'blink', 1.9, () => {
        bf.flash = 0.18;
        const edge = rng() < 0.5
          ? { x: bf.box.x + 10, y: bf.box.y + rng() * bf.box.h }
          : { x: bf.box.x + bf.box.w - 10, y: bf.box.y + rng() * bf.box.h };
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + rng() * 0.2;
          bf.spawn({
            x: edge.x, y: edge.y,
            vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
            r: 4, dmg: 3, color: '#8f9aa3', type: 'shard', warn: 0.35,
          });
        }
      });
    },
  },
];

/* ---------------- MTF ---------------- */

const mtfPatterns: Pattern[] = [
  { // 精准射击
    dur: 6.5, boxW: 260, boxH: 140,
    update(bf) {
      every(bf, 'shot', 0.55, () => {
        const from = { x: bf.soul.x + (rng() - 0.5) * 120, y: bf.box.y - 10 };
        const v = aimed(bf, from, 215);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 3, color: '#ffd93d', type: 'circle', warn: 0.22 });
      });
      every(bf, 'burst', 2.2, () => {
        for (let i = 0; i < 3; i++) {
          const from = { x: bf.box.x + bf.box.w / 2, y: bf.box.y - 10 };
          const v = aimed(bf, from, 230);
          bf.spawn({
            x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 3, color: '#ffd93d', type: 'circle', warn: 0.3 + i * 0.14,
          });
        }
      }, 1.2);
    },
  },
  { // 横扫激光
    dur: 7, boxW: 320, boxH: 120,
    update(bf) {
      every(bf, 'sweep', 2.4, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const b = bf.spawn({
          x: dir > 0 ? bf.box.x : bf.box.x + bf.box.w, y: bf.box.y + bf.box.h / 2,
          vx: dir * 170, vy: 0, r: 10, dmg: 4, color: '#e05252', type: 'beam', w: 18, h: bf.box.h, warn: 0.5,
        });
      });
      every(bf, 'aim', 0.9, () => {
        const from = { x: bf.box.x + bf.box.w / 2, y: bf.box.y - 10 };
        const v = aimed(bf, from, 200);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 3, color: '#ffd93d', type: 'circle', warn: 0.2 });
      });
    },
  },
];

/* ---------------- MTF 精英 ---------------- */

const elitePatterns: Pattern[] = [
  { // 旋转载荷
    dur: 7.5, boxW: 230, boxH: 190,
    update(bf) {
      every(bf, 'rot', 2.6, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const baseA = rng() * Math.PI * 2;
        for (let k = 0; k < 2; k++) {
          const b = bf.spawn({
            x: cx, y: cy, vx: 0, vy: 0, r: 9, dmg: 4, color: '#e05252', type: 'beam',
            w: 130, h: 8, angle: baseA + k * Math.PI / 2, spin: 0.9, warn: 0.55, life: 2.2,
          });
          b.update = (bb) => { if (bb.angle !== undefined && bb.spin) bb.angle += bb.spin * bf.dt; };
        }
      });
      every(bf, 'aim', 1.1, () => {
        const from = { x: bf.box.x + (rng() < 0.5 ? 8 : bf.box.w - 8), y: bf.box.y - 8 };
        const v = aimed(bf, from, 220);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 4, color: '#ffd93d', type: 'circle', warn: 0.22 });
      });
    },
  },
  { // 榴弹
    dur: 7, boxW: 250, boxH: 160,
    update(bf) {
      every(bf, 'nade', 1.5, () => {
        const tx = bf.box.x + 24 + rng() * (bf.box.w - 48);
        const b = bf.spawn({
          x: bf.soul.x, y: bf.box.y - 10, vx: (tx - bf.soul.x) / 0.9, vy: -60, grav: 380,
          r: 5, dmg: 4, color: '#e2b13c', type: 'orb', warn: 0,
        });
        b.update = (bb) => {
          if (bb.grav) bb.vy += bb.grav * bf.dt;
          if (bb.y > bf.box.y + bf.box.h - 6 && !bb.hasHit) {
            bb.hasHit = true; bb.vx = 0; bb.vy = 0; bb.r = 26; bb.color = '#e05252'; bb.type = 'circle';
            bb.warn = 0.55; bb.life = 0.85;
          }
        };
      });
    },
  },
];

/* ---------------- 异常实体 ---------------- */

const blobPatterns: Pattern[] = [
  { // 弹球
    dur: 7, boxW: 210, boxH: 190,
    init(bf) {
      for (let i = 0; i < 5; i++) {
        const a = rng() * Math.PI * 2;
        const b = bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y + bf.box.h / 2,
          vx: Math.cos(a) * 135, vy: Math.sin(a) * 135,
          r: 7, dmg: 2, color: '#5f7a4e', type: 'orb', bounces: true,
        });
        b.life = 99;
      }
    },
    update(bf) {
      every(bf, 'more', 2.1, () => {
        const a = rng() * Math.PI * 2;
        const b = bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y + bf.box.h / 2,
          vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
          r: 7, dmg: 2, color: '#5f7a4e', type: 'orb', bounces: true,
        });
        b.life = 99;
      });
    },
  },
  { // 螺旋
    dur: 6.5, boxW: 230, boxH: 150,
    update(bf) {
      if (bf.state.a === undefined) bf.state.a = 0;
      every(bf, 'sp', 0.11, () => {
        bf.state.a += 0.55;
        const cx = bf.box.x + bf.box.w / 2;
        const s1 = Math.cos(bf.state.a) * 115, s2 = Math.sin(bf.state.a) * 115;
        bf.spawn({ x: cx, y: bf.box.y - 6, vx: s1, vy: 125, r: 5, dmg: 2, color: '#7a9a5e', type: 'circle' });
        bf.spawn({ x: cx, y: bf.box.y - 6, vx: -s2, vy: 125, r: 5, dmg: 2, color: '#5f7a4e', type: 'circle' });
      }, 0.5);
    },
  },
];

/* ---------------- 心智回响 ---------------- */

const echoPatterns: Pattern[] = [
  { // 镜像
    dur: 6.5, boxW: 220, boxH: 140,
    update(bf) {
      every(bf, 'mir', 0.75, () => {
        const mx = bf.box.x + bf.box.w - (bf.soul.x - bf.box.x);
        const b = bf.spawn({
          x: mx, y: bf.box.y + bf.box.h - 8, r: 6, dmg: 2, color: '#e8e6dd', type: 'circle', warn: 0.3,
        });
        const v = aimed(bf, { x: b.x, y: b.y }, 160);
        b.vx = v.vx; b.vy = v.vy;
      });
    },
  },
  { // 疑问雨
    dur: 6, boxW: 240, boxH: 150,
    update(bf) {
      every(bf, 'w', 0.5, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10,
          vx: (rng() - 0.5) * 30, vy: 110 + rng() * 60,
          r: 7, dmg: 2, color: '#b9c2c9', type: 'word', word: rng() < 0.5 ? '?' : '谁', warn: 0.2,
        });
      });
    },
  },
];

/* ---------------- Zeta-19 队长（Boss） ---------------- */

const sigmaPatterns: Pattern[] = [
  { // 齐射横列
    dur: 7.5, boxW: 310, boxH: 130,
    update(bf) {
      every(bf, 'row', 1.6, () => {
        const gap = 36 + rng() * (bf.box.w - 90);
        const gy = bf.box.y + bf.box.h * (0.3 + rng() * 0.4);
        void gy;
        for (let x = 6; x < bf.box.w; x += 22) {
          if (Math.abs(x - gap) < 34) continue;
          bf.spawn({ x: bf.box.x + x, y: bf.box.y - 8, vx: 0, vy: 170, r: 4, dmg: 4, color: '#ffd93d', type: 'circle', warn: 0.3 });
        }
      });
      every(bf, 'flank', 1.1, () => {
        const fromLeft = rng() < 0.5;
        const from = { x: fromLeft ? bf.box.x - 8 : bf.box.x + bf.box.w + 8, y: bf.box.y + 10 + rng() * 30 };
        const v = aimed(bf, from, 210);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 4, color: '#e05252', type: 'circle', warn: 0.2 });
      });
    },
  },
  { // 激光网 + 榴弹
    dur: 8, boxW: 250, boxH: 170,
    update(bf) {
      every(bf, 'laser', 1.15, () => {
        const x = bf.box.x + 20 + rng() * (bf.box.w - 40);
        const b = bf.spawn({
          x, y: bf.box.y + bf.box.h / 2, vx: 0, vy: 0, r: 12, dmg: 4, color: '#e05252',
          type: 'beam', w: 10, h: bf.box.h, warn: 0.5, life: 0.75,
        });
        void b;
      });
      every(bf, 'nade', 2.0, () => {
        const tx = bf.box.x + 24 + rng() * (bf.box.w - 48);
        const b = bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y - 10, vx: (tx - bf.box.x - bf.box.w / 2) / 0.9, vy: -50, grav: 360,
          r: 5, dmg: 4, color: '#e2b13c', type: 'orb',
        });
        b.update = (bb) => {
          if (bb.grav) bb.vy += bb.grav * bf.dt;
          if (bb.y > bf.box.y + bf.box.h - 6 && !bb.hasHit) {
            bb.hasHit = true; bb.vx = 0; bb.vy = 0; bb.r = 24; bb.color = '#e05252'; bb.warn = 0.5; bb.life = 0.8;
          }
        };
      });
    },
  },
  { // 蓄能重弹
    dur: 7, boxW: 190, boxH: 180,
    update(bf) {
      every(bf, 'big', 2.3, () => {
        const from = { x: bf.box.x + bf.box.w / 2, y: bf.box.y - 14 };
        const v = aimed(bf, from, 72);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 20, dmg: 5, color: '#c8433c', type: 'orb', warn: 0.35 });
      });
      every(bf, 'shard', 0.32, () => {
        const a = rng() * Math.PI * 2;
        bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y + 12,
          vx: Math.cos(a) * 120, vy: Math.abs(Math.sin(a)) * 120 + 40,
          r: 4, dmg: 3, color: '#ffd93d', type: 'shard', warn: 0.18,
        });
      });
    },
  },
];

/* ---------------- 被拉伸的人（不可杀，坚持4回合） ---------------- */

const slenderPatterns: Pattern[] = [
  { // 触手
    dur: 7.5, boxW: 270, boxH: 170,
    update(bf) {
      bf.staticFx = 0.25;
      every(bf, 'tent', 1.35, () => {
        const side = Math.floor(rng() * 4);
        let x = 0, y = 0, w = 26, h = 26;
        let gx = 0, gy = 0;
        if (side === 0) { x = bf.box.x + 20 + rng() * (bf.box.w - 40); y = bf.box.y - 10; w = 30; h = bf.box.h * 0.62; gx = 0; gy = 1; }
        if (side === 1) { x = bf.box.x + 20 + rng() * (bf.box.w - 40); y = bf.box.y + bf.box.h + 10; w = 30; h = bf.box.h * 0.62; gx = 0; gy = -1; }
        if (side === 2) { x = bf.box.x - 10; y = bf.box.y + 16 + rng() * (bf.box.h - 32); w = bf.box.w * 0.55; h = 28; gx = 1; gy = 0; }
        if (side === 3) { x = bf.box.x + bf.box.w + 10; y = bf.box.y + 16 + rng() * (bf.box.h - 32); w = bf.box.w * 0.55; h = 28; gx = -1; gy = 0; }
        const b = bf.spawn({
          x, y, vx: 0, vy: 0, w, h, r: 14, dmg: 4, color: '#1c2026', type: 'tent', warn: 0.6, life: 1.35,
        });
        b.angle = Math.atan2(gy, gx);
        b.spin = 0;
        b.update = (bb) => {
          const age = bb.t;
          if (age < 0.6) { /* 预警 */ }
          else if (age < 0.85) {
            const p = (age - 0.6) / 0.25;
            if (side === 0) { bb.y = bf.box.y - bf.box.h * 0.62 * (1 - p) + bf.box.h * 0; }
          }
          void age;
        };
      });
    },
  },
  { // 静电柱
    dur: 7, boxW: 290, boxH: 150,
    update(bf) {
      bf.staticFx = 0.4;
      every(bf, 'col', 1.15, () => {
        const safe = 40 + rng() * (bf.box.w - 130);
        for (let x = 4; x < bf.box.w; x += 26) {
          if (Math.abs(x - safe) < 40) continue;
          bf.spawn({
            x: bf.box.x + x, y: bf.box.y - 6, vx: 0, vy: 150 + rng() * 50,
            r: 9, dmg: 3, color: '#e8e6dd', type: 'static', warn: 0.3, w: 18, h: 18,
          });
        }
      });
    },
  },
  { // 白手
    dur: 7.5, boxW: 240, boxH: 160,
    update(bf) {
      bf.staticFx = 0.3;
      every(bf, 'hand', 0.85, () => {
        const side = Math.floor(rng() * 4);
        const x = side === 0 ? bf.box.x : side === 1 ? bf.box.x + bf.box.w : bf.box.x + rng() * bf.box.w;
        const y = side === 2 ? bf.box.y : side === 3 ? bf.box.y + bf.box.h : bf.box.y + rng() * bf.box.h;
        const b = bf.spawn({ x, y, vx: 0, vy: 0, r: 7, dmg: 3, color: '#e8e6dd', type: 'hand', life: 4.2 });
        b.update = (bb) => {
          const v = aimed(bf, { x: bb.x, y: bb.y }, 62);
          bb.vx = v.vx; bb.vy = v.vy;
        };
      });
    },
  },
];

/* ---------------- 普纽玛之影（最终Boss，坚持5回合+行动削弱） ---------------- */

const shadowPatterns: Pattern[] = [
  { // 眼环
    dur: 7.5, boxW: 250, boxH: 160,
    update(bf) {
      every(bf, 'ring', 1.7, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const n = 11;
        const off = rng() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          bf.spawn({ x: cx, y: cy, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, r: 5, dmg: 4, color: '#58d6c8', type: 'circle', warn: 0.3 });
        }
      });
      every(bf, 'aim', 1.3, () => {
        const from = { x: bf.box.x + (rng() < 0.5 ? 6 : bf.box.w - 6), y: bf.box.y + 6 };
        const v = aimed(bf, from, 190);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 4, color: '#e05252', type: 'circle', warn: 0.25 });
      });
    },
  },
  { // 文字之雨
    dur: 8, boxW: 300, boxH: 150,
    update(bf) {
      const words = ['痛', '哭', '喂', '饿', '为什么'];
      every(bf, 'word', 0.42, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 12,
          vx: (rng() - 0.5) * 60, vy: 100 + rng() * 80,
          r: 8, dmg: 4, color: rng() < 0.5 ? '#e8e6dd' : '#58d6c8', type: 'word',
          word: words[Math.floor(rng() * words.length)], warn: 0.2,
        });
      });
      every(bf, 'sine', 1.6, () => {
        const b = bf.spawn({
          x: -10, y: bf.box.y + 20 + rng() * (bf.box.h - 40),
          vx: 165, vy: 0, r: 6, dmg: 4, color: '#b06fd8', type: 'circle', warn: 0.3, life: 3,
        });
        b.update = (bb) => { bb.y += Math.sin(bb.t * 5) * 1.6; };
      });
    },
  },
  { // 万象（终阶段）
    dur: 8.5, boxW: 240, boxH: 170,
    update(bf) {
      every(bf, 'ring', 2.2, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const off = rng() * Math.PI;
        for (let i = 0; i < 12; i++) {
          const a = off + (i / 12) * Math.PI * 2;
          bf.spawn({ x: cx, y: cy, vx: Math.cos(a) * 135, vy: Math.sin(a) * 135, r: 5, dmg: 5, color: '#58d6c8', type: 'circle', warn: 0.3 });
        }
      });
      every(bf, 'tent', 1.9, () => {
        const side = Math.floor(rng() * 2);
        const b = bf.spawn({
          x: side === 0 ? bf.box.x - 8 : bf.box.x + bf.box.w + 8,
          y: bf.box.y + 20 + rng() * (bf.box.h - 40),
          w: bf.box.w * 0.5, h: 26, vx: 0, vy: 0, r: 13, dmg: 5,
          color: '#1c2026', type: 'tent', warn: 0.6, life: 1.1,
        });
        void b;
      });
      every(bf, 'word', 0.9, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 12,
          vx: 0, vy: 135, r: 8, dmg: 4, color: '#e8e6dd', type: 'word', word: '为什么', warn: 0.25,
        });
      });
    },
  },
];

/* ============================================================
 * 敌人注册表
 * ============================================================ */

export const ENEMIES: Record<string, EnemyDef> = {
  flickerer: {
    id: 'flickerer', name: '闪烁者', hp: 30, atk: 3, def: 0,
    sprite: 'b_flickerer',
    checkText: '闪烁者 —— 穿着 MTF 制服的士兵石像。眼窝空无一物，手臂被刻成刀锋。ATK 3。你看着它们就无害；移开视线的那一刻，它们就动起来。',
    flavor: [
      '闪烁者一动不动。它好像在等待什么。',
      '空气里全是灰尘的味道。它像是在等你眨眼。',
      '石像表面裂开了一道新的缝。臂刃在灯光下泛着石灰的白。',
      '你眨了一下眼。它近了半格。',
    ],
    talk: ['……', '（咔。）', '（石头摩擦声）', '（它没有眼睛，但它在看）'],
    spareAt: 2,
    acts: [
      { name: '凝视', id: 'stare', run: (e) => { e.pacified++; return '你死死盯着它。它的裂纹停止了扩散。'; } },
      { name: '静止不动', id: 'still', run: (e) => { e.pacified++; return '你像一座雕像一样站在原地。它似乎把你当成了同类。'; } },
    ],
    patterns: flickererPatterns,
    dust: '#8f9aa3',
    onSpareText: '闪烁者失去了兴趣，退回黑暗。',
    onKillText: '闪烁者碎成了一地混凝土块和断裂的臂刃。',
  },
  mtf: {
    id: 'mtf', name: 'MTF士兵', hp: 46, atk: 3, def: 1,
    sprite: 'b_mtf',
    checkText: 'MTF 士兵 —— 执行灭绝令的猎杀单位。ATK 3。他们的眼睛缺了点什么。大概。',
    flavor: [
      'MTF士兵的枪口稳稳地对着你。',
      '士兵的对讲机在响。他关掉了。',
      '他换弹匣的手停顿了半秒。',
      '士兵的呼吸声透过面罩传出来，平静得不像人。',
    ],
    talk: ['区域清除。', '确认目标。', '……目标是什么？', '指令收到。'],
    spareAt: 2,
    acts: [
      { name: '呼喊', id: 'call', run: (e) => { e.pacified++; return '「我也是人！看清楚——我只是个技师！」他的枪口垂了一寸。'; } },
      { name: '展示面罩下的脸', id: 'face', run: (e) => {
        if (e.pacified >= 1) { e.pacified++; return '你掀开护具面罩。他看见了一张疲惫的、活人的脸。他的手指离开了扳机。'; }
        return '你掀开面罩——他还没准备好听你说话。先呼喊。';
      } },
    ],
    patterns: mtfPatterns,
    dust: '#46525f',
    onSpareText: '士兵慢慢后退，消失在走廊尽头。他什么都没有上报。',
    onKillText: '士兵倒下了。他的对讲机里，有人在呼叫他的呼号。',
  },
  elite: {
    id: 'elite', name: 'MTF精英', hp: 85, atk: 4, def: 2,
    sprite: 'b_elite',
    checkText: 'MTF 精英 —— Zeta-19 直属队。ATK 4 DEF 2。红色面罩。他们的指令是……冲突的。',
    flavor: [
      '精英的红面罩上反射着你的护具。',
      '他自言自语：「指令……冲突。」',
      '他的站位完美得像教科书。',
      '精英迟疑了。只有一瞬。',
    ],
    talk: ['目标分析中。', '指令冲突。', '……Zeta-19？', '执行。'],
    spareAt: 3,
    acts: [
      { name: '呼喊', id: 'call', run: (e) => { e.pacified++; return '「你们的家人也在清除名单上！想想！」他的呼吸乱了。'; } },
      { name: '提及家人', id: 'family', run: (e) => { e.pacified++; return '「你有没有想给他打个电话？」他沉默了很久。'; } },
      { name: '原地站定', id: 'stand', run: (e) => {
        if (e.pacified >= 2) { e.pacified++; return '你把手举过头顶，一动不动。他关掉了保险。'; }
        return '你举起手。他还不够信任你。';
      } },
    ],
    patterns: elitePatterns,
    dust: '#39424d',
    onSpareText: '精英收枪，敬了一个不标准的礼，转身离开。',
    onKillText: '精英倒下了。他的面罩裂开，露出一张非常年轻的脸。',
  },
  blob: {
    id: 'blob', name: '异常实体', hp: 24, atk: 2, def: 0,
    sprite: 'b_blob',
    checkText: '异常实体 —— 收容失效后游荡的低危个体。ATK 2。它并不愤怒，只是……饿。',
    flavor: [
      '异常实体哼唧着，像一锅烧开的水。',
      '它身上的一只眼睛眨了一下。',
      '它撞在弹幕箱壁上，弹了回去。',
      '它发出困惑的咕噜声。',
    ],
    talk: ['咕噜。', '（哼唧）', '（眼睛转了转）', '……？'],
    spareAt: 2,
    acts: [
      { name: '安抚', id: 'soothe', run: (e) => { e.pacified++; return '你放慢呼吸，用护具的外放单元播放平稳的白噪声。它安静了一些。'; } },
      { name: '观察', id: 'watch', run: (e) => { e.pacified++; return '你发现它在模仿你的轮廓。它只是想要个同伴。'; } },
    ],
    patterns: blobPatterns,
    dust: '#5f7a4e',
    onSpareText: '异常实体心满意足地滚走了。',
    onKillText: '异常实体散成了一滩无机物。',
  },
  echo: {
    id: 'echo', name: '心智回响', hp: 18, atk: 2, def: 0,
    sprite: 'b_echo',
    checkText: '心智回响 —— 你自己的低语。ATK 2。它伤害的不是身体。深呼吸。',
    flavor: [
      '回响在重复你三个月前说过的话。',
      '它看起来有点像你。',
      '你的太阳穴在抽痛。',
      '回响的轮廓在抖动。',
    ],
    talk: ['（谁……？）', '（我叫什么来着）', '（皮特罗？皮特罗是谁？）', '（别忘了我）'],
    spareAt: 1,
    acts: [
      { name: '深呼吸', id: 'breath', run: (e) => { e.pacified++; return '你数着呼吸。一。二。三。回响的声音小了下去。'; } },
    ],
    patterns: echoPatterns,
    dust: '#e8e6dd',
    onSpareText: '回响像晨雾一样散了。你还记得你的名字。',
    onKillText: '你驱散了回响。头很疼。',
  },
  sigma: {
    id: 'sigma', name: 'Zeta-19 队长', hp: 130, atk: 4, def: 2,
    sprite: 'b_sigma',
    checkText: 'Zeta-19 队长 —— 灭绝令的执行者。ATK 4 DEF 2。他的射击记录上没有一次脱靶。但他的对讲机里，有人一直在呼叫。',
    flavor: [
      '队长的战术目镜锁定着你。',
      '他的枪口在微微下压。',
      '队长换上了穿甲弹。他的手很稳。',
      '「给我一个理由。」他说。',
    ],
    talk: ['非标准敌对个体。', '……你有名字？', '我的人没有回来。', '为什么是你走到这里？'],
    spareAt: 3,
    acts: [
      { name: '质问命令', id: 'ask', run: (e) => { e.pacified++; return '「你们自己签发的公告！灭除全人类！你杀的是我们！」他的枪口第一次晃了。'; } },
      { name: '提及幸存者', id: 'civ', run: (e) => { e.pacified++; return '「绿水镇上还有活人。老人。孩子。他们做错了什么？」他沉默了。'; } },
      { name: '喊出「为什么」', id: 'why', run: (e) => {
        if (e.pacified >= 2) { e.pacified++; return '「为什么！」你吼得面罩嗡嗡作响。他放下枪，像卸下了整座山的重量。'; }
        return '你喊了出来。但他还在等你说别的什么。';
      } },
    ],
    patterns: sigmaPatterns,
    dust: '#39424d',
    onSpareText: '队长关掉了对讲机。他把一条安全通道的坐标写在弹壳上，抛给你。',
    onKillText: '队长靠着墙滑坐下去，红色的目镜暗了。他最后看了一眼西边的天空。',
  },
  slender: {
    id: 'slender', name: '被拉伸的人', hp: 999, atk: 4, def: 99,
    sprite: 'b_slender', yoff: 40,
    checkText: '被拉伸的人 —— 像它周围的空间被拉伸了一样。ATK 4。你的武器对它没有意义。它不是来杀你的。活下来。',
    flavor: [
      '它周围的空间在扭曲。它的下巴成直角摆动。',
      '静电让你的面罩嗡嗡作响。黑色的间隙像翅膀一样展开。',
      '它伸出手，又收回。',
      '空气变得很重。',
    ],
    talk: ['（叩……叩……）', '（静电）', '（它在等）', '（很深的水底，有一扇门）'],
    spareAt: 999,
    acts: [
      { name: '观察', id: 'watch', run: () => '它的轮廓在抖。不是攻击姿态——是……敲门。它想给你看什么。' },
      { name: '平复心绪', id: 'calm', run: () => '你想起了珠宝店里那句话：「我希望你至少能找到你所寻找的东西。」心跳慢了下来。' },
    ],
    patterns: slenderPatterns,
    noKill: true,
    dust: '#1c2026',
    onSpareText: '',
    onKillText: '',
  },
  shadow: {
    id: 'shadow', name: '普纽玛之影', hp: 999, atk: 5, def: 99,
    sprite: 'b_shadow', yoff: 30,
    checkText: '普纽玛之影 —— 心智圈的看守者之一。ATK 5。他们不是被控制了，他们是"被解脱了"。坚持住。',
    flavor: [
      '无数只眼睛看着你。全部。',
      '它在推演你的每一种情绪。别给它太多。',
      '你想起绿水镇的篝火。力量回来了。',
      '影子的低语像涨潮。',
    ],
    talk: ['你恨我们吗？', '第二份文件不是命令。', '箱子。洞。你懂的。', '为什么不逃？'],
    spareAt: 999,
    acts: [
      { name: '呐喊', id: 'shout', run: (e) => { e.mood++; return '「我不是任何人的工具！」无数只眼睛……眨了一下。'; } },
      { name: '质问', id: 'ask', run: (e) => { e.mood++; return '「如果你们这么清醒——为什么不留一个人下来解释！」影子的边缘卷了起来。'; } },
      { name: '回忆温暖', id: 'warm', run: (e) => {
        e.mood += 2;
        return '你想起绿水镇的篝火、熏肉的咸味、孩子退烧那晚的星空。影子的低语……轻了。';
      } },
      { name: '坚持到底', id: 'endure', run: (e) => { e.mood++; return '你站直了。护具的琥珀色界面在黑暗里像一颗小小的太阳。'; } },
    ],
    patterns: shadowPatterns,
    noKill: true,
    dust: '#0a0e12',
    onSpareText: '',
    onKillText: '',
  },
};

/** 随机遇敌池 */
export const POOLS: Record<string, string[]> = {
  wild: ['flickerer', 'blob'],
  wildDeep: ['flickerer', 'blob', 'mtf'],
  town: ['blob', 'echo'],
  tunnel: ['flickerer', 'flickerer'],
  city: ['echo', 'blob', 'elite'],
  coast: ['elite', 'mtf'],
  deep: ['flickerer', 'echo', 'elite'],
};

export function pickFlavor(list: string[]): string {
  return pick(list);
}

export function enemyCount(id: string): number {
  const c: Record<string, number> = { flickerer: 1, blob: 1, mtf: 2, elite: 2, echo: 1, sigma: 1, slender: 1, shadow: 1 };
  return c[id] || 1;
}

export const clampE = clamp;
