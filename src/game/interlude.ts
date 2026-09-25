/* ============================================================
 * SCP-5000：绝对排斥 —— 插叙系统（Interlude）
 * 文字转场卡 + 三段可玩插叙：
 *   maria    「特鲁萨的帐篷」 —— 惊慌的民众与记者（原著下载文件0001-2）
 *   rampage  「被释放者」     —— 扮演 SCP-682 的破坏（原著：SCP-682 被释放）
 *   commander「无痛者」       —— Epsilon-6 指挥官刺痛检查（原著记录文件0001-1）
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, PAL, W, H, drawText, clamp, dist, rng,
  DialogBox, ChoiceBox, Particles, Timer, drawPanel, drawRule, drawCRT,
  isStory,
} from './core';
import { SPR, drawSprite } from './sprites';
import { TILES, drawTile } from './tiles';
import { playMusic, sfx, stopMusic } from './audio';

/* ============================================================
 * 插叙转场卡（文字过场）
 * ============================================================ */

interface CardLine { text: string; color?: string; big?: boolean; }

class InterludeCard implements Scene {
  t = 0;
  idx = 0;
  chars = 0;
  charT = 0;
  done = false;

  constructor(
    private title: string,
    private sub: string,
    private lines: CardLine[],
    private cb: () => void,
  ) {}

