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
  // 用户自定义键位优先（CFG.keymap: action → e.code，loadCfg 后生效）
  const km = CFG.keymap;
  if (km) {
    for (const action of Object.keys(km) as KeyName[]) {
      if (km[action] && km[action] === e.code) return action;
    }
  }
  return KEY_MAP[e.code || ''] || KEY_BY_NAME[(e.key || '').toLowerCase()] || undefined;
}

/* ---------------- 键位显示与自定义 ---------------- */

/** 每个动作的默认主键（自定义后仅替换主键，Enter/空格/WASD 等别名保留作兼容回退） */
export const PRIMARY_KEY_DEFAULT: Record<KeyName, string> = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  confirm: 'KeyZ', cancel: 'KeyX', filter: 'ShiftLeft', menu: 'KeyC',
};

/** 动作中文名（键位设置界面用） */
export const KEY_ACTION_LABEL: Record<KeyName, string> = {
  up: '上移 / 灵魂上', down: '下移 / 灵魂下', left: '左移 / 灵魂左', right: '右移 / 灵魂右',
  confirm: '互动 · 确认', cancel: '取消 · 关闭', filter: '认知过滤 / 冲刺', menu: '菜单',
};

/** e.code → 显示名 */
export function keyDisplayName(code: string): string {
  const m: Record<string, string> = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Space: '空格', Enter: '回车', NumpadEnter: '回车', Escape: 'Esc',
    ShiftLeft: '左Shift', ShiftRight: '右Shift',
    ControlLeft: '左Ctrl', ControlRight: '右Ctrl',
  };
  if (m[code]) return m[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return '小键盘' + code.slice(6);
  return code;
}

/** 某动作当前生效的主键 code（自定义优先，回退默认） */
export function primaryKeyOf(action: KeyName): string {
  return CFG.keymap?.[action] || PRIMARY_KEY_DEFAULT[action];
}

/** 该 code 是否已被其它动作占用（键位冲突检测；ownAction 自身除外） */
export function codeOccupiedBy(code: string, ownAction?: KeyName): KeyName | null {
  for (const action of Object.keys(PRIMARY_KEY_DEFAULT) as KeyName[]) {
    if (action === ownAction) continue;
    if (primaryKeyOf(action) === code) return action;
  }
  // 别名占用也提示（如 Space/Enter/WASD）
  const alias = KEY_MAP[code];
  if (alias && alias !== ownAction) return alias;
  return null;
}

class InputSys {
  held = new Set<KeyName>();
  private pressedQ = new Set<KeyName>();
  private releasedQ = new Set<KeyName>();
  anyKeyPressed = false;
  private attached = false;
  /** 原始按键观察者（键位设置等需要任意 e.code 的场景自行挂载/清理） */
  rawKeyListener: ((e: KeyboardEvent) => void) | null = null;

  private kd = (e: KeyboardEvent) => {
    const k = mapKey(e);
    this.anyKeyPressed = true;
    if (k) {
      e.preventDefault();
      if (!this.held.has(k)) this.pressedQ.add(k);
      this.held.add(k);
    }
  };
  private kdRaw = (e: KeyboardEvent) => { this.rawKeyListener?.(e); };
  private ku = (e: KeyboardEvent) => {
    const k = mapKey(e);
    if (k) {
      e.preventDefault();
      this.held.delete(k);
      this.releasedQ.add(k);
    }
  };
  private blur = () => { this.held.clear(); };

