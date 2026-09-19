/* ============================================================
 * SCP-5000：绝对排斥 —— 暂停菜单（状态/物品/档案/系统）
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, CFG, PAL, W, H, drawText, wrapText, clamp, saveCfg, sfxMenu, sfxDeny,
} from './core';
import { SPR, drawSprite } from './sprites';
import { sfx, AudioSys } from './audio';
import { ITEMS, DOCS, applyItem, DOC_COUNT } from './story';
import { readMeta } from './core';

type Tab = 'status' | 'items' | 'docs' | 'system';

export class MenuScene implements Scene {
  tab: Tab = 'status';
  sel = 0;
  docView: string | null = null;
  docScroll = 0;
  t = 0;

  constructor(private ctrl: EngineCtrl) {}

  update(dt: number) {
    this.t += dt;
    if (this.docView) { this.updateDocView(); return; }

    const tabOrder: Tab[] = ['status', 'items', 'docs', 'system'];
    if (Input.pressed('left')) { this.tab = tabOrder[(tabOrder.indexOf(this.tab) + 3) % 4]; this.sel = 0; sfxMenu(); }
    if (Input.pressed('right')) { this.tab = tabOrder[(tabOrder.indexOf(this.tab) + 1) % 4]; this.sel = 0; sfxMenu(); }

    if (Input.pressed('menu') || Input.pressed('cancel')) {
      sfx('cancel');
      this.ctrl.pop();
      return;
    }

    if (this.tab === 'items') {
      const n = Math.max(1, G.items.length);
      if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfxMenu(); }
      if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfxMenu(); }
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
      if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfxMenu(); }
      if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfxMenu(); }
      if (Input.pressed('confirm') && G.docs.length) {
        this.docView = G.docs[this.sel];
        this.docScroll = 0;
        sfx('confirm');
      }
    } else if (this.tab === 'system') {
      const opts = 4;
      if (Input.pressed('up')) { this.sel = (this.sel + opts - 1) % opts; sfxMenu(); }
      if (Input.pressed('down')) { this.sel = (this.sel + 1) % opts; sfxMenu(); }
      const adjust = (d: number) => {
        if (this.sel === 0) { CFG.music = clamp(Math.round((CFG.music + d * 0.1) * 10) / 10, 0, 1); AudioSys.applyVol(); }
        if (this.sel === 1) { CFG.sfx = clamp(Math.round((CFG.sfx + d * 0.1) * 10) / 10, 0, 1); AudioSys.applyVol(); }
        if (this.sel === 2) { CFG.textSpeed = clamp(CFG.textSpeed + d * 0.25, 0.5, 2.5); }
        saveCfg();
        sfxMenu();
      };
      if (Input.pressed('left')) adjust(-1);
      if (Input.pressed('right')) adjust(1);
      if (Input.pressed('confirm') && this.sel === 3) {
        // 返回标题
        sfx('confirm');
        this.ctrl.replace({ update: () => {}, draw: () => {} } as Scene);
        window.location.reload();
      }
    }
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
    // 暗色底
    g.fillStyle = 'rgba(3,5,8,0.96)';
    g.fillRect(0, 0, W, H);
    // 顶栏
    drawText(g, 'SCP-5000 · 绝对排斥', 20, 14, PAL.suit, 14, true);
    const tabs: [Tab, string][] = [['status', '状态'], ['items', '物品'], ['docs', '档案'], ['system', '系统']];
    tabs.forEach(([id, label], i) => {
      const x = 200 + i * 100;
      const on = this.tab === id;
      if (on) {
        g.fillStyle = 'rgba(216,164,58,0.15)';
        g.fillRect(x - 10, 38, 84, 26);
      }
      drawText(g, label, x, 42, on ? PAL.suit : PAL.uiDim, 15, on);
    });
    g.strokeStyle = '#2a3038';
    g.beginPath();
    g.moveTo(20, 72); g.lineTo(W - 20, 72);
    g.stroke();

    if (this.docView) { this.drawDocView(g); return; }

    if (this.tab === 'status') this.drawStatus(g);
    if (this.tab === 'items') this.drawItems(g);
    if (this.tab === 'docs') this.drawDocs(g);
    if (this.tab === 'system') this.drawSystem(g);

    drawText(g, '←→ 切换页签 · X 关闭', 20, H - 24, PAL.uiDim, 11);
  }

  private drawStatus(g: CanvasRenderingContext2D) {
    // 头像
    drawSprite(g, G.flags.suited ? 'wilson_down_0' : 'wilsonciv_down_0', 100, 220);
    drawSprite(g, 'heart', 130, 250);
    const meta = readMeta();
    const rows: [string, string][] = [
      ['皮特罗·威尔逊', 'Site-06-3 技师'],
      [`生命 ${G.hp}/${G.maxhp}`, `能量 ${Math.round(G.energy)}/100`],
      [`精神 ${Math.round(G.sanity)}/100`, `攻击 ${G.atk}`],
      [`击杀 ${G.kills} · 饶恕 ${G.spares}`, `人性 ${Math.round(G.humanity)}`],
      [`档案 ${G.docs.length}/${DOC_COUNT}`, meta.trueEnd ? '真结局：已解锁' : meta.endedA || meta.endedB ? '已通关' : '未通关'],
    ];
    let y = 110;
    for (const [a, b] of rows) {
      drawText(g, a, 200, y, PAL.ui, 15, true);
      drawText(g, b, 380, y, PAL.uiDim, 14);
      y += 36;
    }
    // 关键道具
    drawText(g, '关键道具', 200, y + 6, PAL.suit, 13, true);
    const keys = G.keyItems.map((k) => ITEMS[k]?.name || k);
    drawText(g, keys.length ? keys.join(' · ') : '（无）', 200, y + 26, PAL.ui, 12);
    // 人性提示
    const hint = G.humanity >= 60 ? '你的手很稳。' : G.humanity >= 35 ? '你还记得自己的名字。' : '护具内侧的字迹越来越陌生。';
    drawText(g, `「${hint}」`, 200, y + 52, PAL.sanity, 12);
  }

  private drawItems(g: CanvasRenderingContext2D) {
    if (G.items.length === 0) {
      drawText(g, '（背包空空如也）', 60, 120, PAL.uiDim, 14);
      return;
    }
    G.items.forEach((slot, i) => {
      const y = 100 + i * 42;
      const it = ITEMS[slot.id];
      if (i === this.sel) drawText(g, '❤', 40, y + 1, PAL.soul, 13);
      drawText(g, `${it?.name || slot.id} ×${slot.n}`, 64, y, i === this.sel ? PAL.yellow : PAL.ui, 15, i === this.sel);
      const lines = wrapText(it?.desc || '', 480, 12);
      drawText(g, lines[0] || '', 64, y + 19, PAL.uiDim, 11);
    });
    drawText(g, 'Z 使用', 420, H - 24, PAL.uiDim, 11);
  }

  private drawDocs(g: CanvasRenderingContext2D) {
    if (G.docs.length === 0) {
      drawText(g, '（记录器里还没有任何档案。散落世界的真相正在等你。）', 60, 120, PAL.uiDim, 13);
      return;
    }
    G.docs.forEach((id, i) => {
      const y = 100 + i * 26;
      const d = DOCS[id];
      if (i === this.sel) drawText(g, '❤', 40, y + 1, PAL.soul, 13);
      drawText(g, d?.title || id, 64, y, i === this.sel ? PAL.cyan : PAL.ui, 13, i === this.sel);
    });
    drawText(g, `Z 阅读（${G.docs.length}/${DOC_COUNT}）`, 420, H - 24, PAL.uiDim, 11);
  }

  private drawDocView(g: CanvasRenderingContext2D) {
    const d = DOCS[this.docView!];
    if (!d) return;
    // 纸张风
    g.fillStyle = '#10141a';
    g.fillRect(30, 90, W - 60, H - 130);
    g.strokeStyle = PAL.cyan;
    g.lineWidth = 1.5;
    g.strokeRect(30, 90, W - 60, H - 130);
    drawText(g, d.title, 50, 104, PAL.cyan, 15, true);
    drawText(g, `来源：${d.source} · ${d.clearance}`, 50, 126, PAL.uiDim, 11);
    g.strokeStyle = '#2a3038';
    g.beginPath(); g.moveTo(50, 144); g.lineTo(W - 50, 144); g.stroke();

    g.save();
    g.beginPath();
    g.rect(34, 152, W - 68, H - 160);
    g.clip();
    g.translate(0, -this.docScroll);
    let y = 158;
    for (const para of d.content) {
      for (const ln of wrapText(para, W - 110, 13)) {
        drawText(g, ln, 50, y, PAL.ui, 13);
        y += 20;
      }
      y += 10;
    }
    g.restore();
    drawText(g, '↑↓ 翻页 · Z/X 返回', 50, H - 34, PAL.uiDim, 11);
  }

  private drawSystem(g: CanvasRenderingContext2D) {
    const rows = [
      `音乐音量  ◀ ${Math.round(CFG.music * 100)}% ▶`,
      `音效音量  ◀ ${Math.round(CFG.sfx * 100)}% ▶`,
      `文字速度  ◀ ×${CFG.textSpeed.toFixed(2)} ▶`,
      '返回标题（进度已自动保存于存档点）',
    ];
    rows.forEach((r, i) => {
      const y = 120 + i * 44;
      if (i === this.sel) drawText(g, '❤', 60, y + 1, PAL.soul, 13);
      drawText(g, r, 84, y, i === this.sel ? PAL.yellow : PAL.ui, 15, i === this.sel);
    });
  }
}
