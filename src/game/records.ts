/* ============================================================
 * SCP-5000：绝对排斥 —— 记录室 & 标题设置（records.ts）
 * 档案 · 记录：成就 / 收容图鉴 / 结局图鉴 / 生涯统计
 * 系统设置：标题画面直接调节音频/文字速度/CRT/天气
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, PAL, W, H, drawText, drawPanel, drawRule, drawCRT,
  clamp, CFG, saveCfg, readMeta,
} from './core';
import { sfx, AudioSys } from './audio';
import { SPR } from './sprites';
import { ACHIEVEMENTS, ACH_GROUPS, ACH_COUNT, achUnlockedCount, galleryProgress, lifetimeStats } from './achieve';
import { BOSSES } from './bossrush';
import { ENEMIES } from './enemies';
import { DOC_COUNT } from './story';
import { buildEndingLines, EndLine } from './ending_text';

const GALLERY_IDS = BOSSES.map((b) => b.id);

export function fmtTime(sec: number): string {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/* ============================================================
 * 记录室场景
 * ============================================================ */

type Section = 'ach' | 'gallery' | 'endings' | 'stats';

const SECTIONS: { key: Section; label: string; en: string }[] = [
  { key: 'ach', label: '成就', en: 'ACHIEVEMENTS' },
  { key: 'gallery', label: '收容图鉴', en: 'CONTAINMENT' },
  { key: 'endings', label: '结局', en: 'ENDINGS' },
  { key: 'stats', label: '生涯统计', en: 'LIFETIME' },
];

interface AchRow { type: 'group' | 'ach'; group?: string; def?: (typeof ACHIEVEMENTS)[number]; }

export class RecordsScene implements Scene {
  t = 0;
  section: Section = 'ach';
  focus: 'rail' | 'pane' = 'rail';
  railSel = 0;

  /* 成就页 */
  private achRows: AchRow[] = [];
  private achSel = 0;
  private achView = 0;          // 首个可见行
  private readonly ACH_ROW_H = 24;
  private readonly ACH_VIEW_N = 12;

  /* 图鉴页 */
  private galSel = 0;

  /* 结局页 */
  private endSel = 0;
  private replay: { lines: EndLine[]; idx: number; t: number } | null = null;

  /* 统计页 */
  private statT = 0;

  constructor(private ctrl: EngineCtrl) {
    this.rebuildAchRows();
  }

  private rebuildAchRows() {
    this.achRows = [];
    for (const g of ACH_GROUPS) {
      this.achRows.push({ type: 'group', group: g.label });
      for (const def of ACHIEVEMENTS.filter((a) => a.group === g.key)) {
        this.achRows.push({ type: 'ach', def });
      }
    }
  }

  /* ---------------- 更新 ---------------- */

  update(dt: number) {
    this.t += dt;
    this.statT += dt;

    /* 结局回放模式：整屏覆盖，Z 翻页 / X 退出 */
    if (this.replay) {
      this.replay.t += dt;
      if (Input.pressed('confirm')) {
        sfx('confirm');
        this.replay.idx++;
        this.replay.t = 0;
        if (this.replay.idx >= this.replay.lines.length) this.replay = null;
      } else if (Input.pressed('cancel')) {
        sfx('cancel');
        this.replay = null;
      }
      return;
    }

    if (this.focus === 'rail') {
      const n = SECTIONS.length;
      if (Input.pressed('up')) { this.railSel = (this.railSel + n - 1) % n; this.section = SECTIONS[this.railSel].key; sfx('menu'); }
      if (Input.pressed('down')) { this.railSel = (this.railSel + 1) % n; this.section = SECTIONS[this.railSel].key; sfx('menu'); }
      if (Input.pressed('confirm')) {
        if (this.section !== 'stats') { this.focus = 'pane'; sfx('confirm'); }
        else sfx('deny');
      }
      if (Input.pressed('cancel')) { sfx('cancel'); this.ctrl.pop(); }
      return;
    }

    /* —— 内容区 —— */
    if (Input.pressed('cancel')) { this.focus = 'rail'; sfx('cancel'); return; }

    if (this.section === 'ach') this.updateAch();
    else if (this.section === 'gallery') this.updateGallery();
    else if (this.section === 'endings') this.updateEndings();
  }