  /* 鼠标滚轮（供帮助页/长列表滚动；仅在游戏区域上滚动时拦截默认行为） */
  private wheelAcc = 0;
  private onWheel = (e: WheelEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'CANVAS' || t.closest?.('[data-game-area]'))) e.preventDefault();
    this.wheelAcc += e.deltaY;
  };

  attach() {
    if (this.attached) return;
    this.attached = true;
    // 捕获阶段监听，优先于页面其它处理器；e.key 回退兼容 IME 场景
    window.addEventListener('keydown', this.kd, { capture: true });
    window.addEventListener('keydown', this.kdRaw, { capture: true });
    window.addEventListener('keyup', this.ku, { capture: true });
    window.addEventListener('blur', this.blur);
    document.addEventListener('keydown', this.kd, { capture: true });
    document.addEventListener('keyup', this.ku, { capture: true });
    window.addEventListener('wheel', this.onWheel, { passive: false, capture: true });
  }

  destroy() {
    if (!this.attached) return;
    this.attached = false;
    this.rawKeyListener = null;
    window.removeEventListener('keydown', this.kd, { capture: true } as any);
    window.removeEventListener('keydown', this.kdRaw, { capture: true } as any);
    window.removeEventListener('keyup', this.ku, { capture: true } as any);
    window.removeEventListener('blur', this.blur);
    document.removeEventListener('keydown', this.kd, { capture: true } as any);
    document.removeEventListener('keyup', this.ku, { capture: true } as any);
    window.removeEventListener('wheel', this.onWheel, { capture: true } as any);
    this.held.clear();
    this.wheelAcc = 0;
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
  /** 取走本帧累积的滚轮增量（deltaY 像素，向下为正） */
  takeWheel(): number {
    const v = this.wheelAcc;
    this.wheelAcc = 0;
    return v;
  }
  /** 倍速子步进：后续子步屏蔽单帧按键（防一次 Z 被消费多次） */
  silencePressed() { this.pressedQ.clear(); }
  consumeAnyKey(): boolean {
    if (this.anyKeyPressed) { this.anyKeyPressed = false; return true; }
    return false;
  }

  endFrame() { this.pressedQ.clear(); this.releasedQ.clear(); this.wheelAcc = 0; }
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
  /** 本周目死亡次数（Game Over 场景计入） */
  deaths: number;
  humanity: number;
  map: string; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right';
  playtime: number;
  chapter: number;
  /** 存档时间戳（ms）——读档时取手动/自动中较新者 */
  savedAt?: number;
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
    deaths: 0,
    humanity: 50,
    map: 's06_cafe', x: 19, y: 9, dir: 'left',
    playtime: 0, chapter: 0,
  };
}

export let G: GameState = newGame();
export function setG(s: GameState) { G = s; }
export function resetG() { G = newGame(); }

/* ---------------- 难度 & 剧情模式 & 命名 ---------------- */

export interface DiffParams {
  label: string; desc: string;
  dmgMul: number;      // 敌方弹幕伤害倍率
  spdMul: number;      // 弹幕速度倍率
  rateMul: number;     // 弹幕生成间隔倍率（越大越疏）
  hpBonus: number;     // 开局生命上限增减
  barSpeed: number;    // 攻击条速度
  atkMul: number;      // 我方伤害倍率
  encMul: number;      // 随机遇敌率倍率
  pacBonus: number;    // 行动驯服额外增长
}

export const DIFFS: Record<string, DiffParams> = {
  easy: {
    label: '简单', desc: '弹幕更稀更慢，伤害降低，生命上限+10。安心看故事。',
    dmgMul: 0.6, spdMul: 0.85, rateMul: 1.3, hpBonus: 10, barSpeed: 470, atkMul: 1.15, encMul: 0.6, pacBonus: 1,
  },
  normal: {
    label: '普通', desc: '标准的旅途。基金会当年就是这么被安排的。',
    dmgMul: 1, spdMul: 1, rateMul: 1, hpBonus: 0, barSpeed: 560, atkMul: 1, encMul: 1, pacBonus: 0,
  },
  hard: {
    label: '困难', desc: '弹幕更密更快，伤害提高，生命上限-4。他们不是在演习。',
    dmgMul: 1.35, spdMul: 1.18, rateMul: 0.78, hpBonus: -4, barSpeed: 660, atkMul: 0.9, encMul: 1.5, pacBonus: 0,
  },
};

export function curDiff(): DiffParams {
  return DIFFS[G.flags?.difficulty] || DIFFS.normal;
}

