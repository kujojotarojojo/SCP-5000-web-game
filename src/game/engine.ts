/* ============================================================
 * SCP-5000：绝对排斥 —— 游戏引擎
 * 场景栈 / 主循环 / 标题 / 游戏结束 / 双结局 / 制作名单
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, setG, resetG, newGame, PAL, W, H, drawText, clamp, rng, gameSpeed,
  loadSave, hasAnySave, loadCfg, CFG, readMeta, writeMeta, Meta, saveCfg,
  registerBlip, registerSfxHooks, Timer, drawPanel, drawRule, drawCRT, wrapText,
  DIFFS, curDiff, isStory, playerName, sfxMenu, sfxDeny,
  KeyName, keyDisplayName, primaryKeyOf,
} from './core';
import { KeybindScene, ACTIONS } from './keybind';
import { initSprites, SPR, drawSprite } from './sprites';
import { initTiles } from './tiles';
import { sfx, playMusic, stopMusic, AudioSys } from './audio';
import { OverworldScene } from './overworld';
import { MenuScene } from './menu';
import { DOC_COUNT } from './story';
import { BossRushScene, rushAllClear } from './bossrush';
import { RecordsScene, SettingsScene } from './records';
import { buildEndingLines, EndLine } from './ending_text';
import {
  unlockAch, noteDeath, noteEnding, mergeRunTotals, updateAchToasts, achToasts,
  registerAchToastHook, AchievementDef, ACHIEVEMENTS,
} from './achieve';

/* ============================================================
 * 标题场景
 * ============================================================ */

class TitleScene implements Scene {
  sel = 0;
  t = 0;
  opts: { id: string; label: string }[] = [];
  dust: { x: number; y: number; v: number; s: number }[] = [];
  /* 构造时缓存（避免每帧读 localStorage） */
  private badge = '';
  private rushBadge = false;
  private achCount = 0;

  constructor(private eng: Engine, private canContinue: boolean) {
    for (let i = 0; i < 40; i++) {
      this.dust.push({ x: rng() * W, y: rng() * H, v: 6 + rng() * 14, s: rng() < 0.3 ? 2 : 1 });
    }
    const meta = readMeta();
    if (meta.trueEnd) this.badge = '◆ 真相 · 已抵达 ◆';
    else if (meta.endedA) this.badge = '◆ 结局A · 为什么 ◆';
    else if (meta.endedB) this.badge = '◆ 结局B · 寂静 ◆';
    this.rushBadge = rushAllClear();
    this.achCount = meta.achievements?.length || 0;
  }

  update(dt: number) {
    this.t += dt;
    for (const d of this.dust) {
      d.y -= d.v * dt;
      if (d.y < -4) { d.y = H + 4; d.x = rng() * W; }
    }
    this.opts = [
      { id: 'new', label: G.docs.length > 0 || G.flags.suited ? '新的旅程' : '开始游戏' },
      ...(this.canContinue ? [{ id: 'continue', label: '继续 · 上次的记录' }] : []),
      { id: 'rush', label: '挑战 · BOSS RUSH' },
      { id: 'records', label: '档案 · 记录' },
      { id: 'help', label: '操作说明' },
      { id: 'settings', label: '系统设置' },
    ];
    const n = this.opts.length;
    if (Input.pressed('left') && this.sel % 2 === 1) { this.sel--; sfx('menu'); }
    if (Input.pressed('right') && this.sel % 2 === 0 && this.sel + 1 < n) { this.sel++; sfx('menu'); }
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfx('menu'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfx('menu'); }
    if (Input.pressed('confirm')) {
      sfx('confirm');
      const o = this.opts[this.sel];
      if (o.id === 'new') {
        resetG();
        // 新流程：命名（彩蛋） → 难度/剧情模式 → 序章
        this.eng.push(new NameScene(this.eng));
      } else if (o.id === 'continue') {
        const sv = loadSave();
        if (sv) {
          setG(sv);
          this.eng.startGame(null);
        }
      } else if (o.id === 'rush') {
        this.eng.push(new BossRushScene(this.eng, 'title'));
      } else if (o.id === 'records') {
        this.eng.push(new RecordsScene(this.eng));
      } else if (o.id === 'settings') {
        this.eng.push(new SettingsScene(this.eng));
      } else if (o.id === 'help') {
        this.eng.push(new HelpScene(this.eng));
      }
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    // 地平线微光
    const horizon = g.createLinearGradient(0, H * 0.55, 0, H);
    horizon.addColorStop(0, 'rgba(216,164,58,0)');
    horizon.addColorStop(1, 'rgba(216,164,58,0.05)');
    g.fillStyle = horizon;
    g.fillRect(0, 0, W, H);
    // 尘埃
    for (const d of this.dust) {
      g.globalAlpha = 0.25;
      g.fillStyle = PAL.suit;
      g.fillRect(d.x, d.y, d.s, d.s);
    }
    g.globalAlpha = 1;

    // 护具剪影 + 呼吸光晕
    const breathe = Math.sin(this.t * 1.6);
    const spr = SPR['wilson_down_0'];
    if (spr) {
      const glow = 0.22 + breathe * 0.09;
      const grd = g.createRadialGradient(W / 2, 230, 8, W / 2, 230, 150);
      grd.addColorStop(0, `rgba(216,164,58,${0.5 * glow + 0.15})`);
      grd.addColorStop(1, 'rgba(216,164,58,0)');
      g.globalAlpha = 1;
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      drawSprite(g, 'wilson_down_0', W / 2, 236 + breathe * 1.5, 0.92);
    }

    // 标题（双层阴影 + 描边）
    drawText(g, 'SCP-5000', W / 2 - 104, 62, '#3a2c10', 34, true);
    drawText(g, 'SCP-5000', W / 2 - 105, 60, PAL.suit, 34, true);
    drawText(g, '绝 对 排 斥', W / 2 - 87, 108, PAL.ui, 26, true);
    // 副题装饰线
    drawRule(g, W / 2 - 150, 146, 118, '#4a3b1c');
    drawText(g, 'WHY?', W / 2 - 24, 158, '#3a4148', 13);
    drawRule(g, W / 2 + 32, 146, 118, '#4a3b1c');

    // 通关徽记（构造时缓存）
    if (this.badge) drawText(g, this.badge, W / 2 - this.badge.length * 6.5, 288, PAL.cyan, 13);
    // BOSS RUSH 全清徽章
    if (this.rushBadge) {
      const rb = '◆ 收容协议 · 清缴完成 ◆';
      drawText(g, rb, W / 2 - rb.length * 6, this.badge ? 306 : 288, PAL.yellow, 11, true);
    }
    // 成就进度角标
    if (this.achCount > 0) {
      const at = `◆ 成就 ${this.achCount}/${ACHIEVEMENTS.length}`;
      drawText(g, at, W - at.length * 6.5 - 16, H - 60, '#5a6a76', 10);
    }

    // 菜单（两列网格）
    this.opts.forEach((o, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = W / 2 + (col === 0 ? -110 : 110);
      const y = 330 + row * 36;
      const on = i === this.sel;
      if (on) {
        const wBox = o.label.length * 16 + 44;
        drawPanel(g, cx - wBox / 2, y - 6, wBox, 28, { alpha: 0.4, border: PAL.suit, accent: 'none' });
        drawText(g, '❤', cx - wBox / 2 + 8, y + 1, PAL.soul, 14);
      }
      drawText(g, o.label, cx - o.label.length * 8 + (on ? 6 : 0), y, on ? PAL.yellow : PAL.uiDim, 15, on);
    });

    drawText(g, '基于 SCP Foundation 世界观 · 原作：Tanhony · CC BY-SA 3.0', 60, H - 38, '#3f4750', 10);
    drawText(g, '内容预警：暴力 · 存在恐怖 · 灭世叙事', 150, H - 22, '#3f4750', 10);
    drawCRT(g, this.t);
  }
}

/* ---------------- 帮助（滚轮 / 方向键 平滑滚动） ---------------- */
class HelpScene implements Scene {
  t = 0;
  /** 当前滚动偏移（平滑趋近 target） */
  private scroll = 0;
  private scrollTarget = 0;
  private contentH = 0;
  private maxScroll = 0;
  /** 键盘滚动键持续按住计时 */
  private keyHold = 0;