  private ensureAchVisible() {
    const selRowIdx = this.achRowIndex(this.achSel);
    if (selRowIdx < this.achView) this.achView = selRowIdx;
    if (selRowIdx > this.achView + this.ACH_VIEW_N - 1) this.achView = selRowIdx - this.ACH_VIEW_N + 1;
    this.achView = clamp(this.achView, 0, Math.max(0, this.achRows.length - this.ACH_VIEW_N));
  }

  /** 第 achSel 个成就条目在 achRows 中的下标 */
  private achRowIndex(achIdx: number): number {
    let k = -1;
    for (let i = 0; i < this.achRows.length; i++) {
      if (this.achRows[i].type === 'ach') {
        k++;
        if (k === achIdx) return i;
      }
    }
    return 0;
  }

  private updateAch() {
    const n = ACHIEVEMENTS.length;
    if (Input.pressed('up')) { this.achSel = (this.achSel + n - 1) % n; sfx('menu'); this.ensureAchVisible(); }
    if (Input.pressed('down')) { this.achSel = (this.achSel + 1) % n; sfx('menu'); this.ensureAchVisible(); }
    const wheel = Input.takeWheel();
    if (wheel) {
      const d = wheel > 0 ? 1 : -1;
      this.achSel = (this.achSel + d + n) % n;
      this.ensureAchVisible();
    }
  }

  private updateGallery() {
    const n = BOSSES.length;
    if (Input.pressed('left')) { this.galSel = (this.galSel + n - 1) % n; sfx('menu'); }
    if (Input.pressed('right')) { this.galSel = (this.galSel + 1) % n; sfx('menu'); }
    if (Input.pressed('up')) { this.galSel = (this.galSel + n - 4) % n; sfx('menu'); }
    if (Input.pressed('down')) { this.galSel = (this.galSel + 4) % n; sfx('menu'); }
    if (Input.pressed('confirm')) {
      // 已遭遇的目标：直接进入 BOSS RUSH 查看详情？——记录室只读，播放确认音即可
      sfx('confirm');
    }
  }

  private updateEndings() {
    const seen = readMeta().endingsSeen || [];
    const rows: ('A' | 'B' | 'A_true')[] = ['A', 'B', 'A_true'];
    if (Input.pressed('up')) { this.endSel = (this.endSel + 2) % 3; sfx('menu'); }
    if (Input.pressed('down')) { this.endSel = (this.endSel + 1) % 3; sfx('menu'); }
    if (Input.pressed('confirm')) {
      const key = rows[this.endSel];
      if (seen.includes(key)) {
        sfx('confirm');
        this.replay = { lines: buildEndingLines(key === 'B' ? 'B' : 'A', key === 'A_true'), idx: 0, t: 0 };
      } else {
        sfx('deny');
      }
    }
  }

  /* ---------------- 绘制 ---------------- */

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    // 底纹网格
    g.globalAlpha = 0.04;
    g.strokeStyle = PAL.cyan;
    for (let y = 0; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1;

    // 标题
    drawText(g, '档案 · 记录', 20, 14, PAL.suit, 20, true);
    drawText(g, 'SITE-06 ARCHIVE · 跨周目数据', 20, 40, PAL.uiDim, 10);
    const unlocked = achUnlockedCount();
    drawText(g, `成就 ${unlocked}/${ACH_COUNT}`, W - 118, 18, unlocked === ACH_COUNT ? PAL.yellow : PAL.cyan, 12, true);
    drawRule(g, 20, 58, W - 40, '#4a3b1c');

    // 左侧导航
    const railX = 18, railW = 148;
    SECTIONS.forEach((s, i) => {
      const y = 76 + i * 56;
      const on = i === this.railSel;
      const inFocus = this.focus === 'rail';
      drawPanel(g, railX, y, railW, 46, {
        alpha: on ? 0.9 : 0.55,
        border: on ? PAL.suit : '#232a33',
        accent: 'none',
      });
      if (on && inFocus) {
        g.strokeStyle = PAL.yellow;
        g.lineWidth = 1.5;
        g.strokeRect(railX + 1, y + 1, railW - 2, 44);
      }
      drawText(g, s.label, railX + 14, y + 8, on ? PAL.yellow : PAL.ui, 14, on);
      drawText(g, s.en, railX + 14, y + 27, on ? PAL.uiDim : '#3a434d', 8);
      // 进度角标
      const prog = this.sectionProgress(s.key);
      if (prog) drawText(g, prog, railX + railW - 14 - prog.length * 6, y + 8, on ? PAL.cyan : '#3f5a66', 9);
    });

    // 右侧内容区
    const px = 180, pw = W - px - 20;
    g.save();
    g.beginPath();
    g.rect(px, 66, pw, H - 66 - 22);
    g.clip();
    if (this.section === 'ach') this.drawAch(g, px, pw);
    else if (this.section === 'gallery') this.drawGallery(g, px, pw);
    else if (this.section === 'endings') this.drawEndings(g, px, pw);
    else this.drawStats(g, px, pw);
    g.restore();

    // 底部操作提示
    const hint = this.focus === 'rail'
      ? '↑↓ 选择 · Z 查看 · X 返回标题'
      : this.section === 'endings' ? '↑↓ 选择 · Z 回放已抵达的结局 · X 返回' : 'X 返回分类';
    drawText(g, hint, 20, H - 16, PAL.uiDim, 10);

    // 结局回放覆盖层
    if (this.replay) this.drawReplay(g);

    drawCRT(g, this.t);
  }