/** 剧情模式（自动演出）：对话/选择/战斗自动运行 */
export function isStory(): boolean { return !!G.flags.storyMode; }

/** 玩家注册名（命名彩蛋用） */
export function playerName(): string {
  return (G.flags.playerName as string) || '皮特罗·威尔逊';
}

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

export function changeSanity(d: number) {
  // 开发者无敌：精神免疫衰减
  if (G.flags.devInvincible && d < 0) return;
  G.sanity = clamp(G.sanity + d, 0, 100);
}
export function changeHp(d: number) {
  // 开发者无敌：生命免疫一切伤害
  if (G.flags.devInvincible && d < 0) return;
  G.hp = clamp(G.hp + d, 0, G.maxhp);
}

/* ---------------- 存档 ---------------- */

const SAVE_KEY = 'scp5000_ut_save_v2';
const AUTO_KEY = 'scp5000_ut_auto_v2';
const META_KEY = 'scp5000_ut_meta_v2';

export function saveGame(): boolean {
  try {
    G.savedAt = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(G));
    return true;
  } catch { return false; }
}
export function autoSave() {
  try {
    G.savedAt = Date.now();
    localStorage.setItem(AUTO_KEY, JSON.stringify(G));
  } catch { /* ignore */ }
}
function readSlot(key: string): GameState | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch { return null; }
}
/** 读档：手动/自动槽都存在时按存档时间戳取较新者（防死亡回退到过旧的手动档） */
export function loadSave(): GameState | null {
  const a = readSlot(SAVE_KEY);
  const b = readSlot(AUTO_KEY);
  if (a && b) return (a.savedAt || 0) >= (b.savedAt || 0) ? a : b;
  return a || b;
}
export function hasAnySave(): boolean {
  try { return !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(AUTO_KEY)); } catch { return false; }
}