  constructor(private eng: Engine) {}

  update(dt: number) {
    this.t += dt;
    // 尺寸（首帧或内容变化时重算）
    if (this.contentH <= 0) this.measure();
    // 鼠标滚轮：像素级平滑滚动
    const w = Input.takeWheel();
    if (w !== 0) this.scrollTarget = clamp(this.scrollTarget + w * 0.55, 0, this.maxScroll);
    // 方向键：按住持续滚动（首按 0.12s 加速起步）
    let kv = 0;
    if (Input.held.has('up')) kv -= 1;
    if (Input.held.has('down')) kv += 1;
    if (kv !== 0) {
      this.keyHold += dt;
      const spd = 170 + Math.min(this.keyHold, 0.5) * 260; // 170→300 px/s
      this.scrollTarget = clamp(this.scrollTarget + kv * spd * dt, 0, this.maxScroll);
    } else {
      this.keyHold = 0;
    }
    // 平滑趋近（指数衰减，帧率无关）
    const k = 1 - Math.exp(-14 * dt);
    this.scroll += (this.scrollTarget - this.scroll) * k;
    if (Math.abs(this.scrollTarget - this.scroll) < 0.4) this.scroll = this.scrollTarget;

    if (this.t > 0.3 && (Input.pressed('cancel') || Input.pressed('confirm'))) {
      sfx('cancel');
      this.eng.pop();
    }
  }

  /** 计算内容总高度与最大滚动量 */
  private measure() {
    // 按键区 7 行 ×27px（自 y=68 起，自定义键位时多一行提示）+ 分隔线 16px + 说明区行 ×21px
    const extra = ACTIONS.some((a) => !!CFG.keymap?.[a]) ? 24 : 0;
    const keysH = 7 * 27 + extra;
    const notesH = HELP_NOTES.length * 21;
    this.contentH = 68 + keysH + 16 + notesH + 12;
    // 视口：标题下沿(60) → 底部提示条上沿(452)
    this.maxScroll = Math.max(0, this.contentH - 392);
  }

