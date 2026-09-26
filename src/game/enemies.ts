/* ============================================================
 * SCP-5000：绝对排斥 —— 敌人定义 & 弹幕模式（传说之下式）
 * ============================================================ */

import { pick, rng, clamp, curDiff } from './core';

/* ---------------- 灵魂协议（彩色 SOUL · SCP 科幻化） ---------------- */

/**
 * 认知核心（SOUL）协议：护具的认知核心默认运行「基准协议」。
 * 异常实体可以强行注入/劫持护具的处理协议，改变认知核心的行为方式。
 * 【核心规则】主角不能自行切换协议——只有敌人可以。
 */
export type SoulMode = 'red' | 'yellow' | 'blue' | 'green' | 'purple' | 'cyan';

export const SOUL_INFO: Record<SoulMode, { name: string; code: string; color: string; hi: string; tip: string }> = {
  red: {
    name: '基准协议', code: 'BASAL', color: '#ff2a3c', hi: '#ff7a86',
    tip: '认知核心默认态：全向自由机动。Shift＝排斥冲刺（耗能量）。',
  },
  yellow: {
    name: '脉冲协议', code: 'PULSE', color: '#ffd93d', hi: '#fde68a',
    tip: '核心被劫持为定向排斥炮：按 Z 发射排斥脉冲，击毁可击毁的目标。',
  },
  blue: {
    name: '锚定协议', code: 'ANCHOR', color: '#37a0ff', hi: '#9fe5ff',
    tip: '质量锚定生效：重力向下。Z＝跳跃。贴地的扫描攻击——跳过它；高空坠击——别跳。',
  },
  green: {
    name: '偏导协议', code: 'PARRY', color: '#4ade80', hi: '#bbf7d0',
    tip: '偏导护盾展开：方向键转向盾面。用盾面挡住弹幕。绿色弹幕被格挡时回收生物电（生命+2）。',
  },
  purple: {
    name: '轨道协议', code: 'RAIL', color: '#b06fd8', hi: '#d8b4fe',
    tip: '周遭空间被拉伸：↑↓在横向轨道间切换，←→沿轨道移动。',
  },
  cyan: {
    name: '惯性协议', code: 'STASIS', color: '#58d6c8', hi: '#a8f0e8',
    tip: '惯性武装生效：青色弹幕只在目标移动时才能命中你。静止，就是护甲。',
  },
};

/* ---------------- 弹幕结构 ---------------- */

export interface Bullet {
  x: number; y: number;
  vx: number; vy: number;
  r: number;                 // 半径（碰撞）
  dmg: number;
  color: string;
  type: 'circle' | 'shard' | 'beam' | 'static' | 'tent' | 'word' | 'orb' | 'hand'
      | 'bone' | 'ring' | 'saw' | 'eye' | 'cross';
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
  /* --- v2 视觉/行为扩展 --- */
  trail?: { x: number; y: number }[];  // 拖尾采样（battle 维护）
  grow?: number;             // ring：每秒扩张像素
  glow?: string;             // 辉光色（默认取 color）
  seed?: number;             // 个体随机种子（闪烁相位）
  /* --- 协议扩展字段 --- */
  shootable?: boolean;       // 黄·脉冲：可被排斥脉冲击毁
  hpB?: number;              // 可击毁目标的耐久
  stasis?: boolean;          // 青·惯性：仅目标移动时造成伤害
  parry?: boolean;           // 绿·偏导：格挡后回复生命
  floor?: boolean;           // 蓝·锚定：仅命中贴地状态（跳跃规避）
  airOnly?: boolean;         // 蓝·锚定：仅命中滞空状态（贴地规避）
}

export interface BFBox { x: number; y: number; w: number; h: number; tw: number; th: number;
  ox?: number; oy?: number; tox?: number; toy?: number; }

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
  rage: boolean;             // 敌方狂暴（低血量：节奏加速）
  rot: number;               // 当前战场旋转角（渲染+输入同步）
  rotTo: number;             // 目标旋转角（battle 平滑逼近，招式可设）
}

export interface Pattern {
  dur: number;
  boxW?: number;
  boxH?: number;
  init?: (bf: BF) => void;
  update: (bf: BF) => void;
  /* --- AI / 意图扩展 --- */
  name?: string;             // 招式名（意图栏显示）
  hint?: string;             // 应对提示
  soul?: SoulMode;           // 敌人强制注入的灵魂协议（主角不能自切换）
  weight?: number;           // 选择权重（默认 1）
  phase2?: boolean;          // 低血量时优先
  anti?: 'edge' | 'center';  // 针对性：玩家爱贴边→edge · 爱居中→center
  /* --- v2 排布/演出扩展 --- */
  minTurn?: number;          // 第 N 回合后才解锁（并场简单→后期华丽）
  swap?: string;             // 演出换装精灵键（如 096 暴怒形态）
}

/* ---------------- 弹幕工具 ---------------- */

/** 节奏抖动：难度 × 随机抖动 × 狂暴加速 —— 去除机械感 */
function tempo(interval: number, bf: BF): number {
  const jitter = 0.82 + rng() * 0.36;
  const rage = bf.rage ? 0.82 : 1;
  return interval * curDiff().rateMul * jitter * rage;
}