/** 跨周目档案（成就 / 图鉴 / 生涯统计）——由 achieve.ts 与 records.ts 读写 */
export interface EnemyStat { enc?: number; kill?: number; spare?: number; }
export interface Meta {
  endedA?: boolean; endedB?: boolean; trueEnd?: boolean; devMode?: boolean;
  /** 已解锁成就 id 列表 */
  achievements?: string[];
  /** 跨周目累计发现的档案 id */
  docsFound?: string[];
  /** 已达成的结局：'A' | 'B' | 'A_true' */
  endingsSeen?: string[];
  /** 收容图鉴：每敌人的遭遇/击杀/饶恕计数 */
  enemyStats?: Record<string, EnemyStat>;
  /** 生涯累计（每次游戏结束/存档时合并本周目增量） */
  totals?: { deaths?: number; kills?: number; spares?: number; playtime?: number };
  /** 本周目已合并进 totals 的快照（防重复计数） */
  merged?: { kills?: number; spares?: number; playtime?: number };
}
export function readMeta(): Meta {
  try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch { return {}; }
}
export function writeMeta(m: Meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

/* ---------------- 设置 ---------------- */

export interface Settings {
  music: number; sfx: number; textSpeed: number; crt: boolean; weather: boolean; devSpeed?: number;
  /** 桌面端虚拟按键显示偏好（page.tsx 外壳读取） */
  showVk?: boolean;
  /** 自定义键位（action → e.code 主键；未设动作用默认，别名保留兼容） */
  keymap?: Partial<Record<KeyName, string>>;
}
export let CFG: Settings = { music: 0.7, sfx: 0.8, textSpeed: 1, crt: true, weather: true, devSpeed: 1 };
/** 当前游戏倍速（供 HUD 角标与引擎主循环使用） */
export function gameSpeed(): number {
  const s = CFG.devSpeed ?? 1;
  return s > 0 ? s : 1;
}
export function loadCfg() {
  try {
    const raw = localStorage.getItem('scp5000_ut_cfg');
    if (raw) CFG = { ...CFG, ...JSON.parse(raw) };
  } catch { /* ignore */ }
}
export function saveCfg() {
  try { localStorage.setItem('scp5000_ut_cfg', JSON.stringify(CFG)); } catch { /* ignore */ }
}

/* ---------------- UI 绘制工具 ---------------- */

/** 通用面板：暗色半透明底 + 双层描边 + 角标 */
export function drawPanel(
  g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  opts: { alpha?: number; border?: string; accent?: string; fill?: string } = {},
) {
  const alpha = opts.alpha ?? 0.92;
  const border = opts.border || PAL.ui;
  g.globalAlpha = alpha;
  g.fillStyle = opts.fill || 'rgba(6,9,13,1)';
  g.fillRect(x, y, w, h);
  g.globalAlpha = 1;
  // 外描边
  g.strokeStyle = border;
  g.lineWidth = 2;
  g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  // 内描边（微弱）
  g.strokeStyle = 'rgba(255,255,255,0.07)';
  g.lineWidth = 1;
  g.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  // 四角强调
  if (opts.accent !== 'none') {
    const c = opts.accent || border;
    g.strokeStyle = c;
    g.lineWidth = 2;
    const L = 7;
    const cs: [number, number, number, number][] = [
      [x + 1, y + 1, 1, 1], [x + w - 1, y + 1, -1, 1],
      [x + 1, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of cs) {
      g.beginPath();
      g.moveTo(cx, cy + sy * L); g.lineTo(cx, cy); g.lineTo(cx + sx * L, cy);
      g.stroke();
    }
  }
}

/** CRT 扫描线 + 暗角（默认开启，可在系统菜单关闭） */
export function drawCRT(g: CanvasRenderingContext2D, t: number) {
  if (!CFG.crt) return;
  // 扫描线
  g.globalAlpha = 0.045;
  g.fillStyle = '#000';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  // 滚动亮带
  g.globalAlpha = 0.025;
  g.fillStyle = '#fff';
  const band = (t * 26) % (H + 120) - 60;
  g.fillRect(0, band, W, 34);
  // 暗角
  g.globalAlpha = 1;
  const grd = g.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.92);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
}

/** 花式分隔线 */
export function drawRule(g: CanvasRenderingContext2D, x: number, y: number, w: number, color = '#2a3038') {
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(x, y + 0.5); g.lineTo(x + w, y + 0.5); g.stroke();
  g.fillStyle = color;
  g.fillRect(x, y - 1, 3, 3);
  g.fillRect(x + w - 3, y - 1, 3, 3);
}

/** 圆环特效（存档/充能/饶恕） */
export class Rings {
  list: { x: number; y: number; t: number; dur: number; color: string; r0: number; r1: number; lw: number }[] = [];
  spawn(x: number, y: number, color: string, r1 = 46, dur = 0.55, r0 = 4, lw = 3) {
    this.list.push({ x, y, t: 0, dur, color, r0, r1, lw });
  }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      this.list[i].t += dt;
      if (this.list[i].t >= this.list[i].dur) this.list.splice(i, 1);
    }
  }
  draw(g: CanvasRenderingContext2D) {
    for (const r of this.list) {
      const p = r.t / r.dur;
      g.globalAlpha = (1 - p) * 0.85;
      g.strokeStyle = r.color;
      g.lineWidth = r.lw * (1 - p * 0.6);
      g.beginPath();
      g.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * p, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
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
  toTitle(): void;
  /** 从场景栈中移除指定场景（供结算回调安全弹层） */
  popScene(s: Scene): void;
  /** 呼出暂停菜单（BOSS RUSH 战斗内：含"退出挑战"，onQuit 在菜单确认退出时回调） */
  openPauseMenu?(onQuit: () => void): void;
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
  animT = 0;
  private autoT = 0;          // 剧情模式自动推进计时

  open(text: string | string[], who: string, cb?: () => void) {
    const arr = Array.isArray(text) ? text : [text];
    this.pages = arr.map((t) => wrapText(t, 538, 15));
    this.pageIdx = 0; this.chars = 0; this.charT = 0;
    this.active = true;
    this.who = who; this.cb = cb || null;
    this.animT = 0;
    this.autoT = 0;
  }

  get finishedPage() {
    return this.pages.length === 0 || this.chars >= this.pages[this.pageIdx].join('').length;
  }

  private advancePage() {
    if (this.pageIdx < this.pages.length - 1) {
      this.pageIdx++; this.chars = 0; this.charT = 0; this.autoT = 0;
    } else {
      this.active = false;
      const cb = this.cb; this.cb = null;
      if (cb) cb();
    }
  }

  update(dt: number) {
    if (!this.active) return;
    this.animT = Math.min(0.18, this.animT + dt);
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
    } else if (isStory()) {
      // 剧情模式：自动翻页 / 自动关闭
      this.autoT += dt;
      if (Input.pressed('confirm')) this.advancePage();
      else if (this.autoT > (this.pageIdx < this.pages.length - 1 ? 0.85 : 0.55)) this.advancePage();
    } else if (Input.pressed('confirm')) {
      this.advancePage();
    }
  }

  draw(g: CanvasRenderingContext2D) {
    if (!this.active) return;
    const ease = this.animT / 0.18;
    const slide = (1 - ease) * 14;
    const bx = 32, by = 340 + slide, bw = 576, bh = 112;
    drawPanel(g, bx, by, bw, bh, { alpha: 0.92 * ease, border: this.who ? this.whoColor() : PAL.ui });
    g.globalAlpha = Math.min(1, ease + 0.15);

    let ty = by + 14;
    if (this.who) {
      // 名牌小章
      const nameCol = this.whoColor();
      const nw = this.who.length * 15 + 36;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(bx + 14, ty - 3, nw, 20);
      g.strokeStyle = nameCol;
      g.lineWidth = 1;
      g.strokeRect(bx + 14.5, ty - 2.5, nw - 1, 19);
      drawText(g, '【' + this.who + '】', bx + 24, ty, nameCol, 14, true);
      ty += 26;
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
    g.globalAlpha = 1;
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
  private autoT = 0;          // 剧情模式自动选择计时

  open(title: string, opts: ChoiceOpt[], cb: (id: string) => void) {
    this.title = title; this.opts = opts; this.sel = 0;
    this.cb = cb; this.active = true;
    this.autoT = 0;
    // 剧情模式预选中倾向项，让玩家看清即将选什么
    if (isStory()) this.sel = storyPick(opts, title);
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
      return;
    }
    // 剧情模式：延时自动选择
    if (isStory()) {
      this.autoT += _dt;
      if (this.autoT > 1.15) {
        const idx = storyPick(this.opts, this.title);
        this.sel = idx;
        const o = this.opts[idx];
        if (!o.locked) {
          this.active = false;
          const cb = this.cb; this.cb = null;
          if (cb) cb(o.id);
        }
      }
    }
  }

  draw(g: CanvasRenderingContext2D) {
    if (!this.active) return;
    const bw = 480;
    const rowH = this.opts.some((o) => o.sub) ? 44 : 30;
    const bh = 56 + this.opts.length * rowH;
    const bx = (W - bw) / 2, by = (H - bh) / 2 - 20;
    drawPanel(g, bx, by, bw, bh, { alpha: 0.95, border: PAL.ui, accent: PAL.suit });
    drawText(g, this.title, bx + 20, by + 14, PAL.suit, 16, true);
    drawRule(g, bx + 18, by + 38, bw - 36);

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

/** 剧情模式的自动选择策略：终选选「跳下」（结局A），其余选第一个非危险项 */
export function storyPick(opts: ChoiceOpt[], title: string): number {
  if (title.includes('最后') || title.includes('抉择')) {
    const j = opts.findIndex((o) => o.id === 'jump');
    if (j >= 0) return j;
  }
  const safe = opts.findIndex((o) => !o.danger && !o.locked);
  return safe >= 0 ? safe : 0;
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
  max = 600;
  spawn(x: number, y: number, n: number, color: string, spd = 60, size = 3, life = 0.7, gravity = 0) {
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.max) break;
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