  update(dt: number) {
    this.t += dt;
    const line = this.lines[this.idx];
    if (!line) { this.finish(); return; }
    if (this.chars < line.text.length) {
      this.charT += dt * 26;
      while (this.charT >= 1 && this.chars < line.text.length) { this.charT -= 1; this.chars++; }
      if (Input.pressed('confirm') || Input.pressed('cancel')) this.chars = line.text.length;
    } else if (Input.pressed('confirm') || this.t > 14) {
      if (this.idx < this.lines.length - 1) { this.idx++; this.chars = 0; this.charT = 0; }
      else this.finish();
    }
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    this.cb();
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    // 尘埃
    g.globalAlpha = 0.18;
    for (let i = 0; i < 24; i++) {
      g.fillStyle = PAL.uiDim;
      const x = (i * 137 + this.t * 6) % W;
      const y = (i * 71 + Math.sin(this.t * 0.5 + i) * 8 + i * 19) % H;
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;

    drawText(g, '── 插 叙 ──', W / 2 - 46, 56, PAL.suit, 15, true);
    drawText(g, this.title, W / 2 - this.title.length * 11, 96, PAL.ui, 22, true);
    drawText(g, this.sub, W / 2 - this.sub.length * 6, 132, PAL.uiDim, 12);
    drawRule(g, 120, 158, W - 240, '#4a3b1c');

    const line = this.lines[this.idx];
    if (line) {
      const shown = line.text.slice(0, this.chars);
      const segs = shown.length > 30 ? [shown.slice(0, 30), shown.slice(30)] : [shown];
      let y = 220;
      for (const s of segs) {
        drawText(g, s, W / 2 - s.length * (line.big ? 11 : 7.5), y, line.color || PAL.ui, line.big ? 22 : 15, line.big);
        y += 30;
      }
    }
    if (this.chars >= (line?.text.length || 0) && Math.floor(this.t * 2) % 2 === 0) {
      drawText(g, '▼ Z', W - 52, H - 36, PAL.uiDim, 12);
    }
    drawText(g, `${this.idx + 1} / ${this.lines.length}`, 20, H - 30, '#2e353d', 10);
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 插叙一：特鲁萨的帐篷（记者 Maria Henderson）
 * ============================================================ */

interface Actor {
  x: number; y: number; sprite: string; dir?: 'left' | 'right';
  baseX?: number; baseY?: number; phase: number; vx: number;
}

class MariaScene implements Scene {
  t = 0;
  px = 96; py = 320;
  moving = false;
  animT = 0;
  dialog = new DialogBox();
  choice = new ChoiceBox();
  particles = new Particles();
  phase: 'roam' | 'finale' | 'out' = 'roam';
  talked = { doctor: false, soldier: false, refugee: false, patient: false };
  whiteFlash = 0;

  /* 静态演员 */
  doctor = { x: 320, y: 176 };
  soldier = { x: 470, y: 300, baseX: 470, phase: 0 };
  refugee = { x: 180, y: 300 };
  stretcher = { x: 372, y: 252 };

  constructor(private ctrl: EngineCtrl, private done: () => void) {}

  update(dt: number) {
    this.t += dt;
    this.particles.update(dt);
    if (this.whiteFlash > 0) this.whiteFlash -= dt;

    // GOC 士兵缓慢踱步
    this.soldier.x = this.soldier.baseX + Math.sin(this.t * 0.7 + this.soldier.phase) * 26;

    if (this.phase === 'out') return;
    if (this.dialog.active) { this.dialog.update(dt); return; }
    if (this.choice.active) { this.choice.update(dt); return; }

    // 剧情模式：自动走向下一个未交谈看的目标并交谈
    if (isStory()) {
      const order: [number, number][] = [];
      if (!this.talked.doctor) order.push([this.doctor.x, this.doctor.y]);
      if (!this.talked.soldier) order.push([this.soldier.x, this.soldier.y]);
      if (!this.talked.refugee) order.push([this.refugee.x, this.refugee.y]);
      order.push([this.stretcher.x, this.stretcher.y]);
      const [gx, gy] = order[0];
      const ddx = gx - this.px, ddy = gy - this.py;
      const dd = Math.hypot(ddx, ddy);
      if (dd < 46) {
        this.interact();
      } else {
        const spd = 118;
        const ux = ddx / dd, uy = ddy / dd;
        this.px = clamp(this.px + ux * spd * dt, 40, W - 40);
        this.py = clamp(this.py + uy * spd * dt, 150, H - 60);
        this.moving = true;
        this.animT += dt * 7;
      }
      return;
    }

    // 移动
    let dx = 0, dy = 0;
    if (Input.held.has('left')) dx -= 1;
    if (Input.held.has('right')) dx += 1;
    if (Input.held.has('up')) dy -= 1;
    if (Input.held.has('down')) dy += 1;
    this.moving = !!(dx || dy);
    if (this.moving) {
      const spd = 118;
      this.px = clamp(this.px + dx * spd * dt, 40, W - 40);
      this.py = clamp(this.py + dy * spd * dt, 150, H - 60);
      this.animT += dt * 7;
    }

    if (Input.pressed('confirm')) this.interact();
  }

  private near(x: number, y: number, r = 52): boolean {
    return dist(this.px, this.py - 16, x, y - 16) < r;
  }

  private interact() {
    if (this.near(this.doctor.x, this.doctor.y)) {
      if (!this.talked.patient) {
        this.dialog.open([
          '（军医抬起头，护目镜上全是雾。）三个小时，三十七个病人。药只剩两箱。',
          '上面说"任何情况下不得后送"。任何情况下。……我们以前不是这么干的。以前我们救人。',
        ], 'GOC军医', () => { this.talked.doctor = true; });
      } else {
        this.dialog.open('（他已经在处理下一个病人了。没有抬头。）', 'GOC军医');
      }
      return;
    }
    if (this.near(this.soldier.x, this.soldier.y)) {
      this.dialog.open([
        '（GOC 士兵握着枪，眼睛布满血丝。）记者小姐，别拍正脸——上面有令。',
        '听到薄荷味就喊我们。任何人的朋友、家人，开始散发出明显的薄荷味的时候，必须立即隔离。这是命令，没有例外。',
      ], 'GOC士兵', () => { this.talked.soldier = true; });
      return;
    }
    if (this.near(this.refugee.x, this.refugee.y)) {
      this.dialog.open([
        '（抱着孩子的母亲。她看你的时候，往后缩了一下。）你是电视台的？……电视上说的是真的吗？',
        '他们说的是真的吗——"封锁在家，别出门"？那外面那些枪声是冲着谁的？',
      ], '难民母亲', () => { this.talked.refugee = true; });
      return;
    }
    if (this.near(this.stretcher.x, this.stretcher.y)) {
      if (!this.talked.patient) {
        this.talked.patient = true;
        this.startFinale();
      }
      return;
    }
  }

  private startFinale() {
    this.phase = 'finale';
    this.dialog.open([
      '（担架上的男人在发抖。你俯身去听他说话——然后你闻到了。很淡，但 unmistakable。薄荷味。）',
      '（他的皮肤下面，有什么东西在动。）',
    ], '', () => {
      this.dialog.open('这有人不行了！准备好清除器！', 'GOC军医', () => {
        this.choice.open('直播信号还开着。镜头对着担架。', [
          { id: 'truth', label: '如实播报', sub: '全世界都应该知道发生了什么' },
          { id: 'calm', label: '移开镜头，安抚他们', sub: '有些东西不该被直播' },
        ], (id) => {
          const line = id === 'truth'
            ? '——重复先前由全球超自然联盟放出的公告，建议仍未撤离的居民尽快使用所有可以拿到的材料将自己封锁在家中。'
            : '——重复先前由全球超自然联盟放出的公告，情况、正在、好转。请留在室内，等待救援。一切都会……';
          this.dialog.open([
            line,
            '（任何仍在于灾区之内的人都建议小心留意自己周围的人。如果有任何的朋友或者家人开始散发出一种明显的、薄荷味的时候，他们就需要被立即隔离——）',
          ], '记者 玛丽亚', () => {
            sfx('static');
            this.whiteFlash = 1.2;
            this.particles.spawn(this.stretcher.x, this.stretcher.y - 20, 30, '#e8e6dd', 120, 3, 1);
            sfx('boom');
            this.phase = 'out';
            this.done();
          });
        });
      });
    });
  }

  draw(g: CanvasRenderingContext2D) {
    // 地面：草地
    for (let ty = 0; ty < 15; ty++) {
      for (let tx = 0; tx < 20; tx++) {
        drawTile(g, 'grass', tx * 32, ty * 32, this.t);
      }
    }
    // 地平线压暗
    const grd = g.createLinearGradient(0, 0, 0, 160);
    grd.addColorStop(0, 'rgba(10,12,16,0.85)');
    grd.addColorStop(1, 'rgba(10,12,16,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, 160);

    // 场景物
    drawSprite(g, 'p_tentmed', 120, 120);
    drawSprite(g, 'p_tentmed', 520, 120);
    const fireFrame = Math.floor(this.t * 3) % 2;
    drawSprite(g, fireFrame ? 'p_fire_1' : 'p_fire_0', this.refugee.x + 46, this.refugee.y + 20);
    // 火光
    const fg = g.createRadialGradient(this.refugee.x + 46, this.refugee.y, 4, this.refugee.x + 46, this.refugee.y, 70);
    fg.addColorStop(0, 'rgba(224,138,60,0.25)');
    fg.addColorStop(1, 'rgba(224,138,60,0)');
    g.fillStyle = fg;
    g.fillRect(this.refugee.x - 40, this.refugee.y - 80, 180, 160);

    drawSprite(g, 'p_stretcher', this.stretcher.x, this.stretcher.y + 8);
    drawSprite(g, 'npc_doctor', this.doctor.x, this.doctor.y);
    drawSprite(g, 'npc_gocs', this.soldier.x, this.soldier.y);
    drawSprite(g, 'npc_refugee', this.refugee.x, this.refugee.y);

    // 交互提示
    const targets: [number, number][] = [
      [this.doctor.x, this.doctor.y], [this.soldier.x, this.soldier.y],
      [this.refugee.x, this.refugee.y], [this.stretcher.x, this.stretcher.y],
    ];
    for (const [x, y] of targets) {
      if (this.near(x, y)) drawText(g, 'Z', x - 4, y - 58, PAL.yellow, 13, true);
    }

    // 玩家（Maria）
    const frame = this.moving ? (Math.floor(this.animT) % 2) : 0;
    drawSprite(g, `maria_${frame}`, this.px, this.py);

    this.particles.draw(g);

    // 白闪
    if (this.whiteFlash > 0) {
      g.globalAlpha = clamp(this.whiteFlash, 0, 1);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    // HUD
    drawText(g, '插叙 · 特鲁萨的帐篷 · 瑞士', 24, 20, PAL.uiDim, 12);
    drawText(g, '方向键移动 · Z 交谈', W - 170, 20, PAL.uiDim, 11);

    this.dialog.draw(g);
    this.choice.draw(g);
  
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 插叙二：被释放者（SCP-682）
 * ============================================================ */

interface Smashable { x: number; y: number; sprite: string; alive: boolean; w: number; h: number; label: string; }

class RampageScene implements Scene {
  t = 0;
  px = 90; py = 300;
  moving = false;
  animT = 0;
  particles = new Particles();
  shake = 0;
  bar = '';
  barT = 0;
  finished = false;
  spot = 0;
  monologueIdx = 0;

  targets: Smashable[] = [];
  soldiers: { x: number; y: number; vx: number; fled: boolean }[] = [];

  private monologues = [
    '我早就说过。你们才是恶心的那个。',
    '放我出来的，和关我的，穿着同一身制服。有趣。',
    '现在，连"收容"你们的耐心，我都没有了。',
    '（远处的直升机声。它终于来了。）',
  ];

  constructor(private ctrl: EngineCtrl, private done: () => void) {
    // 可破坏物：3 车 + 3 路障 + 2 货箱
    const defs: [number, number, string, string][] = [
      [300, 180, 'p_car', '汽车残骸'],
      [430, 260, 'p_car', '汽车残骸'],
      [560, 170, 'p_car', '汽车残骸'],
      [250, 330, 'p_bar', '路障'],
      [400, 380, 'p_bar', '路障'],
      [530, 330, 'p_bar', '路障'],
      [350, 120, 'p_crate', '补给箱'],
      [500, 420, 'p_crate', '补给箱'],
    ];
    this.targets = defs.map(([x, y, s, label]) => ({ x, y, sprite: s, alive: true, w: 44, h: 30, label }));
    this.soldiers = [
      { x: 280, y: 220, vx: 0, fled: false },
      { x: 470, y: 340, vx: 0, fled: false },
      { x: 580, y: 250, vx: 0, fled: false },
    ];
  }

  get destroyed() { return this.targets.filter((s) => !s.alive).length; }

  update(dt: number) {
    this.t += dt;
    this.particles.update(dt);
    if (this.shake > 0) this.shake -= dt;
    if (this.barT > 0) this.barT -= dt;
    if (this.finished) return;

    // 士兵逃跑
    for (const s of this.soldiers) {
      const d = dist(this.px, this.py - 14, s.x, s.y - 14);
      if (d < 150 && !s.fled) s.vx = -160;
      if (s.vx !== 0) {
        s.x += s.vx * dt;
        if (s.x < -30) s.fled = true;
      }
    }

    // 移动（剧情模式：自动碾向最近的目标）
    let dx = 0, dy = 0;
    if (isStory()) {
      let best: Smashable | null = null, bd = 1e9;
      for (const tg of this.targets) {
        if (!tg.alive) continue;
        const dd = dist(this.px, this.py - 10, tg.x, tg.y - 6);
        if (dd < bd) { bd = dd; best = tg; }
      }
      if (best) {
        const ddx = best.x - this.px, ddy = best.y - 10 - this.py;
        const dd = Math.hypot(ddx, ddy) || 1;
        dx = ddx / dd; dy = ddy / dd;
      }
    } else {
      if (Input.held.has('left')) dx -= 1;
      if (Input.held.has('right')) dx += 1;
      if (Input.held.has('up')) dy -= 1;
      if (Input.held.has('down')) dy += 1;
    }
    this.moving = !!(dx || dy);
    if (this.moving) {
      const spd = 128;
      this.px = clamp(this.px + dx * spd * dt, 60, W - 60);
      this.py = clamp(this.py + dy * spd * dt, 100, H - 70);
      this.animT += dt * 6;
    }

    // 破坏判定
    for (const tg of this.targets) {
      if (!tg.alive) continue;
      if (dist(this.px, this.py - 10, tg.x, tg.y - 6) < 46) {
        tg.alive = false;
        this.shake = 0.4;
        sfx(Math.random() < 0.5 ? 'boom' : 'shatter');
        this.particles.spawn(tg.x, tg.y - 10, 26, '#57544d', 130, 3, 0.9, 240);
        this.particles.spawn(tg.x, tg.y - 10, 12, '#e08a3c', 90, 2, 0.5);
        const n = this.destroyed;
        if (n === 1 || n === 3 || n === 5 || n === 7) {
          this.bar = this.monologues[this.monologueIdx++] || '';
          this.barT = 3.4;
        }
        if (n >= this.targets.length) this.finishRampage();
      }
    }
  }

  private finishRampage() {
    this.finished = true;
    this.bar = this.monologues[3];
    this.barT = 99;
    sfx('warn');
    setTimeout(() => {
      sfx('static');
      this.shake = 0.8;
      sfx('boom');
      this.done();
    }, 1600);
  }

  draw(g: CanvasRenderingContext2D) {
    g.save();
    if (this.shake > 0) g.translate((rng() - 0.5) * 8, (rng() - 0.5) * 8);

    // 地面：街道
    for (let ty = 0; ty < 15; ty++) {
      for (let tx = 0; tx < 20; tx++) {
        drawTile(g, ty < 3 ? 'sidewalk' : 'asphalt', tx * 32, ty * 32, this.t);
      }
    }
    // 天空压暗
    const grd = g.createLinearGradient(0, 0, 0, 110);
    grd.addColorStop(0, 'rgba(8,9,12,0.9)');
    grd.addColorStop(1, 'rgba(8,9,12,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, 110);

    // 目标物
    for (const tg of this.targets) {
      if (tg.alive) drawSprite(g, tg.sprite, tg.x, tg.y + tg.h);
    }
    // 士兵（逃跑）
    for (const s of this.soldiers) {
      if (s.fled) continue;
      const frame = s.vx !== 0 ? (Math.floor(this.t * 6) % 2) : 0;
      drawSprite(g, s.vx !== 0 ? `mtf_left_${frame}` : `mtf_down_${frame}`, s.x, s.y + 6);
      if (s.vx !== 0) drawText(g, '!', s.x - 3, s.y - 56, PAL.danger, 15, true);
    }

    // 玩家（682）
    const frame = this.moving ? (Math.floor(this.animT) % 2) : 0;
    drawSprite(g, `scp682_${frame}`, this.px, this.py + 8);

    this.particles.draw(g);

    // 探照灯（收尾）
    if (this.finished) {
      this.spot = Math.min(1, this.spot + 0.02);
      const cx = this.px, cy = this.py - 10;
      const sg = g.createRadialGradient(cx, cy, 8, cx, cy, 130);
      sg.addColorStop(0, `rgba(255,250,220,${0.45 * this.spot})`);
      sg.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = sg;
      g.fillRect(0, 0, W, H);
    }

    g.restore();

    // HUD
    drawText(g, '插叙 · 西海岸 · 某座城市', 24, 20, PAL.uiDim, 12);
    drawText(g, `破坏 ${this.destroyed}/${this.targets.length}`, W - 130, 20, '#6f9e50', 13, true);
    drawText(g, '方向键移动 · 走过去，碾碎它们', W - 250, H - 26, PAL.uiDim, 10);

    // 独白条
    if (this.barT > 0 && this.bar) {
      g.fillStyle = 'rgba(5,7,10,0.85)';
      g.fillRect(60, H - 68, W - 120, 34);
      g.strokeStyle = '#3a5a2a';
      g.strokeRect(60.5, H - 67.5, W - 121, 33);
      drawText(g, this.bar, W / 2 - this.bar.length * 7, H - 58, '#9fd08a', 14);
    }
  
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 插叙三：无痛者（Epsilon-6 指挥官）
 * ============================================================ */

class CommanderScene implements Scene {
  t = 0;
  px = 320; py = 330;
  dialog = new DialogBox();
  choice = new ChoiceBox();
  particles = new Particles();
  shake = 0;
  checked = 0;
  flinchDone = false;
  finishing = false;
  bloodFlash = 0;

  /* 9 名士兵：x 坐标、是否已检查、是否倒下 */
  soldiers: { x: number; checked: boolean; fallen: boolean; flinch: boolean }[] = [];

  constructor(private ctrl: EngineCtrl, private done: () => void) {
    for (let i = 0; i < 9; i++) {
      this.soldiers.push({ x: 108 + i * 54, checked: false, fallen: false, flinch: i === 7 });
    }
  }

  update(dt: number) {
    this.t += dt;
    this.particles.update(dt);
    if (this.shake > 0) this.shake -= dt;
    if (this.bloodFlash > 0) this.bloodFlash -= dt;
    if (this.finishing) return;
    if (this.dialog.active) { this.dialog.update(dt); return; }
    if (this.choice.active) { this.choice.update(dt); return; }

    // 左右移动（剧情模式：自动走向下一个未检查的士兵）
    let dx = 0;
    if (isStory()) {
      const i = this.nearSoldier();
      if (i >= 0) {
        this.interact();
        return;
      }
      for (const s of this.soldiers) {
        if (!s.checked && !s.fallen) { dx = s.x > this.px ? 1 : -1; break; }
      }
    } else {
      if (Input.held.has('left')) dx -= 1;
      if (Input.held.has('right')) dx += 1;
    }
    this.px = clamp(this.px + dx * 128 * dt, 60, W - 60);

    if (Input.pressed('confirm')) this.interact();
  }

  private nearSoldier(): number {
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (!s.checked && !s.fallen && Math.abs(s.x - this.px) < 30) return i;
    }
    return -1;
  }

  private interact() {
    const i = this.nearSoldier();
    if (i < 0) return;
    const s = this.soldiers[i];
    s.checked = true;
    this.checked++;
    sfx('slash');
    this.particles.spawn(s.x, 150, 8, '#a8323c', 60, 2, 0.5, 200);

    if (!s.flinch) {
      let line: string;
      if (i === 0) line = '（你把匕首刺向第一名士兵的肩部。士兵无反应。血珠顺着刀尖滴下来。他没有皱一下眉。）指挥官：（对队列）现在开始检查。';
      else if (i === 2) line = '（第三个。没有反应。很好。他们都没有反应。）你收刀的手很稳。稳得让你自己害怕。';
      else if (i === 5) line = '（第六个。还是没有反应。他们不是感觉不到疼——他们是不再"应该"感觉疼。第二份文件读过之后，连痛觉都成了多余的东西。）';
      else if (i === 8) line = '（第九个。无可见反应。）指挥官：好了。检查完毕。出发。';
      else line = `（士兵 ${i + 1} 号。无反应。刀口整齐。他的眼睛望着你身后的虚空。）`;

      if (i === 8) {
        this.dialog.open(line, '指挥官', () => {
          this.finishing = true;
          this.done();
        });
      } else {
        this.dialog.open(line, '');
      }
    } else {
      // 8号：畏缩 → 处决
      this.dialog.open([
        '士兵 8 号：呃啊！',
        '（他畏缩了。整个队列第一次有了动静。）',
        '指挥官：（大吼）抓到个活的了！',
      ], '指挥官', () => {
        this.choice.open('全体举枪，瞄准士兵 8 号。', [
          { id: 'fire', label: '下令开火', sub: '指令是清楚的', danger: true },
          { id: 'away', label: '移开视线', sub: '至少，别看着他', danger: true },
        ], (id) => {
          sfx('boom');
          this.shake = 0.5;
          this.bloodFlash = 0.7;
          s.fallen = true;
          if (id === 'away') {
            this.dialog.open('（你移开了视线。枪声在你背后响起，九次。队列纹丝不动。指令是清楚的。你只是……看不了。）', '指挥官');
          } else {
            this.dialog.open('（枪声整齐得像一次心跳。士兵 8 号倒在了地上。没有人低头看。你也没有。）', '指挥官');
          }
        });
      });
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.save();
    if (this.shake > 0) g.translate((rng() - 0.5) * 7, (rng() - 0.5) * 7);

    // 荒地
    for (let ty = 0; ty < 15; ty++) {
      for (let tx = 0; tx < 20; tx++) {
        drawTile(g, ty < 4 ? 'dirt' : 'grass', tx * 32, ty * 32, this.t);
      }
    }
    const grd = g.createLinearGradient(0, 0, 0, 130);
    grd.addColorStop(0, 'rgba(12,12,14,0.8)');
    grd.addColorStop(1, 'rgba(12,12,14,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, 130);

    // 士兵队列
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (s.fallen) {
        // 倒地
        g.save();
        g.translate(s.x, 158);
        g.rotate(Math.PI / 2);
        drawSprite(g, 'mtf_down_0', 0, 12);
        g.restore();
        drawSprite(g, 'p_blood', s.x, 168);
      } else {
        drawSprite(g, 'mtf_down_0', s.x, 168);
        if (s.checked) {
          drawText(g, '·', s.x - 2, 118, PAL.uiDim, 12);
          drawSprite(g, 'p_blood', s.x - 8, 150);
        }
      }
      drawText(g, `${i + 1}`, s.x - 3, 100, s.checked ? '#3a5a2a' : PAL.uiDim, 11);
    }

    // 玩家（指挥官）
    drawSprite(g, 'npc_commander', this.px, this.py);

    // 交互提示
    const near = this.nearSoldier();
    if (near >= 0) {
      drawText(g, 'Z', this.soldiers[near].x - 3, this.py - 130, PAL.yellow, 13, true);
    }

    this.particles.draw(g);
    g.restore();

    if (this.bloodFlash > 0) {
      g.globalAlpha = clamp(this.bloodFlash, 0, 1) * 0.35;
      g.fillStyle = PAL.danger;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    // HUD
    drawText(g, '插叙 · 某处荒地 · MTF Epsilon-6「乡里愚人」', 24, 20, PAL.uiDim, 12);
    drawText(g, `已检查 ${this.checked}/9`, W - 120, 20, PAL.danger, 13, true);
    drawText(g, '←→ 移动 · Z 刺入肩部（检查）', W - 230, H - 26, PAL.uiDim, 10);

    this.dialog.draw(g);
    this.choice.draw(g);
  
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 插叙装配器
 * ============================================================ */

type InterludeId = 'maria' | 'rampage' | 'commander';

export function makeInterlude(id: InterludeId, ctrl: EngineCtrl, done: () => void): Scene {
  const finish = () => {
    stopMusic();
    done();
  };

  const afterIntro = () => {
    ctrl.pop(); // 弹出转场卡
    let game: Scene;
    if (id === 'maria') {
      playMusic('interlude');
      game = new MariaScene(ctrl, () => {
        // 结束卡
        const out = new InterludeCard(
          '特鲁萨的帐篷', '—— 插叙 · 终 ——',
          [
            { text: '（传输被切断。之后我才发现，所有地方的电视就是这时停的。互联网也一样。）', color: PAL.uiDim },
            { text: '世界在几秒钟内变成了瞎子。', big: true, color: PAL.suit },
          ],
          () => { ctrl.pop(); ctrl.pop(); finish(); },
        );
        ctrl.push(out);
      });
    } else if (id === 'rampage') {
      playMusic('rampage');
      game = new RampageScene(ctrl, () => {
        const out = new InterludeCard(
          '被释放者', '—— 插叙 · 终 ——',
          [
            { text: '【相关异常 · 基金会采取的行动】', color: PAL.cyan },
            { text: 'SCP-682：被释放。', big: true, color: '#6f9e50' },
            { text: '（数据库的表格里，只有这四个字。没有原因，没有后续。不需要。）', color: PAL.uiDim },
          ],
          () => { ctrl.pop(); ctrl.pop(); finish(); },
        );
        ctrl.push(out);
      });
    } else {
      playMusic('interlude');
      game = new CommanderScene(ctrl, () => {
        const out = new InterludeCard(
          '无痛者', '—— 插叙 · 终 ——',
          [
            { text: '（MTF Epsilon-6 收拾好物资离开了区域，在原地留下了死亡士兵的尸体。）', color: PAL.uiDim },
            { text: '你准备从尸体上回收武器和基础医疗补给，之后尽量把他埋了。', color: PAL.uiDim },
            { text: '结束语：妈的毫无头绪。', big: true, color: PAL.suit },
          ],
          () => { ctrl.pop(); ctrl.pop(); finish(); },
        );
        ctrl.push(out);
      });
    }
    ctrl.push(game);
  };

  if (id === 'maria') {
    return new InterludeCard(
      '特鲁萨的帐篷', '瑞士 · GOC 疏散营地 · 2020年1月',
      [
        { text: '这不是皮特罗·威尔逊的故事。', color: PAL.uiDim },
        { text: '这是同一时刻，地球另一端的故事。', color: PAL.uiDim },
        { text: '你现在是记者 Maria Henderson。', big: true, color: PAL.yellow },
        { text: '（记者 Maria Henderson 正在 GOC 的疏散帐篷内进行着报导。滚动的标题表明她目前正在报导瑞士特鲁萨的郊区。她的后方可见正在治疗病人的、穿有全方位保护装备的医生。）', color: PAL.uiDim },
      ],
      afterIntro,
    );
  }
  if (id === 'rampage') {
    return new InterludeCard(
      '被释放者', '西海岸 · 某座正在死亡的城市',
      [
        { text: '收容无效。收容从来就没对它有效过。', color: PAL.uiDim },
        { text: '现在，它自由了。而在它眼里——', color: PAL.uiDim },
        { text: '你们才是恶心的。', big: true, color: '#6f9e50' },
        { text: '（你现在扮演 SCP-682。目标：碾碎视线里的一切。）', color: PAL.cyan },
      ],
      afterIntro,
    );
  }
  return new InterludeCard(
    '无痛者', '某处荒地 · MTF Epsilon-6「乡里愚人」',
    [
      { text: '他们不是感觉不到疼痛。', color: PAL.uiDim },
      { text: '他们只是不再"应该"感觉到疼痛。', color: PAL.uiDim },
      { text: '你现在是 Epsilon-6 的指挥官。', big: true, color: PAL.danger },
      { text: '（指令：对列队人员逐一进行"确认检查"。用匕首。刺入肩部。观察反应。）', color: PAL.uiDim },
    ],
    afterIntro,
  );
}