function every(bf: BF, key: string, interval: number, fn: () => void, first = interval) {
  if (bf.state[key] === undefined) bf.state[key] = bf.t + tempo(first, bf);
  while (bf.state[key] <= bf.t) {
    fn();
    bf.state[key] += tempo(interval, bf);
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
    name: '碎石雨', hint: '从碎石间隙横穿', weight: 1, anti: 'center',
    update(bf) {
      every(bf, 'shard', 0.38, () => {
        for (let i = 0; i < 3; i++) {
          bf.spawn({
            x: bf.box.x + 14 + rng() * (bf.box.w - 28), y: bf.box.y - 6,
            vx: (rng() - 0.5) * 50, vy: 130 + rng() * 70,
            r: 5, dmg: 3, color: rng() < 0.22 ? '#a8c83c' : '#b9c2c9', type: 'shard', warn: 0.25,
          });
        }
      });
    },
  },
  { // 眨眼齐射
    dur: 7, boxW: 250, boxH: 140,
    name: '眨眼齐射', hint: '黑闪后弹幕从侧面袭来', weight: 1, anti: 'edge',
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
    name: '精准点射', hint: '预判弹道，横向错位', weight: 1, anti: 'center',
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
            x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 4, dmg: 3, color: i === 1 ? '#e05252' : '#ffd93d', type: 'circle', warn: 0.3 + i * 0.14,
          });
        }
      }, 1.2);
    },
  },
  { // 横扫激光
    dur: 7, boxW: 320, boxH: 120,
    name: '横扫激光', hint: '贴边让光束先过', weight: 1, anti: 'edge',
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
    name: '旋转载荷', hint: '贴外圈反向走位', weight: 1, anti: 'center',
    update(bf) {
      every(bf, 'rot', 2.6, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const baseA = rng() * Math.PI * 2;
        for (let k = 0; k < 2; k++) {
          const b = bf.spawn({
            x: cx, y: cy, vx: 0, vy: 0, r: 9, dmg: 4, color: k ? '#ffd93d' : '#e05252', type: 'beam',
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
    name: '榴弹轰击', hint: '远离落点标记', weight: 1, anti: 'edge',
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
    name: '弹跳增殖', hint: '贴边绕行，避免被夹', weight: 1, anti: 'center',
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
    name: '螺旋涌流', hint: '随波谷左右微调', weight: 1, anti: 'edge',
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
    name: '镜像回响', hint: '别站在自己的镜像位', weight: 1, anti: 'center',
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
    name: '疑问之雨', hint: '文字缝隙间穿行', weight: 1, anti: 'edge',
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
    name: '齐射横列', hint: '找到队列缺口', weight: 1, anti: 'center',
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
    name: '激光网', hint: '红光亮起前离位', weight: 1, anti: 'edge', phase2: true,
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
    name: '蓄能重弹', hint: '绕着大弹跑圈', weight: 1, anti: 'center', phase2: true,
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
  { // 防暴盾阵（绿·偏导协议）
    dur: 8, boxW: 250, boxH: 150,
    name: '防暴盾阵', hint: '护具被劫持为偏导盾——转向弹道格挡', weight: 1, soul: 'green',
    update(bf) {
      // 四面八方的实弹：绿色曳光弹可格挡回收，普通弹必须用盾面挡下
      every(bf, 'shot', 0.95, () => {
        const side = Math.floor(rng() * 4);
        const from = side === 0
          ? { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10 }
          : side === 1
            ? { x: bf.box.x + rng() * bf.box.w, y: bf.box.y + bf.box.h + 10 }
            : side === 2
              ? { x: bf.box.x - 10, y: bf.box.y + rng() * bf.box.h }
              : { x: bf.box.x + bf.box.w + 10, y: bf.box.y + rng() * bf.box.h };
        const v = aimed(bf, from, 175);
        const parryable = rng() < 0.45;
        bf.spawn({
          x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 4,
          color: parryable ? '#4ade80' : '#ffd93d', type: 'circle',
          warn: 0.32, parry: parryable,
        });
      });
      every(bf, 'smoke', 2.3, () => {
        for (let i = 0; i < 4; i++) {
          bf.spawn({
            x: bf.box.x + 16 + rng() * (bf.box.w - 32), y: bf.box.y - 8,
            vx: (rng() - 0.5) * 40, vy: 90 + rng() * 50,
            r: 6, dmg: 3, color: '#9aa3ab', type: 'static', warn: 0.4, w: 12, h: 12,
          });
        }
      }, 1.4);
    },
  },
];

/* ---------------- 被拉伸的人（不可杀，坚持4回合） ---------------- */

const slenderPatterns: Pattern[] = [
  { // 触手
    dur: 7.5, boxW: 270, boxH: 170,
    name: '间隙触手', hint: '紫·轨道协议：↑↓切轨躲避', weight: 1.2, soul: 'purple',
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
    name: '静电柱', hint: '找到空隙直线穿越', weight: 1, anti: 'center',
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
    name: '白手', hint: '拉开距离，别被包夹', weight: 1, anti: 'edge', soul: 'purple',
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
  { // 眼环（黄·脉冲）
    dur: 7.5, boxW: 250, boxH: 160,
    name: '眼环', hint: '黄·脉冲协议：按 Z 击碎眼球', weight: 1, soul: 'yellow',
    update(bf) {
      every(bf, 'ring', 1.7, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const n = 11;
        const off = rng() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          bf.spawn({ x: cx, y: cy, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, r: 5, dmg: 4, color: '#58d6c8', type: 'circle', warn: 0.3, shootable: true });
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
    name: '文字之雨', hint: '低语间穿行', weight: 1, anti: 'edge',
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
    name: '万象', hint: '黄·脉冲协议：击碎射来的凝视', weight: 1.2, soul: 'yellow', phase2: true,
    update(bf) {
      every(bf, 'ring', 2.2, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const off = rng() * Math.PI;
        for (let i = 0; i < 12; i++) {
          const a = off + (i / 12) * Math.PI * 2;
          bf.spawn({ x: cx, y: cy, vx: Math.cos(a) * 135, vy: Math.sin(a) * 135, r: 5, dmg: 5, color: '#58d6c8', type: 'circle', warn: 0.3, shootable: true });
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
 * 基金会释放的收容物（原著异常行动表 · 新增直面对抗战）
 * ============================================================ */

/* ---------------- SCP-096 羞怯者（青·惯性协议） ---------------- */

const p096Patterns: Pattern[] = [
  { // 呜咽波纹
    dur: 7, boxW: 240, boxH: 150,
    name: '呜咽波纹', hint: '青·惯性协议：静止不动即免疫', weight: 1.2, soul: 'cyan',
    update(bf) {
      every(bf, 'ring', 2.0, () => {
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const off = rng() * Math.PI;
        for (let i = 0; i < 9; i++) {
          const a = off + (i / 9) * Math.PI * 2;
          bf.spawn({
            x: cx, y: cy, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95,
            r: 6, dmg: 4, color: '#58d6c8', type: 'circle', warn: 0.35, stasis: true, life: 4,
          });
        }
      });
      every(bf, 'sob', 1.5, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10 };
        const v = aimed(bf, from, 150);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 4, color: '#d8dce0', type: 'circle', warn: 0.3 });
      });
    },
  },
  { // 捂脸尖叫
    dur: 7.5, boxW: 270, boxH: 150,
    name: '捂脸尖叫', hint: '普通弹躲开，青弹静止', weight: 1, soul: 'cyan', phase2: true, swap: 'b_096r',
    update(bf) {
      every(bf, 'scream', 2.4, () => {
        bf.flash = 0.2;
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const off = rng() * Math.PI;
        for (let i = 0; i < 10; i++) {
          const a = off + (i / 10) * Math.PI * 2;
          bf.spawn({
            x: cx, y: cy, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140,
            r: 5, dmg: 4, color: '#e8e6dd', type: 'shard', warn: 0.42,
          });
        }
      }, 1.2);
      every(bf, 'wave', 1.1, () => {
        const rows = [0.25, 0.5, 0.75];
        const ry = rows[Math.floor(rng() * rows.length)];
        for (let x = 8; x < bf.box.w; x += 30) {
          bf.spawn({
            x: bf.box.x + x, y: bf.box.y + bf.box.h * ry,
            vx: 0, vy: 0, r: 6, dmg: 4, color: '#58d6c8', type: 'circle',
            warn: 0.5, stasis: true, life: 0.9,
          });
        }
      });
    },
  },
  { // 长臂扑击
    dur: 6.5, boxW: 280, boxH: 140,
    name: '长臂扑击', hint: '贴边绕行，预判落点', weight: 1, anti: 'center', soul: 'cyan',
    update(bf) {
      every(bf, 'lunge', 1.4, () => {
        const from = { x: bf.box.x + (rng() < 0.5 ? -8 : bf.box.w + 8), y: bf.box.y + 20 + rng() * (bf.box.h - 40) };
        const v = aimed(bf, from, 195);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 7, dmg: 4, color: '#d8dce0', type: 'hand', warn: 0.35 });
      });
      every(bf, 'drift', 0.9, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10,
          vx: (rng() - 0.5) * 30, vy: 80 + rng() * 40,
          r: 5, dmg: 3, color: '#58d6c8', type: 'circle', warn: 0.3, stasis: true,
        });
      });
    },
  },
];

/* ---------------- SCP-1048 造物熊（黄·脉冲协议） ---------------- */

const bearPatterns: Pattern[] = [
  { // 熊潮
    dur: 7, boxW: 280, boxH: 140,
    name: '熊潮', hint: '黄·脉冲协议：按 Z 击碎扑来的熊', weight: 1.2, soul: 'yellow',
    update(bf) {
      every(bf, 'row', 1.35, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const y = bf.box.y + 18 + rng() * (bf.box.h - 36);
        for (let i = 0; i < 3; i++) {
          bf.spawn({
            x: dir > 0 ? bf.box.x - 14 - i * 34 : bf.box.x + bf.box.w + 14 + i * 34,
            y, vx: dir * 88, vy: 0,
            r: 8, dmg: 4, color: '#e8e6dd', type: 'circle', warn: 0.3, shootable: true, hpB: 1, life: 6,
          });
        }
      });
    },
  },
  { // 耳语造物
    dur: 7, boxW: 260, boxH: 150,
    name: '耳语造物', hint: '优先击碎白色目标', weight: 1, soul: 'yellow',
    update(bf) {
      every(bf, 'build', 1.7, () => {
        const from = { x: bf.box.x + 20 + rng() * (bf.box.w - 40), y: bf.box.y - 10 };
        const v = aimed(bf, from, 120);
        bf.spawn({
          x: from.x, y: from.y, vx: v.vx, vy: v.vy,
          r: 9, dmg: 4, color: '#e8e6dd', type: 'orb', warn: 0.4, shootable: true, hpB: 2, life: 7,
        });
      });
      every(bf, 'shard', 0.55, () => {
        const a = rng() * Math.PI * 2;
        bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y + bf.box.h / 2,
          vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
          r: 4, dmg: 3, color: '#b08a62', type: 'shard', warn: 0.2,
        });
      });
    },
  },
  { // 巨熊
    dur: 7.5, boxW: 300, boxH: 150,
    name: '巨熊', hint: '集火大目标，碎它', weight: 1, soul: 'yellow', phase2: true,
    update(bf) {
      every(bf, 'big', 3.0, () => {
        const from = { x: rng() < 0.5 ? bf.box.x - 16 : bf.box.x + bf.box.w + 16, y: bf.box.y + bf.box.h * (0.3 + rng() * 0.4) };
        const v = aimed(bf, from, 62);
        bf.spawn({
          x: from.x, y: from.y, vx: v.vx, vy: v.vy,
          r: 15, dmg: 5, color: '#e8e6dd', type: 'orb', warn: 0.5, shootable: true, hpB: 4, life: 9,
        });
      }, 1.0);
      every(bf, 'rain', 0.7, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10,
          vx: 0, vy: 120 + rng() * 60, r: 4, dmg: 3, color: '#b08a62', type: 'shard', warn: 0.25,
        });
      });
    },
  },
];

