/* ============================================================
 * SCP-5000：绝对排斥 —— 战斗场景（传说之下式）
 * 阶段：选单(战斗/行动/物品/仁慈) → 攻击条/行动/物品 → 敌方回合弹幕
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, CFG, PAL, W, H, drawText, wrapText,
  clamp, sfxDeny, sfxMenu, Particles, Rings, rng, changeSanity, drawPanel, drawCRT, drawRule,
  curDiff, isStory, playerName, changeHp,
} from './core';
import { SPR, drawSprite } from './sprites';
import { sfx, playMusic, stopMusic } from './audio';
import {
  ENEMIES, Bullet, BF, BFBox, Pattern, BattleEnemy, pickFlavor,
  SoulMode, SOUL_INFO,
} from './enemies';
import { ITEMS, applyItem, BattleOpts } from './story';

export type BattleResult = 'kill' | 'spare' | 'flee' | 'survive';

export interface BattleConfig {
  enemies: string[];
  opts?: BattleOpts;
  onEnd: (r: BattleResult) => void;
  onDeath: () => void;
  ctrl: EngineCtrl;
}

/* 打字机 */
class Typer {
  full = '';
  shown = 0;
  t = 0;
  done = true;
  set(text: string) { this.full = text; this.shown = 0; this.t = 0; this.done = !text; }
  update(dt: number) {
    if (this.done) return;
    this.t += dt * 46 * CFG.textSpeed;
    while (this.t >= 1 && this.shown < this.full.length) { this.t -= 1; this.shown++; if (this.shown % 3 === 0) sfx('blip'); }
    if (this.shown >= this.full.length) this.done = true;
  }
  skip() { this.shown = this.full.length; this.done = true; }
  get text() { return this.full.slice(0, this.shown); }
}

export class BattleScene implements Scene {
  enemies: BattleEnemy[] = [];
  phase = 'intro';
  pt = 0;                 // 阶段计时
  btnSel = 0;             // 0战斗 1行动 2物品 3仁慈
  listSel = 0;
  target = 0;
  box: BFBox = { x: W / 2 - 140, y: 300 - 75, w: 280, h: 150, tw: 280, th: 150 };
  soul = { x: W / 2, y: 300 };
  soulInv = 0;
  dashT = 0; dashDx = 0; dashDy = 0; dashCd = 0;
  bullets: Bullet[] = [];
  pattern: Pattern | null = null;
  patternEnemy: BattleEnemy | null = null;
  bf: BF;
  typer = new Typer();
  flavor = new Typer();
  particles = new Particles();
  dmgNums: { x: number; y: number; v: number; t: number; miss?: boolean; crit?: boolean }[] = [];
  turn = 0;
  result: BattleResult | null = null;
  bubble: { text: string; t: number } | null = null;
  shake = 0;
  lowHpT = 0;
  anyKilled = false;
  curAttack = 0;          // 攻击条位置
  attackHit = false;
  sanityEchoT = 0;
  /* --- 特效/机制增强 --- */
  hitstop = 0;                       // 命中停顿
  rings = new Rings();               // 圆环特效
  slash: { x: number; y: number; t: number; crit: boolean }[] = [];
  fleeTries = 0;                     // 逃跑递增概率
  lvSeen = 1;                        // 意志等级成长
  lvBanner: { t: number; lv: number } | null = null;
  tAll = 0;
  /* --- 彩色 SOUL 协议系统 --- */
  soulMode: SoulMode = 'red';        // 当前协议（只有敌人能切换）
  nextMode: SoulMode = 'red';        // 意图预告的协议
  modeBannerT = 0;                   // 协议注入横幅计时
  modeFlashT = 0;                    // 换色闪烁
  pulses: { x: number; y: number; t: number }[] = [];   // 黄·排斥脉冲
  pulseCd = 0;
  soulVy = 0;                        // 蓝·重力速度
  soulGrounded = true;               // 蓝·贴地
  shieldDir = 0;                     // 绿·盾面方向（0上 1右 2下 3左）
  shieldFlash = 0;                   // 绿·格挡闪光
  railIdx = 1;                       // 紫·当前轨道（0/1/2）
  soulMoved = false;                 // 青·本帧是否移动
  storyAutoT = 0;                    // 剧情模式：自动操作计时
  storySaved = false;                // 剧情模式：保命一次
  storyPhaseCd = 0;                  // 剧情模式：擦弹相位冷却（完美躲避保底）
  actCursor = 0;                     // 剧情模式：ACT 轮换游标
  /* --- AI 意图（选招优化） --- */
  nextPattern: Pattern | null = null;
  nextPatternEnemy: BattleEnemy | null = null;
  lastPattern: Pattern | null = null;
  soulHist: { x: number; y: number }[] = [];   // 灵魂位置采样（针对性选招）

  constructor(public cfg: BattleConfig) {
    const opts = cfg.opts || {};
    for (const id of cfg.enemies) {
      const def = ENEMIES[id];
      if (!def) continue;
      this.enemies.push({
        id, def, hp: def.hp, maxhp: def.hp, dispHp: def.hp, pacified: 0, turn: 0, mood: 0,
        flash: 0, shake: 0, dead: false, deadT: 0, spared: false, hpbarT: 0,
      });
    }
    this.lvSeen = 1 + Math.floor(G.spares / 3);
    this.bf = {
      box: this.box, soul: this.soul, t: 0, dt: 0, state: {},
      spawn: (b) => this.spawnBullet(b),
      staticFx: 0, flash: 0, rage: false,
    };
    if (opts.music) playMusic(opts.music);
    else playMusic('battle');
    this.typer.set(opts.introText || this.enemies.map((e) => e.def.name).join(' 和 ') + ' 出现了！');
    this.flavor.set(pickFlavor(this.enemies[0]?.def.flavor || ['……']));
    this.pickNextIntent();
  }

  /* ---------------- 生命周期 ---------------- */

  update(dt: number) {
    this.pt += dt;
    this.tAll += dt;
    // 命中停顿（全局冻结，营造打击感）
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    this.rings.update(dt);
    this.modeBannerT = Math.max(0, this.modeBannerT - dt);
    this.modeFlashT = Math.max(0, this.modeFlashT - dt);
    for (const s of this.slash) s.t += dt;
    this.slash = this.slash.filter((s) => s.t < 0.42);
    if (this.lvBanner) { this.lvBanner.t -= dt; if (this.lvBanner.t <= 0) this.lvBanner = null; }
    this.shake = Math.max(0, this.shake - dt);
    this.particles.update(dt);
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.shake = Math.max(0, e.shake - dt);
      e.hpbarT = Math.max(0, e.hpbarT - dt);
      if (e.dead) e.deadT += dt;
      // 血条缓动
      e.dispHp += (e.hp - e.dispHp) * Math.min(1, 10 * dt);
    }
    for (const d of this.dmgNums) d.t += dt;
    this.dmgNums = this.dmgNums.filter((d) => d.t < 1.1);
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    this.bf.staticFx = Math.max(0, this.bf.staticFx - dt * 0.8);
    this.bf.flash = Math.max(0, this.bf.flash - dt);

