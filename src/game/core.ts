/* ============================================================
 * SCP-5000：绝对排斥 —— 传说之下式像素RPG
 * core.ts —— 常量 / 输入 / 工具 / 游戏状态 / 存档 / 对话框
 * ============================================================ */

export const W = 640;
export const H = 480;
export const TILE = 32;          // 地图格子（屏幕像素）
export const ART = 2;            // 1 美术像素 = 2 屏幕像素

/** 画布全局字体 */
export const FONT = (px: number, bold = false) =>
  `${bold ? 'bold ' : ''}${px}px "Sarasa Mono SC", "Zpix", "SimSun", "Microsoft YaHei", monospace`;

/** 主题调色板 */
export const PAL = {
  bg: '#05070a',
  ui: '#e8e6dd',
  uiDim: '#8a877e',
  soul: '#ff2a3c',
  soulDash: '#37c8ff',
  suit: '#d8a43a',
  suitDark: '#8f6d1f',
  cyan: '#58d6c8',
  blood: '#7a1f26',
  warn: '#e2b13c',
  hp: '#e8b13a',
  energy: '#4fc3f7',
  sanity: '#b06fd8',
  yellow: '#ffd93d',
  danger: '#e05252',
};

/* ---------------- 输入系统 ---------------- */

export type KeyName =
  | 'up' | 'down' | 'left' | 'right'
  | 'confirm' | 'cancel' | 'filter' | 'menu';

const KEY_MAP: Record<string, KeyName> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'confirm', Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm',
  KeyX: 'cancel', Escape: 'cancel',
  ShiftLeft: 'filter', ShiftRight: 'filter',
  KeyC: 'menu', ControlLeft: 'menu', ControlRight: 'menu',
};

/* 按 e.key 的回退映射（兼容 IME/特殊键盘下 e.code 缺失的情况） */
const KEY_BY_NAME: Record<string, KeyName> = {
  w: 'up', arrowup: 'up',
  s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left',
  d: 'right', arrowright: 'right',
  z: 'confirm', enter: 'confirm', ' ': 'confirm',
  x: 'cancel', escape: 'cancel',
  shift: 'filter',
  c: 'menu', control: 'menu',
};

function mapKey(e: KeyboardEvent): KeyName | undefined {
  return KEY_MAP[e.code || ''] || KEY_BY_NAME[(e.key || '').toLowerCase()] || undefined;
}

class InputSys {
  held = new Set<KeyName>();
  private pressedQ = new Set<KeyName>();
  private releasedQ = new Set<KeyName>();
  anyKeyPressed = false;
  private attached = false;

  private kd = (e: KeyboardEvent) => {
    const k = mapKey(e);
    this.anyKeyPressed = true;
    if (k) {
      e.preventDefault();
      if (!this.held.has(k)) this.pressedQ.add(k);
      this.held.add(k);
    }
  };
  private ku = (e: KeyboardEvent) => {
    const k = mapKey(e);
    if (k) {
      e.preventDefault();
      this.held.delete(k);
      this.releasedQ.add(k);
    }
  };
  private blur = () => { this.held.clear(); };

  attach() {
    if (this.attached) return;
    this.attached = true;
    // 捕获阶段监听，优先于页面其它处理器；e.key 回退兼容 IME 场景
    window.addEventListener('keydown', this.kd, { capture: true });
    window.addEventListener('keyup', this.ku, { capture: true });
    window.addEventListener('blur', this.blur);
    document.addEventListener('keydown', this.kd, { capture: true });
    document.addEventListener('keyup', this.ku, { capture: true });
  }

  destroy() {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.kd, { capture: true } as any);
    window.removeEventListener('keyup', this.ku, { capture: true } as any);
    window.removeEventListener('blur', this.blur);
    document.removeEventListener('keydown', this.kd, { capture: true } as any);
    document.removeEventListener('keyup', this.ku, { capture: true } as any);
    this.held.clear();
  }

  /** 触屏虚拟按键 */
  setVirtual(k: KeyName, down: boolean) {
    if (down) {
      if (!this.held.has(k)) this.pressedQ.add(k);
      this.held.add(k);
      this.anyKeyPressed = true;
    } else {
      this.held.delete(k);
      this.releasedQ.add(k);
    }
  }

  pressed(k: KeyName): boolean { return this.pressedQ.has(k); }
  released(k: KeyName): boolean { return this.releasedQ.has(k); }
  consumeAnyKey(): boolean {
    if (this.anyKeyPressed) { this.anyKeyPressed = false; return true; }
    return false;
  }

  endFrame() { this.pressedQ.clear(); this.releasedQ.clear(); }
}