/* ---------------- SCP-610 感染体（绿·偏导协议） ---------------- */

const fleshPatterns: Pattern[] = [
  { // 肉弹吐息
    dur: 7, boxW: 260, boxH: 150,
    name: '肉弹吐息', hint: '绿·偏导协议：盾面挡住绿色肉弹回血', weight: 1.2, soul: 'green',
    update(bf) {
      every(bf, 'spit', 1.15, () => {
        const side = Math.floor(rng() * 4);
        const from = side === 0
          ? { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10 }
          : side === 1
            ? { x: bf.box.x + rng() * bf.box.w, y: bf.box.y + bf.box.h + 10 }
            : side === 2
              ? { x: bf.box.x - 10, y: bf.box.y + rng() * bf.box.h }
              : { x: bf.box.x + bf.box.w + 10, y: bf.box.y + rng() * bf.box.h };
        const v = aimed(bf, from, 155);
        const parryable = rng() < 0.5;
        bf.spawn({
          x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 6, dmg: 3,
          color: parryable ? '#4ade80' : '#a8323c', type: 'circle',
          warn: 0.35, parry: parryable,
        });
      });
    },
  },
  { // 腐潮推进
    dur: 7.5, boxW: 280, boxH: 150,
    name: '腐潮推进', hint: '边格挡边向安全侧移动', weight: 1, soul: 'green', phase2: true,
    update(bf) {
      every(bf, 'tide', 1.9, () => {
        const gap = 30 + rng() * (bf.box.w - 110);
        for (let x = 6; x < bf.box.w; x += 24) {
          if (Math.abs(x - gap) < 38) continue;
          bf.spawn({
            x: bf.box.x + x, y: bf.box.y - 8, vx: 0, vy: 135,
            r: 7, dmg: 4, color: '#a8323c', type: 'circle', warn: 0.45, life: 4,
          });
        }
      });
      every(bf, 'drip', 1.0, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10 };
        const v = aimed(bf, from, 140);
        bf.spawn({
          x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 6, dmg: 3,
          color: '#4ade80', type: 'circle', warn: 0.3, parry: true,
        });
      });
    },
  },
];

/* ---------------- SCP-3199 非人（蓝·锚定协议） ---------------- */

const eggPatterns: Pattern[] = [
  { // 卵阵横扫
    dur: 7, boxW: 300, boxH: 150,
    name: '卵阵横扫', hint: '蓝·锚定协议：Z 跳过贴地扫描', weight: 1.2, soul: 'blue',
    update(bf) {
      every(bf, 'sweep', 1.8, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        bf.spawn({
          x: dir > 0 ? bf.box.x : bf.box.x + bf.box.w,
          y: bf.box.y + bf.box.h - 14, vx: dir * 150, vy: 0,
          r: 13, dmg: 4, color: '#e2b13c', type: 'beam', w: 26, h: 26, warn: 0.5, life: 4, floor: true,
        });
      });
      every(bf, 'peck', 1.2, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10 };
        const v = aimed(bf, from, 170);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 3, color: '#d8dce0', type: 'circle', warn: 0.25 });
      });
    },
  },
  { // 孵化阵雨
    dur: 7.5, boxW: 280, boxH: 160,
    name: '孵化阵雨', hint: '落卵间落脚，扫描时起跳', weight: 1, soul: 'blue', phase2: true,
    update(bf) {
      every(bf, 'fall', 0.85, () => {
        bf.spawn({
          x: bf.box.x + 12 + rng() * (bf.box.w - 24), y: bf.box.y - 10,
          vx: 0, vy: 130 + rng() * 60, r: 5, dmg: 3, color: '#d8dce0', type: 'circle', warn: 0.3,
        });
      });
      every(bf, 'sweep', 2.1, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        bf.spawn({
          x: dir > 0 ? bf.box.x : bf.box.x + bf.box.w,
          y: bf.box.y + bf.box.h - 14, vx: dir * 165, vy: 0,
          r: 13, dmg: 4, color: '#e2b13c', type: 'beam', w: 26, h: 26, warn: 0.55, life: 4, floor: true,
        });
      }, 1.3);
    },
  },
  { // 长臂横扫
    dur: 7, boxW: 320, boxH: 140,
    name: '长臂横扫', hint: '看清臂影再起跳', weight: 1, soul: 'blue',
    update(bf) {
      every(bf, 'arm', 2.3, () => {
        const warnLong = rng() < 0.4;
        bf.spawn({
          x: bf.box.x + bf.box.w / 2, y: bf.box.y + bf.box.h - 12, vx: 0, vy: 0,
          r: 15, dmg: 5, color: '#c8a03a', type: 'beam', w: bf.box.w, h: 22,
          warn: warnLong ? 0.85 : 0.55, life: 0.55, floor: true, angle: 0,
        });
      });
      every(bf, 'flap', 1.05, () => {
        const from = { x: bf.box.x + (rng() < 0.5 ? 8 : bf.box.w - 8), y: bf.box.y + 14 + rng() * 30 };
        const v = aimed(bf, from, 175);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 3, color: '#e2b13c', type: 'shard', warn: 0.22 });
      });
    },
  },
];

/* ---------------- SCP-1440 无处老人（红 · 不可杀） ---------------- */