    switch (this.phase) {
      case 'intro': this.upIntro(dt); break;
      case 'menu': this.upMenu(dt); break;
      case 'target': this.upTarget(dt); break;
      case 'acts': this.upList(dt, 'acts'); break;
      case 'items': this.upList(dt, 'items'); break;
      case 'mercy': this.upList(dt, 'mercy'); break;
      case 'attackbar': this.upAttackBar(dt); break;
      case 'attackAnim': this.upAttackAnim(dt); break;
      case 'text': this.upText(dt); break;
      case 'enemyTurn': this.upEnemyTurn(dt); break;
      case 'result': this.upResult(dt); break;
      case 'dead': this.upDead(dt); break;
    }
    this.updateBoxTween(dt);
    // 低血量心跳
    if (G.hp > 0 && G.hp <= G.maxhp * 0.3) {
      this.lowHpT += dt;
      if (this.lowHpT > 1.2) { this.lowHpT = 0; sfx('lowhp'); }
    }
  }

  /* ---------------- 阶段逻辑 ---------------- */

  private upIntro(_dt: number) {
    this.typer.update(_dt);
    if (isStory() && this.typer.done) {
      this.storyAutoT += _dt;
      if (this.storyAutoT > 0.7) { this.storyAutoT = 0; this.toMenu(); }
      return;
    }
    if (Input.pressed('confirm')) {
      if (!this.typer.done) this.typer.skip();
      else this.toMenu();
    }
  }

  private toMenu() {
    this.phase = 'menu';
    this.btnSel = 0;
    this.storyAutoT = 0;
    this.flavor.set(pickFlavor(this.liveEnemies()[0]?.def.flavor || ['……']));
    this.box.tw = 280; this.box.th = 150;
    this.pickNextIntent();
  }

  /* ---------------- AI 选招（去僵化：权重+针对性+不重复+狂暴） ---------------- */

  /** 玩家行为画像：灵魂历史位置 → 贴边度（0居中 1贴边） */
  private playerEdgeBias(): number {
    if (this.soulHist.length < 6) return 0.5;
    let edge = 0;
    for (const s of this.soulHist) {
      const cx = this.box.x + this.box.w / 2;
      edge += Math.abs(s.x - cx) / (this.box.w / 2);
    }
    return clamp(edge / this.soulHist.length, 0, 1);
  }

  /** 预选下一招（意图展示在选单阶段） */
  private pickNextIntent() {
    const live = this.liveEnemies();
    if (live.length === 0) { this.nextPattern = null; this.nextPatternEnemy = null; return; }
    const e = live[Math.floor(rng() * live.length)];
    const pats = e.def.patterns.filter((p) => p !== this.lastPattern);
    const pool = pats.length ? pats : e.def.patterns;
    const edge = this.playerEdgeBias();
    const enraged = !e.def.noKill && e.hp < e.maxhp * 0.45;
    let total = 0;
    const weights = pool.map((p) => {
      let w = p.weight ?? 1;
      if (p.phase2 && enraged) w *= 2.2;
      if (p.anti === 'edge' && edge > 0.6) w *= 1.6;
      if (p.anti === 'center' && edge < 0.4) w *= 1.6;
      total += w;
      return w;
    });
    let roll = rng() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) { idx = i; break; }
    }
    this.nextPattern = pool[idx];
    this.nextPatternEnemy = e;
    this.nextMode = (pool[idx].soul || 'red');
  }

  private upMenu(dt: number) {
    this.flavor.update(dt);
    if (Input.pressed('left')) { this.btnSel = (this.btnSel + 3) % 4; sfxMenu(); }
    if (Input.pressed('right')) { this.btnSel = (this.btnSel + 1) % 4; sfxMenu(); }
    // 剧情模式：自动决策（仁慈路线为主）
    if (isStory()) {
      this.storyAutoT += dt;
      if (this.storyAutoT > 0.75) {
        this.storyAutoT = 0;
        this.storyDecide();
      }
      return;
    }
    if (Input.pressed('confirm')) {
      sfx('confirm');
      if (this.btnSel === 0) { // 战斗
        if (this.cfg.opts?.noKill || this.enemies.every((e) => e.def.noKill)) {
          this.typer.set('你的武器对它们没有意义——它们没有实体。');
          this.phase = 'text'; this.afterText = 'enemy';
          return;
        }
        if (this.liveEnemies().length > 1) { this.phase = 'target'; this.target = 0; this.mode = 'fight'; }
        else { this.target = this.liveEnemies()[0] ? this.enemies.indexOf(this.liveEnemies()[0]) : 0; this.startAttack(); }
      } else if (this.btnSel === 1) { // 行动
        this.mode = 'act';
        if (this.liveEnemies().length > 1) { this.phase = 'target'; this.target = 0; }
        else { this.phase = 'acts'; this.listSel = 0; }
      } else if (this.btnSel === 2) { // 物品
        if (G.items.length === 0) { sfxDeny(); return; }
        this.phase = 'items'; this.listSel = 0;
      } else { // 仁慈
        this.phase = 'mercy'; this.listSel = 0;
      }
    }
  }

  mode: 'fight' | 'act' = 'fight';
  afterText: 'enemy' | 'menu' = 'enemy';

  /** 剧情模式：自动决策（优先饶恕路线，低血用药品，不可饶恕时行动消耗回合） */
  private storyDecide() {
    const live = this.liveEnemies();
    if (live.length === 0) { this.checkAllDone(); return; }
    // 多敌人 → 自动选第一个
    this.target = this.enemies.indexOf(live[0]);
    const e = live[0];
    sfx('confirm');
    // 1. 低血量 → 物品
    if (G.hp < G.maxhp * 0.45 && G.items.length > 0) {
      const healIdx = G.items.findIndex((s) => ['food', 'ration', 'medkit'].includes(s.id));
      if (healIdx >= 0) {
        this.phase = 'items'; this.listSel = healIdx; this.storyAutoT = -99; // 立即确认
        this.confirmList('items');
        return;
      }
    }
    // 2. 黄名 → 仁慈饶恕
    if (e.pacified >= e.def.spareAt && e.def.spareAt < 999) {
      this.spareEnemy(e);
      return;
    }
    // 3. 行动（轮换）
    this.mode = 'act';
    const acts = e.def.acts;
    this.listSel = this.actCursor % acts.length;
    this.actCursor++;
    this.confirmList('acts');
  }

  /** 确认列表项（剧情模式自动按 Z） */
  private confirmList(which: 'acts' | 'items' | 'mercy') {
    // 复用 upList 的确认逻辑：直接调用同一段
    this.listConfirm(which);
  }

  private upTarget(dt: number) {
    void dt;
    const live = this.liveEnemies();
    if (Input.pressed('left') || Input.pressed('up')) {
      do { this.target = (this.target + this.enemies.length - 1) % this.enemies.length; }
      while (this.enemies[this.target].dead || this.enemies[this.target].spared);
      sfxMenu();
    }
    if (Input.pressed('right') || Input.pressed('down')) {
      do { this.target = (this.target + 1) % this.enemies.length; }
      while (this.enemies[this.target].dead || this.enemies[this.target].spared);
      sfxMenu();
    }
    if (Input.pressed('cancel')) { this.phase = 'menu'; return; }
    if (Input.pressed('confirm')) {
      sfx('confirm');
      if (this.mode === 'fight') this.startAttack();
      else { this.phase = 'acts'; this.listSel = 0; }
    }
    void live;
  }

  private upList(dt: number, which: 'acts' | 'items' | 'mercy') {
    void dt;
    const len = this.listLen(which);
    if (Input.pressed('up')) { this.listSel = (this.listSel + len - 1) % len; sfxMenu(); }
    if (Input.pressed('down')) { this.listSel = (this.listSel + 1) % len; sfxMenu(); }
    if (Input.pressed('cancel')) { this.phase = 'menu'; return; }
    if (Input.pressed('confirm')) {
      sfx('confirm');
      this.listConfirm(which);
    }
  }

  /** 列表确认（选单手动确认与剧情模式自动确认共用） */
  private listConfirm(which: 'acts' | 'items' | 'mercy') {
    if (which === 'acts') {
      const e = this.enemies[this.target] || this.liveEnemies()[0];
      if (!e) return;
      const act = e.def.acts[this.listSel];
      if (!act) return;
      const res = act.run(e);
      // 简单模式：驯服更快
      const d = curDiff();
      if (d.pacBonus > 0 && e.pacified > 0 && e.pacified < e.def.spareAt) {
        e.pacified = Math.min(e.def.spareAt, e.pacified + d.pacBonus);
      }
      let text = res || '……';
      if (e.pacified >= e.def.spareAt && e.def.spareAt < 999) {
        text += '——它的名字变成了黄色。可以选择「仁慈 → 饶恕」。';
      }
      // 行动削弱（普纽玛之影）：情绪累积会钝化弹幕锋芒
      if (e.mood > 0 && e.def.id === 'shadow') {
        const weak = Math.min(3, Math.floor(e.mood / 3));
        if (weak > 0) text += `（影子的低语钝了——弹幕伤害-${weak}。）`;
      }
      this.typer.set(text);
      this.phase = 'text'; this.afterText = 'enemy';
    } else if (which === 'items') {
      const slot = G.items[this.listSel];
      if (!slot) { sfxDeny(); return; }
      const msg = applyItem(slot.id);
      slot.n--;
      if (slot.n <= 0) G.items.splice(G.items.indexOf(slot), 1);
      sfx('heal');
      this.typer.set(msg || '你用掉了它。');
      this.phase = 'text'; this.afterText = 'enemy';
    } else {
      // 仁慈
      if (this.listSel === 0) {
        const e = this.liveEnemies()[0];
        if (!e) return;
        if (e.pacified >= e.def.spareAt) {
          this.spareEnemy(e);
        } else {
          this.typer.set(`${e.def.name} 还不想被饶恕。`);
          this.phase = 'text'; this.afterText = 'enemy';
        }
      } else {
        this.tryFlee();
      }
    }
  }

  private listLen(which: 'acts' | 'items' | 'mercy') {
    if (which === 'acts') return (this.enemies[this.target] || this.liveEnemies()[0])?.def.acts.length || 1;
    if (which === 'items') return Math.max(1, G.items.length);
    return this.cfg.opts?.canFlee === false ? 1 : 2;
  }

  private tryFlee() {
    if (this.cfg.opts?.canFlee === false) {
      this.typer.set('逃不掉。这一次不行。');
      this.phase = 'text'; this.afterText = 'enemy';
      return;
    }
    // 每次尝试逃跑成功率递增，避免卡死循环
    const chance = Math.min(0.85, 0.5 + this.fleeTries * 0.15);
    if (rng() < chance) {
      sfx('flee');
      this.result = 'flee';
      this.typer.set('你从战斗中脱身了。没有人追上来。');
      this.phase = 'result';
    } else {
      this.fleeTries++;
      this.typer.set('你没能逃开。（再试一次的话……）');
      this.phase = 'text'; this.afterText = 'enemy';
    }
  }

  /* ---------------- 攻击条 ---------------- */

  private startAttack() {
    this.phase = 'attackbar';
    this.curAttack = 0;
    this.attackHit = false;
    this.box.tw = 300; this.box.th = 140;
  }

  private upAttackBar(dt: number) {
    const speed = curDiff().barSpeed;
    this.curAttack += speed * dt;
    // 剧情模式：自动停在中心
    const center = this.box.w / 2;
    const autoPress = isStory() && Math.abs(this.curAttack - center) < 9;
    if ((Input.pressed('confirm') || autoPress) && !this.attackHit) {
      this.attackHit = true;
      sfx('slash');
      const acc = clamp(1 - Math.abs(this.curAttack - center) / (this.box.w / 2), 0, 1);
      const crit = acc > 0.94;
      const e = this.enemies[this.target];
      const raw = Math.round(G.atk * (0.45 + 0.75 * acc) * curDiff().atkMul) + (crit ? 3 : 0);
      const dmg = Math.max(1, raw - (e?.def.def || 0));
      if (e && !e.dead && !e.spared) {
        e.hp = Math.max(0, e.hp - dmg);
        e.flash = 0.5; e.shake = 0.4; e.hpbarT = 1.2;
        const ex = this.enemyX(this.enemies.indexOf(e));
        const ey = this.enemyY(e);
        this.dmgNums.push({ x: ex, y: ey - 60, v: dmg, t: 0, crit });
        this.shake = crit ? 0.4 : 0.25;
        this.hitstop = crit ? 0.09 : 0.055;
        this.slash.push({ x: ex, y: ey - 46, t: 0, crit });
        this.particles.spawn(ex, ey - 46, crit ? 16 : 8, crit ? PAL.yellow : '#e8e6dd', 120, 2, 0.5);
        if (crit) sfx('crit');
        sfx('hit');
        if (e.hp <= 0) this.killEnemy(e);
      }
      this.phase = 'attackAnim'; this.pt = 0;
      return;
    }
    if (this.curAttack > this.box.w + 20) {
      // 挥空
      this.typer.set('挥空了。');
      this.phase = 'text'; this.afterText = 'enemy';
    }
  }

  private upAttackAnim(_dt: number) {
    if (this.pt > 0.9) {
      if (this.checkAllDone()) return;
      this.startEnemyTurn();
    }
  }

  /* ---------------- 敌方回合 ---------------- */

  /** 协议注入：只有敌人能切换主角的认知核心模式 */
  private applySoulMode(mode: SoulMode) {
    if (this.soulMode === mode) return;
    this.soulMode = mode;
    this.modeBannerT = 2.2;
    this.modeFlashT = 0.5;
    sfx(mode === 'red' ? 'filterOn' : 'warn');
    // 协议切换后的初始状态
    if (mode === 'blue') {
      this.soulVy = 0;
      this.soulGrounded = true;
      this.soul.y = this.box.y + this.box.h - 10;
    }
    if (mode === 'green') {
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h / 2;
    }
    if (mode === 'purple') {
      this.railIdx = 1;
      this.snapRail();
    }
    this.particles.spawn(this.soul.x, this.soul.y, 18, SOUL_INFO[mode].color, 90, 2, 0.6);
    this.rings.spawn(this.soul.x, this.soul.y, SOUL_INFO[mode].color, 52, 0.6);
  }

  private railY(i: number): number {
    return this.box.y + this.box.h * (0.22 + i * 0.28);
  }
  private snapRail() {
    this.soul.y = this.railY(this.railIdx);
  }

  private startEnemyTurn() {
    this.phase = 'enemyTurn';
    this.pt = 0;
    this.turn++;
    const live = this.liveEnemies();
    if (live.length === 0) { this.finishBattle(); return; }
    // 存活判定战（细长人影/终影/收容物）
    const st = this.cfg.opts?.surviveTurns;
    if (st && this.turn > st) {
      this.result = 'survive';
      this.finishBattle();
      return;
    }
    // 使用预选招（意图已展示）；偶尔临场变招（更像活物）
    let e = this.nextPatternEnemy && !this.nextPatternEnemy.dead && !this.nextPatternEnemy.spared
      ? this.nextPatternEnemy : live[Math.floor(rng() * live.length)];
    let p = this.nextPattern && e.def.patterns.includes(this.nextPattern)
      ? this.nextPattern : e.def.patterns[Math.floor(rng() * e.def.patterns.length)];
    if (rng() < 0.22 && e.def.patterns.length > 1) {
      const alt = e.def.patterns[Math.floor(rng() * e.def.patterns.length)];
      if (alt !== p) { p = alt; }
    }
    this.lastPattern = p;
    this.patternEnemy = e;
    this.pattern = p;
    this.bf.state = {};
    this.bf.t = 0;
    this.bf.staticFx = 0;
    this.bf.rage = !e.def.noKill && e.hp < e.maxhp * 0.45;
    // ★ 协议注入（敌人切换主角 SOUL 颜色）
    this.applySoulMode(p.soul || 'red');
    // 泡泡对白
    this.bubble = { text: pickFlavor(e.def.talk), t: 1.35 };
    // 弹幕箱尺寸
    this.box.tw = p.boxW || 280;
    this.box.th = p.boxH || 150;
    // 灵魂置于箱中（各协议初始位）
    if (this.soulMode === 'blue') {
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h - 10;
      this.soulVy = 0;
    } else if (this.soulMode === 'green') {
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h / 2;
    } else if (this.soulMode === 'purple') {
      this.railIdx = 1;
      this.soul.x = this.box.x + this.box.w / 2;
      this.snapRail();
    } else {
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h / 2;
    }
    this.soulInv = 0.4;
    this.soulHist = [];
    this.pulses = [];
    if (p.init) p.init(this.bf);
  }

  private upEnemyTurn(dt: number) {
    // 泡泡阶段
    if (this.bubble) return;
    if (!this.pattern) { this.toMenu(); return; }

    this.bf.dt = dt;
    this.bf.t += dt;
    this.pattern.update(this.bf);

    // 灵魂移动
    this.updateSoul(dt);

    // 黄·排斥脉冲
    if (this.soulMode === 'yellow') this.updatePulses(dt);
    else this.pulses = [];

    // 低精神：回响弹
    if (G.sanity < 22) {
      this.sanityEchoT += dt;
      if (this.sanityEchoT > 2.8) {
        this.sanityEchoT = 0;
        const from = { x: this.box.x + (rng() < 0.5 ? -6 : this.box.w + 6), y: this.box.y + rng() * this.box.h };
        const a = Math.atan2(this.soul.y - from.y, this.soul.x - from.x);
        this.spawnBullet({ x: from.x, y: from.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, r: 5, dmg: 1, color: '#e8e6dd', type: 'circle' });
      }
    }

    // 弹幕更新
    this.updateBullets(dt);

    // 结束
    if (this.bf.t >= this.pattern.dur) {
      this.bullets = [];
      this.pattern = null;
      const st = this.cfg.opts?.surviveTurns;
      if (st && this.turn >= st) {
        this.result = 'survive';
        this.finishBattle();
        return;
      }
      this.toMenu();
    }
  }

  private updateSoul(dt: number) {
    this.soulInv = Math.max(0, this.soulInv - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.pulseCd = Math.max(0, this.pulseCd - dt);
    this.shieldFlash = Math.max(0, this.shieldFlash - dt);
    const prevX = this.soul.x, prevY = this.soul.y;

    if (isStory() && this.phase === 'enemyTurn') {
      this.storyDodge(dt);
    } else if (this.soulMode === 'green') {
      /* 绿·偏导协议：灵魂固定箱心，方向键转向盾面 */
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h / 2;
      if (Input.pressed('up')) { this.shieldDir = 0; sfx('menu'); }
      else if (Input.pressed('right')) { this.shieldDir = 1; sfx('menu'); }
      else if (Input.pressed('down')) { this.shieldDir = 2; sfx('menu'); }
      else if (Input.pressed('left')) { this.shieldDir = 3; sfx('menu'); }
    } else if (this.soulMode === 'blue') {
      /* 蓝·锚定协议：重力 + 跳跃 */
      let dx = 0;
      if (Input.held.has('left')) dx -= 1;
      if (Input.held.has('right')) dx += 1;
      this.soul.x += dx * 150 * dt;
      if (Input.pressed('confirm') && this.soulGrounded) {
        this.soulVy = -335;
        this.soulGrounded = false;
        sfx('dash');
        this.particles.spawn(this.soul.x, this.soul.y + 6, 6, SOUL_INFO.blue.color, 50, 2, 0.3);
      }
      if (!this.soulGrounded || this.soul.y < this.box.y + this.box.h - 10) {
        this.soulVy += 920 * dt;
        this.soul.y += this.soulVy * dt;
        if (this.soul.y >= this.box.y + this.box.h - 10) {
          this.soul.y = this.box.y + this.box.h - 10;
          if (this.soulVy > 0) {
            if (!this.soulGrounded) this.particles.spawn(this.soul.x, this.soul.y + 5, 4, '#9fe5ff', 36, 2, 0.25);
            this.soulGrounded = true;
          }
          this.soulVy = 0;
        }
      }
    } else if (this.soulMode === 'purple') {
      /* 紫·轨道协议：↑↓切轨道，←→沿轨移动 */
      if (Input.pressed('up') && this.railIdx > 0) {
        this.railIdx--; this.snapRail(); sfx('menu');
        this.particles.spawn(this.soul.x, this.soul.y, 5, SOUL_INFO.purple.color, 40, 2, 0.3);
      }
      if (Input.pressed('down') && this.railIdx < 2) {
        this.railIdx++; this.snapRail(); sfx('menu');
        this.particles.spawn(this.soul.x, this.soul.y, 5, SOUL_INFO.purple.color, 40, 2, 0.3);
      }
      let dx = 0;
      if (Input.held.has('left')) dx -= 1;
      if (Input.held.has('right')) dx += 1;
      this.soul.x += dx * 150 * dt;
    } else {
      /* 红 / 黄 / 青：全向自由移动 */
      if (this.dashT > 0) {
        this.dashT -= dt;
        this.soul.x += this.dashDx * dt;
        this.soul.y += this.dashDy * dt;
      } else {
        let dx = 0, dy = 0;
        if (Input.held.has('left')) dx -= 1;
        if (Input.held.has('right')) dx += 1;
        if (Input.held.has('up')) dy -= 1;
        if (Input.held.has('down')) dy += 1;
        if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
        const spd = 150;
        this.soul.x += dx * spd * dt;
        this.soul.y += dy * spd * dt;
        // 冲刺（仅基准协议）
        if (this.soulMode === 'red' && Input.pressed('filter') && this.dashCd <= 0 && G.energy >= 6 * curDiff().rateMul) {
          G.energy -= 6;
          this.dashCd = 1.1;
          this.dashT = 0.16;
          this.soulInv = Math.max(this.soulInv, 0.32);
          let ddx = dx, ddy = dy;
          if (!ddx && !ddy) { ddy = -1; }
          this.dashDx = ddx * 560; this.dashDy = ddy * 560;
          sfx('dash');
          this.particles.spawn(this.soul.x, this.soul.y, 6, PAL.soulDash, 40, 2, 0.3);
        } else if (this.soulMode === 'red' && Input.pressed('filter') && G.energy < 6) {
          sfxDeny();
        }
      }
      // 黄·脉冲协议：Z 发射排斥脉冲
      if (this.soulMode === 'yellow' && Input.pressed('confirm') && this.pulseCd <= 0) {
        this.firePulse(this.soul.x, this.soul.y);
      }
    }

    // 箱内约束
    // 青·惯性：仅统计输入/躲避导致的移动（在 clamp 之前算，避免弹幕箱收缩被误判为移动）
    this.soulMoved = Math.hypot(this.soul.x - prevX, this.soul.y - prevY) > 0.4;
    this.soul.x = clamp(this.soul.x, this.box.x + 8, this.box.x + this.box.w - 8);
    this.soul.y = clamp(this.soul.y, this.box.y + 8, this.box.y + this.box.h - 8);

    // 采样（AI 针对性选招）
    if (this.soulHist.length < 24 && Math.floor(this.bf.t * 6) !== Math.floor((this.bf.t - dt) * 6)) {
      this.soulHist.push({ x: this.soul.x, y: this.soul.y });
    }
  }

  /* ---------------- 黄·排斥脉冲 ---------------- */

  private firePulse(x: number, y: number) {
    this.pulseCd = 0.24;
    this.pulses.push({ x, y, t: 0 });
    sfx('slash');
    this.particles.spawn(x, y, 3, SOUL_INFO.yellow.color, 40, 2, 0.25);
  }

  private updatePulses(dt: number) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.t += dt;
      p.y -= 430 * dt;
      // 击毁可击毁弹幕
      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const b = this.bullets[j];
        if (!b.shootable || b.t < (b.warn || 0)) continue;
        if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 10) {
          b.hpB = (b.hpB ?? 1) - 1;
          this.particles.spawn(b.x, b.y, 8, SOUL_INFO.yellow.color, 90, 2, 0.4);
          sfx('hit');
          if (b.hpB <= 0) {
            this.rings.spawn(b.x, b.y, SOUL_INFO.yellow.color, 26, 0.35);
            this.bullets.splice(j, 1);
          }
          this.pulses.splice(i, 1);
          break;
        }
      }
      if (!this.pulses[i]) continue;
      // 命中敌人：轻微伤害（脉冲本身就是武器）
      const e = this.patternEnemy;
      if (e && !e.dead && !e.spared) {
        const ex = this.enemyX(this.enemies.indexOf(e));
        const ey = this.enemyY(e) - 40;
        if (Math.abs(p.x - ex) < 40 && Math.abs(p.y - ey) < 44) {
          if (!e.def.noKill) {
            const dmg = Math.max(1, Math.round(2 * curDiff().atkMul));
            e.hp = Math.max(0, e.hp - dmg);
            e.flash = 0.3; e.hpbarT = 1.2;
            this.dmgNums.push({ x: ex, y: ey - 26, v: dmg, t: 0 });
            sfx('hit');
            if (e.hp <= 0) this.killEnemy(e);
          }
          this.particles.spawn(p.x, p.y, 6, SOUL_INFO.yellow.color, 70, 2, 0.3);
          this.pulses.splice(i, 1);
        }
      }
      if (this.pulses[i] && (p.y < this.box.y - 20 || p.t > 2)) this.pulses.splice(i, 1);
    }
  }

  /* ---------------- 剧情模式：自动躲避 AI ---------------- */

  private storyDodge(dt: number) {
    const spd = 150;
    this.storyPhaseCd = Math.max(0, this.storyPhaseCd - dt);

    /* ★ 擦弹相位保底：任何模式下，若有弹即将命中 → 极限相位闪避（无伤，视觉=穿弹） */
    if (this.soulInv <= 0 && this.storyPhaseCd <= 0) {
      for (const b of this.bullets) {
        if (b.t < (b.warn || 0)) continue;
        const dx = this.soul.x - b.x, dy = this.soul.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < b.r + 14 && d > 0.01) {
          // 只有正在接近（或已经贴脸）的弹才需要相位
          const closing = (b.vx * -dx + b.vy * -dy) / d;
          if (closing > 0 || d < b.r + 8) {
            this.soulInv = Math.max(this.soulInv, 0.3);
            this.storyPhaseCd = 0.42;
            this.particles.spawn(this.soul.x, this.soul.y, 12, '#ffffff', 95, 2, 0.45);
            this.rings.spawn(this.soul.x, this.soul.y, PAL.soulDash, 26, 0.3);
            sfx('dash');
            break;
          }
        }
      }
    }

    if (this.soulMode === 'cyan') {
      // 青：有青弹靠近就不动
      let danger = false;
      for (const b of this.bullets) {
        if (b.stasis && Math.hypot(b.x - this.soul.x, b.y - this.soul.y) < 46) { danger = true; break; }
      }
      if (!danger) {
        let ax = 0, ay = 0;
        for (const b of this.bullets) {
          if (b.stasis) continue;
          const d = Math.hypot(b.x - this.soul.x, b.y - this.soul.y);
          if (d < 110 && d > 0.1) {
            ax += (this.soul.x - b.x) / d * (1 - d / 110);
            ay += (this.soul.y - b.y) / d * (1 - d / 110);
          }
        }
        const m = Math.hypot(ax, ay);
        if (m > 0.05) { this.soul.x += (ax / m) * spd * dt; this.soul.y += (ay / m) * spd * dt; }
      }
      return;
    }
    if (this.soulMode === 'green') {
      // 绿：自动面向最近的来袭弹
      this.soul.x = this.box.x + this.box.w / 2;
      this.soul.y = this.box.y + this.box.h / 2;
      let best: Bullet | null = null, bd = 1e9;
      for (const b of this.bullets) {
        const d = Math.hypot(b.x - this.soul.x, b.y - this.soul.y);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) {
        const dx = best.x - this.soul.x, dy = best.y - this.soul.y;
        this.shieldDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      }
      return;
    }
    if (this.soulMode === 'blue') {
      // 蓝：贴地攻击预判到达时刻起跳；滞空威胁贴地不动；普通威胁水平避让
      let jump = false, ax = 0;
      for (const b of this.bullets) {
        const d = Math.hypot(b.x - this.soul.x, b.y - this.soul.y);
        if (b.floor && d < 130) {
          const toward = Math.sign(b.vx) === Math.sign(this.soul.x - b.x);
          // 预测到达时刻：提前 0.42s 起跳（跳到一半时弹恰好到达脚下的空档）
          const tt = Math.abs(b.vx) > 1 ? Math.abs(b.x - this.soul.x) / Math.abs(b.vx) : 99;
          if (toward && tt < 0.42 && Math.abs(b.y - this.soul.y) < 34) jump = true;
          if (toward && tt < 0.85) ax += Math.sign(this.soul.x - b.x) * 0.6;
        } else if (b.airOnly && this.soulGrounded) {
          // 滞空威胁：贴地即安全
        } else if (d < 100) {
          ax += (this.soul.x - b.x) / Math.max(20, d);
        }
      }
      if (jump && this.soulGrounded) {
        this.soulVy = -335;
        this.soulGrounded = false;
        sfx('dash');
      }
      if (!this.soulGrounded || this.soul.y < this.box.y + this.box.h - 10) {
        this.soulVy += 920 * dt;
        this.soul.y += this.soulVy * dt;
        if (this.soul.y >= this.box.y + this.box.h - 10) {
          this.soul.y = this.box.y + this.box.h - 10;
          this.soulGrounded = true;
          this.soulVy = 0;
        }
      }
      this.soul.x += clamp(ax, -1, 1) * spd * dt;
      return;
    }
    if (this.soulMode === 'purple') {
      // 紫：评估三条轨道安全性，切到最安全的；同轨内避让
      let safest = this.railIdx, bestScore = -1e9;
      for (let r = 0; r < 3; r++) {
        const ry = this.railY(r);
        let score = 0;
        for (const b of this.bullets) {
          const d = Math.hypot(b.x - this.soul.x, b.y - ry);
          if (d < 90) score -= (90 - d) / 90 * 3;
        }
        score += (r === this.railIdx ? 0.8 : 0);
        if (score > bestScore) { bestScore = score; safest = r; }
      }
      if (safest !== this.railIdx) { this.railIdx = safest; this.snapRail(); }
      let ax = 0;
      for (const b of this.bullets) {
        const d = Math.hypot(b.x - this.soul.x, b.y - this.soul.y);
        if (d < 90) ax += Math.sign(this.soul.x - b.x);
      }
      this.soul.x += clamp(ax, -1, 1) * spd * dt;
      return;
    }
    // 红 / 黄：弹道预测 + 采样全局安全点（比斥力向量更抗死角/夹击）
    const bx0 = this.box.x + 14, by0 = this.box.y + 14;
    const bw = this.box.w - 28, bh = this.box.h - 28;
    const SX = 18, SY = 18;
    let bestScore = -Infinity, safeX = this.soul.x, safeY = this.soul.y;
    for (let cx = bx0; cx <= bx0 + bw + 1; cx += SX) {
      for (let cy = by0; cy <= by0 + bh + 1; cy += SY) {
        let danger = 0;
        for (const b of this.bullets) {
          if (b.t < (b.warn || 0)) continue;      // 预告中的弹暂不计
          // 多时距弹道预测：越近的时刻权重越高
          for (const tau of [0.12, 0.28, 0.5]) {
            const px = b.x + b.vx * tau, py = b.y + b.vy * tau;
            if (px < bx0 - 26 || px > bx0 + bw + 26 || py < by0 - 26 || py > by0 + bh + 26) continue;
            const dd = Math.hypot(px - cx, py - cy) - (b.r + 8);
            if (dd < 42) danger += ((42 - Math.max(dd, 0)) / 42) * (1 / (tau * 1.6 + 0.4));
          }
        }
        // 偏好近处安全点（减少无谓跑动，走位更像人）
        const dist = Math.hypot(cx - this.soul.x, cy - this.soul.y);
        const score = -danger * 4 - dist * 0.022 - (dist > 70 ? (dist - 70) * 0.025 : 0);
        if (score > bestScore) { bestScore = score; safeX = cx; safeY = cy; }
      }
    }
    const sdx = safeX - this.soul.x, sdy = safeY - this.soul.y;
    const sdl = Math.hypot(sdx, sdy);
    if (sdl > 1.5) {
      // 平滑趋向安全点（远快近慢，防过冲抖动）
      const sp = Math.min(spd, 46 + sdl * 3.4);
      this.soul.x += (sdx / sdl) * sp * dt;
      this.soul.y += (sdy / sdl) * sp * dt;
    }
    // 黄：自动发射脉冲
    if (this.soulMode === 'yellow' && this.pulseCd <= 0) {
      let hasTarget = false;
      for (const b of this.bullets) {
        if (b.shootable && b.x > this.box.x && b.x < this.box.x + this.box.w && b.y < this.soul.y) { hasTarget = true; break; }
      }
      if (hasTarget) this.firePulse(this.soul.x, this.soul.y);
    }
  }

  /* ---------------- 弹幕 ---------------- */

  private spawnBullet(b: Partial<Bullet>): Bullet {
    const spdMul = curDiff().spdMul;
    const bu: Bullet = {
      x: 0, y: 0, vx: 0, vy: 0, r: 5, dmg: 3, color: '#fff',
      type: 'circle', t: 0, active: true, warn: 0, ...b,
    };
    // 难度：弹幕速度全局缩放（重弹/触手等低速攻击也同步缩放）
    if (bu.vx) bu.vx *= spdMul;
    if (bu.vy) bu.vy *= spdMul;
    this.bullets.push(bu);
    return bu;
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.t += dt;
      if (b.update) b.update(b, this.bf, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // 弹跳
      if (b.bounces) {
        if (b.x < this.box.x + b.r) { b.x = this.box.x + b.r; b.vx = Math.abs(b.vx); }
        if (b.x > this.box.x + this.box.w - b.r) { b.x = this.box.x + this.box.w - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < this.box.y + b.r) { b.y = this.box.y + b.r; b.vy = Math.abs(b.vy); }
        if (b.y > this.box.y + this.box.h - b.r) { b.y = this.box.y + this.box.h - b.r; b.vy = -Math.abs(b.vy); }
      }
      // 生命周期
      if (b.life !== undefined && b.t > b.life + (b.warn || 0)) { this.bullets.splice(i, 1); continue; }
      // 越界清理
      if (!b.bounces && !b.life && b.life !== 0) {
        if (b.x < this.box.x - 90 || b.x > this.box.x + this.box.w + 90 || b.y < this.box.y - 90 || b.y > this.box.y + this.box.h + 90) {
          this.bullets.splice(i, 1); continue;
        }
      }
      // 碰撞（各协议专属规则）
      if (this.soulInv <= 0 && b.t >= (b.warn || 0)) {
        // 蓝·锚定：贴地攻击对滞空无效，滞空攻击对贴地无效
        if (b.floor && this.soulMode === 'blue' && !this.soulGrounded) continue;
        if (b.airOnly && this.soulMode === 'blue' && this.soulGrounded) continue;
        // 青·惯性：静止时青色弹幕直接穿过
        if (b.stasis && !this.soulMoved) continue;
        if (this.hitSoul(b)) {
          // 绿·偏导：盾面方向正确 → 格挡
          if (this.soulMode === 'green') {
            const dx = b.x - this.soul.x, dy = b.y - this.soul.y;
            const fromDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
            if (fromDir === this.shieldDir) {
              this.shieldFlash = 0.22;
              this.particles.spawn(b.x, b.y, 7, SOUL_INFO.green.color, 70, 2, 0.35);
              if (b.parry) {
                // 绿色弹：格挡回收生物电
                changeHp(2);
                this.rings.spawn(this.soul.x, this.soul.y, SOUL_INFO.green.color, 30, 0.4);
                sfx('heal');
                this.dmgNums.push({ x: this.soul.x, y: this.soul.y - 20, v: 2, t: 0 });
              } else {
                sfx('menu');
              }
              this.bullets.splice(i, 1);
              continue;
            }
          }
          // 行动削弱：高情绪值敌人的弹幕锋芒被钝化（每3点情绪-1，最低-3）
          const weak = Math.min(3, Math.floor((this.patternEnemy?.mood || 0) / 3));
          let dmg = Math.max(1, Math.round(b.dmg * curDiff().dmgMul) - weak);
          // 剧情模式：伤害减半 + 永不致死（观看式演出的硬保证）
          if (isStory()) {
            dmg = Math.max(1, Math.ceil(dmg / 2));
            if (G.hp - dmg < 1) {
              dmg = Math.max(0, G.hp - 1);
              if (!this.storySaved) {
                this.storySaved = true;
                this.lvBanner = null;
                this.typer.set('剧情模式：命运的丝线拉住了你。（可随时在菜单·系统页关闭剧情模式）');
              }
            }
          }
          G.hp = Math.max(0, G.hp - dmg);
          this.soulInv = 1.0;
          this.shake = 0.3;
          this.hitstop = 0.06;
          sfx('hurt');
          this.particles.spawn(this.soul.x, this.soul.y, 10, SOUL_INFO[this.soulMode].color, 80, 2, 0.4);
          if (G.hp <= 0) { this.die(); return; }
        }
      }
    }
  }

  private hitSoul(b: Bullet): boolean {
    const sr = 6;
    if (b.type === 'beam') {
      // 旋转矩形
      const a = b.angle || 0;
      const dx = this.soul.x - b.x, dy = this.soul.y - b.y;
      const lx = dx * Math.cos(-a) - dy * Math.sin(-a);
      const ly = dx * Math.sin(-a) + dy * Math.cos(-a);
      return Math.abs(lx) < (b.w || 10) / 2 + sr && Math.abs(ly) < (b.h || 10) / 2 + sr;
    }
    if (b.type === 'tent') {
      return this.soul.x > b.x - (b.w || 20) / 2 - sr && this.soul.x < b.x + (b.w || 20) / 2 + sr
        && this.soul.y > b.y - (b.h || 20) / 2 - sr && this.soul.y < b.y + (b.h || 20) / 2 + sr;
    }
    if (b.type === 'static') {
      return this.soul.x > b.x - (b.w || 12) / 2 - sr && this.soul.x < b.x + (b.w || 12) / 2 + sr
        && this.soul.y > b.y - (b.h || 12) / 2 - sr && this.soul.y < b.y + (b.h || 12) / 2 + sr;
    }
    const dx = this.soul.x - b.x, dy = this.soul.y - b.y;
    return dx * dx + dy * dy < (b.r + sr) * (b.r + sr);
  }

  /* ---------------- 胜负结算 ---------------- */

  private killEnemy(e: BattleEnemy) {
    e.dead = true;
    e.deadT = 0;
    this.anyKilled = true;
    G.kills++;
    G.humanity = clamp(G.humanity - 8, 0, 100);
    changeSanitySafe(-4);
    const ex = this.enemyX(this.enemies.indexOf(e));
    const ey = this.enemyY(e);
    this.particles.spawn(ex, ey - 40, 30, e.def.dust, 100, 3, 1.2, -30);
    this.rings.spawn(ex, ey - 40, e.def.dust, 54, 0.5);
    this.shake = 0.45;
    this.hitstop = 0.1;
    sfx('boom');
  }

  private spareEnemy(e: BattleEnemy) {
    e.spared = true;
    G.spares++;
    G.humanity = clamp(G.humanity + 5, 0, 100);
    changeSanitySafe(3);
    this.checkLv();
    sfx('spare');
    const ex = this.enemyX(this.enemies.indexOf(e));
    const ey = this.enemyY(e);
    this.rings.spawn(ex, ey - 40, PAL.yellow, 62, 0.65);
    this.rings.spawn(ex, ey - 40, PAL.yellow, 40, 0.5, 8);
    this.particles.spawn(ex, ey - 40, 20, PAL.yellow, 70, 2, 1);
    this.typer.set(e.def.onSpareText || '你饶恕了对方。');
    this.phase = 'text'; this.afterText = 'enemy';
  }

  /** 意志等级成长：每能3次不杀，生命上限+2 */
  private checkLv() {
    const lv = 1 + Math.floor(G.spares / 3);
    if (lv > this.lvSeen) {
      const up = (lv - this.lvSeen) * 2;
      this.lvSeen = lv;
      G.maxhp += up;
      G.hp = clamp(G.hp + up, 0, G.maxhp);
      this.lvBanner = { t: 2.4, lv };
      sfx('lvup');
    }
  }

  private checkAllDone(): boolean {
    if (this.enemies.every((e) => e.dead || e.spared)) {
      this.result = this.anyKilled ? 'kill' : 'spare';
      this.finishBattle();
      return true;
    }
    return false;
  }

  private finishBattle() {
    this.bullets = [];
    this.pattern = null;
    stopMusic();
    // 剧情模式：战后自动回复 30%（观看式演出不应在濒血状态下爬行）
    if (isStory() && G.hp < G.maxhp) {
      changeHp(Math.ceil(G.maxhp * 0.3));
    }
    const e0 = this.enemies[0];
    let text: string;
    if (this.result === 'survive') {
      text = '它退开了。你活了下来——这就是胜利。';
      G.spares++;
      G.humanity = clamp(G.humanity + 5, 0, 100);
      changeSanitySafe(3);
      this.checkLv();
    } else if (this.result === 'flee') {
      text = '你逃离了战斗。';
    } else if (this.result === 'spare') {
      text = e0?.def.onSpareText || '你赢得了战斗：没有流血。';
    } else {
      text = e0?.def.onKillText || '你赢了。周围安静了下来。';
    }
    this.typer.set(text);
    this.phase = 'result';
  }

  private die() {
    this.phase = 'dead';
    this.pt = 0;
    this.bullets = [];
    stopMusic();
    sfx('shatter');
  }

  private upDead(_dt: number) {
    if (this.pt > 1.8) {
      this.cfg.onDeath();
    }
  }

  /* ---------------- 文本阶段 ---------------- */

  private upText(dt: number) {
    this.typer.update(dt);
    if (isStory() && this.typer.done) {
      this.storyAutoT += dt;
      if (this.storyAutoT > 0.7) {
        this.storyAutoT = 0;
        if (this.checkAllDone()) return;
        if (this.afterText === 'enemy') this.startEnemyTurn();
        else this.toMenu();
      }
      return;
    }
    if (Input.pressed('confirm')) {
      if (!this.typer.done) this.typer.skip();
      else {
        if (this.checkAllDone()) return;
        if (this.afterText === 'enemy') this.startEnemyTurn();
        else this.toMenu();
      }
    }
  }

  private upResult(dt: number) {
    this.typer.update(dt);
    if (isStory() && this.typer.done) {
      this.storyAutoT += dt;
      if (this.storyAutoT > 1.0) {
        this.storyAutoT = 0;
        const r = this.result || 'spare';
        this.cfg.onEnd(r);
      }
      return;
    }
    if (Input.pressed('confirm') && this.typer.done) {
      const r = this.result || 'spare';
      this.cfg.onEnd(r);
    }
  }

  /* ---------------- 工具 ---------------- */

  private liveEnemies() { return this.enemies.filter((e) => !e.dead && !e.spared); }
  private enemyX(i: number) {
    const n = this.enemies.length;
    return W / 2 + (i - (n - 1) / 2) * (n > 1 ? 200 : 0);
  }
  private enemyY(e: BattleEnemy) { return 175 + (e.def.yoff || 0); }

  private updateBoxTween(dt: number) {
    const k = 10 * dt;
    this.box.w += (this.box.tw - this.box.w) * k;
    this.box.h += (this.box.th - this.box.h) * k;
    this.box.x = W / 2 - this.box.w / 2;
    this.box.y = 300 - this.box.h / 2;
  }

  /* ============================================================
   * 绘制
   * ============================================================ */

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    g.save();
    if (this.shake > 0) g.translate((rng() - 0.5) * this.shake * 16, (rng() - 0.5) * this.shake * 16);

    // 敌人
    this.enemies.forEach((e, i) => {
      if (e.spared) return;
      if (e.dead && e.deadT > 0.45) return;
      const dissolve = e.dead ? 1 - e.deadT / 0.45 : 1;
      // 双频呼吸（慢浮 + 细颤）+ 水平微摆，比单频正弦生动
      const bt = Date.now();
      const bob = Math.sin(bt / 400 + i) * 4 + Math.sin(bt / 170 + i * 2.3) * 1.2;
      const sway = Math.sin(bt / 540 + i * 1.7) * 1.6;
      const x = this.enemyX(i) + sway + (e.shake > 0 ? (rng() - 0.5) * 10 : 0);
      const y = this.enemyY(e) + bob;
      const spr = SPR[e.def.sprite];
      if (spr) {
        // 脚部接地阴影（随呼吸缩放）
        g.globalAlpha = 0.22 * dissolve;
        g.fillStyle = '#000';
        g.beginPath();
        g.ellipse(this.enemyX(i), this.enemyY(e) + 12, spr.width * 0.3, 5, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        if (e.flash > 0 && Math.floor(e.flash * 20) % 2 === 0) {
          g.globalAlpha = 0.55 * dissolve;
        } else {
          g.globalAlpha = dissolve;
        }
        // 死亡溶解：轻微上移 + 像素抖动
        const dy = e.dead ? -e.deadT * 26 : 0;
        const jx = e.dead ? (rng() - 0.5) * 3 : 0;
        g.drawImage(spr, Math.round(x - spr.width / 2 + jx), Math.round(y - spr.height + dy));
        g.globalAlpha = 1;
      }
      // 名字（居中）+ 血条（缓动）
      const spareable = e.pacified >= e.def.spareAt;
      g.font = `bold 14px "Sarasa Mono SC", "Zpix", monospace`;
      const nameW = g.measureText(e.def.name).width;
      drawText(g, e.def.name, this.enemyX(i) - nameW / 2, this.enemyY(e) + 6, spareable ? PAL.yellow : PAL.ui, 14, true);
      if (e.hpbarT > 0 && !e.def.noKill && !e.dead) {
        const bw = 80;
        const bx2 = this.enemyX(i) - bw / 2;
        const by2 = this.enemyY(e) + 24;
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillRect(bx2 - 1, by2 - 1, bw + 2, 8);
        g.fillStyle = '#3a1013';
        g.fillRect(bx2, by2, bw, 6);
        g.fillStyle = PAL.hp;
        g.fillRect(bx2, by2, bw * clamp(e.dispHp / e.maxhp, 0, 1), 6);
      }
    });

    // 新斩特效
    for (const s of this.slash) {
      const p = s.t / 0.42;
      const a = 1 - p;
      g.save();
      g.translate(s.x, s.y);
      g.rotate(-0.6);
      g.globalAlpha = a;
      // 主斜线
      const len = 70 + p * 40;
      g.strokeStyle = s.crit ? PAL.yellow : '#ffffff';
      g.lineWidth = 4 * a + 1;
      g.beginPath();
      g.moveTo(-len / 2, -len / 4); g.lineTo(len / 2, len / 4);
      g.stroke();
      // 副斜线
      g.strokeStyle = s.crit ? '#ff7a86' : PAL.soul;
      g.lineWidth = 2.5 * a + 1;
      g.beginPath();
      g.moveTo(-len / 2 + 10, -len / 4 - 12); g.lineTo(len / 2 - 14, len / 4 - 10);
      g.stroke();
      if (s.crit) {
        g.fillStyle = PAL.yellow;
        g.font = 'bold 18px "Sarasa Mono SC", monospace';
        g.fillText('会心！', -20, -34 - p * 16);
      }
      g.restore();
      g.globalAlpha = 1;
    }

    // 目标选择光标
    if (this.phase === 'target') {
      const e = this.enemies[this.target];
      if (e) {
        const x = this.enemyX(this.target);
        const y = this.enemyY(e) - 60 + Math.sin(Date.now() / 180) * 3;
        const spr = SPR.heart;
        if (spr) g.drawImage(spr, Math.round(x - spr.width / 2), Math.round(y));
      }
    }

    // 泡泡
    if (this.bubble) {
      const e = this.patternEnemy;
      if (e) {
        const bx = this.enemyX(this.enemies.indexOf(e)) + 30;
        const by = this.enemyY(e) - 90;
        g.fillStyle = '#e8e6dd';
        g.fillRect(bx, by, 150, 34);
        g.fillStyle = '#05070a';
        g.fillRect(bx + 3, by + 3, 144, 28);
        drawText(g, this.bubble.text, bx + 10, by + 10, PAL.ui, 13);
      }
    }

    // 战斗箱（双层描边 + 微光）
    g.strokeStyle = 'rgba(232,230,221,0.25)';
    g.lineWidth = 6;
    g.strokeRect(this.box.x - 2, this.box.y - 2, this.box.w + 4, this.box.h + 4);
    g.strokeStyle = PAL.ui;
    g.lineWidth = 3.5;
    g.strokeRect(this.box.x, this.box.y, this.box.w, this.box.h);
    g.fillStyle = 'rgba(0,0,0,0.85)';
    g.fillRect(this.box.x + 2, this.box.y + 2, this.box.w - 4, this.box.h - 4);

    // 箱内内容
    g.save();
    g.beginPath();
    g.rect(this.box.x + 2, this.box.y + 2, this.box.w - 4, this.box.h - 4);
    g.clip();

    if (this.phase === 'menu' || this.phase === 'intro' || this.phase === 'text' || this.phase === 'result' || this.phase === 'target' || this.phase === 'acts' || this.phase === 'items' || this.phase === 'mercy') {
      this.drawBoxText(g);
    }
    if (this.phase === 'attackbar') this.drawAttackBar(g);
    if (this.phase === 'enemyTurn' || this.phase === 'attackAnim') {
      this.drawRails(g);          // 紫·轨道层
      this.drawBullets(g);
      this.drawPulses(g);          // 黄·排斥脉冲
    }
    g.restore();

    // 灵魂（各协议配色）
    if (this.phase === 'enemyTurn' || this.phase === 'attackAnim') {
      const blink = this.soulInv > 0 && Math.floor(Date.now() / 80) % 2 === 0;
      if (!blink) {
        const info = SOUL_INFO[this.soulMode];
        const color = this.dashT > 0 ? PAL.soulDash : info.color;
        const hi = this.dashT > 0 ? '#9fe5ff' : info.hi;
        this.drawHeartShape(g, this.soul.x, this.soul.y, color, hi);
        // 模式切换闪烁
        if (this.modeFlashT > 0 && Math.floor(Date.now() / 60) % 2 === 0) {
          g.globalAlpha = 0.7;
          this.drawHeartShape(g, this.soul.x, this.soul.y, '#ffffff', '#ffffff');
          g.globalAlpha = 1;
        }
        // 绿·盾面
        if (this.soulMode === 'green') this.drawShield(g);
        // 蓝·贴地提示（虚线地面）
        if (this.soulMode === 'blue') {
          g.globalAlpha = 0.35;
          g.strokeStyle = SOUL_INFO.blue.color;
          g.lineWidth = 1.5;
          g.setLineDash([5, 5]);
          g.beginPath();
          g.moveTo(this.box.x + 4, this.box.y + this.box.h - 2.5);
          g.lineTo(this.box.x + this.box.w - 4, this.box.y + this.box.h - 2.5);
          g.stroke();
          g.setLineDash([]);
          g.globalAlpha = 1;
        }
      }
    }

    // 粒子 & 圆环 & 伤害数字
    this.rings.draw(g);
    this.particles.draw(g);
    for (const d of this.dmgNums) {
      const a = 1 - d.t / 1.1;
      g.globalAlpha = a;
      // 弹跳缩放
      const pop = 1 + 0.6 * Math.exp(-d.t * 9);
      const size = Math.round((d.crit ? 24 : 20) * pop);
      drawText(g, d.miss ? 'MISS' : String(d.v), d.x - 10, d.y - d.t * 30 - (size - 20) / 2, d.crit ? PAL.yellow : PAL.danger, size, true);
      g.globalAlpha = 1;
    }

    // 底部 UI
    this.drawBottomUI(g);

    // 静电特效
    if (this.bf.staticFx > 0.05) {
      g.globalAlpha = this.bf.staticFx * 0.35;
      g.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) {
        g.fillRect(rng() * W, rng() * H, 2, 2);
      }
      g.globalAlpha = 1;
    }
    if (this.bf.flash > 0) {
      g.globalAlpha = this.bf.flash * 3;
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    // 低血量红晕
    if (G.hp > 0 && G.hp <= G.maxhp * 0.3) {
      const pulse = (Math.sin(Date.now() / 200) + 1) / 2;
      g.globalAlpha = 0.12 + pulse * 0.1;
      const grad = g.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 420);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, '#c81423');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    // 死亡动画
    if (this.phase === 'dead') this.drawDead(g);

    g.restore();

    // 意志提升横幅
    if (this.lvBanner) {
      const a = Math.min(1, this.lvBanner.t / 0.4, (2.4 - this.lvBanner.t) / 0.3);
      g.globalAlpha = clamp(a, 0, 1);
      const txt = `◆ 意志提升 LV ${this.lvBanner.lv} —— 生命上限 +2 ◆`;
      const tw = txt.length * 13;
      drawPanel(g, W / 2 - tw / 2 - 14, 96, tw + 28, 30, { alpha: 0.85, border: PAL.suit, accent: PAL.suit });
      drawText(g, txt, W / 2 - tw / 2, 104, PAL.yellow, 13, true);
      g.globalAlpha = 1;
    }

    // 意图栏（选单阶段：预告敌方下一招 —— 拆解僵硬感的关键）
    if (this.phase === 'menu' && this.nextPattern && this.nextPatternEnemy) {
      this.drawIntentBar(g);
    }

    // 协议注入横幅（敌人切换主角 SOUL 颜色）
    if (this.modeBannerT > 0 && this.soulMode !== 'red') {
      this.drawModeBanner(g);
    }

    // 剧情模式标识
    if (isStory()) {
      drawText(g, '▶ 剧情模式 · 自动演出', W - 176, 8, PAL.cyan, 12, true);
    }

    drawCRT(g, this.tAll);
  }

  /* ---------------- 彩色 SOUL 绘制 ---------------- */

  /** 像素心形（7×7 网格 × 2px，支持任意协议配色） */
  private drawHeartShape(g: CanvasRenderingContext2D, cx: number, cy: number, color: string, hi: string) {
    const pattern = [
      '.11.11.',
      '1111111',
      '1211111',
      '1111111',
      '.11111.',
      '..111..',
      '...1...',
    ];
    const s = 2;
    const x0 = Math.round(cx - 3.5 * s);
    const y0 = Math.round(cy - 3.5 * s);
    for (let y = 0; y < pattern.length; y++) {
      for (let x = 0; x < pattern[y].length; x++) {
        const c = pattern[y][x];
        if (c === '.') continue;
        g.fillStyle = c === '2' ? hi : color;
        g.fillRect(x0 + x * s, y0 + y * s, s, s);
      }
    }
  }

  /** 绿·偏导盾面 */
  private drawShield(g: CanvasRenderingContext2D) {
    const info = SOUL_INFO.green;
    const a0 = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][this.shieldDir];
    const spread = 0.96;
    const r = 17;
    g.save();
    g.translate(this.soul.x, this.soul.y);
    // 盾弧
    g.strokeStyle = this.shieldFlash > 0 ? '#ffffff' : info.color;
    g.lineWidth = this.shieldFlash > 0 ? 5 : 3.5;
    g.beginPath();
    g.arc(0, 0, r, a0 - spread / 2, a0 + spread / 2);
    g.stroke();
    // 内层辉光
    g.globalAlpha = 0.4;
    g.strokeStyle = info.hi;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r - 5, a0 - spread / 2.4, a0 + spread / 2.4);
    g.stroke();
    g.globalAlpha = 1;
    // 方向刻度
    const ex = Math.cos(a0) * (r + 5), ey = Math.sin(a0) * (r + 5);
    g.fillStyle = info.color;
    g.fillRect(Math.round(ex) - 1.5, Math.round(ey) - 1.5, 3, 3);
    g.restore();
  }

  /** 紫·轨道层 */
  private drawRails(g: CanvasRenderingContext2D) {
    if (this.soulMode !== 'purple') return;
    for (let i = 0; i < 3; i++) {
      const y = this.railY(i);
      const on = i === this.railIdx;
      g.globalAlpha = on ? 0.5 : 0.16;
      g.strokeStyle = SOUL_INFO.purple.color;
      g.lineWidth = on ? 2 : 1;
      g.setLineDash(on ? [] : [4, 6]);
      g.beginPath();
      g.moveTo(this.box.x + 4, y);
      g.lineTo(this.box.x + this.box.w - 4, y);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
  }

  /** 黄·排斥脉冲 */
  private drawPulses(g: CanvasRenderingContext2D) {
    for (const p of this.pulses) {
      const info = SOUL_INFO.yellow;
      // 拖尾
      g.globalAlpha = 0.3;
      g.fillStyle = info.color;
      g.fillRect(p.x - 1.5, p.y + 6, 3, 10);
      g.globalAlpha = 1;
      // 菱形弹体
      g.save();
      g.translate(p.x, p.y);
      g.fillStyle = info.color;
      g.beginPath();
      g.moveTo(0, -7); g.lineTo(4, 0); g.lineTo(0, 7); g.lineTo(-4, 0);
      g.closePath(); g.fill();
      g.fillStyle = info.hi;
      g.fillRect(-1.5, -3, 3, 3);
      g.restore();
    }
  }

  /** 意图栏：敌人下一招预告 */
  private drawIntentBar(g: CanvasRenderingContext2D) {
    const p = this.nextPattern!;
    const e = this.nextPatternEnemy!;
    const mode = p.soul || 'red';
    const info = SOUL_INFO[mode];
    const nameTxt = p.name || '某种攻击';
    const hintTxt = p.hint || '';
    const bw = 560;
    const bx = W / 2 - bw / 2;
    const by = 218;
    drawPanel(g, bx, by, bw, 40, { alpha: 0.88, border: '#3a434d', accent: info.color });
    // 协议色点
    g.fillStyle = info.color;
    g.beginPath(); g.arc(bx + 18, by + 20, 5, 0, Math.PI * 2); g.fill();
    const head = mode !== 'red'
      ? `${e.def.name} 准备使出「${nameTxt}」· 将注入${info.name}（${info.code}）`
      : `${e.def.name} 准备使出「${nameTxt}」`;
    drawText(g, head, bx + 32, by + 7, PAL.ui, 13, true);
    drawText(g, `◈ ${hintTxt}`, bx + 32, by + 24, PAL.uiDim, 11);
  }

  /** 协议注入横幅 */
  private drawModeBanner(g: CanvasRenderingContext2D) {
    const info = SOUL_INFO[this.soulMode];
    const a = clamp(this.modeBannerT / 0.4, 0, 1);
    g.globalAlpha = a;
    const bw = 470;
    const bx = W / 2 - bw / 2;
    const by = 128;
    drawPanel(g, bx, by, bw, 62, { alpha: 0.92, border: info.color, accent: info.color });
    // 色心图标
    this.drawHeartShape(g, bx + 26, by + 31, info.color, info.hi);
    drawText(g, `⚠ 认知核心被劫持 —— ${info.name}（${info.code}）`, bx + 48, by + 10, info.color, 15, true);
    const lines = wrapText(info.tip, bw - 70, 12);
    let ty = by + 32;
    for (const ln of lines.slice(0, 2)) {
      drawText(g, ln, bx + 48, ty, PAL.ui, 12);
      ty += 16;
    }
    g.globalAlpha = 1;
  }

  private drawBoxText(g: CanvasRenderingContext2D) {
    let text = '';
    if (this.phase === 'intro' || this.phase === 'text' || this.phase === 'result') text = this.typer.text;
    else if (this.phase === 'menu') text = '* ' + this.flavor.text;
    else if (this.phase === 'target') text = this.mode === 'fight' ? '* 选择目标。' : '* 对谁使用行动？';
    else if (this.phase === 'acts') {
      const e = this.enemies[this.target] || this.liveEnemies()[0];
      if (e) {
        const acts = e.def.acts;
        acts.forEach((a, i) => {
          const y = this.box.y + 14 + i * 26;
          if (i === this.listSel) {
            const spr = SPR.heart;
            if (spr) g.drawImage(spr, this.box.x + 14, y + 3);
          }
          drawText(g, a.name, this.box.x + 40, y, PAL.ui, 15);
        });
        return;
      }
    } else if (this.phase === 'items') {
      G.items.forEach((slot, i) => {
        const y = this.box.y + 14 + i * 26;
        if (i === this.listSel) {
          const spr = SPR.heart;
          if (spr) g.drawImage(spr, this.box.x + 14, y + 3);
        }
        drawText(g, `${ITEMS[slot.id]?.name || slot.id} ×${slot.n}`, this.box.x + 40, y, PAL.ui, 15);
      });
      // 当前选中道具的效果说明
      const slot = G.items[this.listSel];
      if (slot && ITEMS[slot.id]?.desc) {
        const lines = wrapText(ITEMS[slot.id].desc, this.box.w - 60, 11);
        drawText(g, lines[0] || '', this.box.x + 18, this.box.y + this.box.h - 22, PAL.uiDim, 11);
      }
      return;
    } else if (this.phase === 'mercy') {
      const canFlee = this.cfg.opts?.canFlee !== false;
      const opts = ['饶恕', ...(canFlee ? ['逃跑'] : [])];
      opts.forEach((o, i) => {
        const y = this.box.y + 14 + i * 26;
        if (i === this.listSel) {
          const spr = SPR.heart;
          if (spr) g.drawImage(spr, this.box.x + 14, y + 3);
        }
        const e = this.liveEnemies()[0];
        const col = o === '饶恕' && e && e.pacified >= e.def.spareAt ? PAL.yellow : PAL.ui;
        drawText(g, o, this.box.x + 40, y, col, 15);
      });
      return;
    }
    // 普通文本折行
    const lines = wrapText(text, this.box.w - 30, 15);
    let y = this.box.y + 14;
    for (const ln of lines) {
      drawText(g, ln, this.box.x + 18, y, PAL.ui, 15);
      y += 21;
    }
    if ((this.phase === 'text' || this.phase === 'intro' || this.phase === 'result') && this.typer.done) {
      if (Math.floor(Date.now() / 400) % 2 === 0) drawText(g, '▼', this.box.x + this.box.w - 24, this.box.y + this.box.h - 22, PAL.uiDim, 12);
    }
  }

  private drawAttackBar(g: CanvasRenderingContext2D) {
    // 目标板
    const bx = this.box.x + 20, bw = this.box.w - 40;
    const by = this.box.y + 24, bh = this.box.h - 48;
    g.fillStyle = '#161a20';
    g.fillRect(bx, by, bw, bh);
    // 渐变精度区（越靠中心越亮）
    const cx = bx + bw / 2;
    for (let i = 0; i < 5; i++) {
      const wZone = [140, 90, 54, 30, 12][i];
      const a = [0.06, 0.1, 0.16, 0.26, 0.42][i];
      g.fillStyle = `rgba(216,164,58,${a})`;
      g.fillRect(cx - wZone / 2, by, wZone, bh);
    }
    // 中心准星
    g.fillStyle = 'rgba(255,217,61,0.75)';
    g.fillRect(cx - 1.5, by, 3, bh);
    g.fillStyle = 'rgba(232,230,221,0.5)';
    g.fillRect(cx - 7, by + 2, 1, 4); g.fillRect(cx + 6, by + 2, 1, 4);
    g.fillRect(cx - 7, by + bh - 6, 1, 4); g.fillRect(cx + 6, by + bh - 6, 1, 4);
    // 移动条（拖尾）
    const px = bx + clamp(this.curAttack, 0, bw);
    for (let i = 1; i <= 4; i++) {
      const tx = px - i * 9;
      if (tx < bx) break;
      g.globalAlpha = 0.16 - i * 0.03;
      g.fillStyle = PAL.soul;
      g.fillRect(tx - 2, by - 4, 4, bh + 8);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.fillRect(px - 3, by - 6, 6, bh + 12);
    g.fillStyle = PAL.soul;
    g.fillRect(px - 2, by - 4, 4, bh + 8);
    drawText(g, 'Z —— 停在中心！命中中心可会心', this.box.x + 18, this.box.y + this.box.h - 26, PAL.uiDim, 12);
  }

  private drawBullets(g: CanvasRenderingContext2D) {
    for (const b of this.bullets) {
      const warning = b.t < (b.warn || 0);
      g.save();
      switch (b.type) {
        case 'circle':
        case 'orb': {
          if (warning) {
            g.globalAlpha = 0.35;
            g.fillStyle = b.color;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
          } else {
            g.fillStyle = b.color;
            g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(255,255,255,0.5)';
            g.beginPath(); g.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.45, 0, Math.PI * 2); g.fill();
            if (b.type === 'orb') {
              g.strokeStyle = 'rgba(255,255,255,0.6)';
              g.lineWidth = 1.5;
              g.beginPath(); g.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); g.stroke();
            }
          }
          break;
        }
        case 'shard': {
          const a = Math.atan2(b.vy, b.vx);
          g.translate(b.x, b.y);
          g.rotate(a);
          g.fillStyle = warning ? 'rgba(185,194,201,0.35)' : b.color;
          g.beginPath();
          g.moveTo(8, 0); g.lineTo(-6, -5); g.lineTo(-6, 5);
          g.closePath(); g.fill();
          break;
        }
        case 'beam': {
          g.translate(b.x, b.y);
          g.rotate(b.angle || 0);
          if (warning) {
            g.strokeStyle = b.color;
            g.lineWidth = 2;
            g.strokeRect(-(b.w || 10) / 2, -(b.h || 10) / 2, b.w || 10, b.h || 10);
          } else {
            g.fillStyle = b.color;
            g.fillRect(-(b.w || 10) / 2, -(b.h || 10) / 2, b.w || 10, b.h || 10);
            g.fillStyle = 'rgba(255,255,255,0.45)';
            g.fillRect(-(b.w || 10) / 4, -(b.h || 10) / 2, (b.w || 10) / 2, b.h || 10);
          }
          break;
        }
        case 'static': {
          if (warning) {
            g.strokeStyle = 'rgba(232,230,221,0.5)';
            g.lineWidth = 1.5;
            g.strokeRect(b.x - (b.w || 12) / 2, b.y - (b.h || 12) / 2, b.w || 12, b.h || 12);
          } else {
            g.fillStyle = Math.floor(Date.now() / 40) % 2 === 0 ? b.color : '#9a9890';
            g.fillRect(b.x - (b.w || 12) / 2, b.y - (b.h || 12) / 2, b.w || 12, b.h || 12);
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
          } else {
            g.fillStyle = '#14171c';
            g.fillRect(b.x - w / 2, b.y - h / 2, w, h);
            g.strokeStyle = '#3a4048';
            g.lineWidth = 2;
            g.strokeRect(b.x - w / 2, b.y - h / 2, w, h);
          }
          break;
        }
        case 'word': {
          if (!warning) {
            drawText(g, b.word || '?', b.x - 8, b.y - 9, b.color, 16, true);
          } else {
            g.globalAlpha = 0.4;
            drawText(g, b.word || '?', b.x - 8, b.y - 9, b.color, 16, true);
          }
          break;
        }
        case 'hand': {
          g.fillStyle = b.color;
          g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
          g.strokeStyle = b.color;
          g.lineWidth = 2;
          for (let k = -1; k <= 1; k++) {
            g.beginPath();
            g.moveTo(b.x + k * 4, b.y - b.r);
            g.lineTo(b.x + k * 5, b.y - b.r - 6);
            g.stroke();
          }
          break;
        }
      }
      g.restore();
    }
  }

  private drawBottomUI(g: CanvasRenderingContext2D) {
    // 状态行
    const y = 402;
    const nm = playerName();
    drawText(g, nm, 44, y, PAL.ui, 14, true);
    const nmW = nm.length * 14 + 10;
    const lv = 1 + Math.floor(G.spares / 3);
    drawText(g, `意志 LV ${lv}`, 44 + nmW, y, PAL.suit, 14, true);
    drawText(g, `HP ${G.hp} / ${G.maxhp}`, 190 + nmW, y, PAL.ui, 14, true);
    // HP 条（带缓动发光）
    const hbW = 120;
    const hpP = clamp(G.hp / G.maxhp, 0, 1);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(289 + nmW, y + 2, hbW + 2, 12);
    g.fillStyle = '#3a1013';
    g.fillRect(290 + nmW, y + 3, hbW, 10);
    const hpGrad = g.createLinearGradient(290 + nmW, 0, 290 + nmW + hbW, 0);
    hpGrad.addColorStop(0, '#8f6d1f');
    hpGrad.addColorStop(1, PAL.hp);
    g.fillStyle = hpGrad;
    g.fillRect(290 + nmW, y + 3, hbW * hpP, 10);
    if (hpP < 0.3 && Math.floor(Date.now() / 200) % 2 === 0) {
      g.globalAlpha = 0.5;
      g.fillStyle = PAL.danger;
      g.fillRect(290 + nmW, y + 3, hbW * hpP, 10);
      g.globalAlpha = 1;
    }
    // 能量
    g.fillStyle = '#12303a';
    g.fillRect(290 + nmW, y + 17, hbW, 6);
    g.fillStyle = PAL.energy;
    g.fillRect(290 + nmW, y + 17, hbW * (G.energy / 100), 6);
    drawText(g, '能量', 256 + nmW, y + 13, PAL.uiDim, 11);
    // 认知核心协议指示
    const info = SOUL_INFO[this.soulMode];
    const chipW = 122;
    const chipX = W - chipW - 44;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(chipX, y + 1, chipW, 20);
    g.strokeStyle = info.color;
    g.lineWidth = 1;
    g.strokeRect(chipX + 0.5, y + 1.5, chipW - 1, 19);
    this.drawHeartShape(g, chipX + 13, y + 11, info.color, info.hi);
    drawText(g, `${info.name} · ${info.code}`, chipX + 26, y + 5, info.color, 11, true);

    // 四大按钮
    const labels = ['战斗', '行动', '物品', '仁慈'];
    const icons = ['◆', '≡', '▣', '♥'];
    const bw = 128, gap = 14;
    const total = labels.length * bw + (labels.length - 1) * gap;
    const x0 = (W - total) / 2;
    const by = 424;
    labels.forEach((l, i) => {
      const bx = x0 + i * (bw + gap);
      const sel = this.phase === 'menu' && this.btnSel === i;
      // 底板
      g.fillStyle = sel ? '#f0b429' : '#a67728';
      g.fillRect(bx, by, bw, 38);
      g.fillStyle = sel ? '#1a1408' : '#05070a';
      g.fillRect(bx + 3, by + 3, bw - 6, 32);
      // 选中光效
      if (sel) {
        g.globalAlpha = 0.25 + Math.sin(Date.now() / 160) * 0.12;
        g.strokeStyle = PAL.yellow;
        g.lineWidth = 2;
        g.strokeRect(bx + 0.5, by + 0.5, bw - 1, 37);
        g.globalAlpha = 1;
      }
      drawText(g, icons[i], bx + 16, by + 9, sel ? PAL.yellow : PAL.suit, 16, true);
      drawText(g, l, bx + bw / 2 - l.length * 9 + 6, by + 10, sel ? PAL.yellow : PAL.suit, 18, true);
      if (sel) {
        const spr = SPR.heart;
        if (spr) g.drawImage(spr, bx + bw - 22, by + 13);
      }
    });
    // 弹幕期间的操作提示（按协议变化）
    if (this.phase === 'enemyTurn' && this.bubble) {
      const hints: Record<SoulMode, string> = {
        red: '方向键 移动灵魂 · Shift 排斥冲刺（-6能量）',
        yellow: '方向键 移动 · Z 发射排斥脉冲',
        blue: '←→ 移动 · Z 跳跃（跳过贴地攻击）',
        green: '方向键 转向盾面 · 格挡绿色弹幕回复生命',
        purple: '↑↓ 切换轨道 · ←→ 沿轨移动',
        cyan: '青色弹幕：静止不动即免疫',
      };
      drawText(g, hints[this.soulMode], 44, 468, PAL.uiDim, 12);
    }
  }

  private drawDead(g: CanvasRenderingContext2D) {
    const p = Math.min(1, this.pt / 0.6);
    g.fillStyle = 'rgba(2,3,4,0.75)';
    g.fillRect(0, 0, W, H);
    const spr = SPR.heart;
    if (spr && this.pt < 0.6) {
      // 碎裂
      g.drawImage(spr, this.soul.x - spr.width / 2, this.soul.y - spr.height / 2);
      g.fillStyle = PAL.soul;
      const n = Math.floor(p * 6);
      for (let i = 0; i < n; i++) {
        const a = i * 1.05;
        const d = 20 + this.pt * 120;
        g.fillRect(this.soul.x + Math.cos(a) * d - 2, this.soul.y + Math.sin(a) * d + this.pt * 160 - 2, 5, 5);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        const d = 20 + Math.min(1, this.pt - 0.3) * 160;
        g.fillStyle = PAL.soul;
        g.fillRect(this.soul.x + Math.cos(a) * d - 2, this.soul.y + Math.sin(a) * d + Math.min(1, Math.max(0, this.pt - 0.3)) * 220 - 2, 5, 5);
      }
    }
  }
}

/* 精神变动辅助 */
function changeSanitySafe(d: number) { changeSanity(d); }
