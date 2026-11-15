/* ============================================================
 * SCP-5000：绝对排斥 —— 上帝视角探索场景
 * 移动 / 碰撞 / 视野锥潜行 / 闪烁者雕像 / 探照灯 / 随机遇敌
 * 剧本运行器 / 对话 / 055节点 / 存档点
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, PAL, W, H, TILE, clamp, lerp, dist, drawText, rng, CFG, gameSpeed,
  DialogBox, ChoiceBox, Particles, Rings, autoSave, saveGame, changeSanity, changeHp, addDoc, hasDoc,
  addItem, removeItem, drawPanel, drawRule, drawCRT, isStory, curDiff,
} from './core';
import { SPR, drawSprite } from './sprites';
import { TILES, drawTile } from './tiles';
import { playMusic, sfx, stopMusic, setWeatherAmb } from './audio';
import { MapDef, EntityDef, NpcDef } from './maptypes';
import { MAPS } from './maps';
import { SCRIPTS, NOTES } from './scripts';
import { Step, BattleOpts, ITEMS, DOC_COUNT } from './story';
import { POOLS, ENEMIES } from './enemies';
import { BattleScene } from './battle';
import { makeInterlude } from './interlude';
import { STORY_ROUTES } from './storymode';
import { Weather, WeatherKind, MAP_WEATHER, weatherAmbOf } from './weather';
import { noteDoc } from './achieve';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRV: Record<Dir, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
/** 环境生物（0乌鸦 / 1风滚草 / 2飞蛾 / 3老鼠） */
interface AmbLife { kind: number; x: number; y: number; vx: number; vy: number; ph: number; life: number; lx?: number; ly?: number }

