/* ============================================================
 * SCP-5000：绝对排斥 —— 战斗场景（传说之下式）
 * 阶段：选单(战斗/行动/物品/仁慈) → 攻击条/行动/物品 → 敌方回合弹幕
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, CFG, PAL, W, H, drawText, wrapText,
  clamp, sfxDeny, sfxMenu, Particles, Rings, rng, changeSanity, drawPanel, drawCRT, drawRule,
} from './core';
import { SPR, drawSprite } from './sprites';
import { sfx, playMusic, stopMusic } from './audio';
import { ENEMIES, Bullet, BF, BFBox, Pattern, BattleEnemy, pickFlavor } from './enemies';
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
      staticFx: 0, flash: 0,
    };
    if (opts.music) playMusic(opts.music);
    else playMusic('battle');
    this.typer.set(opts.introText || this.enemies.map((e) => e.def.name).join(' 和 ') + ' 出现了！');
    this.flavor.set(pickFlavor(this.enemies[0]?.def.flavor || ['……']));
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
    if (Input.pressed('confirm')) {
      if (!this.typer.done) this.typer.skip();
      else this.toMenu();
    }
  }

  private toMenu() {
    this.phase = 'menu';
    this.btnSel = 0;
    this.flavor.set(pickFlavor(this.liveEnemies()[0]?.def.flavor || ['……']));
    this.box.tw = 280; this.box.th = 150;
  }

  private upMenu(dt: number) {
    this.flavor.update(dt);
    if (Input.pressed('left')) { this.btnSel = (this.btnSel + 3) % 4; sfxMenu(); }
    if (Input.pressed('right')) { this.btnSel = (this.btnSel + 1) % 4; sfxMenu(); }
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
      if (which === 'acts') {
        const e = this.enemies[this.target] || this.liveEnemies()[0];
        const act = e.def.acts[this.listSel];
        const res = act.run(e);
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
    const speed = 560;
    this.curAttack += speed * dt;
    if (Input.pressed('confirm') && !this.attackHit) {
      this.attackHit = true;
      sfx('slash');
      const center = this.box.w / 2;
      const acc = clamp(1 - Math.abs(this.curAttack - center) / (this.box.w / 2), 0, 1);
      const crit = acc > 0.94;
      const e = this.enemies[this.target];
      const raw = Math.round(G.atk * (0.45 + 0.75 * acc)) + (crit ? 3 : 0);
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

  private startEnemyTurn() {
    this.phase = 'enemyTurn';
    this.pt = 0;
    this.turn++;
    const live = this.liveEnemies();
    if (live.length === 0) { this.finishBattle(); return; }
    // 存活判定战（细长人影/终影）
    const st = this.cfg.opts?.surviveTurns;
    if (st && this.turn > st) {
      this.result = 'survive';
      this.finishBattle();
      return;
    }
    const e = live[Math.floor(rng() * live.length)];
    this.patternEnemy = e;
    const pats = e.def.patterns;
    this.pattern = pats[(this.turn + this.enemies.indexOf(e)) % pats.length];
    this.bf.state = {};
    this.bf.t = 0;
    this.bf.staticFx = 0;
    // 泡泡对白
    this.bubble = { text: pickFlavor(e.def.talk), t: 1.35 };
    // 弹幕箱尺寸
    this.box.tw = this.pattern.boxW || 280;
    this.box.th = this.pattern.boxH || 150;
    // 灵魂置于箱中
    this.soul.x = this.box.x + this.box.w / 2;
    this.soul.y = this.box.y + this.box.h / 2;
    this.soulInv = 0.4;
    if (this.pattern.init) this.pattern.init(this.bf);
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
      // 冲刺
      if (Input.pressed('filter') && this.dashCd <= 0 && G.energy >= 6) {
        G.energy -= 6;
        this.dashCd = 1.1;
        this.dashT = 0.16;
        this.soulInv = Math.max(this.soulInv, 0.32);
        let ddx = dx, ddy = dy;
        if (!ddx && !ddy) { ddy = -1; }
        this.dashDx = ddx * 560; this.dashDy = ddy * 560;
        sfx('dash');
        this.particles.spawn(this.soul.x, this.soul.y, 6, PAL.soulDash, 40, 2, 0.3);
      } else if (Input.pressed('filter') && G.energy < 6) {
        sfxDeny();
      }
    }
    this.soul.x = clamp(this.soul.x, this.box.x + 8, this.box.x + this.box.w - 8);
    this.soul.y = clamp(this.soul.y, this.box.y + 8, this.box.y + this.box.h - 8);
  }

  /* ---------------- 弹幕 ---------------- */

  private spawnBullet(b: Partial<Bullet>): Bullet {
    const bu: Bullet = {
      x: 0, y: 0, vx: 0, vy: 0, r: 5, dmg: 3, color: '#fff',
      type: 'circle', t: 0, active: true, warn: 0, ...b,
    };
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
      // 碰撞
      if (this.soulInv <= 0 && b.t >= (b.warn || 0)) {
        if (this.hitSoul(b)) {
          // 行动削弱：高情绪值敌人的弹幕锋芒被钝化（每3点情绪-1，最低-3）
          const weak = Math.min(3, Math.floor((this.patternEnemy?.mood || 0) / 3));
          const dmg = Math.max(1, b.dmg - weak);
          G.hp = Math.max(0, G.hp - dmg);
          this.soulInv = 1.0;
          this.shake = 0.3;
          this.hitstop = 0.06;
          sfx('hurt');
          this.particles.spawn(this.soul.x, this.soul.y, 10, PAL.soul, 80, 2, 0.4);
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
      const bob = Math.sin(Date.now() / 400 + i) * 4;
      const x = this.enemyX(i) + (e.shake > 0 ? (rng() - 0.5) * 10 : 0);
      const y = this.enemyY(e) + bob;
      const spr = SPR[e.def.sprite];
      if (spr) {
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
      this.drawBullets(g);
    }
    g.restore();

    // 灵魂（在箱内，clip 外绘制以免裁剪心跳闪烁）——改为 clip 内
    if (this.phase === 'enemyTurn' || this.phase === 'attackAnim') {
      const blink = this.soulInv > 0 && Math.floor(Date.now() / 80) % 2 === 0;
      if (!blink) {
        const key = this.dashT > 0 ? 'heart_dash' : 'heart';
        const spr = SPR[key];
        if (spr) g.drawImage(spr, Math.round(this.soul.x - spr.width / 2), Math.round(this.soul.y - spr.height / 2));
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

    drawCRT(g, this.tAll);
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
    drawText(g, '皮特罗·威尔逊', 44, y, PAL.ui, 14, true);
    const lv = 1 + Math.floor(G.spares / 3);
    drawText(g, `意志 LV ${lv}`, 190, y, PAL.suit, 14, true);
    drawText(g, `HP ${G.hp} / ${G.maxhp}`, 280, y, PAL.ui, 14, true);
    // HP 条（带缓动发光）
    const hbW = 120;
    const hpP = clamp(G.hp / G.maxhp, 0, 1);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(419, y + 2, hbW + 2, 12);
    g.fillStyle = '#3a1013';
    g.fillRect(420, y + 3, hbW, 10);
    const hpGrad = g.createLinearGradient(420, 0, 420 + hbW, 0);
    hpGrad.addColorStop(0, '#8f6d1f');
    hpGrad.addColorStop(1, PAL.hp);
    g.fillStyle = hpGrad;
    g.fillRect(420, y + 3, hbW * hpP, 10);
    if (hpP < 0.3 && Math.floor(Date.now() / 200) % 2 === 0) {
      g.globalAlpha = 0.5;
      g.fillStyle = PAL.danger;
      g.fillRect(420, y + 3, hbW * hpP, 10);
      g.globalAlpha = 1;
    }
    // 能量
    g.fillStyle = '#12303a';
    g.fillRect(420, y + 17, hbW, 6);
    g.fillStyle = PAL.energy;
    g.fillRect(420, y + 17, hbW * (G.energy / 100), 6);
    drawText(g, '能量', 386, y + 13, PAL.uiDim, 11);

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
    // 弹幕期间的操作提示
    if (this.phase === 'enemyTurn' && this.bubble) {
      drawText(g, '方向键 移动灵魂 · Shift 排斥冲刺（-6能量）', 44, 468, PAL.uiDim, 12);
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