const oldmanPatterns: Pattern[] = [
  { // 虚空骨牌
    dur: 6.5, boxW: 260, boxH: 150,
    name: '虚空骨牌', hint: '牌面之间穿行', weight: 1.2, anti: 'center',
    update(bf) {
      every(bf, 'card', 0.75, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 12,
          vx: (rng() - 0.5) * 40, vy: 105 + rng() * 55,
          r: 8, dmg: 3, color: rng() < 0.5 ? '#e8e6dd' : '#c8a03a', type: 'word',
          word: rng() < 0.5 ? '牌' : '终', warn: 0.25,
        });
      });
    },
  },
  { // 崩解之风
    dur: 7, boxW: 300, boxH: 140,
    name: '崩解之风', hint: '顺着风走，别逆行', weight: 1, anti: 'edge', phase2: true,
    update(bf) {
      every(bf, 'gust', 1.5, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const gapY = bf.box.y + 20 + rng() * (bf.box.h - 40);
        for (let i = 0; i < 7; i++) {
          bf.spawn({
            x: dir > 0 ? bf.box.x - 10 - i * 26 : bf.box.x + bf.box.w + 10 + i * 26,
            y: gapY + (rng() - 0.5) * 90,
            vx: dir * 170, vy: (rng() - 0.5) * 24,
            r: 5, dmg: 3, color: '#9aa3ab', type: 'shard', warn: 0.3, life: 4,
          });
        }
      });
      every(bf, 'crumb', 0.5, () => {
        bf.spawn({
          x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 8,
          vx: 0, vy: 95 + rng() * 40, r: 4, dmg: 2, color: '#6b543f', type: 'shard', warn: 0.2,
        });
      });
    },
  },
];

/* ---------------- SCP-682 不灭孽蜥（蓝·锚定协议 · 不可杀） ---------------- */

const p682Patterns: Pattern[] = [
  { // 巨躯冲撞
    dur: 7, boxW: 320, boxH: 150,
    name: '巨躯冲撞', hint: '蓝·锚定协议：跳过它的冲撞', weight: 1.2, soul: 'blue',
    update(bf) {
      every(bf, 'charge', 2.0, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        bf.spawn({
          x: dir > 0 ? bf.box.x : bf.box.x + bf.box.w,
          y: bf.box.y + bf.box.h - 18, vx: dir * 195, vy: 0,
          r: 17, dmg: 5, color: '#4a7d3a', type: 'beam', w: 34, h: 34, warn: 0.6, life: 4, floor: true,
        });
        for (let i = 0; i < 3; i++) {
          bf.spawn({
            x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 10,
            vx: (rng() - 0.5) * 60, vy: 110 + rng() * 50,
            r: 5, dmg: 4, color: '#6f9e50', type: 'shard', warn: 0.3,
          });
        }
      });
    },
  },
  { // 尾鞭横扫
    dur: 7.5, boxW: 300, boxH: 150,
    name: '尾鞭横扫', hint: '看尾影节奏，卡时机起跳', weight: 1, soul: 'blue',
    update(bf) {
      every(bf, 'tail', 1.6, () => {
        const from = rng() < 0.5 ? -14 : 14;
        bf.spawn({
          x: bf.box.x + bf.box.w / 2 + from, y: bf.box.y + bf.box.h - 12, vx: 0, vy: 0,
          r: 14, dmg: 5, color: '#4a7d3a', type: 'beam', w: bf.box.w * 0.9, h: 20,
          warn: 0.7, life: 0.5, floor: true, angle: 0,
        });
      });
      every(bf, 'acid', 1.0, () => {
        bf.spawn({
          x: bf.box.x + 12 + rng() * (bf.box.w - 24), y: bf.box.y - 10,
          vx: 0, vy: 140 + rng() * 50, r: 6, dmg: 4, color: '#a8c83c', type: 'orb', warn: 0.3,
        });
      });
    },
  },
  { // 酸液倾泻
    dur: 7, boxW: 280, boxH: 160,
    name: '酸液倾泻', hint: '落点之间落脚，震波贴地——跳', weight: 1, soul: 'blue', phase2: true,
    update(bf) {
      every(bf, 'pour', 0.6, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10,
          vx: (rng() - 0.5) * 30, vy: 150 + rng() * 60,
          r: 5, dmg: 4, color: '#a8c83c', type: 'circle', warn: 0.22,
        });
      });
      every(bf, 'quake', 2.4, () => {
        for (let x = 8; x < bf.box.w; x += 40) {
          bf.spawn({
            x: bf.box.x + x, y: bf.box.y + bf.box.h - 12, vx: 0, vy: 0,
            r: 12, dmg: 4, color: '#6f9e50', type: 'beam', w: 24, h: 24,
            warn: 0.6, life: 0.7, floor: true, angle: 0,
          });
        }
      }, 1.4);
    },
  },
];



/* ============================================================
 * 出招华丽化 v2 —— 新增花哨招式（多色弹幕 / 移动弹幕箱 /
 * 战场旋转（Last Breath 式倒转）/ 追踪弹 / 环形波 / 换装演出）
 * ============================================================ */

/* ---------------- 闪烁者 · 石像行军 ---------------- */

const flickererPatternsX: Pattern[] = [
  {
    dur: 7.5, boxW: 320, boxH: 130,
    name: '石像行军', hint: '从队列缺口穿过', weight: 1, anti: 'center', minTurn: 1,
    update(bf) {
      every(bf, 'row', 1.7, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const gap = 1 + Math.floor(rng() * 4);
        const n = curDiff().rateMul < 0.9 ? 6 : 5;
        for (let i = 0; i < n; i++) {
          if (i === gap || i === gap + 1) continue;
          bf.spawn({
            x: dir > 0 ? bf.box.x - 12 - (i % 3) * 20 : bf.box.x + bf.box.w + 12 + (i % 3) * 20,
            y: bf.box.y + 22 + (i % 3) * 34 + rng() * 6,
            vx: dir * 95, vy: 0, r: 8, dmg: 3,
            color: rng() < 0.25 ? '#a8c83c' : '#8f9aa3', type: 'shard', warn: 0.3, life: 6,
          });
        }
      }, 0.8);
      every(bf, 'dust', 0.4, () => {
        bf.spawn({
          x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 8,
          vx: (rng() - 0.5) * 20, vy: 90, r: 3, dmg: 2, color: '#6b7580', type: 'circle', warn: 0.2,
        });
      }, 1.6);
    },
  },
];

/* ---------------- MTF · 交叉火力（移动弹幕箱） ---------------- */

const mtfPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 280, boxH: 150,
    name: '交叉火力', hint: '弹幕箱在移动——跟上火力网的缺口', weight: 1, minTurn: 1,
    update(bf) {
      bf.box.tox = Math.sin(bf.t * 0.85) * 44;
      every(bf, 'L', 0.62, () => {
        const y = bf.box.y + 18 + rng() * (bf.box.h - 36);
        bf.spawn({ x: bf.box.x - 10, y, vx: 175, vy: (rng() - 0.5) * 36, r: 4, dmg: 3, color: '#ffd93d', type: 'circle', warn: 0.22, life: 3 });
      });
      every(bf, 'R', 0.62, () => {
        const y = bf.box.y + 18 + rng() * (bf.box.h - 36);
        bf.spawn({ x: bf.box.x + bf.box.w + 10, y, vx: -175, vy: (rng() - 0.5) * 36, r: 4, dmg: 3, color: '#e05252', type: 'circle', warn: 0.22, life: 3 });
      }, 0.9);
      every(bf, 'aim', 1.5, () => {
        const from = { x: bf.box.x + bf.box.w / 2, y: bf.box.y - 12 };
        const v = aimed(bf, from, 230);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 4, color: '#ffb56b', type: 'shard', warn: 0.28 });
      }, 1.2);
    },
  },
  {
    dur: 7.5, boxW: 300, boxH: 140,
    name: '空爆照明', hint: '照明弹炸开星火——远离爆心', weight: 1, anti: 'center', minTurn: 2,
    update(bf) {
      every(bf, 'flare', 1.9, () => {
        const tx = bf.box.x + 26 + rng() * (bf.box.w - 52);
        const ty = bf.box.y + 24 + rng() * (bf.box.h - 48);
        const b = bf.spawn({ x: tx, y: bf.box.y - 12, vx: (tx - bf.soul.x) * 0.12, vy: 120, r: 6, dmg: 3, color: '#ffb56b', type: 'orb', warn: 0.2, life: 5 });
        b.update = (bb) => {
          if (bb.y > ty && !bb.hasHit) {
            bb.hasHit = true;
            bb.active = false;
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + rng() * 0.3;
              bf.spawn({ x: bb.x, y: bb.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, r: 4, dmg: 3, color: k % 2 ? '#ffd93d' : '#e8e6dd', type: 'shard', warn: 0.12, life: 1.1 });
            }
          }
        };
      }, 0.9);
      every(bf, 'smoke', 0.9, () => {
        bf.spawn({ x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 8, vx: (rng() - 0.5) * 26, vy: 84, r: 5, dmg: 2, color: '#9aa3ab', type: 'static', warn: 0.3, w: 11, h: 11, life: 2.4 });
      }, 1.5);
    },
  },
];