export const Input = new InputSys();

/* ---------------- 随机数 & 数学工具 ---------------- */

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = () => Math.random();
export const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (x1: number, y1: number, x2: number, y2: number) =>
  Math.hypot(x2 - x1, y2 - y1);

/* ---------------- 文本绘制 ---------------- */

/** 按像素宽度为 CJK 友好文本折行 */
export function wrapText(text: string, maxW: number, fontPx: number): string[] {
  const lines: string[] = [];
  let cur = '';
  let curW = 0;
  for (const ch of text) {
    if (ch === '\n') { lines.push(cur); cur = ''; curW = 0; continue; }
    const cw = ch.charCodeAt(0) > 0xff ? fontPx : fontPx * 0.55;
    if (curW + cw > maxW) { lines.push(cur); cur = ch; curW = cw; }
    else { cur += ch; curW += cw; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** 带阴影的绘制文本 */
export function drawText(
  g: CanvasRenderingContext2D, text: string,
  x: number, y: number, color = PAL.ui, size = 14, bold = false, shadow = '#000',
) {
  g.font = FONT(size, bold);
  g.textBaseline = 'top';
  if (shadow) {
    g.fillStyle = shadow;
    g.fillText(text, x + 1, y + 1);
  }
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/* ---------------- 游戏状态 ---------------- */

export interface ItemSlot { id: string; n: number; }

export interface GameState {
  hp: number; maxhp: number;
  energy: number;
  sanity: number;
  atk: number;
  items: ItemSlot[];
  keyItems: string[];
  docs: string[];
  flags: Record<string, any>;
  kills: number; spares: number;
  humanity: number;
  map: string; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right';
  playtime: number;
  chapter: number;
}

export function newGame(): GameState {
  return {
    hp: 20, maxhp: 20,
    energy: 0,
    sanity: 92,
    atk: 6,
    items: [],
    keyItems: [],
    docs: [],
    flags: {},
    kills: 0, spares: 0,
    humanity: 50,
    map: 's06_cafe', x: 19, y: 9, dir: 'left',
    playtime: 0, chapter: 0,
  };
}

export let G: GameState = newGame();
export function setG(s: GameState) { G = s; }
export function resetG() { G = newGame(); }

export function addItem(id: string, n = 1) {
  if (ITEM_KIND[id] === 'key') {
    if (!G.keyItems.includes(id)) G.keyItems.push(id);
    return;
  }
  if (ITEM_KIND[id] === 'upgrade') { applyUpgrade(id); return; }
  const slot = G.items.find((s) => s.id === id);
  if (slot) slot.n += n;
  else if (G.items.length < 8) G.items.push({ id, n });
}
export function removeItem(id: string, n = 1) {
  const i = G.items.findIndex((s) => s.id === id);
  if (i < 0) return false;
  G.items[i].n -= n;
  if (G.items[i].n <= 0) G.items.splice(i, 1);
  return true;
}
function applyUpgrade(id: string) {
  if (id === 'armor1' && !G.flags.armor1) { G.flags.armor1 = true; G.maxhp += 10; G.hp = G.maxhp; }
  if (id === 'armor2' && !G.flags.armor2) { G.flags.armor2 = true; G.maxhp += 10; G.hp = G.maxhp; G.atk += 3; }
  if (id === 'calib' && !G.flags.calib) { G.flags.calib = true; G.atk += 3; }
}

/** 物品类别（story.ts 中注册具体定义） */
export const ITEM_KIND: Record<string, string> = {};
export function registerItemKind(id: string, kind: string) { ITEM_KIND[id] = kind; }

export function hasDoc(id: string) { return G.docs.includes(id); }
export function addDoc(id: string) {
  if (!G.docs.includes(id)) { G.docs.push(id); G.flags['newdoc_' + id] = true; }
}

export function changeSanity(d: number) { G.sanity = clamp(G.sanity + d, 0, 100); }
export function changeHp(d: number) { G.hp = clamp(G.hp + d, 0, G.maxhp); }

/* ---------------- 存档 ---------------- */

const SAVE_KEY = 'scp5000_ut_save_v2';
const AUTO_KEY = 'scp5000_ut_auto_v2';
const META_KEY = 'scp5000_ut_meta_v2';

export function saveGame(): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(G));
    return true;
  } catch { return false; }
}
export function autoSave() {
  try { localStorage.setItem(AUTO_KEY, JSON.stringify(G)); } catch { /* ignore */ }
}
export function loadSave(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(AUTO_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch { return null; }
}
export function hasManualSave(): boolean {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}
export function hasAnySave(): boolean {
  try { return !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(AUTO_KEY)); } catch { return false; }
}

export interface Meta { endedA?: boolean; endedB?: boolean; trueEnd?: boolean; }
export function readMeta(): Meta {
  try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch { return {}; }
}
export function writeMeta(m: Meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

/* ---------------- 设置 ---------------- */

export interface Settings { music: number; sfx: number; textSpeed: number; }
export let CFG: Settings = { music: 0.7, sfx: 0.8, textSpeed: 1 };
export function loadCfg() {
  try {
    const raw = localStorage.getItem('scp5000_ut_cfg');
    if (raw) CFG = { ...CFG, ...JSON.parse(raw) };
  } catch { /* ignore */ }
}
export function saveCfg() {
  try { localStorage.setItem('scp5000_ut_cfg', JSON.stringify(CFG)); } catch { /* ignore */ }
}

/* ---------------- 场景系统接口（engine 实现，避免循环依赖） ---------------- */

export interface Scene {
  update(dt: number): void;
  draw(g: CanvasRenderingContext2D): void;
}

export interface EngineCtrl {
  push(s: Scene): void;
  pop(): void;
  replace(s: Scene): void;
  gameOver(): void;
  ending(id: 'A' | 'B'): void;
}

/* ---------------- 通用：计时器 ---------------- */

export class Timer {
  t = 0;
  constructor(public dur: number) {}
  update(dt: number) { this.t += dt; return this.t >= this.dur; }
  get p() { return clamp(this.t / this.dur, 0, 1); }
  reset() { this.t = 0; }
}

/* ============================================================
 * 对话框（打字机效果）
 * ============================================================ */

export class DialogBox {
  active = false;
  private pages: string[][] = [];
  private pageIdx = 0;
  private charT = 0;
  private chars = 0;
  who = '';
  private blipT = 0;
  private cb: (() => void) | null = null;

  open(text: string | string[], who: string, cb?: () => void) {
    const arr = Array.isArray(text) ? text : [text];
    this.pages = arr.map((t) => wrapText(t, 560, 15));
    this.pageIdx = 0; this.chars = 0; this.charT = 0;
    this.active = true;
    this.who = who; this.cb = cb || null;
  }

  get finishedPage() {
    return this.pages.length === 0 || this.chars >= this.pages[this.pageIdx].join('').length;
  }

  update(dt: number) {
    if (!this.active) return;
    const page = this.pages[this.pageIdx];
    const total = page.join('').length;
    if (this.chars < total) {
      this.charT += dt * 34 * CFG.textSpeed;
      while (this.charT >= 1 && this.chars < total) {
        this.charT -= 1; this.chars++;
        this.blipT++;
        if (this.blipT % 2 === 0) sfxBlip();
      }
      if (Input.pressed('confirm') || Input.pressed('cancel')) this.chars = total;
    } else if (Input.pressed('confirm')) {
      if (this.pageIdx < this.pages.length - 1) {
        this.pageIdx++; this.chars = 0; this.charT = 0;
      } else {
        this.active = false;
        const cb = this.cb; this.cb = null;
        if (cb) cb();
      }
    }
  }

  draw(g: CanvasRenderingContext2D) {
    if (!this.active) return;
    const bx = 32, by = 340, bw = 576, bh = 112;
    g.fillStyle = 'rgba(5,7,10,0.92)';
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = PAL.ui;
    g.lineWidth = 2;
    g.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);

    let ty = by + 14;
    if (this.who) {
      drawText(g, '【' + this.who + '】', bx + 18, ty, this.whoColor(), 15, true);
      ty += 22;
    }
    const page = this.pages[this.pageIdx];
    let shown = this.chars;
    for (const line of page) {
      const seg = line.slice(0, Math.max(0, shown));
      drawText(g, seg, bx + 18, ty, PAL.ui, 15);
      shown -= line.length;
      ty += 21;
      if (shown <= 0) break;
    }
    if (this.finishedPage) {
      const blink = Math.floor(Date.now() / 400) % 2 === 0;
      if (blink) drawText(g, '▼', bx + bw - 28, by + bh - 24, PAL.uiDim, 12);
    }
  }

  private whoColor() {
    if (this.who.includes('威尔逊')) return PAL.suit;
    if (this.who.includes('护具') || this.who.includes('系统')) return PAL.cyan;
    if (this.who.includes('布莱特')) return PAL.sanity;
    if (this.who.includes('少女')) return PAL.sanity;
    if (this.who.includes('记者') || this.who.includes('玛丽亚')) return PAL.yellow;
    if (this.who.includes('682') || this.who.includes('蜥蜴')) return '#6f9e50';
    if (this.who.includes('指挥官') || this.who.includes('Zeta') || this.who.includes('队长')) return PAL.danger;
    if (this.who.includes('医生') || this.who.includes('士兵')) return PAL.cyan;
    if (this.who === '？？？' || this.who.includes('之影')) return PAL.danger;
    return PAL.cyan;
  }
}

/** 对话 blip 音（由 audio.ts 注入实现，避免循环依赖） */
let sfxBlip: () => void = () => {};
export function registerBlip(fn: () => void) { sfxBlip = fn; }

/* ============================================================
 * 选择框
 * ============================================================ */

export interface ChoiceOpt { id: string; label: string; sub?: string; danger?: boolean; locked?: string; }

export class ChoiceBox {
  active = false;
  opts: ChoiceOpt[] = [];
  sel = 0;
  private cb: ((id: string) => void) | null = null;
  private title = '';

  open(title: string, opts: ChoiceOpt[], cb: (id: string) => void) {
    this.title = title; this.opts = opts; this.sel = 0;
    this.cb = cb; this.active = true;
  }

  update(_dt: number) {
    if (!this.active) return;
    if (Input.pressed('up')) { this.sel = (this.sel + this.opts.length - 1) % this.opts.length; sfxMenu(); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % this.opts.length; sfxMenu(); }
    if (Input.pressed('confirm')) {
      const o = this.opts[this.sel];
      if (o.locked) { sfxDeny(); return; }
      this.active = false;
      const cb = this.cb; this.cb = null;
      if (cb) cb(o.id);
    }
  }

  draw(g: CanvasRenderingContext2D) {
    if (!this.active) return;
    const bw = 480;
    const rowH = this.opts.some((o) => o.sub) ? 44 : 30;
    const bh = 56 + this.opts.length * rowH;
    const bx = (W - bw) / 2, by = (H - bh) / 2 - 20;
    g.fillStyle = 'rgba(5,7,10,0.95)';
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = PAL.ui; g.lineWidth = 2;
    g.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);
    drawText(g, this.title, bx + 20, by + 14, PAL.suit, 16, true);

    let ty = by + 46;
    this.opts.forEach((o, i) => {
      if (i === this.sel) drawText(g, '❤', bx + 16, ty + 2, PAL.soul, 14);
      const col = o.locked ? PAL.uiDim : o.danger ? PAL.danger : PAL.ui;
      drawText(g, o.label, bx + 42, ty, col, 15, i === this.sel);
      if (o.sub) {
        drawText(g, o.locked ? `【${o.locked}】` : o.sub, bx + 42, ty + 20, PAL.uiDim, 12);
      }
      ty += rowH;
    });
  }
}

/** 音效钩子（engine 注入） */
let sfxMenuFn: () => void = () => {};
let sfxDenyFn: () => void = () => {};
export function registerSfxHooks(menu: () => void, deny: () => void) {
  sfxMenuFn = menu; sfxDenyFn = deny;
}
export function sfxMenu() { sfxMenuFn(); }
export function sfxDeny() { sfxDenyFn(); }

/* ---------------- 简易粒子 ---------------- */

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; gravity?: number; }

export class Particles {
  list: Particle[] = [];
  spawn(x: number, y: number, n: number, color: string, spd = 60, size = 3, life = 0.7, gravity = 0) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, v = spd * (0.3 + rng() * 0.7);
      this.list.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (gravity > 0 ? 30 : 0),
        life: life * (0.6 + rng() * 0.6), max: life, color, size: size * (0.6 + rng() * 0.7), gravity,
      });
    }
  }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0) this.list.splice(i, 1);
    }
  }
  draw(g: CanvasRenderingContext2D) {
    for (const p of this.list) {
      g.globalAlpha = clamp(p.life / p.max, 0, 1);
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
  }
}