  draw(g: CanvasRenderingContext2D) {
    if (this.contentH <= 0) this.measure();
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    drawText(g, '操 作 说 明', W / 2 - 52, 22, PAL.suit, 20, true);
    drawRule(g, W / 2 - 140, 48, 120, '#4a3b1c');
    // 底部提示条背景（半透明渐变，保证提示永远可读）
    const fadeGrd = g.createLinearGradient(0, 436, 0, 464);
    fadeGrd.addColorStop(0, 'rgba(2,3,4,0)');
    fadeGrd.addColorStop(1, 'rgba(2,3,4,0.92)');
    g.fillStyle = fadeGrd;
    g.fillRect(0, 436, W, 44);

    const s = Math.round(this.scroll);

    // ---- 滚动内容（裁剪视口 60..452） ----
    g.save();
    g.beginPath();
    g.rect(0, 60, W, 392);
    g.clip();
    g.translate(0, -s);

    // 按键胶囊（动态反映自定义键位；别名始终保留）
    const key = (x: number, y: number, label: string) => {
      const w = Math.max(34, label.length * 8 + 12);
      g.fillStyle = '#1a2027';
      g.fillRect(x, y, w, 18);
      g.strokeStyle = '#3a434d';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, w - 1, 17);
      drawText(g, label, x + 6, y + 4, PAL.cyan, 11, true);
      return w;
    };
    const moved = ACTIONS.some((a) => !!CFG.keymap?.[a]);
    const pk = (a: KeyName) => keyDisplayName(primaryKeyOf(a));
    const rows: [string[], string][] = moved
      ? [
          [['↑↓←→ / WASD'], '移动 · 战斗中移动灵魂 · 本页可滚动'],
          [[pk('confirm'), '回车', '空格'], `互动 · 对话 · 确认 · 攻击条停顿（自定义：${pk('confirm')}）`],
          [[pk('cancel'), 'Esc'], '取消 · 关闭（自定义：' + pk('cancel') + '）'],
          [[pk('menu'), 'Ctrl'], '菜单（状态 / 物品 / 档案 / 系统 / 键位）'],
          [[`按住 ${pk('filter')}`], '认知过滤（隐身潜行，耗能量）/ 战斗中：排斥冲刺'],
          [['F'], '全屏切换（画面更大更清楚）'],
          [['鼠标滚轮'], '滚动本页说明（方向键 ↑↓ 也可以）'],
        ]
      : [
          [['方向键', 'WASD'], '移动 · 战斗中移动灵魂 · 本页可滚动'],
          [['Z', '回车', '空格'], '互动 · 对话 · 确认 · 攻击条停顿'],
          [['X', 'Esc'], '取消 · 关闭'],
          [['C', 'Ctrl'], '菜单（状态 / 物品 / 档案 / 系统）'],
          [['按住 Shift'], '认知过滤（隐身潜行，耗能量）/ 战斗中：排斥冲刺'],
          [['F'], '全屏切换（画面更大更清楚）'],
          [['鼠标滚轮'], '滚动本页说明（方向键 ↑↓ 也可以）'],
        ];
    let y = 68;
    for (const [keys, desc] of rows) {
      let x = 46;
      for (const k of keys) x += key(x, y, k) + 6;
      drawText(g, desc, x + 8, y + 4, PAL.ui, 12);
      y += 27;
    }
    if (moved) {
      drawText(g, '◈ 当前为自定义键位（菜单·系统页·键位设置可调整 / C 恢复默认）', 46, y + 2, PAL.cyan, 11);
      y += 24;
    }
    drawRule(g, 46, y + 4, W - 92);
    y += 16;
    for (const [a, b] of HELP_NOTES) {
      if (a) drawText(g, a, 46, y, PAL.suit, 12, true);
      drawText(g, b, 130, y, PAL.ui, 12);
      y += 21;
    }
    // 内容底部留白
    y += 12;
    g.restore();

    // ---- 滚动条（右侧细条，仅在可滚动时显示） ----
    if (this.maxScroll > 0) {
      const trackY = 62, trackH = 388;
      g.fillStyle = 'rgba(58,67,77,0.35)';
      g.fillRect(W - 10, trackY, 3, trackH);
      const thumbH = Math.max(36, trackH * (392 / this.contentH));
      const thumbY = trackY + (trackH - thumbH) * (this.scroll / this.maxScroll);
      g.fillStyle = 'rgba(216,164,58,0.65)';
      g.fillRect(W - 10, Math.round(thumbY), 3, Math.round(thumbH));
    }

    // ---- 底部固定提示 ----
    drawText(g, '按 X 返回', W / 2 - 36, H - 22, PAL.uiDim, 12);
    // 未滚到底时：闪烁的「下滑」提示
    if (this.scroll < this.maxScroll - 8 && this.maxScroll > 0) {
      const blink = Math.floor(this.t * 2.2) % 2 === 0;
      if (blink) {
        drawText(g, '▼ 滚轮 / ↓ 查看更多', W / 2 - 84, H - 42, '#6b7580', 11);
      }
    } else if (this.maxScroll > 0 && this.scroll > 8) {
      drawText(g, '● 已到底部 · 顶部反向滚动', W / 2 - 92, H - 42, '#3f4750', 10);
    }
    drawCRT(g, this.t);
  }
}

/** 帮助页说明条目（标题, 内容） */
const HELP_NOTES: [string, string][] = [
  ['战斗', '战斗·行动·物品·仁慈。用「行动」化解敌意，名字变黄后即可饶恕。'],
  ['', '杀与不杀，都会被记住——饶恕会提升「意志」，生命上限随之增长。'],
  ['意图', '选单阶段会预告敌人下一招与应对提示——看仔细再选。'],
  ['灵魂协议', '敌人可能劫持你的认知核心（SOUL）——红自由/黄脉冲/蓝跳跃/'],
  ['', '绿格挡/紫轨道/青静止。你无法自行切换，只能适应。'],
  ['序章', '没有护具时：没有武器，没有过滤。被看见就是死。'],
  ['难度', '开局可选简单/普通/困难；简单模式弹幕更疏、驯服更快。'],
  ['剧情模式', '自动对话/选择/战斗（含自动躲避）。菜单·系统页可随时开关。'],
  ['插叙', '有些故事不属于威尔逊。轮到别人讲故事时，你自会知道。'],
  ['存档', '发光的终端（记录点）：全回复 + 存档 + 充满能量。'],
  ['能量/精神', '认知过滤与冲刺消耗能量；精神过低会产生幻觉。'],
  ['按键失灵？', '请把输入法切换为英文(EN)，或点击一次游戏画面，'],
  ['', '或使用页面上的「虚拟按键」。'],
];

/* ============================================================
 * 游戏结束
 * ============================================================ */