/* ---------------- 精英 · 弹幕矩阵 ---------------- */

const elitePatternsX: Pattern[] = [
  {
    dur: 8, boxW: 240, boxH: 180,
    name: '弹幕矩阵', hint: '沿螺旋切线方向穿行', weight: 1, phase2: true, minTurn: 1,
    update(bf) {
      if (bf.state.ma === undefined) bf.state.ma = 0;
      every(bf, 'sp', 0.10, () => {
        bf.state.ma += 0.5;
        const cx = bf.box.x + bf.box.w / 2, cy = bf.box.y + bf.box.h / 2;
        const a = bf.state.ma;
        for (let k = 0; k < 2; k++) {
          const aa = a + k * Math.PI;
          bf.spawn({
            x: cx + Math.cos(aa) * 26, y: cy + Math.sin(aa) * 26,
            vx: Math.cos(aa) * 118, vy: Math.sin(aa) * 118,
            r: 4, dmg: 3, color: k ? '#ffd93d' : '#e05252', type: 'circle', warn: 0.15, life: 2.6,
          });
        }
      }, 0.5);
      every(bf, 'pulse', 2.6, () => { bf.flash = 0.1; }, 2.0);
    },
  },
];

/* ---------------- 队长 · 灭绝令（四面弹墙） ---------------- */

const sigmaPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 250, boxH: 160,
    name: '灭绝令·齐射墙', hint: '四面的火墙各有一个缺口', weight: 1.1, phase2: true, minTurn: 2,
    update(bf) {
      every(bf, 'wall', 2.2, () => {
        const gapY = bf.box.y + 20 + rng() * (bf.box.h - 40);
        for (let y = 8; y < bf.box.h; y += 22) {
          const yy = bf.box.y + y;
          if (Math.abs(yy - gapY) < 30) continue;
          bf.spawn({ x: bf.box.x - 8, y: yy, vx: 130, vy: 0, r: 5, dmg: 4, color: '#ffd93d', type: 'shard', warn: 0.45, life: 4 });
        }
      }, 0.9);
      every(bf, 'wallT', 2.2, () => {
        const gapX = bf.box.x + 20 + rng() * (bf.box.w - 40);
        for (let x = 8; x < bf.box.w; x += 22) {
          const xx = bf.box.x + x;
          if (Math.abs(xx - gapX) < 30) continue;
          bf.spawn({ x: xx, y: bf.box.y - 8, vx: 0, vy: 130, r: 5, dmg: 4, color: '#e05252', type: 'shard', warn: 0.45, life: 4 });
        }
      }, 2.0);
      every(bf, 'cannon', 3.2, () => {
        bf.flash = 0.14;
        const from = { x: bf.box.x + (rng() < 0.5 ? -10 : bf.box.w + 10), y: bf.box.y + bf.box.h / 2 };
        const v = aimed(bf, from, 85);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 17, dmg: 5, color: '#c8433c', type: 'orb', warn: 0.4, life: 6 });
      }, 1.5);
    },
  },
];

/* ---------------- 心智回响 · 回声低语（绕行螺旋） ---------------- */

const echoPatternsX: Pattern[] = [
  {
    dur: 6.5, boxW: 230, boxH: 150,
    name: '回声低语', hint: '低语从你身边旋入——穿过间隙', weight: 1, anti: 'edge',
    update(bf) {
      if (bf.state.oa === undefined) bf.state.oa = 0;
      every(bf, 'orb', 0.17, () => {
        bf.state.oa += 0.36;
        const a = bf.state.oa;
        const R = 96;
        const tx = -Math.sin(a) * 92 + Math.cos(a) * -40;
        const ty = Math.cos(a) * 92 + Math.sin(a) * -40;
        bf.spawn({
          x: bf.soul.x + Math.cos(a) * R, y: bf.soul.y + Math.sin(a) * R,
          vx: tx, vy: ty, r: 5, dmg: 2,
          color: rng() < 0.5 ? '#e8e6dd' : '#a9a698', type: 'word',
          word: rng() < 0.5 ? '?' : '谁', warn: 0.15, life: 2.2,
        });
      }, 0.5);
    },
  },
];

/* ---------------- 被拉伸的人 · 空间折转（战场 180° 旋转） ---------------- */

const slenderPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 300, boxH: 150,
    name: '空间折转', hint: '它在折叠空间——世界倒转了', weight: 1.1, minTurn: 1, soul: 'red',
    init(bf) { bf.rotTo = Math.PI; bf.staticFx = 0.35; },
    update(bf) {
      bf.staticFx = 0.3;
      every(bf, 'col', 1.3, () => {
        const safe = 30 + rng() * (bf.box.w - 110);
        for (let x = 4; x < bf.box.w; x += 28) {
          if (Math.abs(x - safe) < 42) continue;
          bf.spawn({ x: bf.box.x + x, y: bf.box.y - 6, vx: 0, vy: 140 + rng() * 40, r: 8, dmg: 4, color: '#e8e6dd', type: 'static', warn: 0.35, w: 16, h: 16 });
        }
      }, 2.6);
      every(bf, 'hand', 1.7, () => {
        const side = Math.floor(rng() * 2);
        const b = bf.spawn({ x: side ? bf.box.x - 8 : bf.box.x + bf.box.w + 8, y: bf.box.y + 20 + rng() * (bf.box.h - 40), vx: 0, vy: 0, r: 7, dmg: 4, color: '#e8e6dd', type: 'hand', life: 4 });
        b.update = (bb) => { const v = aimed(bf, { x: bb.x, y: bb.y }, 66); bb.vx = v.vx; bb.vy = v.vy; };
      }, 3.4);
    },
  },
];

/* ---------------- 普纽玛之影 · 万象·倒悬（整屏倒转 + 黄脉冲） ---------------- */

const shadowPatternsX: Pattern[] = [
  {
    dur: 8.5, boxW: 260, boxH: 160,
    name: '万象·倒悬', hint: '世界翻转了——黄·脉冲：击碎倒飞的凝视', weight: 1.3, phase2: true, minTurn: 2, soul: 'yellow',
    init(bf) { bf.rotTo = Math.PI; },
    update(bf) {
      every(bf, 'eye', 1.9, () => {
        const from = { x: bf.box.x + 14 + rng() * (bf.box.w - 28), y: bf.box.y + bf.box.h + 12 };
        const v = aimed(bf, from, 72);
        const b = bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 9, dmg: 4, color: '#58d6c8', type: 'eye', warn: 0.4, shootable: true, hpB: 1, life: 8 });
        b.update = (bb) => {
          const vv = aimed(bf, { x: bb.x, y: bb.y }, 52);
          bb.vx += (vv.vx - bb.vx) * 0.02;
          bb.vy += (vv.vy - bb.vy) * 0.02;
        };
      }, 1.2);
      every(bf, 'word', 0.55, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y + bf.box.h + 12,
          vx: (rng() - 0.5) * 50, vy: -120 - rng() * 60, r: 8, dmg: 4,
          color: rng() < 0.5 ? '#e8e6dd' : '#b06fd8', type: 'word', word: '为什么', warn: 0.2,
        });
      });
    },
  },
];