  private sectionProgress(key: Section): string {
    const meta = readMeta();
    if (key === 'ach') return `${achUnlockedCount()}/${ACH_COUNT}`;
    if (key === 'gallery') return `${galleryProgress(GALLERY_IDS)}/${GALLERY_IDS.length}`;
    if (key === 'endings') return `${(meta.endingsSeen || []).length}/3`;
    return '';
  }

  /* —— 成就页 —— */
  private drawAch(g: CanvasRenderingContext2D, px: number, pw: number) {
    const unlockedSet = new Set(readMeta().achievements || []);
    const y0 = 74;
    const visible = this.achRows.slice(this.achView, this.achView + this.ACH_VIEW_N + 1);
    visible.forEach((row, i) => {
      const y = y0 + i * this.ACH_ROW_H;
      if (row.type === 'group') {
        drawRule(g, px + 6, y + 12, pw - 12, '#2a3038');
        drawText(g, `— ${row.group} —`, px + 16, y + 3, PAL.uiDim, 10, true);
        return;
      }
      const def = row.def!;
      const k = ACHIEVEMENTS.indexOf(def);
      const on = k === this.achSel && this.focus === 'pane';
      const got = unlockedSet.has(def.id);
      if (on) {
        drawPanel(g, px + 2, y - 3, pw - 4, this.ACH_ROW_H, { alpha: 0.5, border: PAL.suit, accent: 'none' });
      }
      drawText(g, got ? '◆' : '◇', px + 12, y + 2, got ? PAL.yellow : '#3a434d', 12, got);
      drawText(g, def.name, px + 32, y + 2, got ? (on ? PAL.yellow : PAL.ui) : '#5a636e', 12, on);
      const tag = got ? '已解锁' : def.hint;
      drawText(g, tag, px + pw - 12 - tag.length * 6, y + 4, got ? '#7a8794' : '#3f4750', 9);
    });

    // 详情条
    const sel = ACHIEVEMENTS[this.achSel];
    if (sel) {
      const got = unlockedSet.has(sel.id);
      const dy = H - 84;
      drawPanel(g, px + 2, dy, pw - 4, 52, { alpha: 0.92, border: got ? PAL.yellow : '#2a3038', accent: 'none' });
      drawText(g, `◆ ${sel.name}`, px + 16, dy + 8, got ? PAL.yellow : PAL.ui, 13, true);
      const descLines = this.wrap(sel.desc, pw - 200);
      descLines.slice(0, 2).forEach((ln, i) => drawText(g, ln, px + 16, dy + 27 + i * 12, PAL.ui, 9));
      const cond = got ? 'UNLOCKED' : '未解锁';
      drawText(g, cond, px + pw - 16 - cond.length * 6, dy + 8, got ? PAL.cyan : '#3f4750', 9, true);
      if (!got) {
        const hl = `条件：${sel.hint}`;
        drawText(g, hl, px + pw - 16 - hl.length * 6.5, dy + 27, PAL.uiDim, 9);
      }
    }
  }