class GameOverScene implements Scene {
  t = 0;
  constructor(private eng: Engine) {
    // 死亡记账：周目计数 + 生涯累计（在读档还原 G 之前完成）
    G.deaths = (G.deaths || 0) + 1;
    noteDeath();
    mergeRunTotals();
  }
  update(dt: number) {
    this.t += dt;
    if (this.t > 1.2 && Input.pressed('confirm')) {
      sfx('confirm');
      const sv = loadSave();
      if (sv) {
        setG(sv);
        this.eng.startGame(null, true);
      } else {
        resetG();
        this.eng.startGame('boot');
      }
    }
    if (this.t > 1.2 && Input.pressed('cancel')) {
      this.eng.toTitle();
    }
  }
  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    // 碎裂的心
    const cx = W / 2, cy = 170;
    const spr = SPR.heart;
    if (this.t < 0.7) {
      g.globalAlpha = clamp(1 - this.t, 0, 1);
      g.drawImage(spr, cx - spr.width / 2, cy - spr.height / 2);
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const d = 24 + Math.min(1, this.t) * 130;
      g.fillStyle = PAL.soul;
      const fall = Math.max(0, this.t - 0.5) * 200;
      g.fillRect(cx + Math.cos(a) * d - 2, cy + Math.sin(a) * d + fall - 2, 5, 5);
    }
    drawText(g, '皮特罗·威尔逊', W / 2 - 72, 250, PAL.uiDim, 14);
    drawText(g, '还不能在这里停下。', W / 2 - 87, 276, PAL.ui, 18, true);
    drawText(g, '世界还欠你一个答案。', W / 2 - 87, 306, PAL.suit, 14);
    const diff = curDiff();
    if (diff !== undefined && G.flags?.difficulty) {
      drawText(g, `难度：${diff.label}${isStory() ? ' · 剧情模式' : ''}`, W / 2 - 80, 326, PAL.uiDim, 12);
    }
    if (this.t > 1.2) {
      const blink = Math.floor(this.t * 2) % 2 === 0;
      if (blink) {
        drawPanel(g, W / 2 - 130, 348, 260, 56, { alpha: 0.55, border: '#2a3038', accent: 'none' });
        drawText(g, 'Z —— 坚持（读取记录）', W / 2 - 100, 358, PAL.cyan, 14, true);
        drawText(g, 'X —— 放弃（返回标题）', W / 2 - 100, 384, PAL.uiDim, 12);
      }
    }
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 结局
 * ============================================================ */

class EndingScene implements Scene {
  t = 0;
  lines: EndLine[] = [];
  idx = 0;
  phase: 'text' | 'credits' = 'text';
  creditsT = 0;
  isTrue = false;

  constructor(private eng: Engine, private id: 'A' | 'B') {
    this.isTrue = id === 'A' && G.docs.length >= DOC_COUNT;
    this.lines = buildEndingLines(id, this.isTrue);
    this.phase = 'text';
  }

  update(dt: number) {
    this.t += dt;
    if (this.phase === 'text') {
      if (Input.pressed('confirm')) {
        sfx('confirm');
        this.idx++;
        if (this.idx >= this.lines.length) this.toCredits();
        return;
      }
      // 剧情模式：结局文本自动推进
      if (isStory() && this.t > 4.2) {
        sfx('confirm');
        this.idx++;
        if (this.idx >= this.lines.length) this.toCredits();
        else this.t = 0;
      }
    } else if (this.phase === 'credits') {
      this.creditsT += dt;
      if (this.creditsT > 3 && Input.pressed('confirm')) {
        this.eng.toTitle();
      }
    }
  }

  private toCredits() {
    this.phase = 'credits';
    this.creditsT = 0;
    playMusic(this.id === 'A' ? 'endA' : 'endB');
    const meta: Meta = readMeta();
    if (this.id === 'A') meta.endedA = true; else meta.endedB = true;
    if (this.isTrue) meta.trueEnd = true;
    writeMeta(meta);
    G.flags['ended'] = this.id;
    // 记录室：结局图鉴 + 成就 + 生涯累计
    noteEnding(this.id, this.isTrue);
    mergeRunTotals();
  }