/* 墙体投影贴图（预烘焙，避免每帧创建渐变） */
let SHADOW_IMG: HTMLCanvasElement | null = null;
function shadowImg(): HTMLCanvasElement {
  if (SHADOW_IMG) return SHADOW_IMG;
  const cv = document.createElement('canvas');
  cv.width = TILE; cv.height = 12;
  const g = cv.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 12);
  grd.addColorStop(0, 'rgba(0,0,0,0.42)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, TILE, 12);
  SHADOW_IMG = cv;
  return cv;
}
/** 脚下椭圆阴影 */
function drawShadow(g: CanvasRenderingContext2D, x: number, y: number, rx = 9) {
  g.globalAlpha = 0.32;
  g.fillStyle = '#000';
  g.beginPath();
  g.ellipse(x, y, rx, rx * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

/* ---------------- 场景覆盖层：章节卡 ---------------- */
class ChapterCard implements Scene {
  t = 0;
  done = false;
  constructor(private no: string, private title: string, private sub: string, private cb: () => void) {}
  update(dt: number) {
    this.t += dt;
    if ((this.t > 1 && Input.pressed('confirm')) || this.t > 6) {
      if (!this.done) { this.done = true; this.cb(); }
    }
  }
  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    const a = clamp(this.t / 0.8, 0, 1);
    g.globalAlpha = a;
    drawText(g, `—— ${this.no} ——`, W / 2 - 80, 170, PAL.suit, 18, true);
    drawRule(g, W / 2 - 130, 196, 108, '#4a3b1c');
    drawRule(g, W / 2 + 22, 196, 108, '#4a3b1c');
    drawText(g, this.title, W / 2 - this.title.length * 13, 220, PAL.ui, 28, true);
    if (this.sub) drawText(g, this.sub, W / 2 - this.sub.length * 7, 268, PAL.uiDim, 14);
    g.globalAlpha = 1;
    drawCRT(g, this.t);
    if (this.t > 1 && Math.floor(this.t * 2) % 2 === 0) {
      drawText(g, '按 Z 继续', W / 2 - 42, 330, PAL.uiDim, 12);
    }
  }
}

/* ---------------- 场上实体 ---------------- */
interface OwEntity {
  def: EntityDef;
  type: string;
  x: number; y: number;          // 像素
  tx: number; ty: number;        // 目标（像素）
  dir: Dir;
  wpIdx: number;
  state: 'patrol' | 'alert' | 'chase';
  alertT: number;
  stepT: number;
  pathIdx: number;
  caughtCd: number;
  active: boolean;
}

/* ---------------- 剧本运行状态 ---------------- */
interface ScriptState {
  steps: Step[];
  i: number;
  waitT: number;
  waitBattle: boolean;
  waitInterlude: boolean;
  waitChoice: boolean;
  autoWalk: { dir: Dir; remaining: number; walked?: number } | null;
}

export class OverworldScene implements Scene {
  map!: MapDef;
  mapId = '';
  px = 0; py = 0;              // 玩家像素坐标（脚底中心）
  dir: Dir = 'down';
  moving = false;
  animT = 0;
  camX = 0; camY = 0;
  dialog = new DialogBox();
  choice = new ChoiceBox();
  script: ScriptState | null = null;
  fade: { t: number; out: boolean; dur: number; cb: (() => void) | null } | null = null;
  flash: { t: number; dur: number; color: string } | null = null;
  banner = { text: '', t: 0 };
  entities: OwEntity[] = [];
  chargers: { x: number; y: number }[] = [];
  particles = new Particles();
  rings = new Rings();
  ambMotes: { x: number; y: number; vx: number; vy: number; ph: number }[] = [];
  /* 环境生物（0乌鸦 1风滚草 2飞蛾）—— 让世界活起来 */
  ambLife: AmbLife[] = [];
  /* 天气系统 */
  weather = new Weather();
  /* 场上光源（篝火/路灯）：飞蛾轨道中心 */
  lightSpots: { x: number; y: number; fire: boolean }[] = [];
  encSteps = 0;
  encCd = 0;                       // 战后遇敌冷却
  encounterPending = 0;            // 遭遇预警动画
  encounterList: string[] | null = null;
  chargeT = 0;
  shakeT = 0;
  time = 0;
  filterLock = false;
  curMusic = '';
  hallT = 0;
  hallX = 0; hallY = 0;
  stepT = 0;
  /* 剧情模式自动行走 */
  storyIdx = 0;
  storyActCd = 0;
  /* 剧情模式寻路（BFS 路径 + 平滑跟随） */
  private storyPath: { x: number; y: number }[] | null = null;
  private storyPathIdx = 0;
  private storyGoalKey = '';
  private storyWantDir = 'down';
  private storyDirT = 0;
  private storyPauseT = 0;

  constructor(private ctrl: EngineCtrl, mapId: string, tx: number, ty: number, dir: Dir = 'down', bootScript?: string) {
    this.loadMap(mapId, tx, ty, dir, true);
    if (bootScript) this.runScript(bootScript);
  }

  /* ================= 地图加载 ================= */

  loadMap(id: string, tx: number, ty: number, dir: Dir = 'down', silent = false) {
    this.mapId = id;
    this.map = MAPS[id];
    if (!this.map) { this.map = MAPS['s06_cafe']; }
    this.px = tx * TILE + TILE / 2;
    this.py = ty * TILE + TILE - 8;   // -8 防止在紧邻底边墙的行嵌墙卡死
    this.dir = dir;
    this.storyIdx = 0;
    this.storyActCd = 0.4;
    this.entities = [];
    this.chargers = [];
    for (const ed of this.map.entities || []) {
      if (ed.hideIf && G.flags[ed.hideIf]) continue;
      if (ed.showIf && !G.flags[ed.showIf]) continue;
      if (this.entDead(ed.id)) continue;
      this.entities.push({
        def: ed, type: ed.type,
        x: ed.x * TILE + TILE / 2, y: ed.y * TILE + TILE - 6,
        tx: ed.x * TILE + TILE / 2, ty: ed.y * TILE + TILE - 6,
        dir: 'down', wpIdx: 0, state: 'patrol', alertT: 0, stepT: 0,
        pathIdx: 0, caughtCd: 0, active: true,
      });
    }
    // 充电桩扫描
    for (let y = 0; y < this.map.rows.length; y++) {
      for (let x = 0; x < this.map.rows[y].length; x++) {
        const l = this.map.legend[this.map.rows[y][x]];
        if (l?.interact === 'charge') this.chargers.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
      }
    }
    G.map = id; G.x = tx; G.y = ty; G.dir = dir;
    this.curMusic = this.map.music;
    this.banner = { text: this.map.name, t: 3 };
    // 环境悬浮粒子（室内尘埃 / 室外风沙）
    const mw = this.map.rows[0].length * TILE;
    const mh = this.map.rows.length * TILE;
    const indoor = !!this.map.indoor;
    this.ambMotes = [];
    for (let i = 0; i < 26; i++) {
      this.ambMotes.push({
        x: rng() * mw, y: rng() * mh,
        vx: indoor ? (rng() - 0.5) * 5 : 7 + rng() * 12,
        vy: indoor ? (rng() - 0.5) * 4 : (rng() - 0.5) * 8,
        ph: rng() * 7,
      });
    }
    // 环境生物：室外地图生成（荒漠=风滚草+乌鸦；其它室外=乌鸦）
    this.ambLife = [];
    if (!indoor) {
      const desert = /desert|wild/.test(this.mapId);
      const n = desert ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const crow = desert ? i < 2 : true;
        this.ambLife.push({
          kind: crow ? 0 : 1,
          x: rng() * mw, y: crow ? rng() * mh * 0.7 + 30 : rng() * mh,
          vx: crow ? 34 + rng() * 26 : (rng() < 0.5 ? -1 : 1) * (26 + rng() * 20),
          vy: crow ? (rng() - 0.5) * 8 : 0,
          ph: rng() * 7,
          life: 4 + rng() * 6,
        });
      }
    }
    // 城镇老鼠：贴地窜行（废弃人居地的清道夫）
    if (/greenwater|jrn_city|jrn_market|jrn_coast/.test(this.mapId)) {
      for (let i = 0; i < 3; i++) {
        this.ambLife.push({ kind: 3, x: 0, y: 0, vx: 60, vy: 0.2 + rng() * 1.4, ph: rng() * 7, life: 1e9 });
        this.ratRelocate(this.ambLife[this.ambLife.length - 1]);
      }
    }
    // 光源扫描（篝火/路灯）→ 生成绕灯飞蛾
    this.lightSpots = [];
    for (let y = 0; y < this.map.rows.length; y++) {
      for (let x = 0; x < this.map.rows[y].length; x++) {
        const l = this.map.legend[this.map.rows[y][x]];
        const prop = l?.prop || '';
        if (prop === 'p_fire_0' || prop === 'p_fbarrel_0') this.lightSpots.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE - 14, fire: true });
        else if (prop === 'p_lamp' || prop === 'p_neon_0') this.lightSpots.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE - 34, fire: false });
      }
    }
    let moths = 0;
    for (const s of this.lightSpots) {
      const n = s.fire ? 2 : 1;
      for (let i = 0; i < n && moths < 5; i++, moths++) {
        this.ambLife.push({
          kind: 2, x: s.x, y: s.y, lx: s.x, ly: s.y,
          vx: 2.2 + rng() * 2.6, vy: 9 + rng() * 13,
          ph: rng() * 7, life: 1e9,
        });
      }
    }
    if (!silent) autoSave();
    // onEnter 剧本
    const oe = this.map.onEnter;
    if (oe && !G.flags['entered_' + id]) {
      G.flags['entered_' + id] = true;
      this.runScript(oe);
    }
    this.updateCam(true);
  }

  private entDead(id: string): boolean {
    const m = this.mapId;
    return !!(G.flags[`ent_${m}_${id}_kill`] || G.flags[`ent_${m}_${id}_spare`] || G.flags[`ent_${m}_${id}_flee`]);
  }

  /* ================= 碰撞与格子 ================= */

  legendAt(txp: number, typ: number) {
    if (typ < 0 || typ >= this.map.rows.length) return null;
    const row = this.map.rows[typ];
    if (txp < 0 || txp >= row.length) return null;
    return this.map.legend[row[txp]] || null;
  }

  solidAt(txp: number, typ: number): boolean {
    const l = this.legendAt(txp, typ);
    if (!l) return true;
    if (!l.solid) return false;
    if (l.doorFlag && G.flags[l.doorFlag]) return false;
    if (l.doorKey && G.flags[`dk_${this.mapId}_${txp}_${typ}`]) return false;
    return true;
  }

  private canWalk(x: number, y: number): boolean {
    const hw = 8, hh = 6;
    const pts: [number, number][] = [
      [x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh], [x + hw, y + hh],
    ];
    for (const [qx, qy] of pts) {
      if (this.solidAt(Math.floor(qx / TILE), Math.floor(qy / TILE))) return false;
    }
    // NPC 阻挡
    for (const n of this.map.npcs || []) {
      if (n.hideIf && G.flags[n.hideIf]) continue;
      const nx = n.x * TILE + TILE / 2, ny = n.y * TILE + TILE / 2;
      if (Math.abs(nx - x) < 20 && Math.abs(ny - (y - 8)) < 18) return false;
    }
    return true;
  }

  get filtering(): boolean {
    return G.flags.suited && Input.held.has('filter') && G.energy > 0 && !this.filterLock;
  }

  /* ================= 主循环 ================= */

  update(dt: number) {
    this.time += dt;
    // 游玩时长由引擎主循环统一累计（覆盖战斗/菜单/插叙——旧实现漏计战斗时间）
    // 天气：同步地图绑定与全局开关（菜单可实时切换）
    const wk: WeatherKind = CFG.weather ? (MAP_WEATHER[this.mapId] || 'clear') : 'clear';
    if (this.weather.kind !== wk) {
      this.weather.set(wk);
      const amb = weatherAmbOf(wk);
      setWeatherAmb(amb ? amb.kind : null, amb ? amb.vol : 1);
    }
    this.weather.update(dt, this.camX, this.camY, this.map.rows[0].length * TILE, this.map.rows.length * TILE);
    this.particles.update(dt);
    this.rings.update(dt);
    if (this.encCd > 0) this.encCd -= dt;
    if (this.banner.t > 0) this.banner.t -= dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.flash) { this.flash.t += dt; if (this.flash.t > this.flash.dur) this.flash = null; }
    // 环境粒子
    for (const m of this.ambMotes) {
      m.x += (m.vx + Math.sin(this.time * 0.7 + m.ph) * 4) * dt;
      m.y += m.vy * dt;
      const mw = this.map.rows[0].length * TILE;
      const mh = this.map.rows.length * TILE;
      if (m.x < 0) m.x += mw; if (m.x > mw) m.x -= mw;
      if (m.y < 0) m.y += mh; if (m.y > mh) m.y -= mh;
    }

    // 遭遇预警动画（短窗白闪 + 惊叹号，随后进入战斗）
    if (this.encounterPending > 0) {
      this.encounterPending -= dt;
      if (this.encounterPending <= 0) {
        const list = this.encounterList || ['flickerer'];
        this.encounterList = null;
        this.encCd = 7;
        this.launchBattle(list, { canFlee: true, music: 'battle' }, null);
      }
      return;
    }

    // 淡入淡出
    if (this.fade) {
      this.fade.t += dt;
      const p = this.fade.t / this.fade.dur;
      if (p >= 1) {
        const cb = this.fade.cb;
        this.fade = null;
        if (cb) cb();
      }
      return;
    }

    // 音乐
    if (this.curMusic) playMusic(this.curMusic);
    else stopMusic();

    // 剧本运行
    if (this.script) { this.updateScript(dt); return; }
    // 对话/选择
    if (this.choice.active) { this.choice.update(dt); return; }
    if (this.dialog.active) { this.dialog.update(dt); return; }

    // 菜单
    if (Input.pressed('menu')) {
      this.openMenu();
      return;
    }

    // 自动行走
    // （剧本态处理）

    // 认知过滤
    if (this.filtering) {
      G.energy = Math.max(0, G.energy - 10 * dt);
      if (G.energy <= 0) {
        this.filterLock = true;
        sfx('warn');
        this.dialog.open('【警告：生物电储备耗尽。认知过滤强制关闭。等待最低备用电量……】', '护具系统');
      }
    } else if (this.filterLock && G.energy > 10) {
      this.filterLock = false;
      sfx('filterOn');
    }
    if (Input.pressed('filter') && G.flags.suited && G.energy > 0 && !this.filterLock) sfx('filterOn');

    // 移动（玩家手动优先；剧情模式下无输入时自动行走）
    let dx = 0, dy = 0;
    if (Input.held.has('left')) dx -= 1;
    if (Input.held.has('right')) dx += 1;
    if (Input.held.has('up')) dy -= 1;
    if (Input.held.has('down')) dy += 1;
    const manual = !!(dx || dy);
    this.moving = manual;
    if (manual) {
      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
      else this.dir = dy > 0 ? 'down' : 'up';
      const spd = 112;
      const nx = this.px + dx * spd * dt;
      const ny = this.py + dy * spd * dt;
      if (this.canWalk(nx, this.py)) this.px = nx;
      if (this.canWalk(this.px, ny)) this.py = ny;
      // 步频与迈步同步：步周期0.26s → 换帧率 2/0.26≈7.7，弹跳同相位
      this.animT += dt * 7.7;
      this.stepT += dt;
      if (this.stepT > 0.26) {
        this.stepT = 0;
        this.onStep();
      }
    } else {
      if (isStory()) this.storyWalk(dt);
      // 仅在真正静止时重置行走动画（修复：剧情模式曾每帧清零导致滑行无步态）
      if (!this.moving) this.animT = 0;
    }
    // 面向切换（不移动时）
    if (!this.moving) {
      if (Input.pressed('left')) this.dir = 'left';
      if (Input.pressed('right')) this.dir = 'right';
      if (Input.pressed('up')) this.dir = 'up';
      if (Input.pressed('down')) this.dir = 'down';
    }

    // 交互
    if (Input.pressed('confirm')) this.interact();

    // 充电桩（靠近缓充，交互满充）
    this.chargeT += dt;
    for (const c of this.chargers) {
      if (dist(c.x, c.y, this.px, this.py - 8) < 64 && G.energy < 100) {
        const before = G.energy;
        G.energy = Math.min(100, G.energy + 26 * dt);
        if (this.chargeT > 0.4) {
          this.chargeT = 0;
          this.particles.spawn(c.x, c.y - 10, 2, PAL.energy, 26, 2, 0.5, -40);
        }
        if (before < 100 && G.energy >= 100) {
          this.rings.spawn(c.x, c.y - 10, PAL.energy, 40, 0.5);
          sfx('filterOn');
        }
      }
    }

    // 实体更新
    this.updateEntities(dt);
    // 环境生物
    this.updateAmbLife(dt);

    // 触发器
    this.checkTriggers();

    this.updateCam(false, dt);
  }

  /* ================= 剧情模式：自动行走 ================= */

  private storyWalk(dt: number) {
    if (this.storyActCd > 0) { this.storyActCd -= dt; return; }
    const route = STORY_ROUTES[this.mapId];
    if (!route || G.flags['sroute_' + this.mapId]) return;
    // 跳过条件步
    let step = route[this.storyIdx];
    while (step && ((step.needFlag && !G.flags[step.needFlag]) || (step.skipFlag && G.flags[step.skipFlag]))) {
      this.storyIdx++;
      step = route[this.storyIdx];
    }
    if (!step) { G.flags['sroute_' + this.mapId] = true; return; }

    const tx = step.x * TILE + TILE / 2;
    const ty = step.y * TILE + TILE - 8;
    let ddx = tx - this.px, ddy = ty - this.py;
    let d = Math.hypot(ddx, ddy);

    if (d < 9) {
      if (step.act === 'interact' && step.actX !== undefined && step.actY !== undefined) {
        // 对齐到路点精确位置（保证 frontTile 能触及目标格），面向目标格并交互
        this.px = tx;
        this.py = ty;
        const cx = step.x;
        const cy = step.y;
        if (step.actX < cx) this.dir = 'left';
        else if (step.actX > cx) this.dir = 'right';
        else if (step.actY < cy) this.dir = 'up';
        else if (step.actY > cy) this.dir = 'down';
        this.interact();
        this.storyActCd = 0.55;
      }
      this.storyIdx++;
      if (this.storyIdx >= route.length) G.flags['sroute_' + this.mapId] = true;
      return;
    }

    /* ---- BFS 寻路：直线可达直接走；受阻则计算网格路径 ---- */
    const curTx = Math.round((this.px - TILE / 2) / TILE);
    const curTy = Math.round((this.py - TILE + 8) / TILE);
    const goalKey = step.x + ',' + step.y;
    if (this.storyGoalKey !== goalKey || !this.storyPath) {
      this.storyGoalKey = goalKey;
      this.storyPath = this.bfsPath(curTx, curTy, step.x, step.y);
      this.storyPathIdx = 0;
    }
    // 当前跟随目标：路径节点或路点本身
    let tgtX = tx, tgtY = ty;
    if (this.storyPath && this.storyPathIdx < this.storyPath.length) {
      tgtX = this.storyPath[this.storyPathIdx].x;
      tgtY = this.storyPath[this.storyPathIdx].y;
    }
    ddx = tgtX - this.px; ddy = tgtY - this.py;
    d = Math.hypot(ddx, ddy);
    if (d < 2.5) {
      // 到达一个路径节点 → 前进到下一个（下一帧继续，避免帧内跳变）
      if (this.storyPath && this.storyPathIdx < this.storyPath.length) {
        this.storyPathIdx++;
      }
      return;
    }

    // 直角转弯小停顿（拟人节奏：急转前先顿半步）
    if (this.storyPauseT > 0) { this.storyPauseT -= dt; return; }

    const spd = 96;
    const vx = ddx / d, vy = ddy / d;
    // 面向（滞回 0.08s 防抖；横竖转换且在移动中 → 停 0.12s 再转）
    let wantDir = this.dir;
    if (Math.abs(vx) > Math.abs(vy) * 1.2) wantDir = vx > 0 ? 'right' : 'left';
    else if (Math.abs(vy) > Math.abs(vx) * 1.2) wantDir = vy > 0 ? 'down' : 'up';
    if (wantDir !== this.storyWantDir) {
      const horizNow = this.storyWantDir === 'left' || this.storyWantDir === 'right';
      const horizWant = wantDir === 'left' || wantDir === 'right';
      if (horizNow !== horizWant && this.moving) this.storyPauseT = 0.12;
      this.storyWantDir = wantDir;
      this.storyDirT = 0;
    } else {
      this.storyDirT += dt;
    }
    if (this.storyDirT > 0.08) this.dir = wantDir;

    // 平滑移动（缓入缓出：接近目标时减速）
    const ease = clamp(d / 18, 0.35, 1);
    const mv = Math.min(spd * ease * dt, d);
    this.px += vx * mv;
    this.py += vy * mv;
    this.moving = true;
    this.animT += dt * 6.5;
    this.stepT += dt;
    if (this.stepT > 0.26) {
      this.stepT = 0;
      this.onStep();
    }
  }

  /** BFS 网格寻路（返回像素坐标路径，不含起点；不可达返回 null） */
  private bfsPath(sx: number, sy: number, gx: number, gy: number): { x: number; y: number }[] | null {
    const rows = this.map.rows.length;
    const cols = Math.max(...this.map.rows.map((r) => r.length));
    if (gx < 0 || gy < 0 || gy >= rows || gx >= cols) return null;
    if (sx === gx && sy === gy) return [];
    const ok = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || ty >= rows) return false;
      const row = this.map.rows[ty];
      if (tx >= row.length) return false;
      const l = this.map.legend[row[tx]];
      if (l && l.solid) return false;
      // 像素级校验（涵盖 NPC/实体碰撞盒）
      return this.canWalk(tx * TILE + TILE / 2, ty * TILE + TILE - 8);
    };
    if (!ok(gx, gy)) return null;
    const start = sy * cols + sx, goal = gy * cols + gx;
    const prev = new Map<number, number>();
    const seen = new Set<number>([start]);
    const q: number[] = [start];
    let found = false;
    while (q.length) {
      const cur = q.shift()!;
      if (cur === goal) { found = true; break; }
      const cx = cur % cols, cy = Math.floor(cur / cols);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [ddx, ddy] of dirs) {
        const nx = cx + ddx, ny = cy + ddy;
        const key = ny * cols + nx;
        if (seen.has(key) || !ok(nx, ny)) continue;
        seen.add(key);
        prev.set(key, cur);
        q.push(key);
      }
    }
    if (!found) return null;
    const path: { x: number; y: number }[] = [];
    let cur = goal;
    while (cur !== start) {
      const cx = cur % cols, cy = Math.floor(cur / cols);
      path.push({ x: cx * TILE + TILE / 2, y: cy * TILE + TILE - 8 });
      const p = prev.get(cur);
      if (p === undefined) return null;
      cur = p;
    }
    path.reverse();
    return path;
  }

  /* 每走一步 */
  private onStep() {
    // 脚步扬尘
    this.particles.spawn(this.px, this.py - 1, 2, this.map.indoor ? '#5a5f66' : '#6b6353', 16, 2, 0.38, -60);
    // 雨中脚步溅花
    if (this.weather.kind === 'rain' || this.weather.kind === 'storm') {
      this.particles.spawn(this.px, this.py - 1, 3, '#9cb8d8', 24, 1, 0.3, 90);
    }
    const l = this.legendAt(Math.floor(this.px / TILE), Math.floor((this.py - 6) / TILE));
    if (l?.enc && this.map.enc && this.encCd <= 0 && !isStory()) {
      this.encSteps++;
      if (rng() < this.map.enc.rate * curDiff().encMul) {
        this.encSteps = 0;
        this.startEncounter();
      }
    }
  }

  private startEncounter() {
    if (this.encounterPending > 0) return;
    const pool = POOLS[this.map.enc!.pool] || ['flickerer'];
    const list: string[] = [];
    const n = pool.includes('mtf') || pool.includes('elite') ? (rng() < 0.4 ? 2 : 1) : 1;
    for (let i = 0; i < n; i++) list.push(pool[Math.floor(rng() * pool.length)]);
    // 遭遇预警：白闪 + 震屏 + 惊叹号，稍候进入战斗
    sfx('encounter');
    this.flash = { t: 0, dur: 0.22, color: '#ffffff' };
    this.shakeT = 0.3;
    this.encounterPending = 0.5;
    this.encounterList = list;
  }

  /* ================= 交互 ================= */

  private frontTile(): { tx: number; ty: number } {
    const [dx, dy] = DIRV[this.dir];
    const fx = this.px + dx * TILE * 0.75;
    const fy = this.py - 10 + dy * TILE * 0.75;
    return { tx: Math.floor(fx / TILE), ty: Math.floor(fy / TILE) };
  }

  private interact() {
    const { tx, ty } = this.frontTile();
    // NPC
    for (const n of this.map.npcs || []) {
      if (n.hideIf && G.flags[n.hideIf]) continue;
      if (n.showIf && !G.flags[n.showIf]) continue;
      if ((n.x === tx && n.y === ty) || (Math.abs(n.x * TILE + TILE / 2 - this.px) < 30 && Math.abs(n.y * TILE + TILE / 2 - (this.py - 10)) < 34)) {
        if (n.script) { this.runScript(n.script); return; }
      }
    }
    // 门
    for (const d of this.map.doors || []) {
      if (d.x === tx && d.y === ty) {
        if (d.needFlag && !G.flags[d.needFlag]) {
          this.dialog.open(d.lockedText || '（门锁死了。）', '');
          sfx('deny');
          return;
        }
        this.transferTo(d.to, d.tx, d.ty);
        return;
      }
    }
    // 图例交互
    const l = this.legendAt(tx, ty);
    if (!l) return;
    // 需要钥匙的门
    if (l.doorKey && !G.flags[`dk_${this.mapId}_${tx}_${ty}`]) {
      if (G.keyItems.includes(l.doorKey)) {
        G.flags[`dk_${this.mapId}_${tx}_${ty}`] = true;
        sfx('confirm');
        this.dialog.open('权限确认。液压门缓缓滑开。', '');
      } else {
        sfx('deny');
        this.dialog.open('（门锁死了。需要更高等级的权限卡。）', '');
      }
      return;
    }
    if (l.doorFlag && !G.flags[l.doorFlag]) {
      sfx('deny');
      this.dialog.open('（门锁死了。也许需要先完成什么。）', '');
      return;
    }
    if (l.interact) this.runToken(l.interact, tx, ty);
  }

  /* 交互令牌 */
  private runToken(token: string, tx: number, ty: number) {
    const pkFlag = `pk_${this.mapId}_${tx}_${ty}`;
    if (token === 'save') {
      G.hp = G.maxhp;
      G.energy = 100;
      changeSanity(15);
      saveGame();
      autoSave();
      sfx('save');
      const sx = tx * TILE + TILE / 2, sy = ty * TILE + TILE / 2;
      this.particles.spawn(sx, sy, 16, PAL.cyan, 46, 2, 0.9, -30);
      this.rings.spawn(sx, sy, PAL.cyan, 52, 0.6);
      this.rings.spawn(sx, sy, PAL.cyan, 34, 0.45, 6);
      this.dialog.open('* 你把坐标与状态写进护具存储器。【生命全满 · 能量全满 · 精神+15 · 已记录】', '');
      return;
    }
    if (token === 'charge') {
      G.energy = 100;
      sfx('filterOn');
      const sx = tx * TILE + TILE / 2, sy = ty * TILE + TILE / 2;
      this.rings.spawn(sx, sy, PAL.energy, 44, 0.5);
      this.dialog.open('* 生物电储备充满。排斥场功率：100%。', '');
      return;
    }
    if (token === 'heal') {
      G.hp = G.maxhp;
      changeSanity(10);
      sfx('heal');
      this.rings.spawn(this.px, this.py - 16, PAL.hp, 40, 0.55);
      this.dialog.open('* 你在床铺上躺了一会儿。没有人守夜，但护具替你睁着眼。【生命全满 · 精神+10】', '');
      return;
    }
    if (token.startsWith('doc:')) {
      const id = token.slice(4);
      if (!hasDoc(id)) {
        addDoc(id);
        noteDoc(id, DOC_COUNT);
        sfx('save');
        this.dialog.open(`* 档案已存入记录器：《${docTitle(id)}》。可以在菜单里随时阅读。`, '');
      } else {
        this.dialog.open('* 你已经读过这份档案。', '');
      }
      return;
    }
    if (token.startsWith('item:')) {
      const parts = token.split(':');
      const id = parts[1];
      const n = parts[2] ? parseInt(parts[2], 10) : 1;
      if (G.flags[pkFlag]) {
        this.dialog.open('* 翻遍了。空了。', '');
        return;
      }
      G.flags[pkFlag] = true;
      addItem(id, n);
      sfx('item');
      this.dialog.open(`* 获得物品：${ITEMS[id]?.name || id} ×${n}。`, '');
      return;
    }
    if (token.startsWith('key:')) {
      const id = token.slice(4);
      if (!G.keyItems.includes(id)) {
        addItem(id);
        sfx('item');
        this.dialog.open(`* 获得关键道具：${ITEMS[id]?.name || id}。`, '');
      } else {
        this.dialog.open('* 里面已经没有别的了。', '');
      }
      return;
    }
    if (token.startsWith('upgrade:')) {
      const id = token.slice(8);
      if (!G.flags['up_' + id]) {
        G.flags['up_' + id] = true;
        addItem(id);
        sfx('heal');
        this.dialog.open(`* 安装完成：${ITEMS[id]?.name || id}。护具性能提升。`, '');
      } else {
        this.dialog.open('* 已经装上了。', '');
      }
      return;
    }
    if (token.startsWith('note:')) {
      const key = token.slice(5);
      this.dialog.open('* ' + (NOTES[key] || '……'), '');
      return;
    }
    if (token.startsWith('script:')) {
      const id = token.slice(7);
      this.runScript(id);
      return;
    }
  }

  /* 场景切换 */
  private transferTo(mapId: string, tx: number, ty: number) {
    sfx('confirm');
    this.fadeOut(() => {
      this.loadMap(mapId, tx, ty, this.dir);
      this.fadeIn();
    });
  }

  /* ================= 实体逻辑 ================= */

  private updateEntities(dt: number) {
    const px = this.px, py = this.py - 10;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.caughtCd > 0) e.caughtCd -= dt;

      if (e.type === 'mtf') {
        // 视野检测（剧情模式：潜行免疫，猎手无视不存在的人）
        const dxp = px - e.x, dyp = py - e.y;
        const d = Math.hypot(dxp, dyp);
        const [fx, fy] = DIRV[e.dir];
        const conePx = (e.def.cone || 4) * TILE;
        const facing = (dxp * fx + dyp * fy) / (d || 1);
        if (e.state === 'patrol' && d < conePx && facing > 0.55) {
          if (!this.filtering && !isStory()) {
            e.state = 'alert';
            e.alertT = 1.0;
            sfx('warn');
          }
        }
        if (e.state === 'alert') {
          e.alertT -= dt;
          if (this.filtering) e.alertT -= dt * 2;
          if (e.alertT <= 0) {
            e.state = 'patrol';
          } else if (e.alertT < 0.4 || d < conePx * 0.7) {
            e.state = 'chase';
          }
        }
        if (e.state === 'chase') {
          const spd = (e.def.spd || 1.5) * TILE * 1.5;
          const a = Math.atan2(py - e.y, px - e.x);
          const nx = e.x + Math.cos(a) * spd * dt;
          const ny = e.y + Math.sin(a) * spd * dt;
          if (this.entCanWalk(nx, e.y)) e.x = nx;
          if (this.entCanWalk(e.x, ny)) e.y = ny;
          e.dir = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 'right' : 'left') : (Math.sin(a) > 0 ? 'down' : 'up');
          if (this.filtering || this.map.prologue || isStory()) {
            e.alertT -= dt;
            if (e.alertT < -1.6) e.state = 'patrol';
          }
          if (!isStory() && dist(px, py, e.x, e.y) < 26 && e.caughtCd <= 0) {
            // 序章：无护具被发现 = 死亡
            if (this.map.prologue) {
              if (!this.deathPending) {
                e.caughtCd = 6;
                this.deathPending = true;
                sfx('boom');
                this.shakeT = 0.6;
                this.dialog.open([
                  '枪灯刺进你的眼睛。你听见护甲摩擦的声音、保险打开的声音，以及一个平静得可怕的声音——',
                  'Zeta-19：发现一名未登记平民。确认。……完毕。',
                  '皮特罗·威尔逊，2020年1月2日，卒于特外站点-06。',
                ], '', () => {
                  this.ctrl.gameOver();
                });
              }
              continue;
            }
            this.entityBattle(e);
            continue;
          }
        } else {
          // 巡逻
          const wps = e.def.waypoints || [];
          if (wps.length) {
            const wp = wps[e.wpIdx % wps.length];
            const wx = wp.x * TILE + TILE / 2, wy = wp.y * TILE + TILE - 6;
            const a = Math.atan2(wy - e.y, wx - e.x);
            const spd = (e.def.spd || 1.5) * TILE * 0.55;
            const mvx = Math.cos(a) * spd * dt, mvy = Math.sin(a) * spd * dt;
            if (this.entCanWalk(e.x + mvx, e.y + mvy)) { e.x += mvx; e.y += mvy; }
            e.dir = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 'right' : 'left') : (Math.sin(a) > 0 ? 'down' : 'up');
            if (dist(wx, wy, e.x, e.y) < 6) e.wpIdx++;
          }
        }
      } else if (e.type === 'flickerer') {
        // 闪烁者：哭泣天使。玩家迈步且雕像不在玩家视线扇区内时逼近（剧情模式：静止不扰）
        if (this.moving && this.stepT < 0.05 && !isStory()) {
          const dxp = e.x - px, dyp = e.y - py;
          const d = Math.hypot(dxp, dyp);
          if (d < TILE * 8) {
            const [fx, fy] = DIRV[this.dir];
            const facing = (dxp * fx + dyp * fy) / (d || 1);
            const inCone = facing > 0.5 && d < TILE * 7;
            if (!inCone && e.stepT <= 0) {
              e.stepT = 0.32;
              const a = Math.atan2(py - e.y, px - e.x);
              const nx = e.x + Math.sign(Math.cos(a)) * TILE;
              const ny = e.y + Math.sign(Math.sin(a)) * TILE;
              if (this.entCanWalk(nx, ny)) { e.x = nx; e.y = ny; }
              e.dir = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 'right' : 'left') : (Math.sin(a) > 0 ? 'down' : 'up');
            }
          }
        }
        e.stepT -= dt;
        if (dist(px, py, e.x, e.y) < 30 && e.caughtCd <= 0) {
          this.entityBattle(e);
          continue;
        }
      } else if (e.type === 'light') {
        // 探照灯
        const path = e.def.path || [];
        if (path.length) {
          const wp = path[e.pathIdx % path.length];
          const wx = wp.x * TILE + TILE / 2, wy = wp.y * TILE + TILE / 2;
          const spd = (e.def.spd || 2) * TILE * 0.5;
          const a = Math.atan2(wy - e.y, wx - e.x);
          e.x += Math.cos(a) * spd * dt;
          e.y += Math.sin(a) * spd * dt;
          if (dist(wx, wy, e.x, e.y) < 10) e.pathIdx++;
        }
        const r = e.def.radius || 80;
        if (dist(px, py, e.x, e.y) < r * 0.82 && e.caughtCd <= 0) {
          if (this.filtering) {
            // 过滤中：探照灯"看不见"你
          } else {
            e.caughtCd = 5;
            changeHp(-4);
            this.shakeT = 0.5;
            sfx('boom');
            this.dialog.open('* 探照灯咬住了你。普纽玛透镜后的枪口喷出火光。【生命-4】', '');
            this.launchBattle(['mtf'], { music: 'battle' }, null);
            continue;
          }
        }
      }
    }
  }

  private entCanWalk(x: number, y: number): boolean {
    return !this.solidAt(Math.floor(x / TILE), Math.floor((y + 6) / TILE));
  }

  private entityBattle(e: OwEntity) {
    e.caughtCd = 6;
    const enemies = (e.def.battle || 'mtf').split(',');
    const eid = e.def.id;
    this.launchBattle(enemies, { canFlee: false, music: 'battle' }, (r) => {
      G.flags[`ent_${this.mapId}_${eid}_${r === 'kill' ? 'kill' : r === 'spare' ? 'spare' : 'flee'}`] = true;
      const idx = this.entities.indexOf(e);
      if (idx >= 0) this.entities.splice(idx, 1);
      this.particles.spawn(e.x, e.y - 20, 20, r === 'kill' ? '#8f9aa3' : PAL.yellow, 60, 2, 0.9);
    });
  }

  /* ================= 战斗发射 ================= */

  private launchBattle(enemies: string[], opts: BattleOpts, onEnd: ((r: string) => void) | null) {
    this.encCd = 7;   // 战后遇敌冷却
    const battle = new BattleScene({
      enemies,
      opts,
      ctrl: this.ctrl,
      onEnd: (r) => {
        this.ctrl.pop();
        this.encCd = 7;
        if (opts.resultFlag) G.flags[opts.resultFlag] = r;
        if (onEnd) onEnd(r);
        this.curMusic = this.map.music;
      },
      onDeath: () => {
        this.ctrl.gameOver();
      },
    });
    this.ctrl.push(battle);
  }

  /* ================= 触发器 ================= */

  private checkTriggers() {
    const tx = Math.floor(this.px / TILE);
    const ty = Math.floor((this.py - 8) / TILE);
    for (const t of this.map.triggers || []) {
      if (t.hideIf && G.flags[t.hideIf]) continue;
      if (t.showIf && !G.flags[t.showIf]) continue;
      const key = `trg_${this.mapId}_${t.id}`;
      if (t.once && G.flags[key]) continue;
      const w = t.w || 1, h = t.h || 1;
      if (tx >= t.x && tx < t.x + w && ty >= t.y && ty < t.y + h) {
        if (t.once) G.flags[key] = true;
        if (t.script) this.runScript(t.script);
        return;
      }
    }
  }

  /* ================= 剧本运行器 ================= */

  runScript(id: string) {
    const steps = SCRIPTS[id];
    if (!steps) return;
    this.script = { steps: [...steps], i: 0, waitT: 0, waitBattle: false, waitInterlude: false, waitChoice: false, autoWalk: null };
    this.dialog.active = false;
  }

  private updateScript(dt: number) {
    const s = this.script!;
    if (s.waitBattle || s.waitInterlude) return;
    if (s.autoWalk) {
      const [dx, dy] = DIRV[s.autoWalk.dir];
      this.dir = s.autoWalk.dir;
      const spd = 90;
      const nx = this.px + dx * spd * dt;
      const ny = this.py + dy * spd * dt;
      let moved = false;
      if (this.canWalk(nx, this.py)) { this.px = nx; moved = true; }
      if (this.canWalk(this.px, ny)) { this.py = ny; moved = true; }
      this.animT += dt * 7;
      if (!moved) s.autoWalk.remaining = 0;
      const key = s.autoWalk.dir === 'left' || s.autoWalk.dir === 'right' ? 'x' : 'y';
      const targetPx = (key === 'x' ? this.px : this.py);
      void targetPx;
      if (moved) {
        // 距离步进
        s.autoWalk.walked = (s.autoWalk.walked || 0) + spd * dt;
        if (s.autoWalk.walked >= TILE) {
          s.autoWalk.walked -= TILE;
          s.autoWalk.remaining -= 1;
          if (s.autoWalk.remaining <= 0) { s.autoWalk = null; this.animT = 0; }
        }
      } else {
        s.autoWalk = null;
      }
      return;
    }
    if (s.waitT > 0) { s.waitT -= dt; return; }
    if (this.choice.active) { this.choice.update(dt); return; }
    if (this.dialog.active) { this.dialog.update(dt); return; }

    this.stepScript();
  }

  private stepScript() {
    const s = this.script!;
    while (s.i < s.steps.length) {
      const st = s.steps[s.i++];
      switch (st.t) {
        case 'say': {
          this.dialog.open(st.text, st.who || '', () => this.stepScript());
          return;
        }
        case 'choice': {
          s.waitChoice = true;
          this.choice.open(st.title, st.opts, (id) => {
            if (st.key) G.flags[st.key] = id;
            G.flags.last_choice = id;
            this.stepScript();
          });
          return;
        }
        case 'flag': {
          G.flags[st.k] = st.v !== undefined ? st.v : true;
          break;
        }
        case 'if': {
          const branch = st.cond() ? st.then : (st.else || []);
          s.steps.splice(s.i, 0, ...branch);
          break;
        }
        case 'call': {
          const sub = SCRIPTS[st.id];
          if (sub) s.steps.splice(s.i, 0, ...sub);
          break;
        }
        case 'item': { addItem(st.id, st.n || 1); sfx('item'); break; }
        case 'take': { removeItem(st.id, st.n || 1); break; }
        case 'doc': {
          if (!hasDoc(st.id)) { addDoc(st.id); noteDoc(st.id, DOC_COUNT); sfx('save'); }
          break;
        }
        case 'hp': {
          // 剧情模式：剧情扣血同样不会致死
          if (isStory() && st.d < 0) changeHp(Math.max(st.d, 1 - G.hp));
          else changeHp(st.d);
          break;
        }
        case 'sanity': { changeSanity(st.d); break; }
        case 'energy': { G.energy = clamp(G.energy + st.d, 0, 100); break; }
        case 'battle': {
          s.waitBattle = true;
          this.launchBattle(st.enemies, st.opts || {}, (r) => {
            if (st.opts?.resultFlag) G.flags[st.opts.resultFlag] = r;
            const sc = this.script;
            if (sc) { sc.waitBattle = false; this.stepScript(); }
          });
          return;
        }
        case 'interlude': {
          s.waitInterlude = true;
          const il = makeInterlude(st.id, this.ctrl, () => {
            const sc = this.script;
            if (sc) { sc.waitInterlude = false; this.stepScript(); }
          });
          this.ctrl.push(il);
          return;
        }
        case 'wait': { s.waitT = st.ms / 1000; return; }
        case 'move': {
          s.autoWalk = { dir: st.dir, remaining: st.steps, walked: 0 } as any;
          return;
        }
        case 'face': { this.dir = st.dir; break; }
        case 'shake': { this.shakeT = (st.ms || 500) / 1000; break; }
        case 'fade': {
          if (st.out) { this.fadeOut(() => this.stepScript()); } else { this.fadeIn(() => this.stepScript()); }
          return;
        }
        case 'flash': {
          this.flash = { t: 0, dur: (st.ms || 800) / 1000, color: st.color || '#fff' };
          s.waitT = (st.ms || 800) / 1000;
          return;
        }
        case 'map': {
          this.fadeOut(() => {
            this.loadMap(st.id, st.x, st.y, st.dir || this.dir);
            this.fadeIn(() => this.stepScript());
          });
          return;
        }
        case 'music': {
          this.curMusic = st.id || '';
          break;
        }
        case 'sfx': { sfx(st.id); break; }
        case 'chapter': {
          this.ctrl.push(new ChapterCard(st.no, st.title, st.sub || '', () => {
            this.ctrl.pop();
            this.stepScript();
          }));
          return;
        }
        case 'ending': {
          this.script = null;
          this.ctrl.ending(st.id);
          return;
        }
        case 'fn': { st.fn(); break; }
      }
    }
    // 完成
    this.script = null;
  }

  private fadeOut(cb: () => void) {
    this.fade = { t: 0, out: true, dur: 0.35, cb };
  }
  private fadeIn(cb?: () => void) {
    this.fade = { t: 0, out: false, dur: 0.35, cb: cb || null };
  }

  /* 菜单（由 engine 提供 MenuScene） */
  menuHook: (() => void) | null = null;
  deathPending = false;
  private openMenu() {
    if (this.menuHook) this.menuHook();
  }

  /* ================= 环境生物（乌鸦/风滚草） ================= */

  /** 老鼠安置：在可行走格子上落点 */
  private ratRelocate(a: AmbLife) {
    for (let tries = 0; tries < 40; tries++) {
      const tx = 1 + Math.floor(rng() * (this.map.rows[0].length - 2));
      const ty = 1 + Math.floor(rng() * (this.map.rows.length - 2));
      if (!this.solidAt(tx, ty)) {
        a.x = tx * TILE + TILE / 2;
        a.y = ty * TILE + TILE - 6;
        a.vx = (rng() < 0.5 ? -1 : 1) * (55 + rng() * 45);
        a.lx = 0;
        a.vy = 0;
        return;
      }
    }
  }

  private updateAmbLife(dt: number) {
    const mw = this.map.rows[0].length * TILE + 80;
    const mh = this.map.rows.length * TILE;
    for (const a of this.ambLife) {
      a.ph += dt;
      a.life -= dt;
      if (a.kind === 0) {
        // 乌鸦：直线飞 + 正弦起伏；出界重生
        a.x += a.vx * dt;
        a.y += Math.sin(a.ph * 2.2) * 12 * dt;
        if (a.x < -60 || a.x > mw || a.life <= 0) {
          a.x = a.vx > 0 ? -40 : mw - 20;
          a.y = 40 + rng() * (mh * 0.6);
          a.vx = (a.vx > 0 ? 1 : -1) * (34 + rng() * 26);
          a.life = 8 + rng() * 8;
        }
      } else if (a.kind === 2) {
        // 飞蛾：绕光源椭圆轨道，半径呼吸变化（vx=角速度 rad/s）
        a.ph += (a.vx - 1) * dt;
        const r = a.vy + Math.sin(a.ph * 0.9) * 4;
        a.x = (a.lx ?? a.x) + Math.cos(a.ph) * r;
        a.y = (a.ly ?? a.y) + Math.sin(a.ph) * r * 0.55 - 6;
      } else if (a.kind === 3) {
        // 老鼠：疾窜-停顿-再窜；vy>0 为停顿倒计时，lx 为纵向速度
        if (a.vy > 0) {
          a.vy -= dt;
          if (a.vy <= 0) {
            a.vx = (rng() < 0.5 ? -1 : 1) * (58 + rng() * 44);
            a.lx = (rng() - 0.5) * 30;
          }
        } else {
          a.x += a.vx * dt;
          a.y += (a.lx ?? 0) * dt;
          if (this.solidAt(Math.floor(a.x / TILE), Math.floor((a.y + 6) / TILE))) {
            this.ratRelocate(a);   // 卡进墙体：整体重新安置
          } else {
            const ahead = this.solidAt(Math.floor((a.x + Math.sign(a.vx) * 14) / TILE), Math.floor((a.y + 6) / TILE));
            const upAhead = this.solidAt(Math.floor(a.x / TILE), Math.floor((a.y + 6 + Math.sign(a.lx ?? 1) * 14) / TILE));
            if (ahead || upAhead) {
              if (ahead) a.vx = -a.vx;
              if (upAhead) a.lx = -(a.lx ?? 0);
              a.vy = 0.25 + rng() * 0.5;
            } else if (rng() < dt * 0.7) {
              a.vy = 0.4 + rng() * 1.2;
            }
          }
          const mwx = this.map.rows[0].length * TILE;
          const mhx = this.map.rows.length * TILE;
          if (a.x < 16) { a.x = 16; a.vx = Math.abs(a.vx); }
          if (a.x > mwx - 16) { a.x = mwx - 16; a.vx = -Math.abs(a.vx); }
          if (a.y < 44) { a.y = 44; a.lx = Math.abs(a.lx ?? 1); }
          if (a.y > mhx - 20) { a.y = mhx - 20; a.lx = -Math.abs(a.lx ?? 1); }
        }
      } else {
        // 风滚草：滚动 + 弹跳，撞墙反弹
        a.x += a.vx * dt;
        const bounce = Math.abs(Math.sin(a.ph * 5)) * 4;
        a.y += Math.sin(a.ph * 5) * 10 * dt;
        if (this.solidAt(Math.floor((a.x + Math.sign(a.vx) * 10) / TILE), Math.floor(a.y / TILE))) {
          a.vx = -a.vx;
          a.life = Math.min(a.life, 1.2);
        }
        void bounce;
        if (a.x < -40 || a.x > mw || a.life <= 0) {
          a.x = a.vx > 0 ? -30 : mw - 10;
          a.y = 60 + rng() * (mh - 120);
          a.vx = (a.vx > 0 ? 1 : -1) * (26 + rng() * 20);
          a.life = 9 + rng() * 9;
        }
      }
    }
  }

  private drawAmbLife(g: CanvasRenderingContext2D, draws: { y: number; fn: () => void }[]) {
    for (const a of this.ambLife) {
      const dx = a.x, dy = a.y;
      if (a.kind === 0) {
        const frame = Math.floor(a.ph * 6) % 2;
        draws.push({
          y: dy - 10,
          fn: () => {
            g.globalAlpha = 0.28;
            drawShadow(g, dx, dy + 26, 5);
            g.globalAlpha = 1;
            drawSprite(g, 'p_crow_' + frame, dx, dy, 0.92, a.vx < 0);
          },
        });
      } else if (a.kind === 2) {
        // 飞蛾：闪烁的小白点，绕灯盘旋
        const blink = 0.3 + 0.55 * Math.abs(Math.sin(a.ph * 2.7));
        draws.push({
          y: dy - 4,
          fn: () => {
            g.globalAlpha = blink;
            g.fillStyle = '#e8e2c8';
            g.fillRect(Math.round(dx), Math.round(dy), 2, 2);
            g.globalAlpha = blink * 0.4;
            g.fillRect(Math.round(dx) - 1, Math.round(dy) - 1, 4, 4);
            g.globalAlpha = 1;
          },
        });
      } else if (a.kind === 3) {
        // 老鼠：停顿时嗅探颤动，窜行时两帧交替
        const frame = a.vy > 0 ? 0 : Math.floor(a.ph * 11) % 2;
        const sniff = a.vy > 0 ? Math.sin(a.ph * 16) * 0.8 : 0;
        draws.push({
          y: dy,
          fn: () => {
            drawShadow(g, dx, dy, 5);
            drawSprite(g, 'p_rat_' + frame, dx, dy + sniff, 1, (a.vx ?? 1) < 0);
          },
        });
      } else {
        const frame = Math.floor(a.ph * 9) % 2;
        const rot = Math.floor(a.ph * 9) % 4;
        draws.push({
          y: dy,
          fn: () => {
            drawShadow(g, dx, dy, 6);
            drawSprite(g, 'p_tumble_' + frame, dx, dy, 0.95, rot >= 2);
          },
        });
      }
    }
  }

  /* ================= 确定性贴纸装饰 ================= */

  /** 稳定哈希（同格子每帧结果一致） */
  private tileHash(tx: number, ty: number, salt: number): number {
    let h = (tx * 374761393 + ty * 668265263 + salt * 1274126177) | 0;
    h = (h ^ (h >> 13)) * 1103515245 | 0;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  private drawDecals(g: CanvasRenderingContext2D, t0x: number, t0y: number, t1x: number, t1y: number) {
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        if (ty < 0 || ty >= this.map.rows.length) continue;
        const row = this.map.rows[ty];
        if (tx < 0 || tx >= row.length) continue;
        const ch = row[tx];
        const l = this.map.legend[ch];
        if (!l) continue;
        const px = tx * TILE, py = ty * TILE;
        const h1 = this.tileHash(tx, ty, 1);

        // ── 城市墙：窗格（部分亮灯） ──
        if (l.tile === 'cityWall' && l.solid) {
          if (h1 < 0.55) {
            const lit = this.tileHash(tx, ty, 2) < 0.18;
            const wxf = px + 6 + Math.floor(this.tileHash(tx, ty, 3) * 3) * 8;
            const wyf = py + 6;
            g.fillStyle = lit ? 'rgba(216,164,58,0.75)' : '#0d1116';
            g.fillRect(wxf, wyf, 5, 7);
            g.fillStyle = lit ? 'rgba(240,207,122,0.5)' : '#141a20';
            g.fillRect(wxf + 1, wyf + 1, 3, 2);
            if (h1 < 0.28) {
              g.fillStyle = lit ? 'rgba(216,164,58,0.75)' : '#0d1116';
              g.fillRect(wxf + 10, wyf, 5, 7);
            }
          }
          continue;
        }
        // 其它实体墙不撒贴纸
        if (l.solid || l.prop) continue;

        // ── 地面贴纸（按地形类型撒不同细节） ──
        const t = l.tile || '';
        if (t === 'grass' || t === 'grassTall') {
          if (h1 < 0.1) {                       // 小石子
            g.fillStyle = '#5a5f58';
            g.fillRect(px + 8 + Math.floor(h1 * 160) % 16, py + 10 + Math.floor(h1 * 700) % 14, 2, 2);
            g.fillStyle = '#6e746a';
            g.fillRect(px + 9 + Math.floor(h1 * 160) % 16, py + 9 + Math.floor(h1 * 700) % 14, 1, 1);
          } else if (h1 > 0.94) {               // 蘑菇点
            g.fillStyle = '#8a7a5a';
            g.fillRect(px + 12, py + 18, 2, 2);
            g.fillStyle = '#a89878';
            g.fillRect(px + 12, py + 17, 2, 1);
          }
        } else if (t === 'sand' || t === 'dirt') {
          if (h1 < 0.14) {                      // 沙砾/骨片
            g.fillStyle = '#6a5f4a';
            g.fillRect(px + 6 + Math.floor(h1 * 300) % 20, py + 8 + Math.floor(h1 * 900) % 16, 2, 1);
            g.fillStyle = '#7d7258';
            g.fillRect(px + 8 + Math.floor(h1 * 300) % 18, py + 12 + Math.floor(h1 * 900) % 12, 1, 1);
          } else if (h1 > 0.965) {              // 裂纹
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.fillRect(px + 8, py + 12, 10, 1);
            g.fillRect(px + 17, py + 13, 1, 6);
            g.fillRect(px + 10, py + 8, 1, 4);
          }
        } else if (t === 'road' || t === 'asphalt') {
          if (h1 < 0.09) {                      // 沥青裂纹
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(px + 10, py + 10, 8, 1);
            g.fillRect(px + 17, py + 11, 1, 7);
          } else if (h1 > 0.93) {               // 落叶/纸屑
            g.fillStyle = '#6b5a3c';
            g.fillRect(px + 9, py + 16, 3, 2);
            g.fillStyle = '#5a4c34';
            g.fillRect(px + 12, py + 18, 2, 1);
          }
        } else if (t === 'sidewalk') {
          if (h1 < 0.07) {                      // 口香糖渍
            g.fillStyle = 'rgba(20,20,20,0.4)';
            g.fillRect(px + 10 + Math.floor(h1 * 500) % 10, py + 10 + Math.floor(h1 * 500) % 10, 2, 2);
          }
        } else if (t === 'metal' || t === 'metalAlt' || t === 'labFloor' || t === 'coreFloor') {
          if (h1 < 0.07) {                      // 螺栓/污渍
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(px + 7 + Math.floor(h1 * 400) % 18, py + 7 + Math.floor(h1 * 400) % 18, 3, 2);
          } else if (h1 > 0.95) {               // 掉落螺栓
            g.fillStyle = '#59636e';
            g.fillRect(px + 12, py + 14, 2, 2);
            g.fillStyle = '#77828d';
            g.fillRect(px + 12, py + 14, 1, 1);
          }
        } else if (t === 'cafeFloor' || t === 'kitchen' || t === 'plank') {
          if (h1 < 0.08) {                      // 水渍/食物残渣
            g.fillStyle = 'rgba(40,36,28,0.45)';
            g.fillRect(px + 8 + Math.floor(h1 * 300) % 14, py + 9 + Math.floor(h1 * 300) % 14, 3, 2);
          }
        } else if (t === 'grate') {
          // 已有格栅纹理
        } else if (t === 'rubble') {
          if (h1 < 0.2) {                       // 碎玻璃反光
            g.fillStyle = 'rgba(200,220,235,0.5)';
            g.fillRect(px + 9 + Math.floor(h1 * 200) % 12, py + 11 + Math.floor(h1 * 200) % 10, 2, 1);
          }
        }
      }
    }
  }

  /* ================= 相机 ================= */

  private updateCam(snap: boolean, dt = 1 / 60) {
    const mw = this.map.rows[0].length * TILE;
    const mh = this.map.rows.length * TILE;
    const tx = clamp(this.px - W / 2, 0, Math.max(0, mw - W));
    const ty = clamp(this.py - H / 2 - 20, 0, Math.max(0, mh - H));
    if (snap) { this.camX = tx; this.camY = ty; }
    else {
      // 帧率无关的指数趋近（60Hz 时≈0.167/帧，与旧手感一致）
      const k = 1 - Math.exp(-11 * dt);
      this.camX = lerp(this.camX, tx, k);
      this.camY = lerp(this.camY, ty, k);
    }
  }

  /* ============================================================
   * 绘制
   * ============================================================ */

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = PAL.bg;
    g.fillRect(0, 0, W, H);
    g.save();
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { sx = (rng() - 0.5) * 10; sy = (rng() - 0.5) * 10; }
    // 低精神抖动
    if (G.sanity < 25) {
      sx += (rng() - 0.5) * (25 - G.sanity) * 0.35;
      sy += (rng() - 0.5) * (25 - G.sanity) * 0.35;
    }
    g.translate(Math.round(-this.camX + sx), Math.round(-this.camY + sy));

    const t0x = Math.floor(this.camX / TILE) - 1;
    const t0y = Math.floor(this.camY / TILE) - 1;
    const t1x = t0x + W / TILE + 3;
    const t1y = t0y + H / TILE + 3;

    // 地形层
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        if (ty < 0 || ty >= this.map.rows.length) continue;
        const row = this.map.rows[ty];
        if (tx < 0 || tx >= row.length) continue;
        const ch = row[tx];
        const l = this.map.legend[ch];
        if (l?.tile) drawTile(g, l.tile, tx * TILE, ty * TILE, this.time);
        else { g.fillStyle = '#000'; g.fillRect(tx * TILE, ty * TILE, TILE, TILE); }
      }
    }

    // 水面高光扫掠（缓慢斜向亮带，掠过水格）
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const l = this.legendAt(tx, ty);
        if (!l || l.tile !== 'water') continue;
        const ph = (this.time * 20 + tx * 14 - ty * 9) % 96;
        if (ph < 3) {
          g.globalAlpha = 0.13 * (1 - ph / 3);
          g.fillStyle = '#bfe8f2';
          g.fillRect(tx * TILE, ty * TILE + 8, TILE, 2);
        }
      }
    }

    // ---- 确定性贴纸装饰（按格子哈希撒细节，免地图数据） ----
    this.drawDecals(g, t0x, t0y, t1x, t1y);

    // 墙体投影（下方是地板的实体墙投下软阴影）
    const shImg = shadowImg();
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const l = this.legendAt(tx, ty);
        if (!l || !l.solid || !l.tile) continue;
        const td = TILES[l.tile];
        if (!td || !td.dark) continue;
        const below = this.legendAt(tx, ty + 1);
        if (!below || below.solid) continue;
        g.drawImage(shImg, tx * TILE, (ty + 1) * TILE);
      }
    }

    // 环境悬浮粒子（世界空间）
    const indoor = !!this.map.indoor;
    for (const m of this.ambMotes) {
      g.globalAlpha = 0.1 + 0.09 * (1 + Math.sin(this.time * 2 + m.ph)) / 2;
      g.fillStyle = indoor ? '#c8c0a8' : '#9a8f7a';
      g.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
    g.globalAlpha = 1;

    // 天气背景层（世界空间：雨背景丝 / 雪 / 灰烬 / 余烬 / 孢子 / 涟漪）
    this.weather.drawBack(g, this.camX, this.camY);

    // 道具层（y 排序收集）
    interface Drawable { y: number; fn: () => void; }
    const draws: Drawable[] = [];

    // 图例道具
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        if (ty < 0 || ty >= this.map.rows.length) continue;
        const row = this.map.rows[ty];
        if (tx < 0 || tx >= row.length) continue;
        const ch = row[tx];
        const l = this.map.legend[ch];
        if (!l) continue;
        let propKey = l.prop;
        if (propKey === 'p_sw_off') {
          // 开关状态
          const sw = ch === 'w' ? 1 : ch === 'x' ? 2 : ch === 'y' ? 3 : ch === 'm' ? 0 : 0;
          if (ch === 'm') propKey = G.flags.maze_switch ? 'p_sw_on' : 'p_sw_off';
          else propKey = G.flags['sw_on_' + sw] ? 'p_sw_on' : 'p_sw_off';
        }
        if (l.doorFlag && G.flags[l.doorFlag]) continue;   // 门已开
        if (l.doorKey && G.flags[`dk_${this.mapId}_${tx}_${ty}`]) continue;
        // 门：直接注册键，或存在 _0/_1 动画帧对的基名（修复：p_lamp/p_server/p_camera/p_terminal/p_spark 基名曾被挡住不渲染）
        const hasAnimPair = !!(SPR[propKey + '_0'] && SPR[propKey + '_1']);
        if (propKey && (SPR[propKey] || hasAnimPair)) {
          let key = SPR[propKey] ? propKey : propKey + '_0';
          // 摇摆道具：树冠慢速摆动（区别于通用 3.2fps，风感更自然）
          const swayHz = key === 'p_tree' ? 0.55 : key === 'p_deadtree' ? 0.4 : 0;
          // 动画基础名（p_lamp_0 / p_lamp → p_lamp；p_fire_0 → p_fire）
          const base = key.endsWith('_0') && SPR[key.slice(0, -2) + '_1'] ? key.slice(0, -2) : key;
          if (swayHz > 0 && SPR[base + '_1']) {
            key = base + '_' + (Math.floor(this.time * swayHz * 2) % 2);
          } else if (SPR[base + '_1']) {
            // 各道具专属帧率：火焰快、蒸汽慢、红绿灯闪烁、余烬明灭（默认 3.2fps）
            const fps = base === 'p_fbarrel' ? 8 : base === 'p_steam' ? 1.7 : base === 'p_tlight' ? 0.85
              : base === 'p_anom' ? 1.1 : base === 'p_smolder' ? 0.75 : base === 'p_save' ? 1.2 : 3.2;
            key = base + '_' + (Math.floor(this.time * fps) % 2);
          }
          // 霓虹招牌：不规则断路闪烁（老化镇流器质感，非等周期）
          if (base === 'p_neon') {
            const h = ((tx * 73 + ty * 131) % 97) / 97;
            const cyc = (this.time * 0.45 + h * 5) % 5;
            key = cyc < 4.2 || cyc > 4.62 ? 'p_neon_0' : 'p_neon_1';
          }
          const dx = tx * TILE + TILE / 2, dy = ty * TILE + TILE;
          // 055 节点光晕
          if (key === 'p_case') {
            const pulse = 0.5 + Math.sin(this.time * 3) * 0.25;
            g.globalAlpha = pulse * 0.35;
            g.fillStyle = PAL.sanity;
            g.beginPath();
            g.arc(dx, dy - 14, 22, 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = 1;
          }
          if (base === 'p_save') {
            const breathe = 0.5 + Math.sin(this.time * 2.2) * 0.5;
            // 光柱：从投影仪顶部（dy-30）向上渐隐至悬浮光点（dy-46）
            const beam = g.createLinearGradient(0, dy - 28, 0, dy - 46);
            beam.addColorStop(0, `rgba(255,217,61,${0.26 * breathe})`);
            beam.addColorStop(1, 'rgba(255,217,61,0)');
            g.fillStyle = beam;
            g.fillRect(dx - 7, dy - 46, 14, 18);
            g.globalAlpha = 0.1 + 0.08 * breathe;
            g.fillStyle = '#ffd93d';
            g.beginPath(); g.arc(dx, dy - 40, 15, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.12) {
              this.particles.spawn(dx + (rng() - 0.5) * 10, dy - 26, 1, rng() < 0.6 ? '#58d6c8' : '#ffd93d', 8, 1, 1.3, -14);
            }
          }
          // 开关面板 v2：关=红灯呼吸 / 开=绿灯稳定辉光
          if (base === 'p_sw_off' || base === 'p_sw_on') {
            const isOn = base === 'p_sw_on';
            const gl = isOn ? 0.14 + Math.sin(this.time * 3.2) * 0.03 : 0.08 + Math.sin(this.time * 1.4) * 0.06;
            g.globalAlpha = Math.max(0.02, gl);
            g.fillStyle = isOn ? '#7ee08a' : '#e05252';
            g.beginPath(); g.arc(dx, dy - 12, 13, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 充电桩 v2：指示灯条辉光 + 偶发电火花
          if (base === 'p_charger') {
            const gl = 0.1 + Math.sin(this.time * 5 + tx) * 0.04;
            g.globalAlpha = gl;
            g.fillStyle = PAL.energy;
            g.beginPath(); g.arc(dx, dy - 18, 12, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.02) {
              this.particles.spawn(dx + (rng() - 0.5) * 8, dy - 18, 1, '#9fe5ff', 26, 1, 0.3);
            }
          }
          // 挂钟：运行时指针（分针慢转/时针更慢）
          if (base === 'p_clock') {
            draws.push({
              y: dy + 0.05,
              fn: () => {
                drawSprite(g, 'p_clock', dx, dy);
                const cx = dx, cy = dy - 11;
                const minA = this.time * 0.5;
                const hrA = this.time * 0.5 / 12;
                g.strokeStyle = '#10131a';
                g.lineWidth = 1;
                g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(minA) * 5, cy - Math.cos(minA) * 5); g.stroke();
                g.lineWidth = 2;
                g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(hrA) * 3, cy - Math.cos(hrA) * 3); g.stroke();
              },
            });
            continue;
          }
          // 落地灯：暖黄光晕呼吸
          if (base === 'p_floorlamp') {
            const gl = 0.13 + Math.sin(this.time * 2.4 + tx) * 0.03;
            g.globalAlpha = gl;
            g.fillStyle = '#ffd98a';
            g.beginPath(); g.arc(dx, dy - 26, 22, 0, Math.PI * 2); g.fill();
            g.globalAlpha = gl * 0.8;
            g.beginPath(); g.arc(dx, dy - 26, 12, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 窗户：冷夜光呼吸（雨夜质感）
          if (base === 'p_window') {
            const gl = 0.07 + Math.sin(this.time * 1.1 + tx * 2.3) * 0.035;
            g.globalAlpha = Math.max(0.01, gl);
            g.fillStyle = '#9fc4e8';
            g.beginPath(); g.arc(dx, dy - 14, 17, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 暖气片：热浪微尘上升
          if (base === 'p_heater') {
            if (rng() < 0.04) {
              this.particles.spawn(dx + (rng() - 0.5) * 18, dy - 8, 1, 'rgba(255,220,180,0.5)', 5, 1, 1.6, -8);
            }
          }
          // 篝火：呼吸光晕 + 飞散火星
          if (key.startsWith('p_fire')) {
            const fl = 0.1 + Math.sin(this.time * 7 + tx * 2.3) * 0.035 + Math.sin(this.time * 13 + ty) * 0.02;
            g.globalAlpha = fl;
            g.fillStyle = '#e08a3c';
            g.beginPath(); g.arc(dx, dy - 12, 30, 0, Math.PI * 2); g.fill();
            g.globalAlpha = fl * 1.4;
            g.beginPath(); g.arc(dx, dy - 12, 17, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.5) {
              this.particles.spawn(dx + (rng() - 0.5) * 8, dy - 14, 1, rng() < 0.5 ? '#e08a3c' : '#f0b054', 16, 1, 0.65, -46);
            }
          }
          // 路灯：暖黄光晕
          if (key.startsWith('p_lamp')) {
            const gl = 0.07 + Math.sin(this.time * 2.2 + tx) * 0.02;
            g.globalAlpha = gl;
            g.fillStyle = '#ffd98a';
            g.beginPath(); g.arc(dx, dy - 34, 26, 0, Math.PI * 2); g.fill();
            g.globalAlpha = gl * 0.9;
            g.beginPath(); g.arc(dx, dy - 34, 14, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 燃烧油桶：火光呼吸 + 飞散火星（比篝火更旺）
          if (key.startsWith('p_fbarrel')) {
            const fl = 0.12 + Math.sin(this.time * 8 + tx * 1.7) * 0.04 + Math.sin(this.time * 15 + ty) * 0.025;
            g.globalAlpha = fl;
            g.fillStyle = '#e08a3c';
            g.beginPath(); g.arc(dx, dy - 20, 32, 0, Math.PI * 2); g.fill();
            g.globalAlpha = fl * 1.3;
            g.beginPath(); g.arc(dx, dy - 20, 18, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.6) {
              this.particles.spawn(dx + (rng() - 0.5) * 10, dy - 24, 1, rng() < 0.5 ? '#e08a3c' : '#f0b054', 18, 1, 0.7, -52);
            }
          }
          // 蒸汽喷口：周期性喷发白雾（约 2.5s 一轮，相位按格子错开）
          if (base === 'p_steam') {
            const h = ((tx * 41 + ty * 67) % 89) / 89;
            const cyc = (this.time * 0.4 + h) % 1;
            if (cyc < 0.2 && rng() < 0.55) {
              this.particles.spawn(dx + (rng() - 0.5) * 6, dy - 9, 1, rng() < 0.65 ? '#dfe6ea' : '#b9c4cc', 18, 2, 1.1, -26);
            }
          }
          // 红绿灯（亮帧）：琥珀灯罩辉光
          if (key === 'p_tlight_0') {
            const gl = 0.1 + Math.sin(this.time * 3) * 0.03;
            g.globalAlpha = gl;
            g.fillStyle = '#ffd98a';
            g.beginPath(); g.arc(dx, dy - 42, 15, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 霓虹招牌（亮帧）：青紫辉光
          if (key === 'p_neon_0') {
            const gl = 0.09 + Math.sin(this.time * 2.6 + tx) * 0.025;
            g.globalAlpha = gl;
            g.fillStyle = '#7ad4e8';
            g.beginPath(); g.arc(dx, dy - 16, 24, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 电视机：曲蓝辉光（高频微闪，雪花的背面光）
          if (key === 'p_tv') {
            const gl = 0.05 + Math.sin(this.time * 27 + tx * 9) * 0.02;
            g.globalAlpha = gl;
            g.fillStyle = '#9fc4e8';
            g.beginPath(); g.arc(dx, dy - 16, 22, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
          // 异常残光：普纽玛脉动辉光 + 上浮微尘
          if (base === 'p_anom') {
            const pl = 0.5 + Math.sin(this.time * 1.8 + (tx + ty) * 0.9) * 0.3;
            g.globalAlpha = pl * 0.16;
            g.fillStyle = '#58d6c8';
            g.beginPath(); g.arc(dx, dy - 8, 20, 0, Math.PI * 2); g.fill();
            g.globalAlpha = pl * 0.3;
            g.beginPath(); g.arc(dx, dy - 8, 9, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.05) {
              this.particles.spawn(dx + (rng() - 0.5) * 14, dy - 6, 1, rng() < 0.6 ? '#58d6c8' : '#8fe8dc', 10, 1, 1.4, -12);
            }
          }
          // 闷烧残骸：余烬红光 + 缓升青烟
          if (base === 'p_smolder') {
            const em = 0.05 + Math.sin(this.time * 2.1 + tx * 2.7) * 0.02;
            g.globalAlpha = em;
            g.fillStyle = '#c86a3c';
            g.beginPath(); g.arc(dx, dy - 5, 16, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
            if (rng() < 0.14) {
              this.particles.spawn(dx + (rng() - 0.5) * 12, dy - 10, 1, rng() < 0.7 ? '#6a7480' : '#8a949e', 8, 2, 2.6, -9);
            }
          }
          // 电视机：雪花屏动态噪点（覆盖层，需画在精灵之上 → 自定义入队）
          if (key === 'p_tv') {
            draws.push({
              y: dy + 0.1,
              fn: () => {
                drawSprite(g, 'p_tv', dx, dy);
                const sx = dx - 8, sy = dy - 20;
                for (let i = 0; i < 13; i++) {
                  const n = rng();
                  g.fillStyle = n < 0.35 ? '#e8f0f4' : n < 0.7 ? '#9fb2c0' : '#54646f';
                  g.fillRect(Math.round(sx + rng() * 16), Math.round(sy + rng() * 8), 1, 1);
                }
                // 偶发水平撕裂亮线（老显像管滚屏）
                if (rng() < 0.07) {
                  g.fillStyle = 'rgba(232,240,244,0.45)';
                  g.fillRect(Math.round(sx), Math.round(sy + rng() * 8), 16, 1);
                }
              },
            });
            continue;
          }
          draws.push({ y: dy, fn: () => drawSprite(g, key, dx, dy) });
        }
      }
    }

    // 门（地图门）
    for (const d of this.map.doors || []) {
      const dx = d.x * TILE + TILE / 2, dy = d.y * TILE + TILE;
      draws.push({ y: dy, fn: () => drawSprite(g, 'p_door', dx, dy) });
    }

    // NPC
    for (const n of this.map.npcs || []) {
      if (n.hideIf && G.flags[n.hideIf]) continue;
      if (n.showIf && !G.flags[n.showIf]) continue;
      const dx = n.x * TILE + TILE / 2, dy = n.y * TILE + TILE;
      // 说话时加快弹跳；平时缓慢呼吸 + 随机环顾（左右转身）
      const talking = this.dialog.active && this.dialog.who === n.name;
      const bob = talking
        ? Math.sin(this.time * 11 + n.x) * 1.8
        : Math.sin(this.time * 2 + n.x) * 1.5;
      const lookSeed = Math.floor(this.time * 0.35 + n.x * 3.1);
      const lookAround = !talking && (lookSeed % 7 === 0);
      const flip = lookAround && (Math.floor(lookSeed / 7) % 2 === 0);
      draws.push({
        y: dy,
        fn: () => {
          drawShadow(g, dx, dy - 2);
          drawSprite(g, n.sprite, dx, dy + bob, 1, flip);
          if (talking) {
            // 对话气泡点点（NPC v2 变高，气泡上移）
            const a = 0.5 + Math.sin(this.time * 6) * 0.3;
            g.globalAlpha = a;
            g.fillStyle = PAL.ui;
            for (let b = 0; b < 3; b++) {
              g.fillRect(dx + 6 + b * 4, dy - 52 - Math.sin(this.time * 4 + b) * 2, 2, 2);
            }
            g.globalAlpha = 1;
          }
        },
      });
    }

    // 环境生物（乌鸦/风滚草，参与 y 排序）
    this.drawAmbLife(g, draws);

    // 实体
    for (const e of this.entities) {
      const dx = e.x, dy = e.y + 6;
      if (e.type === 'light') continue;   // 探照灯最后画
      let key = e.def.sprite || 'mtf';
      if (e.type === 'mtf') {
        const base = key.includes('elite') ? 'elite' : 'mtf';
        // 步频随状态：巡逻慢步 3.2Hz / 追逐疾步 6.4Hz
        const hz = e.state === 'chase' ? 6.4 : 3.2;
        const frame = Math.floor(this.time * hz) % 2;
        key = `${base}_${e.dir}_${frame}`;
      }
      if (e.type === 'flickerer') {
        key = 'flickerer';
      }
      draws.push({
        y: dy,
        fn: () => {
          drawShadow(g, dx, dy - 2);
          drawSprite(g, key, dx, dy);
          // 闪烁者：眼窝深处极缓慢的红光脉动（不破坏石像质感）
          if (e.type === 'flickerer') {
            const gl = 0.1 + 0.08 * Math.sin(this.time * 0.9 + e.x);
            g.globalAlpha = gl;
            g.fillStyle = '#c8433c';
            g.fillRect(dx - 6, dy - 31, 2, 2);
            g.fillRect(dx + 4, dy - 31, 2, 2);
            g.globalAlpha = 1;
          }
          if (e.state === 'alert' || e.state === 'chase') {
            const pop = 1 + Math.max(0, Math.sin(this.time * 10)) * 0.25;
            g.save();
            g.translate(dx, dy - 64);
            g.scale(pop, pop);
            drawText(g, '!', -3, -8, PAL.danger, 18, true);
            g.restore();
          }
        },
      });
    }

    // 玩家（护具/平民形态，站立时轻微呼吸浮动）
    const pframe = this.moving ? (Math.floor(this.animT) % 2) : 0;
    const prefix = G.flags.suited ? 'wilson' : 'wilsonciv';
    const pkey = `${prefix}_${this.dir}_${pframe}`;
    const alpha = this.filtering ? 0.45 : 1;
    // 行走弹跳（与换帧周期同相：每步弹一次）+ 站立呼吸
    const idleBob = this.moving
      ? -Math.abs(Math.sin(this.animT * Math.PI)) * 1.6
      : Math.sin(this.time * 2.2) * 0.8;
    draws.push({
      y: this.py,
      fn: () => {
        drawShadow(g, this.px, this.py - 2, this.filtering ? 5 : 9);
        drawSprite(g, pkey, this.px, this.py + idleBob, alpha);
        // 护具核心指示灯：待机时缓慢呼吸脉冲
        if (G.flags.suited && !this.moving) {
          const pl = 0.3 + 0.28 * Math.sin(this.time * 2.2);
          g.globalAlpha = pl;
          g.fillStyle = '#58d6c8';
          g.fillRect(this.px - 1, this.py - 25 + idleBob, 2, 2);
          g.globalAlpha = pl * 0.35;
          g.fillRect(this.px - 2, this.py - 26 + idleBob, 4, 4);
          g.globalAlpha = 1;
        }
        if (this.filtering) {
          g.globalAlpha = 0.25;
          g.strokeStyle = PAL.soulDash;
          g.lineWidth = 1;
          g.beginPath();
          g.arc(this.px, this.py - 20, 20 + Math.sin(this.time * 6) * 2, 0, Math.PI * 2);
          g.stroke();
          // 过滤粒子
          if (rng() < 0.3) this.particles.spawn(this.px + (rng() - 0.5) * 20, this.py - 20 + (rng() - 0.5) * 26, 1, PAL.soulDash, 10, 1, 0.5);
          g.globalAlpha = 1;
        }
      },
    });

    draws.sort((a, b) => a.y - b.y);
    for (const d of draws) d.fn();

    // 探照灯（覆盖层，光圈半径缓慢呼吸）
    for (const e of this.entities) {
      if (e.type !== 'light') continue;
      const r = (e.def.radius || 80) + Math.sin(this.time * 1.6 + e.x * 0.05) * 5;
      const grad = g.createRadialGradient(e.x, e.y, 4, e.x, e.y, r);
      grad.addColorStop(0, 'rgba(255,250,220,0.5)');
      grad.addColorStop(0.7, 'rgba(255,250,220,0.25)');
      grad.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(e.x, e.y, r, 0, Math.PI * 2);
      g.fill();
    }

    // 视野锥（MTF，带缓慢扫摆）
    for (const e of this.entities) {
      if (e.type !== 'mtf') continue;
      const [fx, fy] = DIRV[e.dir];
      const len = (e.def.cone || 4) * TILE;
      const a = Math.atan2(fy, fx) + Math.sin(this.time * 1.3 + e.x * 0.07) * 0.07;
      const spread = 0.62;
      const coneAlpha = e.state === 'patrol' ? 0.13 : 0.3;
      g.globalAlpha = this.filtering ? coneAlpha * 0.3 : coneAlpha;
      g.fillStyle = e.state === 'patrol' ? '#e2b13c' : '#e05252';
      g.beginPath();
      g.moveTo(e.x, e.y - 10);
      g.arc(e.x, e.y - 10, len, a - spread, a + spread);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
    }

    this.rings.draw(g);
    this.particles.draw(g);
    g.restore();

    /* ---- 屏幕空间效果 ---- */

    // 黑暗
    if (this.map.dark) {
      const grd = g.createRadialGradient(this.px - this.camX, this.py - this.camY - 20, 60, this.px - this.camX, this.py - this.camY - 20, 240);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, `rgba(0,0,0,${this.map.dark})`);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
    }

    // 低精神：暗角 + 幻觉
    if (G.sanity < 60) {
      const k = (60 - G.sanity) / 60;
      const grd = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 460);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, `rgba(20,0,30,${0.25 + k * 0.4})`);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
    }
    if (G.sanity < 35) {
      // 噪点
      g.globalAlpha = 0.06 + (35 - G.sanity) * 0.004;
      g.fillStyle = '#fff';
      for (let i = 0; i < 30; i++) g.fillRect(rng() * W, rng() * H, 2, 2);
      g.globalAlpha = 1;
      // 幻觉剪影
      if (Math.floor(this.time * 0.14) % 7 === 0 && this.time % 7 < 0.6) {
        const hx = 80 + ((Math.floor(this.time * 0.14) * 137) % (W - 160));
        drawSprite(g, 'flickerer', hx, 300, 0.22);
      }
    }

    // 天气前景层（屏幕空间：雨前景 / 雪 / 沙尘 / 雾团 / 色调 / 闪电）
    this.weather.drawFront(g);

    // 位置横幅（面板化）
    if (this.banner.t > 0) {
      const a = clamp(this.banner.t, 0, 1);
      g.globalAlpha = a;
      const bw = Math.max(150, this.banner.text.length * 15 + 34);
      drawPanel(g, 18, 14, bw, 26, { alpha: 0.6 * a, border: PAL.cyan, accent: 'none' });
      drawText(g, this.banner.text, 32, 20, PAL.cyan, 14, true);
      g.globalAlpha = 1;
    }

    // 遭遇预警惊叹号
    if (this.encounterPending > 0) {
      const pop = 1 + Math.sin(this.time * 24) * 0.15;
      g.save();
      g.translate(this.px - this.camX, this.py - this.camY - 58);
      g.scale(pop, pop);
      drawText(g, '!!', -8, -10, PAL.danger, 22, true);
      g.restore();
    }

    // HUD
    this.drawHud(g);

    // 闪烁者接近警告
    let near = false;
    for (const e of this.entities) if (e.type === 'flickerer' && dist(e.x, e.y, this.px, this.py) < TILE * 2.2) near = true;
    if (near && Math.floor(this.time * 3) % 2 === 0) {
      g.globalAlpha = 0.15;
      g.fillStyle = PAL.danger;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    // 对话与选择
    this.dialog.draw(g);
    this.choice.draw(g);

    // 淡入淡出
    if (this.fade) {
      const p = clamp(this.fade.t / this.fade.dur, 0, 1);
      const a = this.fade.out ? p : 1 - p;
      g.fillStyle = `rgba(2,3,4,${a})`;
      g.fillRect(0, 0, W, H);
    }
    if (this.flash) {
      const a = 1 - clamp(this.flash.t / this.flash.dur, 0, 1);
      g.fillStyle = this.flash.color;
      g.globalAlpha = a;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    // CRT 滤镜
    drawCRT(g, this.time);
  }

  private drawHud(g: CanvasRenderingContext2D) {
    const y = H - 32;
    const panelW = G.flags.suited ? 330 : 250;
    drawPanel(g, 10, y, panelW, 24, { alpha: 0.6, border: '#232a33', accent: 'none' });
    const bar = (bx: number, by: number, w: number, v: number, max: number, color: string) => {
      g.fillStyle = '#20262c';
      g.fillRect(bx, by, w, 5);
      g.fillStyle = color;
      g.fillRect(bx, by, w * clamp(v / max, 0, 1), 5);
      // 端点亮点
      const fw = w * clamp(v / max, 0, 1);
      if (fw > 1) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(bx + fw - 1, by, 1, 5); }
    };
    let x = 20;
    drawText(g, 'HP', x, y + 6, PAL.hp, 10, true);
    bar(x + 18, y + 7, 56, G.hp, G.maxhp, PAL.hp);
    if (G.hp <= G.maxhp * 0.3 && Math.floor(this.time * 3) % 2 === 0) {
      drawText(g, '!', x + 18 + 60, y + 5, PAL.danger, 11, true);
    }
    x += 86;
    if (G.flags.suited) {
      drawText(g, '能', x, y + 6, PAL.energy, 10, true);
      bar(x + 14, y + 7, 50, G.energy, 100, PAL.energy);
      if (this.filterLock) {
        drawText(g, '锁定', x + 14 + 54, y + 5, PAL.danger, 9, true);
      } else if (G.energy < 15) {
        drawText(g, '低', x + 14 + 54, y + 5, PAL.warn, 9, true);
      }
      x += 80;
    }
    drawText(g, '神', x, y + 6, PAL.sanity, 10, true);
    bar(x + 14, y + 7, 50, G.sanity, 100, PAL.sanity);
    if (G.sanity < 35) {
      drawText(g, '·幻', x + 14 + 54, y + 5, PAL.sanity, 9, true);
    }
    // 档案计数（右侧）
    const anyNew = G.docs.some((d) => G.flags['newdoc_' + d]);
    const docTxt = `◈ 档案 ${G.docs.length}/${DOC_COUNT}`;
    drawPanel(g, W - 132, y, 122, 24, { alpha: 0.6, border: '#232a33', accent: 'none' });
    drawText(g, docTxt, W - 122, y + 6, anyNew ? PAL.yellow : PAL.cyan, 11, true);
    // 剧情模式角标（与战斗画面一致，便于确认当前处于自动演出）
    if (isStory()) {
      const sy = y - 28;
      drawPanel(g, W - 132, sy, 122, 24, { alpha: 0.55, border: 'rgba(88,214,200,0.45)', accent: 'none' });
      const pulse = 0.75 + Math.sin(this.time * 3) * 0.25;
      g.globalAlpha = pulse;
      drawText(g, '▶', W - 124, sy + 6, PAL.cyan, 11, true);
      g.globalAlpha = 1;
      drawText(g, '剧情 · 自动演出', W - 108, sy + 6, PAL.cyan, 11, true);
    }
    // 开发者倍速角标（金色，倍速≠1时显示）
    if (gameSpeed() !== 1) {
      const sy = isStory() ? y - 56 : y - 28;
      drawPanel(g, W - 132, sy, 122, 24, { alpha: 0.55, border: 'rgba(216,164,58,0.5)', accent: 'none' });
      const pulse = 0.75 + Math.sin(this.time * 4) * 0.25;
      g.globalAlpha = pulse;
      drawText(g, '≫', W - 124, sy + 6, PAL.suit, 11, true);
      g.globalAlpha = 1;
      drawText(g, `游戏倍速 ×${gameSpeed()}`, W - 106, sy + 6, PAL.suit, 11, true);
    }
    // 开发者无敌角标（金色描边心形提示）
    if (G.flags.devInvincible) {
      drawSprite(g, 'heart', 20, y - 4);
      drawText(g, '∞', 30, y - 26, PAL.yellow, 10, true);
    }
  }
}

/* 档案标题查询（延迟导入避免循环） */
import { DOCS } from './story';
function docTitle(id: string): string {
  return DOCS[id]?.title || id;
}