  private wrap(text: string, maxW: number): string[] {
    const out: string[] = [];
    let cur = '', curW = 0;
    for (const ch of text) {
      const cw = ch.charCodeAt(0) > 0xff ? 9 : 5;
      if (curW + cw > maxW) { out.push(cur); cur = ch; curW = cw; }
      else { cur += ch; curW += cw; }
    }
    if (cur) out.push(cur);
    return out;
  }

  /* —— 收容图鉴页 —— */
  private drawGallery(g: CanvasRenderingContext2D, px: number, pw: number) {
    const stats = readMeta().enemyStats || {};
    const cw = (pw - 3 * 8) / 4, ch = 74;
    BOSSES.forEach((b, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = px + 4 + col * (cw + 8);
      const y = 76 + row * (ch + 8);
      const on = i === this.galSel && this.focus === 'pane';
      const st = stats[b.id];
      const met = (st?.enc || 0) > 0;
      drawPanel(g, x, y, cw, ch, {
        alpha: on ? 0.95 : 0.7,
        border: on ? (met ? PAL.suit : '#2a3038') : '#1c2229',
        accent: 'none',
      });
      drawText(g, String(i + 1).padStart(2, '0'), x + 6, y + 4, on ? PAL.suit : '#3a434d', 8, true);
      // 立绘：已遭遇正常 / 未遭遇剪影
      const spr = SPR[b.sprite];
      if (spr) {
        const scale = Math.min((cw - 18) / spr.width, 40 / spr.height) * (b.scale || 1);
        const w = spr.width * scale, h = spr.height * scale;
        g.globalAlpha = met ? 1 : 0.14;
        const bob = on ? Math.sin(this.t * 3) * 1.5 : 0;
        g.drawImage(spr, x + cw / 2 - w / 2, y + 44 - h + bob, w, h);
        g.globalAlpha = 1;
        if (!met) drawText(g, '?', x + cw / 2 - 5, y + 24, '#39424d', 16, true);
      }
      drawText(g, met ? b.name : '？？？', x + cw / 2 - (met ? b.name.length : 3) * 6, y + ch - 16, met ? (on ? PAL.yellow : PAL.ui) : '#3f4750', 11, on);
    });

    // 详情条
    const b = BOSSES[this.galSel];
    if (b) {
      const st = stats[b.id];
      const met = (st?.enc || 0) > 0;
      const dy = H - 84;
      drawPanel(g, px + 2, dy, pw - 4, 52, { alpha: 0.92, border: met ? PAL.suit : '#2a3038', accent: 'none' });
      drawText(g, met ? b.name : '？？？', px + 16, dy + 8, met ? PAL.suit : PAL.uiDim, 13, true);
      drawText(g, met ? b.sub : '尚无遭遇记录', px + 16 + (met ? b.name.length : 3) * 14 + 12, dy + 9, PAL.uiDim, 10);
      if (met) {
        const cnt = `遭遇 ${st!.enc || 0} · 击杀 ${st!.kill || 0} · 饶恕 ${st!.spare || 0}`;
        drawText(g, cnt, px + pw - 16 - cnt.length * 6, dy + 9, PAL.cyan, 10);
        const def = ENEMIES[b.id];
        const desc = (def?.checkText || '').slice(0, 52);
        drawText(g, desc, px + 16, dy + 28, PAL.ui, 9);
      } else {
        drawText(g, '遭遇该实体后，档案将自动建立。', px + 16, dy + 28, '#3f4750', 9);
      }
    }
  }