/* ---------------- SCP-096 · 悲恸涟漪（环形波） ---------------- */

const p096PatternsX: Pattern[] = [
  {
    dur: 7.5, boxW: 260, boxH: 160,
    name: '悲恸涟漪', hint: '青·惯性：波纹之间静止不动', weight: 1.2, soul: 'cyan', minTurn: 1,
    update(bf) {
      every(bf, 'ring', 2.1, () => {
        const cx = bf.box.x + 30 + rng() * (bf.box.w - 60), cy = bf.box.y + 24 + rng() * (bf.box.h - 48);
        const b = bf.spawn({ x: cx, y: cy, vx: 0, vy: 0, r: 6, dmg: 4, color: '#58d6c8', type: 'ring', warn: 0.4, stasis: true, life: 2.6 });
        b.grow = 58;
        b.update = (bb, _bf, dt) => { bb.r += (bb.grow || 50) * dt; };
      });
      every(bf, 'tear', 0.5, () => {
        bf.spawn({ x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10, vx: 0, vy: 130 + rng() * 50, r: 4, dmg: 3, color: '#d8e2e6', type: 'circle', warn: 0.25 });
      });
    },
  },
];

/* ---------------- SCP-1048 · 造物军团（黄脉冲射爆行军熊） ---------------- */

const bearPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 300, boxH: 140,
    name: '造物军团', hint: '黄·脉冲：击碎行军的造物，躲开纸飞机', weight: 1.1, minTurn: 1, soul: 'yellow',
    update(bf) {
      every(bf, 'march', 1.5, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const y = bf.box.y + 18 + rng() * (bf.box.h - 36);
        const n = curDiff().rateMul < 0.9 ? 4 : 3;
        for (let i = 0; i < n; i++) {
          bf.spawn({
            x: dir > 0 ? bf.box.x - 14 - i * 36 : bf.box.x + bf.box.w + 14 + i * 36,
            y, vx: dir * 92, vy: 0, r: 9, dmg: 4, color: '#e8e6dd', type: 'orb',
            warn: 0.3, shootable: true, hpB: 1, life: 7,
          });
        }
      }, 0.7);
      every(bf, 'plane', 0.8, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 12 };
        const v = aimed(bf, from, 160);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 3, color: '#b08a62', type: 'shard', warn: 0.2, life: 4 });
      }, 2.2);
    },
  },
];

/* ---------------- SCP-610 · 血肉盛宴（追踪弹 + 移动箱） ---------------- */

const fleshPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 270, boxH: 150,
    name: '血肉盛宴', hint: '绿·偏导：挡下绿色孢子回血，躲开赤红腐肉', weight: 1.1, minTurn: 1, soul: 'green',
    update(bf) {
      bf.box.tox = Math.sin(bf.t * 0.7) * 30;
      every(bf, 'seek', 2.0, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 12 };
        const parry = rng() < 0.4;
        const b = bf.spawn({ x: from.x, y: from.y, vx: (rng() - 0.5) * 60, vy: 60, r: 8, dmg: 4, color: parry ? '#4ade80' : '#a8323c', type: 'orb', warn: 0.4, life: 7, parry });
        b.update = (bb, _bf, dt) => {
          const v = aimed(bf, { x: bb.x, y: bb.y }, 78);
          bb.vx += (v.vx - bb.vx) * 1.6 * dt;
          bb.vy += (v.vy - bb.vy) * 1.6 * dt;
        };
      }, 1.0);
      every(bf, 'spray', 0.55, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y + bf.box.h + 12 };
        const v = aimed(bf, from, 140);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 5, dmg: 3, color: '#d4707e', type: 'circle', warn: 0.25, life: 4 });
      });
    },
  },
];

/* ---------------- SCP-3199 · 恶兆孵化（落卵孵出追猎者） ---------------- */

const eggPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 290, boxH: 155,
    name: '恶兆孵化', hint: '蓝·锚定：卵会孵出追猎者——跳过贴地震波', weight: 1.1, minTurn: 1, soul: 'blue',
    update(bf) {
      every(bf, 'egg', 1.7, () => {
        const tx = bf.box.x + 20 + rng() * (bf.box.w - 40);
        const b = bf.spawn({ x: tx, y: bf.box.y - 12, vx: 0, vy: 130, r: 7, dmg: 3, color: '#e8ddc0', type: 'orb', warn: 0, life: 9 });
        b.update = (bb) => {
          if (bb.t > 0.95 && !bb.hasHit) {
            bb.hasHit = true;
            bb.active = false;
            for (let k = 0; k < 3; k++) {
              const a = -Math.PI / 2 + (k - 1) * 0.7;
              const s = bf.spawn({ x: bb.x, y: bb.y, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, r: 5, dmg: 3, color: '#d8dce0', type: 'shard', warn: 0.18, life: 4 });
              s.update = (ss, _bf2, dt2) => {
                const v = aimed(bf, { x: ss.x, y: ss.y }, 96);
                ss.vx += (v.vx - ss.vx) * 1.3 * dt2;
                ss.vy += (v.vy - ss.vy) * 1.3 * dt2;
              };
            }
          }
        };
      }, 0.9);
      every(bf, 'sweep', 2.0, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        bf.spawn({
          x: dir > 0 ? bf.box.x : bf.box.x + bf.box.w,
          y: bf.box.y + bf.box.h - 14, vx: dir * 160, vy: 0,
          r: 12, dmg: 4, color: '#e2b13c', type: 'beam', w: 24, h: 24, warn: 0.5, life: 4, floor: true,
        });
      }, 1.3);
    },
  },
];

/* ---------------- SCP-1440 · 虚实颠倒 / 死神牌局（整屏倒转招牌技） ---------------- */

