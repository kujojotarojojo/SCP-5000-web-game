/* ============================================================
 * SCP-5000：绝对排斥 —— 暂停菜单（状态/物品/档案/系统）
 * 导航模型：上行 = 页签（sel=-1，←→ 切换）；下行 = 内容（↑↓ 选择）
 * 系统页内容行内 ←→ 调节数值（修复音量无法调节的 bug）
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, CFG, PAL, W, H, drawText, wrapText, clamp, saveCfg,
  sfxMenu, sfxDeny, drawPanel, drawRule, drawCRT, isStory, curDiff, playerName, DIFFS,
} from './core';
import { SPR, drawSprite } from './sprites';
import { sfx, AudioSys } from './audio';
import { ITEMS, DOCS, applyItem, DOC_COUNT } from './story';
import { readMeta } from './core';

type Tab = 'status' | 'items' | 'docs' | 'system';

const TABS: [Tab, string, string][] = [
  ['status', '状态', 'STATUS'],
  ['items', '物品', 'ITEMS'],
  ['docs', '档案', 'DOCS'],
  ['system', '系统', 'SYSTEM'],
];

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}时${m % 60}分`;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

export class MenuScene implements Scene {
  tab: Tab = 'status';
  sel = -1;                 // -1 = 页签行
  docView: string | null = null;
  docScroll = 0;
  t = 0;
  private volHint = 0;

  constructor(private ctrl: EngineCtrl) {}

  update(dt: number) {
    this.t += dt;
    if (this.volHint > 0) this.volHint -= dt;
    if (this.docView) { this.updateDocView(); return; }

    const ti = TABS.findIndex(([id]) => id === this.tab);

    if (Input.pressed('menu') || Input.pressed('cancel')) {
      sfx('cancel');
      this.ctrl.pop();
      return;
    }

    // ---- 页签行（sel = -1）：←→ 切换页签，↓ 进入内容 ----
    if (this.sel === -1) {
      if (Input.pressed('left')) { this.tab = TABS[(ti + TABS.length - 1) % TABS.length][0]; sfxMenu(); }
      if (Input.pressed('right')) { this.tab = TABS[(ti + 1) % TABS.length][0]; sfxMenu(); }
      if (Input.pressed('down') && this.tab !== 'status') { this.sel = 0; sfxMenu(); }
      return;
    }

    // ---- 内容行 ----
    if (Input.pressed('up')) {
      if (this.sel === 0) this.sel = -1;
      else this.sel--;
      sfxMenu();
      return;
    }
    if (Input.pressed('down')) {
      const n = this.rowCount();
      if (this.sel < n - 1) { this.sel++; sfxMenu(); }
      return;
    }

    if (this.tab === 'items') {
      const n = Math.max(1, G.items.length);
      if (Input.pressed('confirm') && G.items.length) {
        const slot = G.items[this.sel];
        if (slot) {
          const msg = applyItem(slot.id);
          if (msg) {
            slot.n--;
            if (slot.n <= 0) G.items.splice(G.items.indexOf(slot), 1);
            if (this.sel >= G.items.length) this.sel = Math.max(0, G.items.length - 1);
          } else sfxDeny();
        }
      }
    } else if (this.tab === 'docs') {
      const n = Math.max(1, G.docs.length);
      const half = Math.ceil(n / 2);
      if (Input.pressed('left') && this.sel >= half) { this.sel -= half; sfxMenu(); }
      if (Input.pressed('right') && this.sel < half && this.sel + half < n) { this.sel += half; sfxMenu(); }
      if (Input.pressed('confirm') && G.docs.length) {
        this.docView = G.docs[this.sel];
        this.docScroll = 0;
        sfx('confirm');
      }
    } else if (this.tab === 'system') {
      const adjust = (d: number) => {
        if (this.sel === 0) {
          CFG.music = clamp(Math.round((CFG.music + d * 0.1) * 10) / 10, 0, 1);
          AudioSys.applyVol(); this.volHint = 1.6;
        } else if (this.sel === 1) {
          CFG.sfx = clamp(Math.round((CFG.sfx + d * 0.1) * 10) / 10, 0, 1);
          AudioSys.applyVol();
        } else if (this.sel === 2) {
          CFG.textSpeed = clamp(Math.round((CFG.textSpeed + d * 0.25) * 100) / 100, 0.5, 2.5);
        } else if (this.sel === 3) {
          if (d !== 0) { CFG.crt = !CFG.crt; }
        } else if (this.sel === 4) {
          if (d !== 0) { CFG.weather = !CFG.weather; sfx('switch'); }
        } else if (this.sel === 5) {
          if (d !== 0) { G.flags.storyMode = !G.flags.storyMode; sfx('switch'); }
        }
        saveCfg();
        sfxMenu();
      };
      // ←→ 在行内调节（不再被页签切换抢占 —— 音量 bug 修复核心）
      if (Input.pressed('left')) adjust(-1);
      if (Input.pressed('right')) adjust(1);
      if (Input.pressed('confirm')) {
        if (this.sel === 3) { CFG.crt = !CFG.crt; saveCfg(); sfx('switch'); }
        else if (this.sel === 4) { CFG.weather = !CFG.weather; saveCfg(); sfx('switch'); }
        else if (this.sel === 5) {
          G.flags.storyMode = !G.flags.storyMode;
          sfx('switch');
        }
        else if (this.sel === 6) {
          // 返回标题（进度已自动保存于存档点）
          sfx('confirm');
          this.ctrl.replace({ update: () => {}, draw: () => {} } as Scene);
          window.location.reload();
        } else adjust(1);
      }
    }
  }

  private rowCount(): number {
    if (this.tab === 'items') return Math.max(1, G.items.length);
    if (this.tab === 'docs') return Math.max(1, G.docs.length);
    if (this.tab === 'system') return 7;
    return 0;
  }

  private updateDocView() {
    if (Input.pressed('cancel') || Input.pressed('confirm')) {
      this.docView = null;
      sfx('cancel');
      return;
    }
    if (Input.pressed('up')) this.docScroll = Math.max(0, this.docScroll - 24);
    if (Input.pressed('down')) this.docScroll = Math.min(9999, this.docScroll + 24);
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = 'rgba(3,5,8,0.97)';
    g.fillRect(0, 0, W, H);

    if (this.docView) { this.drawDocView(g); drawCRT(g, this.t); return; }

    // ---- 顶栏 ----
    drawText(g, 'SCP-5000 · 绝对排斥', 22, 16, PAL.suit, 14, true);
    const meta = readMeta();
    let badge = '';
    if (meta.trueEnd) badge = '◆ 真相';
    else if (meta.endedA) badge = '◆ 结局A';
    else if (meta.endedB) badge = '◆ 结局B';
    if (badge) drawText(g, badge, 210, 16, PAL.cyan, 11, true);
    drawText(g, fmtTime(G.playtime), W - 110, 16, PAL.uiDim, 12);

    // ---- 页签 ----
    const tabW = 128, gap = 10;
    const totalW = TABS.length * tabW + (TABS.length - 1) * gap;
    const x0 = (W - totalW) / 2;
    TABS.forEach(([id, label], i) => {
      const x = x0 + i * (tabW + gap);
      const on = this.tab === id;
      const focus = on && this.sel === -1;
      // 页签底
      g.fillStyle = on ? 'rgba(216,164,58,0.14)' : 'rgba(255,255,255,0.03)';
      g.fillRect(x, 40, tabW, 30);
      if (on) {
        g.strokeStyle = focus ? PAL.yellow : PAL.suit;
        g.lineWidth = focus ? 2 : 1;
        g.strokeRect(x + 0.5, 40.5, tabW - 1, 29);
        // 下沿亮条
        g.fillStyle = focus ? PAL.yellow : PAL.suit;
        g.fillRect(x, 68, tabW, 3);
      }
      drawText(g, label, x + tabW / 2 - label.length * 8, 49, on ? PAL.suit : PAL.uiDim, 15, on);
      if (id === 'docs' && G.docs.length) {
        const isNew = G.docs.some((d) => G.flags['newdoc_' + d]);
        drawText(g, `${G.docs.length}`, x + tabW - 22, 47, isNew ? PAL.yellow : PAL.cyan, 11, true);
      }
    });

    // ---- 内容区面板 ----
    drawPanel(g, 20, 84, W - 40, H - 132, { alpha: 0.55, border: '#232a33', accent: 'none' });

    if (this.tab === 'status') this.drawStatus(g);
    if (this.tab === 'items') this.drawItems(g);
    if (this.tab === 'docs') this.drawDocs(g);
    if (this.tab === 'system') this.drawSystem(g);

    // ---- 底部提示 ----
    const hint = this.sel === -1
      ? '←→ 切换页签 · ↓ 进入'
      : this.tab === 'system'
        ? '↑↓ 选择 · ←→ 调节 · Z 确认'
        : this.tab === 'items'
          ? '↑↓ 选择 · Z 使用 · ↑ 回到页签'
          : this.tab === 'docs'
            ? '↑↓←→ 选择 · Z 阅读 · X 关闭'
            : '←→ 切换页签 · X 关闭菜单';
    drawText(g, hint, 22, H - 26, PAL.uiDim, 11);
    drawText(g, 'X 关闭', W - 70, H - 26, PAL.uiDim, 11);
    drawCRT(g, this.t);
  }

  /* ---------------- 状态 ---------------- */
  private drawStatus(g: CanvasRenderingContext2D) {
    // 左侧：头像 + 立绘
    drawPanel(g, 42, 104, 150, 220, { alpha: 0.5, border: '#232a33', accent: 'none' });
    const bob = Math.sin(this.t * 2) * 2;
    drawSprite(g, G.flags.suited ? 'wilson_down_0' : 'wilsonciv_down_0', 117, 210 + bob);
    drawSprite(g, 'heart', 96, 260);
    const lv = 1 + Math.floor(G.spares / 3);
    drawText(g, `意志 LV ${lv}`, 76, 288, PAL.suit, 13, true);

    // 右侧：数据
    const diff = curDiff();
    const rows: [string, string][] = [
      [playerName(), `特外站点-06 · 电网技术员`],
      [`生命 ${G.hp}/${G.maxhp}`, `能量 ${Math.round(G.energy)}/100`],
      [`精神 ${Math.round(G.sanity)}/100`, `攻击 ${G.atk}`],
      [`击杀 ${G.kills} · 饶恕 ${G.spares}`, `人性 ${Math.round(G.humanity)}`],
      [`档案 ${G.docs.length}/${DOC_COUNT}`, `旅途 ${fmtTime(G.playtime)}`],
      [`难度 ${diff.label}`, isStory() ? '剧情模式 · 自动演出中' : '手动游玩'],
    ];
    let y = 112;
    for (const [a, b] of rows) {
      drawText(g, a, 220, y, PAL.ui, 15, true);
      drawText(g, b, 400, y, PAL.uiDim, 13);
      y += 32;
    }
    drawRule(g, 220, y + 2, W - 250);
    // 关键道具
    drawText(g, '关键道具', 220, y + 16, PAL.suit, 13, true);
    const keys = G.keyItems.map((k) => ITEMS[k]?.name || k);
    drawText(g, keys.length ? keys.join(' · ') : '（无）', 220, y + 36, PAL.ui, 12);
    // 结局进度
    const meta = readMeta();
    const endTxt = meta.trueEnd ? '真相 · 已抵达' : meta.endedA || meta.endedB ? '已通关' : '未通关';
    drawText(g, `记录：${endTxt}`, 220, y + 62, PAL.cyan, 12);
    // 人性提示
    const hint = G.humanity >= 60 ? '你的手很稳。' : G.humanity >= 35 ? '你还记得自己的名字。' : '护具内侧的字迹越来越陌生。';
    drawText(g, `「${hint}」`, 220, y + 88, PAL.sanity, 12);
  }

  /* ---------------- 物品 ---------------- */
  private drawItems(g: CanvasRenderingContext2D) {
    if (G.items.length === 0) {
      drawText(g, '（背包空空如也）', 60, 130, PAL.uiDim, 14);
      return;
    }
    G.items.forEach((slot, i) => {
      const y = 106 + i * 42;
      const it = ITEMS[slot.id];
      const on = i === this.sel;
      if (on) {
        g.fillStyle = 'rgba(216,164,58,0.1)';
        g.fillRect(44, y - 6, W - 88, 40);
        const spr = SPR.heart;
        if (spr) g.drawImage(spr, 48, y + 1);
      }
      // 类别标记
      const kindTag = it?.kind === 'key' ? '【关键】' : it?.kind === 'upgrade' ? '【强化】' : '';
      drawText(g, `${it?.name || slot.id}${kindTag}`, 76, y, on ? PAL.yellow : PAL.ui, 15, on);
      drawText(g, `×${slot.n}`, W - 90, y, PAL.cyan, 13, true);
      const lines = wrapText(it?.desc || '', 500, 12);
      drawText(g, lines[0] || '', 76, y + 19, PAL.uiDim, 11);
    });
    drawText(g, 'Z 使用', W - 100, H - 26, PAL.uiDim, 11);
  }

  /* ---------------- 档案（双列，防溢出） ---------------- */
  private drawDocs(g: CanvasRenderingContext2D) {
    if (G.docs.length === 0) {
      drawText(g, '（记录器里还没有任何档案。散落世界的真相正在等你。）', 60, 130, PAL.uiDim, 13);
      return;
    }
    const n = G.docs.length;
    const half = Math.ceil(n / 2);
    G.docs.forEach((id, i) => {
      const col = i < half ? 0 : 1;
      const row = col === 0 ? i : i - half;
      const x = 64 + col * 300;
      const y = 112 + row * 27;
      const d = DOCS[id];
      const on = i === this.sel;
      if (on) {
        g.fillStyle = 'rgba(88,214,200,0.1)';
        g.fillRect(x - 20, y - 5, 280, 25);
        const spr = SPR.heart;
        if (spr) g.drawImage(spr, x - 18, y + 1);
      }
      const isNew = !!G.flags['newdoc_' + id];
      const title = d?.title || id;
      const short = title.length > 13 ? title.slice(0, 12) + '…' : title;
      drawText(g, short, x + 6, y, on ? PAL.cyan : PAL.ui, 13, on);
      if (isNew) {
        g.fillStyle = PAL.yellow;
        g.fillRect(x + 6 + short.length * 13 + 6, y + 4, 6, 6);
      }
    });
    drawText(g, `Z 阅读（${G.docs.length}/${DOC_COUNT}）`, W - 190, H - 26, PAL.uiDim, 11);
  }

  /* ---------------- 档案阅读 ---------------- */
  private drawDocView(g: CanvasRenderingContext2D) {
    const d = DOCS[this.docView!];
    if (!d) return;
    // 清除"新"标记
    G.flags['newdoc_' + this.docView!] = false;
    // 纸张风
    drawPanel(g, 30, 26, W - 60, H - 66, { alpha: 0.97, border: PAL.cyan, accent: PAL.cyan });
    drawText(g, d.title, 50, 42, PAL.cyan, 15, true);
    drawText(g, `来源：${d.source} · ${d.clearance}`, 50, 66, PAL.uiDim, 11);
    drawRule(g, 50, 86, W - 100, '#2a3038');

    g.save();
    g.beginPath();
    g.rect(36, 94, W - 72, H - 128);
    g.clip();
    g.translate(0, -this.docScroll);
    let y = 100;
    for (const para of d.content) {
      for (const ln of wrapText(para, W - 110, 13)) {
        drawText(g, ln, 50, y, PAL.ui, 13);
        y += 20;
      }
      y += 10;
    }
    g.restore();
    drawText(g, '↑↓ 翻页 · Z/X 返回', 50, H - 32, PAL.uiDim, 11);
  }

  /* ---------------- 系统 ---------------- */
  private drawSystem(g: CanvasRenderingContext2D) {
    const rows = this.sysRows();
    rows.forEach((r, i) => {
      const y = 112 + i * 50;
      const on = i === this.sel;
      if (on) {
        g.fillStyle = 'rgba(216,164,58,0.1)';
        g.fillRect(48, y - 8, W - 96, 42);
        const spr = SPR.heart;
        if (spr) g.drawImage(spr, 52, y);
      }
      drawText(g, r.label, 84, y, on ? PAL.yellow : PAL.ui, 15, on);
      if (r.slider) {
        // 滑条
        const sx = 320, sw = 220, sy = y + 6;
        g.fillStyle = '#10161c';
        g.fillRect(sx, sy, sw, 12);
        const filled = Math.round(sw * (r.value ?? 0));
        // 填充
        const grad = g.createLinearGradient(sx, 0, sx + sw, 0);
        grad.addColorStop(0, on ? '#8f6d1f' : '#4a3d1f');
        grad.addColorStop(1, on ? PAL.suit : '#8f6d1f');
        g.fillStyle = grad;
        g.fillRect(sx, sy, filled, 12);
        // 把手
        g.fillStyle = on ? PAL.yellow : PAL.uiDim;
        g.fillRect(sx + filled - 3, sy - 3, 6, 18);
        drawText(g, r.text, sx + sw + 16, y + 2, on ? PAL.suit : PAL.uiDim, 13, true);
      } else {
        drawText(g, r.text, 360, y, on ? PAL.suit : PAL.uiDim, 14, on);
      }
    });
    if (this.volHint > 0 && this.sel === 0) {
      const a = Math.min(1, this.volHint);
      g.globalAlpha = a;
      drawText(g, '♪ 音乐音量已实时生效', 320, 380, PAL.cyan, 12);
      g.globalAlpha = 1;
    }
  }

  private sysRows(): { label: string; text: string; slider?: boolean; value?: number }[] {
    return [
      { label: '音乐音量', text: `${Math.round(CFG.music * 100)}%`, slider: true, value: CFG.music },
      { label: '音效音量', text: `${Math.round(CFG.sfx * 100)}%`, slider: true, value: CFG.sfx },
      { label: '文字速度', text: `×${CFG.textSpeed.toFixed(2)}`, slider: true, value: (CFG.textSpeed - 0.5) / 2 },
      { label: 'CRT 滤镜', text: CFG.crt ? '开' : '关' },
      { label: '天气效果', text: CFG.weather ? '开' : '关' },
      { label: '剧情模式（自动演出）', text: isStory() ? '开 · 对话与战斗自动运行' : '关' },
      { label: '返回标题', text: '（进度保存于存档点）' },
    ];
  }
}