  /* —— 结局页 —— */
  private drawEndings(g: CanvasRenderingContext2D, px: number, pw: number) {
    const seen = readMeta().endingsSeen || [];
    const rows: { key: 'A' | 'B' | 'A_true'; title: string; sub: string }[] = [
      { key: 'A', title: '结局 A · 为什么', sub: '把 055 与 579 一起扔进深坑' },
      { key: 'B', title: '结局 B · 寂静', sub: '在坑边坐下，关闭护具' },
      { key: 'A_true', title: '真相 · 已抵达', sub: '21 篇档案 + 结局 A 的最深处' },
    ];
    rows.forEach((r, i) => {
      const y = 82 + i * 74;
      const on = i === this.endSel && this.focus === 'pane';
      const got = seen.includes(r.key);
      drawPanel(g, px + 6, y, pw - 12, 62, {
        alpha: on ? 0.95 : 0.6,
        border: got ? (on ? (r.key === 'A_true' ? PAL.cyan : PAL.suit) : '#5a4a24') : '#232a33',
        accent: 'none',
      });
      drawText(g, got ? '◆' : '◇', px + 22, y + 22, got ? (r.key === 'A_true' ? PAL.cyan : PAL.yellow) : '#3a434d', 14, got);
      drawText(g, got ? r.title : '？？？', px + 48, y + 12, got ? (on ? PAL.yellow : PAL.ui) : '#4a535e', 14, on);
      drawText(g, got ? r.sub : '尚未抵达', px + 48, y + 34, got ? PAL.uiDim : '#333c46', 10);
      if (got) drawText(g, 'Z 回放', px + pw - 76, y + 34, PAL.cyan, 10);
    });
  }

  /* —— 生涯统计页 —— */
  private drawStats(g: CanvasRenderingContext2D, px: number, pw: number) {
    const meta = readMeta();
    const life = lifetimeStats();
    const rushCleared = BOSSES.filter((b) => readRushCleared(b.id)).length;
    const rows: [string, string, string?][] = [
      ['生涯游玩时长', fmtTime(life.playtime)],
      ['生涯死亡', `${life.deaths} 次`],
      ['生涯击杀', `${life.kills} 名`],
      ['生涯饶恕', `${life.spares} 名`],
      ['档案发现', `${(meta.docsFound || []).length} / ${DOC_COUNT} 篇（跨周目）`],
      ['收容图鉴', `${galleryProgress(GALLERY_IDS)} / ${GALLERY_IDS.length} 种已遭遇`],
      ['BOSS RUSH 清缴', `${rushCleared} / ${BOSSES.length} 个目标`],
      ['成就', `${achUnlockedCount()} / ${ACH_COUNT} 项`],
      ['结局', `${(meta.endingsSeen || []).length} / 3 种`],
    ];
    drawText(g, '—— 护具存储器 · 累计记录 ——', px + pw / 2 - 108, 76, PAL.uiDim, 11);
    rows.forEach((r, i) => {
      const y = 102 + i * 30;
      const pulse = i === 0 ? 0.75 + Math.sin(this.statT * 2) * 0.12 : 1;
      drawPanel(g, px + 6, y, pw - 12, 24, { alpha: 0.35, border: '#1c2229', accent: 'none' });
      drawText(g, r[0], px + 20, y + 5, PAL.ui, 12);
      g.globalAlpha = pulse;
      drawText(g, r[1], px + pw - 20 - r[1].length * 7, y + 5, PAL.cyan, 12, true);
      g.globalAlpha = 1;
    });
    drawText(g, '记录保存在本设备。护具不会忘记。', px + 6, H - 92, '#3f4750', 9);
  }

  /* —— 结局回放覆盖层 —— */
  private drawReplay(g: CanvasRenderingContext2D) {
    if (!this.replay) return;
    const rp = this.replay;
    g.fillStyle = '#010203';
    g.fillRect(0, 0, W, H);
    // 星尘
    g.globalAlpha = 0.3;
    for (let i = 0; i < 60; i++) {
      const x = (i * 97 + Math.sin(this.t + i) * 3) % W;
      const y = (i * 61 + i * 137.5) % H;
      g.fillStyle = i % 5 === 0 ? PAL.suit : '#39424d';
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
    const ln = rp.lines[Math.min(rp.idx, rp.lines.length - 1)];
    g.globalAlpha = clamp(rp.t * 2, 0, 1);
    if (ln.big) {
      drawText(g, ln.text, W / 2 - ln.text.length * 11, 220, ln.color || PAL.ui, 22, true);
    } else {
      const chunks: string[] = [];
      for (let i = 0; i < ln.text.length; i += 34) chunks.push(ln.text.slice(i, i + 34));
      let y = 200;
      for (const c of chunks) {
        drawText(g, c, W / 2 - c.length * 7.5, y, ln.color || PAL.ui, 15);
        y += 24;
      }
    }
    g.globalAlpha = 1;
    if (Math.floor(this.t * 2) % 2 === 0 && rp.t > 0.8) {
      drawText(g, '▼', W - 40, H - 36, PAL.uiDim, 12);
    }
    drawText(g, `${rp.idx + 1} / ${rp.lines.length} · 回放`, 20, H - 30, '#2e353d', 10);
  }
}

/** BOSS RUSH 清缴状态（不引 bossrush 存储实现，读同一 localStorage key） */
function readRushCleared(id: string): boolean {
  try {
    const s = JSON.parse(localStorage.getItem('scp5000_bossrush_v1') || '{}');
    return !!s[id]?.cleared;
  } catch { return false; }
}

/* ============================================================
 * 标题系统设置场景（无需进入游戏即可调节）
 * ============================================================ */

export class SettingsScene implements Scene {
  t = 0;
  sel = 0;
  private readonly rows = ['音乐音量', '音效音量', '文字速度', 'CRT 滤镜', '天气效果'];