const oldmanPatternsX: Pattern[] = [
  {
    dur: 8, boxW: 280, boxH: 150,
    name: '虚实颠倒', hint: '现实翻了个面——一切都在倒着坠落', weight: 1.2, minTurn: 1, soul: 'red',
    init(bf) { bf.rotTo = Math.PI; },
    update(bf) {
      every(bf, 'card', 0.42, () => {
        bf.spawn({
          x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y + bf.box.h + 12,
          vx: (rng() - 0.5) * 36, vy: -100 - rng() * 60, r: 7, dmg: 3,
          color: rng() < 0.35 ? '#c8a03a' : '#e8e6dd', type: 'word',
          word: rng() < 0.5 ? '牌' : '终', warn: 0.2,
        });
      });
      every(bf, 'tide', 1.9, () => {
        const gapY = bf.box.y + 20 + rng() * (bf.box.h - 40);
        for (let i = 0; i < 8; i++) {
          bf.spawn({
            x: bf.box.x - 10 - i * 24, y: gapY + (rng() - 0.5) * 80,
            vx: 175, vy: (rng() - 0.5) * 20, r: 5, dmg: 3, color: '#9aa3ab', type: 'shard', warn: 0.3, life: 4,
          });
        }
      });
    },
  },
  {
    dur: 8, boxW: 300, boxH: 160,
    name: '死神牌局', hint: '骨牌墙的缺口就是你的生路', weight: 1.2, minTurn: 2, phase2: true, soul: 'red',
    update(bf) {
      every(bf, 'wall', 2.4, () => {
        const vertical = rng() < 0.5;
        if (vertical) {
          const gapY = bf.box.y + 24 + rng() * (bf.box.h - 48);
          for (let y = 10; y < bf.box.h; y += 30) {
            const yy = bf.box.y + y;
            if (Math.abs(yy - gapY) < 34) continue;
            bf.spawn({ x: bf.box.x + bf.box.w + 12, y: yy, vx: -120, vy: 0, r: 12, dmg: 4, color: '#e8ddc0', type: 'bone', w: 30, h: 9, warn: 0.5, life: 5, angle: Math.PI / 2 });
          }
        } else {
          const gapX = bf.box.x + 24 + rng() * (bf.box.w - 48);
          for (let x = 10; x < bf.box.w; x += 30) {
            const xx = bf.box.x + x;
            if (Math.abs(xx - gapX) < 34) continue;
            bf.spawn({ x: xx, y: bf.box.y - 12, vx: 0, vy: 120, r: 12, dmg: 4, color: '#c8a03a', type: 'bone', w: 30, h: 9, warn: 0.5, life: 5, angle: 0 });
          }
        }
      }, 1.0);
      every(bf, 'cross', 1.1, () => {
        const from = { x: bf.box.x + (rng() < 0.5 ? -10 : bf.box.w + 10), y: bf.box.y + rng() * bf.box.h };
        const v = aimed(bf, from, 150);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 8, dmg: 4, color: '#c8a03a', type: 'cross', warn: 0.28, spin: 2.2, life: 5 });
      }, 1.8);
    },
  },
];

/* ---------------- SCP-682 · 死亡翻滚（旋转锯轮 + 咆哮换装） ---------------- */