  draw(g: CanvasRenderingContext2D) {
    const white = this.id === 'A';
    g.fillStyle = white ? '#06070a' : '#040507';
    if (this.phase === 'text' && this.t < 1.2) {
      g.fillStyle = '#ffffff';
    }
    g.fillRect(0, 0, W, H);

    if (this.phase === 'text') {
      // 星尘
      g.globalAlpha = 0.3;
      for (let i = 0; i < 60; i++) {
        const a = i * 137.5;
        const x = (i * 97 + Math.sin(this.t + i) * 3) % W;
        const y = (i * 61 + a) % H;
        g.fillStyle = i % 5 === 0 ? PAL.suit : '#39424d';
        g.fillRect(x, y, 1, 1);
      }
      g.globalAlpha = 1;

      const ln = this.lines[Math.min(this.idx, this.lines.length - 1)];
      const fade = clamp(this.t * 2, 0, 1);
      g.globalAlpha = fade;
      if (ln.big) {
        drawText(g, ln.text, W / 2 - ln.text.length * 11, 220, ln.color || PAL.ui, 22, true);
      } else {
        const shown = ln.text;
        const maxChars = 34;
        const chunks: string[] = [];
        for (let i = 0; i < shown.length; i += maxChars) chunks.push(shown.slice(i, i + maxChars));
        let y = 200;
        for (const c of chunks) {
          drawText(g, c, W / 2 - c.length * 7.5, y, ln.color || PAL.ui, 15);
          y += 24;
        }
      }
      g.globalAlpha = 1;
      if (Math.floor(this.t * 2) % 2 === 0 && this.t > 0.8) {
        drawText(g, '▼', W - 40, H - 36, PAL.uiDim, 12);
      }
      drawText(g, `${this.idx + 1} / ${this.lines.length}`, 20, H - 30, '#2e353d', 10);
    } else {
      // 制作名单
      g.fillStyle = '#020304';
      g.fillRect(0, 0, W, H);
      const credits: [string, string][] = [
        ['', ''],
        ['SCP-5000 · 绝对排斥', ''],
        ['—— 为什么？ ——', ''],
        ['', ''],
        ['原案与世界观', 'SCP-5000 by Tanhony'],
        ['改编', '叙事生存 RPG · 传说之下式战斗'],
        ['', ''],
        ['程序 / 像素 / 音乐', '程序化生成（无外部素材）'],
        ['引擎', 'Canvas 2D · WebAudio 芯片合成器 v2'],
        ['', ''],
        ['皮特罗·威尔逊', '一个不存在的人'],
        ['以及屏幕前的你', '替他看看那个天空'],
        ['', ''],
        ['本作基于 SCP Foundation 世界观', '遵守 CC BY-SA 3.0 协议'],
        ['scp-wiki.net · scp-wiki.wikidot.com', ''],
        ['', ''],
        ['', '感谢游玩。'],
        ['', ''],
      ];
      const scroll = this.creditsT * 34;
      let y = H - scroll + 40;
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      for (const [a, b] of credits) {
        if (a) drawText(g, a, W / 2 - a.length * 8, y, a.includes('SCP') || a.includes('感谢') ? PAL.suit : PAL.ui, 16, true);
        if (b) drawText(g, b, W / 2 - b.length * 5.5, y + 24, PAL.uiDim, 11);
        y += 52;
      }
      g.restore();
      if (this.creditsT > 3 && Math.floor(this.t * 2) % 2 === 0) {
        drawText(g, '按 Z 返回标题', W / 2 - 48, H - 30, PAL.uiDim, 12);
      }
      if (this.isTrue) {
        drawText(g, '◆ 真相档案「为什么」已解锁 ◆', W / 2 - 110, 30, PAL.cyan, 12, true);
      }
    }
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 命名画面（Undertale 式 · 输入特定名字触发彩蛋）
 * ============================================================ */

interface NameEgg { keys: string[]; type: 'deny' | 'warn' | 'flavor'; text: string; }

const NAME_EGGS: NameEgg[] = [
  { keys: ['579'], type: 'deny', text: '【数据删除】这个名字无法被注册。请重新输入。' },
  { keys: ['O5', 'o5'], type: 'deny', text: 'O5 议会不会批准你的注册。换一个。' },
  { keys: ['普纽玛', 'PNEUMA', 'pneuma'], type: 'warn', text: '这个名字会引来注视。真的要用吗？' },
  { keys: ['055'], type: 'flavor', text: '你输入了什么？……算了，反正也没有人能记住它。就用这个吧。（还是说，你刚才输入的是别的什么？）' },
  { keys: ['皮特罗', '威尔逊', 'PIETRO', 'WILSON', 'pietro', 'wilson'], type: 'flavor', text: '……这就是你的名字。别弄丢了。' },
  { keys: ['Tanhony', 'tanhony'], type: 'flavor', text: '原作者的名字。她会同意你这么做的。' },
  { keys: ['为什么', 'WHY', 'why', 'Why'], type: 'flavor', text: '……这个问题值得用一整场旅途来回答。带上它。' },
  { keys: ['Frisk', 'Chara', '查拉', 'Kris', 'frisk', 'chara'], type: 'flavor', text: '那会是另一个完全不同的故事。但护具不挑人。' },
  { keys: ['Sans', 'Papyrus', '帕派瑞斯', '安黛因', 'Undyne', 'sans'], type: 'flavor', text: '在这个宇宙，他们只是档案里的编号。' },
  { keys: ['Gears', '吉尔斯', 'gears'], type: 'flavor', text: '他辞职了。在他知道答案之前。' },
  { keys: ['682'], type: 'flavor', text: '它会把这个当成侮辱，然后记住一万年。' },
  { keys: ['玛丽亚', 'Maria', 'maria'], type: 'flavor', text: '她已经讲完了她的故事。现在轮到你了。' },
  { keys: ['Zeta', 'Sigma', 'zeta', 'sigma'], type: 'flavor', text: '这支部队不再接受注册。' },
  { keys: ['096'], type: 'flavor', text: '别看它的脸。' },
  { keys: ['5000', 'SCP-5000'], type: 'flavor', text: '就是你正穿着的东西。' },
  { keys: ['1437'], type: 'flavor', text: '井还在。井一直都在。' },
];

const NAME_GRID_ZH = [
  '皮特罗威尔逊为什么名代号',
  '你我他她它谁哪呀吗啊哦哈',
  '怪奇暗夜星辰黎晓风雨雪月',
  '炎冰光电磁核灵幻梦醒灭生',
  '有意志勇士心灵魂枪盾甲石',
  '火水金木土空真善爱恨生死',
];
const NAME_GRID_EN = [
  'ABCDEFGHI',
  'JKLMNOPQR',
  'STUVWXYZ',
];
const NAME_GRID_NUM = [
  '0123456789?!',
  '.-+~♥★',
];

class NameScene implements Scene {
  t = 0;
  page: 0 | 1 | 2 = 0;           // 0中文 1英文 2数字
  gx = 0; gy = 0;
  name = '';
  /* 子阶段：grid 输入 / egg 彩蛋 / warn 二次确认 / final 最终确认 / deny 拒绝 */
  sub: 'grid' | 'egg' | 'warn' | 'final' | 'deny' = 'grid';
  eggText = '';
  pendingEgg: NameEgg | null = null;
  eggT = 0;

  constructor(private eng: Engine) {}

  private grid(): string[] {
    return this.page === 0 ? NAME_GRID_ZH : this.page === 1 ? NAME_GRID_EN : NAME_GRID_NUM;
  }

  update(dt: number) {
    this.t += dt;
    this.eggT += dt;

    if (this.sub === 'grid') {
      const rows = this.grid();
      const cols = rows[0].length;
      if (Input.pressed('up')) { this.gy = (this.gy + rows.length - 1) % rows.length; sfxMenu(); }
      if (Input.pressed('down')) { this.gy = (this.gy + 1) % rows.length; sfxMenu(); }
      if (Input.pressed('left')) { this.gx = (this.gx + cols - 1) % cols; sfxMenu(); }
      if (Input.pressed('right')) { this.gx = (this.gx + 1) % cols; sfxMenu(); }
      if (Input.pressed('cancel')) { this.name = this.name.slice(0, -1); sfx('cancel'); }
      if (Input.pressed('menu')) { this.page = ((this.page + 1) % 3) as 0 | 1 | 2; this.gx = 0; this.gy = 0; sfx('menu'); }
      if (Input.pressed('confirm')) {
        const ch = rows[this.gy][this.gx];
        if (this.name.length < 8) { this.name += ch; sfx('blip'); }
        else sfxDeny();
      }
      if (Input.pressed('filter')) this.tryConfirm();
    } else {
      const shown = Math.min(this.eggText.length, Math.floor(this.eggT * 34));
      if (shown >= this.eggText.length && Input.pressed('confirm')) {
        sfx('confirm');
        if (this.sub === 'deny') { this.sub = 'grid'; this.eggT = 0; return; }
        if (this.sub === 'egg' || this.sub === 'warn') { this.sub = 'final'; this.eggT = 0; this.eggText = `「${this.name}」。就用这个名字吗？`; return; }
        if (this.sub === 'final') {
          G.flags.playerName = this.name;
          unlockAch('ach_boot');
          this.eng.push(new DifficultyScene(this.eng));
          return;
        }
      }
      if (Input.pressed('cancel') && this.sub !== 'deny') {
        this.sub = 'grid'; this.eggT = 0; sfx('cancel');
      }
    }
  }

  private tryConfirm() {
    if (!this.name) {
      this.eggText = '护具需要一个名字。哪怕不是你的。';
      this.sub = 'deny'; this.eggT = 0;
      sfxDeny();
      return;
    }
    const egg = NAME_EGGS.find((e) => e.keys.includes(this.name));
    if (egg) {
      this.pendingEgg = egg;
      this.eggText = egg.text;
      this.sub = egg.type === 'deny' ? 'deny' : (egg.type === 'warn' ? 'warn' : 'egg');
      this.eggT = 0;
      unlockAch('ach_name_egg');
      if (egg.type === 'deny') sfxDeny();
      else sfx('save');
    } else {
      this.eggText = `「${this.name}」。就用这个名字吗？`;
      this.sub = 'final'; this.eggT = 0;
      sfx('confirm');
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    const breathe = Math.sin(this.t * 1.6);
    const grd = g.createRadialGradient(W / 2, 120, 8, W / 2, 120, 190);
    grd.addColorStop(0, `rgba(216,164,58,${0.16 + breathe * 0.05})`);
    grd.addColorStop(1, 'rgba(216,164,58,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    drawText(g, '护具首次启动', W / 2 - 84, 26, PAL.suit, 22, true);
    drawText(g, 'SCP-5000 · 绝对排斥护具 · 使用者注册', W / 2 - 168, 58, PAL.uiDim, 12);
    drawRule(g, W / 2 - 190, 80, 380, '#4a3b1c');

    if (this.sub === 'grid') {
      // 名字显示框
      drawPanel(g, W / 2 - 170, 96, 340, 46, { border: PAL.suit });
      const nm = this.name || '_';
      drawText(g, nm, W / 2 - nm.length * 9, 110, this.name ? PAL.yellow : PAL.uiDim, 20, true);
      drawText(g, `${this.name.length}/8`, W / 2 + 140, 116, PAL.uiDim, 10);

      // 字母网格
      const rows = this.grid();
      const cols = rows[0].length;
      const cw = 46, chh = 32;
      const gx0 = W / 2 - (cols * cw) / 2 + cw / 2;
      const gy0 = 160;
      const pageName = ['中文', 'ABC', '数字'][this.page];
      drawText(g, `C 换页 · 当前：${pageName}`, W / 2 - 70, 148, PAL.uiDim, 11);
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const cx = gx0 + x * cw;
          const cy = gy0 + y * chh + chh / 2;
          const on = x === this.gx && y === this.gy;
          if (on) {
            g.fillStyle = 'rgba(216,164,58,0.22)';
            g.fillRect(cx - 20, cy - 13, 40, 26);
            g.strokeStyle = PAL.suit;
            g.strokeRect(cx - 20.5, cy - 13.5, 41, 27);
            drawText(g, '❤', cx - 5, cy - 20, PAL.soul, 12);
          }
          drawText(g, row[x], cx - 8, cy - 9, on ? PAL.yellow : PAL.ui, 17, on);
        }
      });
      // 功能提示行
      const fy = gy0 + rows.length * chh + 14;
      const tips: [string, string][] = [
        ['Z', '输入'], ['X', '退格'], ['C', '换页'], ['Shift', '决定'],
      ];
      let tx = W / 2 - 190;
      for (const [k, v] of tips) {
        g.fillStyle = '#1a2027';
        g.fillRect(tx, fy, 26, 18);
        g.strokeStyle = '#3a434d';
        g.strokeRect(tx + 0.5, fy + 0.5, 25, 17);
        drawText(g, k, tx + 5, fy + 3, PAL.cyan, 11, true);
        drawText(g, v, tx + 30, fy + 4, PAL.uiDim, 11);
        tx += 100;
      }
      drawText(g, '（试试输入一些"特别的名字"——护具会有反应的）', W / 2 - 190, fy + 30, '#3f4750', 11);
    } else {
      // 彩蛋/确认文本
      drawPanel(g, W / 2 - 240, 170, 480, 120, { border: PAL.suit, accent: PAL.suit });
      const shown = this.eggText.slice(0, Math.min(this.eggText.length, Math.floor(this.eggT * 34)));
      const lines = wrapText(shown, 440, 15);
      let ty = 190;
      for (const ln of lines.slice(0, 4)) {
        drawText(g, ln, W / 2 - 220, ty, PAL.ui, 15);
        ty += 22;
      }
      if (Math.min(this.eggText.length, Math.floor(this.eggT * 34)) >= this.eggText.length) {
        if (Math.floor(this.t * 2) % 2 === 0) {
          const label = this.sub === 'deny' ? 'Z —— 重新输入'
            : this.sub === 'final' ? 'Z —— 就用这个名字 / X —— 返回修改'
            : 'Z —— 继续 / X —— 返回修改';
          drawText(g, label, W / 2 - label.length * 6.5, 264, PAL.cyan, 12, true);
        }
      }
    }
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 难度 & 剧情模式选择
 * ============================================================ */

class DifficultyScene implements Scene {
  t = 0;
  sel = 1;                        // 默认普通
  storyOn = false;
  order: string[] = ['easy', 'normal', 'hard'];

  constructor(private eng: Engine) {}

  update(dt: number) {
    this.t += dt;
    const n = this.order.length + 1;   // + 剧情模式行
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfxMenu(); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfxMenu(); }
    if (this.sel === this.order.length && (Input.pressed('left') || Input.pressed('right'))) {
      this.storyOn = !this.storyOn;
      sfx('confirm');
    }
    if (Input.pressed('cancel')) {
      sfx('cancel');
      this.eng.pop();
      return;
    }
    if (Input.pressed('confirm')) {
      if (this.sel === this.order.length) {
        this.storyOn = !this.storyOn;
        sfx('confirm');
        return;
      }
      sfx('save');
      const diff = this.order[this.sel];
      G.flags.difficulty = diff;
      G.flags.storyMode = this.storyOn;
      const bonus = DIFFS[diff].hpBonus;
      if (bonus) {
        G.maxhp = Math.max(6, G.maxhp + bonus);
        G.hp = G.maxhp;
      }
      this.eng.startGame('boot');
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    const breathe = Math.sin(this.t * 1.6);
    const grd = g.createRadialGradient(W / 2, 130, 8, W / 2, 130, 200);
    grd.addColorStop(0, `rgba(88,214,200,${0.08 + breathe * 0.03})`);
    grd.addColorStop(1, 'rgba(88,214,200,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    drawText(g, '旅途设定', W / 2 - 56, 32, PAL.suit, 22, true);
    drawText(g, `使用者：${(G.flags.playerName as string) || '？？？'}`, W / 2 - 90, 66, PAL.uiDim, 12);
    drawRule(g, W / 2 - 190, 88, 380, '#4a3b1c');

    const rows = this.order.map((k) => DIFFS[k]);
    let y = 106;
    rows.forEach((d, i) => {
      const on = this.sel === i;
      const wBox = 470;
      const bx = W / 2 - wBox / 2;
      if (on) {
        drawPanel(g, bx, y, wBox, 62, { alpha: 0.9, border: PAL.suit, accent: PAL.suit });
        drawText(g, '❤', bx + 12, y + 6, PAL.soul, 14);
      } else {
        g.globalAlpha = 0.6;
        drawPanel(g, bx, y, wBox, 62, { alpha: 0.5, border: '#2a3038', accent: 'none' });
        g.globalAlpha = 1;
      }
      drawText(g, d.label, bx + 34, y + 10, on ? PAL.yellow : PAL.ui, 17, on);
      const lines = wrapText(d.desc, 400, 11);
      drawText(g, lines[0] || '', bx + 34, y + 34, PAL.uiDim, 11);
      y += 74;
    });

    const on = this.sel === this.order.length;
    const wBox = 470;
    const bx = W / 2 - wBox / 2;
    if (on) {
      drawPanel(g, bx, y, wBox, 62, { alpha: 0.9, border: PAL.cyan, accent: PAL.cyan });
      drawText(g, '❤', bx + 12, y + 6, PAL.soul, 14);
    } else {
      g.globalAlpha = 0.75;
      drawPanel(g, bx, y, wBox, 62, { alpha: 0.55, border: '#2a3038', accent: 'none' });
      g.globalAlpha = 1;
    }
    drawText(g, '剧情模式（自动演出）', bx + 34, y + 8, on ? PAL.cyan : PAL.ui, 15, on);
    drawText(g, this.storyOn ? '开启' : '关闭', bx + wBox - 70, y + 8, this.storyOn ? PAL.cyan : PAL.uiDim, 17, true);
    drawText(g, '对话与战斗自动运行，以剧情为主 · 游戏中可随时开关', bx + 34, y + 32, PAL.uiDim, 11);

    drawText(g, 'Z 确认开始 · X 返回命名 · 剧情模式行可用 ←→ 切换', W / 2 - 190, H - 40, PAL.uiDim, 12);
    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 引擎
 * ============================================================ */

export class Engine implements EngineCtrl {
  scenes: Scene[] = [];
  private raf = 0;
  private last = 0;
  private ctx: CanvasRenderingContext2D;
  inited = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
  }

  boot() {
    if (this.inited) return;
    this.inited = true;
    // 调试钩子（供 E2E 测试）
    (window as any).__game = {
      get G() { return G; },
      get scene() { return engineRef ? engineRef.scenes[engineRef.scenes.length - 1] : null; },
      get phase() {
        const s = engineRef ? engineRef.scenes[engineRef.scenes.length - 1] : null;
        return s ? ((s as any).phase || (s as any).constructor.name) : 'none';
      },
    };
    (window as any).__input = Input;
    (window as any).__eng = this;
    import('./sprites').then(({ SPR }) => { (window as any).__spr = SPR; });
    initSprites();
    initTiles();
    loadCfg();
    Input.attach();
    registerBlip(() => sfx('blip'));
    registerSfxHooks(() => sfx('menu'), () => sfx('deny'));
    registerAchToastHook(() => sfx('lvup'));

    // 调试参数
    const params = new URLSearchParams(window.location.search);
    const boot = params.get('boot');
    if (boot === 'battle') {
      const enemy = params.get('e') || 'flickerer';
      import('./battle').then(({ BattleScene }) => {
        const bs = new BattleScene({
          enemies: [enemy],
          opts: { music: 'battle', canFlee: false },
          ctrl: this,
          onEnd: () => { this.toTitle(); },
          onDeath: () => { this.toTitle(); },
        });
        this.scenes = [bs];
      });
    } else if (boot && boot.startsWith('map:')) {
      const id = boot.slice(4);
      resetG();
      this.startGameAt(id, 2, 2);
    } else if (boot === 'new') {
      resetG();
      this.startGame('boot');
    } else {
      this.toTitle();
    }

    // 主循环（开发者倍速：子步进 ×N，每帧最多 20 子步防卡顿螺旋）
    let stateCheckT = 0;
    const loop = (t: number) => {
      const raw = clamp((t - this.last) / 1000, 0, 0.05);
      this.last = t;
      // 失焦暂停：切后台时不推进游戏（剧情模式自动演出不会跳页）
      if (document.hidden) {
        Input.endFrame();
        this.raf = requestAnimationFrame(loop);
        return;
      }
      const top = this.scenes[this.scenes.length - 1];
      if (top) {
        // 首次用户交互激活音频
        if (AudioSys.ensure()) { /* 音频可用 */ }
        // 游玩时长：栈底为大世界时计入（覆盖战斗/菜单/插叙，旧实现只在 Overworld.update 里计、战斗全部漏计）
        if (this.scenes[0] instanceof OverworldScene && raw > 0) {
          G.playtime += raw * gameSpeed();
        }
        const speed = gameSpeed();
        let remain = raw * speed;
        let guard = 0;
        while (remain > 0.0001 && guard < 20) {
          const step = Math.min(remain, 1 / 60);
          if (guard > 0) Input.silencePressed();   // 后续子步屏蔽单帧按键，防一次 Z 消费多次
          top.update(step);
          remain -= step;
          guard++;
        }
        // 状态型成就巡检（0.5s 一次）：精神归零 / 能量满载
        stateCheckT += raw;
        if (stateCheckT > 0.5 && this.scenes[0] instanceof OverworldScene) {
          stateCheckT = 0;
          if (G.sanity <= 0) unlockAch('ach_sanity0');
          if (G.energy >= 100) unlockAch('ach_energy100');
          if (G.flags.suited) unlockAch('ach_suit');
        }
        updateAchToasts(raw);
        this.ctx.clearRect(0, 0, W, H);
        top.draw(this.ctx);
        this.drawAchToasts(this.ctx);
      }
      Input.endFrame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** 成就解锁横幅（右上角滑入） */
  private drawAchToasts(g: CanvasRenderingContext2D) {
    const list = achToasts();
    for (const toast of list) {
      const def: AchievementDef | undefined = ACHIEVEMENTS.find((a) => a.id === toast.id);
      if (!def) continue;
      const slide = toast.t < 0.35 ? toast.t / 0.35 : toast.t > 3.7 ? clamp((4.2 - toast.t) / 0.5, 0, 1) : 1;
      const bw = 208, bh = 46;
      const x = W - bw - 14 + (1 - slide) * (bw + 20);
      const y = 14 + list.indexOf(toast) * (bh + 8);
      g.globalAlpha = slide;
      drawPanel(g, x, y, bw, bh, { alpha: 0.94, border: PAL.yellow, accent: 'none' });
      drawText(g, '◆ 成就解锁', x + 12, y + 7, PAL.yellow, 10, true);
      drawText(g, def.name, x + 12, y + 23, PAL.ui, 12, true);
      g.globalAlpha = 1;
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    stopMusic();
  }

  /* ---- 场景栈 ---- */
  push(s: Scene) { this.scenes.push(s); }
  pop() { this.scenes.pop(); }
  replace(s: Scene) { this.scenes.pop(); this.scenes.push(s); }
  popScene(s: Scene) {
    const i = this.scenes.lastIndexOf(s);
    if (i >= 0) this.scenes.splice(i, 1);
  }

  /** 呼出暂停菜单（BOSS RUSH 战斗内：含"退出挑战"） */
  openPauseMenu(onQuit: () => void) {
    this.push(new MenuScene(this, { onQuit }));
  }

  gameOver() {
    stopMusic();
    playMusic('gameover');
    this.scenes = [new GameOverScene(this)];
  }

  ending(id: 'A' | 'B') {
    this.scenes = [new EndingScene(this, id)];
  }

  toTitle() {
    // 体验保护：未开启开发者模式时，倍速自动复位（防忘记关闭）
    if (!G.flags.devMode && CFG.devSpeed !== 1) {
      CFG.devSpeed = 1;
      saveCfg();
    }
    // 生涯累计：把本周目增量并入 meta（幂等）
    if (this.scenes[0] instanceof OverworldScene) mergeRunTotals();
    stopMusic();
    playMusic('title');
    this.scenes = [new TitleScene(this, hasAnySave())];
  }

  startGame(bootScript: string | null, restore = false) {
    const ow = new OverworldScene(this, G.map, G.x, G.y, G.dir, bootScript && !restore ? bootScript : undefined);
    ow.menuHook = () => {
      sfx('confirm');
      this.push(new MenuScene(this));
    };
    this.scenes = [ow];
  }

  startGameAt(mapId: string, x: number, y: number) {
    const ow = new OverworldScene(this, mapId, x, y, 'down', undefined);
    ow.menuHook = () => {
      sfx('confirm');
      this.push(new MenuScene(this));
    };
    this.scenes = [ow];
  }
}

/* 供 page.tsx 挂载 */
let engineRef: Engine | null = null;
export function mountGame(canvas: HTMLCanvasElement): Engine {
  if (engineRef) return engineRef;
  const eng = new Engine(canvas);
  engineRef = eng;
  eng.boot();
  return eng;
}
export function getEngine(): Engine | null { return engineRef; }