  constructor(private ctrl: EngineCtrl) {}

  private adjust(d: number) {
    if (this.sel === 0) {
      CFG.music = clamp(Math.round((CFG.music + d * 0.1) * 10) / 10, 0, 1);
      AudioSys.applyVol();
    } else if (this.sel === 1) {
      CFG.sfx = clamp(Math.round((CFG.sfx + d * 0.1) * 10) / 10, 0, 1);
      AudioSys.applyVol();
    } else if (this.sel === 2) {
      CFG.textSpeed = clamp(Math.round((CFG.textSpeed + d * 0.25) * 100) / 100, 0.5, 2.5);
    } else if (this.sel === 3) {
      if (d !== 0) { CFG.crt = !CFG.crt; sfx('switch'); }
    } else if (this.sel === 4) {
      if (d !== 0) { CFG.weather = !CFG.weather; sfx('switch'); }
    }
    saveCfg();
    sfx('menu');
  }

  update(dt: number) {
    this.t += dt;
    const n = this.rows.length;
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfx('menu'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfx('menu'); }
    if (Input.pressed('left')) this.adjust(-1);
    if (Input.pressed('right')) this.adjust(1);
    if (Input.pressed('confirm')) this.adjust(1);
    if (Input.pressed('cancel')) { sfx('cancel'); this.ctrl.pop(); }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    drawText(g, '系统设置', W / 2 - 44, 44, PAL.suit, 20, true);
    drawText(g, 'SETTINGS · 保存于本设备', W / 2 - 84, 72, PAL.uiDim, 10);
    drawRule(g, W / 2 - 170, 92, 340, '#4a3b1c');

    this.rows.forEach((label, i) => {
      const y = 124 + i * 52;
      const on = i === this.sel;
      const bw = 360;
      const bx = W / 2 - bw / 2;
      drawPanel(g, bx, y, bw, 38, {
        alpha: on ? 0.9 : 0.5,
        border: on ? PAL.suit : '#232a33',
        accent: 'none',
      });
      drawText(g, label, bx + 18, y + 11, on ? PAL.yellow : PAL.ui, 13, on);

      // 值 / 滑条
      const vx = bx + bw - 150;
      if (i <= 2) {
        // 滑条（0..1 区间映射；文字速度 0.5..2.5）
        const p = i === 2 ? (CFG.textSpeed - 0.5) / 2 : (i === 0 ? CFG.music : CFG.sfx);
        g.fillStyle = '#1a2027';
        g.fillRect(vx, y + 17, 110, 6);
        g.fillStyle = i === 0 ? PAL.cyan : i === 1 ? PAL.warn : PAL.sanity;
        g.fillRect(vx, y + 17, Math.round(110 * clamp(p, 0, 1)), 6);
        const val = i === 2 ? `×${CFG.textSpeed.toFixed(2)}` : `${Math.round((i === 0 ? CFG.music : CFG.sfx) * 100)}%`;
        drawText(g, val, vx + 116, y + 11, PAL.ui, 12, true);
      } else {
        const on2 = i === 3 ? CFG.crt : CFG.weather;
        drawText(g, on2 ? '开' : '关', vx + 60, y + 11, on2 ? PAL.cyan : '#4a535e', 13, true);
      }
    });

    drawText(g, '←→ 调节 · X 返回标题', W / 2 - 76, H - 44, PAL.uiDim, 11);
    drawCRT(g, this.t);
  }
}