const p682PatternsX: Pattern[] = [
  {
    dur: 8, boxW: 300, boxH: 150,
    name: '死亡翻滚', hint: '蓝·锚定：跳过翻滚的骨刃', weight: 1.2, phase2: true, soul: 'blue', swap: 'b_682b', minTurn: 1,
    update(bf) {
      every(bf, 'roll', 2.2, () => {
        const dir = rng() < 0.5 ? 1 : -1;
        const b = bf.spawn({
          x: dir > 0 ? bf.box.x - 20 : bf.box.x + bf.box.w + 20,
          y: bf.box.y + bf.box.h - 26, vx: dir * 150, vy: 0,
          r: 15, dmg: 5, color: '#f7f3e2', type: 'saw', warn: 0.55, life: 4.5, floor: true,
        });
        b.angle = 0;
        b.spin = 9;
      }, 1.0);
      every(bf, 'acid', 0.5, () => {
        bf.spawn({ x: bf.box.x + 10 + rng() * (bf.box.w - 20), y: bf.box.y - 10, vx: (rng() - 0.5) * 24, vy: 140 + rng() * 50, r: 5, dmg: 4, color: '#a8c83c', type: 'orb', warn: 0.22 });
      });
      every(bf, 'bone', 1.6, () => {
        const from = { x: bf.box.x + rng() * bf.box.w, y: bf.box.y - 12 };
        const v = aimed(bf, from, 120);
        bf.spawn({ x: from.x, y: from.y, vx: v.vx, vy: v.vy, r: 6, dmg: 4, color: '#e8ddc0', type: 'bone', w: 26, h: 8, warn: 0.3, life: 4 });
      }, 2.8);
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
    patterns: [...flickererPatterns, ...flickererPatternsX],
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
    patterns: [...mtfPatterns, ...mtfPatternsX],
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
    patterns: [...elitePatterns, ...elitePatternsX],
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
    patterns: [...echoPatterns, ...echoPatternsX],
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
    patterns: [...sigmaPatterns, ...sigmaPatternsX],
    dust: '#39424d',
    onSpareText: '队长关掉了对讲机。他把一条安全通道的坐标写在弹壳上，抛给你。',
    onKillText: '队长靠着墙滑坐下去，红色的目镜暗了。他最后看了一眼西边的天空。',
  },
  slender: {
    id: 'slender', name: '被拉伸的人', hp: 999, atk: 4, def: 99,
    sprite: 'b_slender', yoff: 28,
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
    patterns: [...slenderPatterns, ...slenderPatternsX],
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
    patterns: [...shadowPatterns, ...shadowPatternsX],
    noKill: true,
    dust: '#0a0e12',
    onSpareText: '',
    onKillText: '',
  },

  /* ============ 基金会释放的收容物（原著异常行动表） ============ */

  scp096: {
    id: 'scp096', name: '羞怯者（SCP-096）', hp: 999, atk: 4, def: 99,
    sprite: 'b_096', yoff: 6,
    checkText: 'SCP-096 —— 羞怯者。ATK 4。看到它脸的人，无论在哪里，它都会到来。它现在还没有"看到"你。保持这样。它注入的惯性协议：青色弹幕只在你移动时命中你。',
    flavor: [
      '它坐在地上，双手捂着脸。',
      '呜咽声在隧道里来回撞。不要停下来听。',
      '它的身体在抽搐。捂着脸的指缝里……什么都看不见。',
      '别看。别看它的脸。',
    ],
    talk: ['呜……', '（呜咽）', '（不要看）', '……'],
    spareAt: 3,
    acts: [
      { name: '移开视线', id: 'lookaway', run: (e) => { e.pacified++; return '你把视线钉在它的膝盖上。呜咽轻了半度。'; } },
      { name: '捂住耳朵', id: 'ears', run: (e) => { e.pacified++; return '你捂住耳朵。世界安静了——你差点忘了这是护具的功劳。'; } },
      { name: '缓慢后退', id: 'back', run: (e) => {
        if (e.pacified >= 2) { e.pacified++; return '你用脚跟一寸一寸地退。它没有抬头。'; }
        return '你退了半步——太快了。它的呜咽变了调。先移开视线。';
      } },
    ],
    patterns: [...p096Patterns, ...p096PatternsX],
    noKill: true,
    dust: '#d8dce0',
    onSpareText: '哭声停了。它把自己蜷得更紧，好像全世界都不存在——包括你。',
    onKillText: '',
  },
  scp1048: {
    id: 'scp1048', name: '造物熊（SCP-1048）', hp: 42, atk: 3, def: 0,
    sprite: 'b_bear',
    checkText: 'SCP-1048 —— 会建造的小熊。ATK 3。它只是想造朋友。它用的材料……最好别细想。它劫持了你的认知核心：黄色脉冲协议，按 Z 击碎扑来的造物。',
    flavor: [
      '它抱着一只小熊。小熊的眼睛是……纽扣。',
      '它在用剩下的材料做新的东西。',
      '它朝你举起了它的造物。',
      '熊的关节发出咔哒声。',
    ],
    talk: ['（咔哒）', '（它歪了歪头）', '（它递过来一只熊）', '……'],
    spareAt: 3,
    acts: [
      { name: '举枪威慑', id: 'aim', run: (e) => { e.pacified++; return '你抬起了臂刃。它停下手里的活，歪了歪头。'; } },
      { name: '保持静止', id: 'still', run: (e) => { e.pacified++; return '你一动不动。它失去了兴趣，转回去摆弄材料。'; } },
      { name: '递出白纸', id: 'paper', run: (e) => {
        if (e.pacified >= 1) { e.pacified++; return '你从档案里抽出一张白纸递过去。它接住了。它开始折——一只新的熊。不需要材料的熊。'; }
        return '它没接。它还不确定你是不是朋友。先保持静止。';
      } },
    ],
    patterns: [...bearPatterns, ...bearPatternsX],
    dust: '#e8e6dd',
    onSpareText: '它带着造物们退进货架深处。临走前，它放下了一只没有眼睛的小熊——像礼物，又像警告。',
    onKillText: '熊群散了一地棉花和纽扣。你听到暗处传来更多咔哒声。',
  },
  scp610: {
    id: 'scp610', name: '腐肉之憎（SCP-610）', hp: 34, atk: 3, def: 1,
    sprite: 'b_flesh', yoff: 4,
    checkText: 'SCP-610 感染体 —— 「厌恶肉类」。ATK 3 DEF 1。热、腐烂、同化。样品被散布于多个主要城市——GOC 把扩散压在了边缘。它的孢子劫持了护具：绿色偏导协议，转向格挡弹幕。',
    flavor: [
      '肉块在扩张。它对新的一点兴趣都没有。',
      '一张嘴在肉褶里张开，又合上。',
      '热气带着腐味。护具的滤芯在报警。',
      '它在模仿吞咽。',
    ],
    talk: ['（湿响）', '（肉褶开合）', '（没有声音，只有蠕动）', '……'],
    spareAt: 4,
    acts: [
      { name: '后退半步', id: 'step', run: (e) => { e.pacified++; return '你退了半步。肉潮的前沿停顿了一瞬。'; } },
      { name: '护具强光', id: 'light', run: (e) => { e.pacified++; return '你把护具的泛光开到最大。肉的表面滋滋作响，缩了回去。'; } },
      { name: '高频振动', id: 'vib', run: (e) => {
        if (e.pacified >= 2) { e.pacified++; return '护具发出高频嗡鸣。肉块像被烫到一样卷了起来。'; }
        return '振动让它躁动起来。还不够。先用强光。';
      } },
    ],
    patterns: [...fleshPatterns, ...fleshPatternsX],
    dust: '#a8323c',
    onSpareText: '肉潮让开了一条窄路——不，它只是对你失去了兴趣。',
    onKillText: '肉块瘫了下去，冒出一股白烟。更多的还在暗处蠕动。',
  },
  scp3199: {
    id: 'scp3199', name: '非人（SCP-3199）', hp: 55, atk: 4, def: 1,
    sprite: 'b_egg', yoff: 10,
    checkText: 'SCP-3199 —— 非人类。ATK 4 DEF 1。它以惊人速度繁殖，蛋被空投到了「几乎任何地方」。它的引力场劫持了护具：蓝色锚定协议，Z 跳跃。',
    flavor: [
      '蛋壳在它脚下裂开。',
      '它的关节弯向不该弯的方向。',
      '它在呕吐出一枚新的卵。',
      '湿漉漉的咯咯声。',
    ],
    talk: ['（咯咯）', '（蛋壳碎裂）', '（它在孵化）', '……'],
    spareAt: 3,
    acts: [
      { name: '保持距离', id: 'keep', run: (e) => { e.pacified++; return '你拉开距离。它没有追——它更在意自己的卵。'; } },
      { name: '绕开卵壳', id: 'avoid', run: (e) => {
        if (e.pacified >= 1) { e.pacified++; return '你小心地绕开每一枚卵。它的敌意降了下去——你尊重了它的巢。'; }
        return '你差点踩碎一枚卵。它嘶鸣起来。先拉开距离。';
      } },
    ],
    patterns: [...eggPatterns, ...eggPatternsX],
    dust: '#d8dce0',
    onSpareText: '它把卵拢到身后，退进了礁石缝里。海浪盖过了咯咯声。',
    onKillText: '它瘫成一滩粘液和碎壳。剩下的卵还在……安静地孵化。',
  },
  scp1440: {
    id: 'scp1440', name: '无处老人（SCP-1440）', hp: 999, atk: 4, def: 99,
    sprite: 'b_oldman', yoff: 4,
    checkText: 'SCP-1440 —— 无处老人。ATK 4。死亡不敢收留他，他走过的土地归于虚无。基金会在难民营之间运送他……现在他自己走到了这里。他只想找个人打牌。',
    flavor: [
      '他从虚空中来。他走的每一步，脚下的路都在崩解。',
      '他把一副骨牌摊在膝盖上。',
      '「来一局？」他问。',
      '死亡们不敢收他，大地不肯载他。',
    ],
    talk: ['「陪我打一局吧。」', '「我到过很多地方。都没了。」', '「不是我的错。」', '「你们都会走的。」'],
    spareAt: 3,
    acts: [
      { name: '陪他打一局', id: 'play', run: (e) => { e.pacified++; return '你抽出一张牌。他的眼睛亮了一下。'; } },
      { name: '听他讲述', id: 'listen', run: (e) => { e.pacified++; return '他说起他见过的城市。声音很轻，像怕吵醒什么。'; } },
      { name: '婉拒赌注', id: 'refuse', run: (e) => {
        if (e.pacified >= 2) { e.pacified++; return '「不赌命。」你说。他点点头，好像这正是他等待的回答。'; }
        return '「现在还不到拒绝的时候。」他摆了摆手。';
      } },
    ],
    patterns: [...oldmanPatterns, ...oldmanPatternsX],
    noKill: true,
    dust: '#9aa3ab',
    onSpareText: '他收起骨牌，站起身。「谢谢你，」他说，「你是第一个不害怕输的人。」他向东走去——你祈祷东边没有活人。',
    onKillText: '',
  },
  scp682: {
    id: 'scp682', name: '不灭孽蜥（SCP-682）', hp: 999, atk: 5, def: 99,
    sprite: 'b_682', yoff: 26,
    checkText: 'SCP-682 —— 不灭孽蜥。ATK 5。基金会亲手放走了它。它恨所有活物——但你现在不算活物，甚至不算物。它的质量场劫持了护具：蓝色锚定协议。坚持到它失去兴趣。',
    flavor: [
      '它身上的伤口正在愈合。慢，但在愈合。',
      'GOC 的炮火在它背上炸开。它连头都没回。',
      '它的眼睛——一只巨大的、疲惫的眼睛——扫过你。',
      '它闻了闻。然后失去了兴趣。',
    ],
    talk: ['（低频咆哮）', '（它记得人类）', '（不值得张嘴）', '……'],
    spareAt: 999,
    acts: [
      { name: '观察', id: 'watch', run: () => '你在插叙里见过它——它撕开的不只是收容间。现在它就在你面前。' },
      { name: '保持静止', id: 'still', run: () => '你停在原地。对它来说，你连开胃菜都算不上。' },
      { name: '指向海面', id: 'sea', run: () => '你朝海的方向偏了偏头。远处 GOC 舰队正在逼近。它注意到了。' },
    ],
    patterns: [...p682Patterns, ...p682PatternsX],
    noKill: true,
    dust: '#4a7d3a',
    onSpareText: '',
    onKillText: '',
  },
};

/** 随机遇敌池 */
export const POOLS: Record<string, string[]> = {
  wild: ['flickerer', 'blob'],
  wildDeep: ['flickerer', 'blob', 'mtf'],
  town: ['blob', 'echo'],
  tunnel: ['flickerer', 'blob'],
  city: ['echo', 'blob', 'elite'],
  market: ['echo', 'scp610'],
  coast: ['elite', 'mtf'],
  deep: ['flickerer', 'echo', 'elite'],
};

export function pickFlavor(list: string[]): string {
  return pick(list);
}

export function enemyCount(id: string): number {
  const c: Record<string, number> = {
    flickerer: 1, blob: 1, mtf: 2, elite: 2, echo: 1, sigma: 1, slender: 1, shadow: 1,
    scp096: 1, scp1048: 1, scp610: 2, scp3199: 1, scp1440: 1, scp682: 1,
  };
  return c[id] || 1;
}

export const clampE = clamp;
