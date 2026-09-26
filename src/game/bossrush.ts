/* ============================================================
 * SCP-5000：绝对排斥 —— 纯挑战模式（BOSS RUSH）
 * 优质同人式选 BOSS 界面：14 个目标卡片网格 + 立绘 + 难度星级
 * + 已清缴徽章 + 最速纪录。胜负计入 localStorage，全清点亮标题徽章。
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, setG, PAL, W, H, drawText, drawPanel, drawRule, drawCRT,
  clamp, saveCfg,
} from './core';
import { SPR, drawSprite } from './sprites';
import { sfx, playMusic } from './audio';
import { ENEMIES } from './enemies';
import { BattleScene, BattleResult } from './battle';

/* ---------------- 挑战目标清单（按强度排序） ---------------- */

interface BossEntry {
  id: string;            // 敌人 id
  name: string;
  sub: string;           // 称号
  sprite: string;        // 战斗立绘
  diff: number;          // 1-5 星
  scale?: number;        // 立绘缩放
  count?: number;        // 敌人数量（2 = 双人组）
  survive?: number;      // noKill 目标的存活回合
  final?: boolean;       // 最终试炼标记
}

export const BOSSES: BossEntry[] = [
  { id: 'flickerer', name: '闪烁者', sub: '序章 · 收容翼', sprite: 'b_flickerer', diff: 1, scale: 0.9 },
  { id: 'blob', name: '异常实体', sub: '荒野 · 电网之下', sprite: 'b_blob', diff: 1, scale: 0.95 },
  { id: 'echo', name: '心智回响', sub: '绿水镇 · 幻听', sprite: 'b_echo', diff: 1, scale: 0.9 },
  { id: 'mtf', name: 'MTF 士兵', sub: 'Zeta-19 · 双人巡逻', sprite: 'b_mtf', diff: 2, count: 2, scale: 0.95 },
  { id: 'scp1048', name: '造物熊', sub: 'SCP-1048 · 玩具区', sprite: 'b_bear', diff: 2 },
  { id: 'scp610', name: '腐肉之憎', sub: 'SCP-610 · 生鲜区', sprite: 'b_flesh', diff: 2, count: 2 },
  { id: 'elite', name: 'MTF 精英', sub: '红色面罩 · 双人组', sprite: 'b_elite', diff: 3, count: 2, scale: 0.95 },
  { id: 'scp096', name: '羞怯者', sub: 'SCP-096 · 不要看它的脸', sprite: 'b_096', diff: 3, survive: 4, scale: 0.9 },
  { id: 'scp3199', name: '非人', sub: 'SCP-3199 · 孵化', sprite: 'b_egg', diff: 3 },
  { id: 'sigma', name: 'Zeta-19 队长', sub: '安全屋 · 电台之夜', sprite: 'b_sigma', diff: 4 },
  { id: 'slender', name: '被拉伸的人', sub: '细长人影 · 接触', sprite: 'b_slender', diff: 4, survive: 4, scale: 0.85 },
  { id: 'scp1440', name: '无处老人', sub: 'SCP-1440 · 死神牌局', sprite: 'b_oldman', diff: 4, survive: 3 },
  { id: 'scp682', name: '不灭孽蜥', sub: 'SCP-682 · 栈桥拦截', sprite: 'b_682', diff: 5, survive: 5, scale: 0.72 },
  { id: 'shadow', name: '普纽玛之影', sub: '最终试炼 · 无数只眼睛', sprite: 'b_shadow', diff: 5, survive: 5, scale: 0.8, final: true },
];

/* ---------------- 挑战纪录（localStorage） ---------------- */

const RUSH_KEY = 'scp5000_bossrush_v1';

export interface RushRecord { cleared?: boolean; bestMs?: number; tries?: number; }
export type RushStore = Record<string, RushRecord>;

export function readRush(): RushStore {
  try { return JSON.parse(localStorage.getItem(RUSH_KEY) || '{}'); } catch { return {}; }
}
function writeRush(s: RushStore) {
  try { localStorage.setItem(RUSH_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
export function rushAllClear(): boolean {
  const s = readRush();
  return BOSSES.every((b) => s[b.id]?.cleared);
}

/* ============================================================
 * 选 BOSS 场景（4×4 卡片网格）
 * from: 'title' 标题入口 / 'dev' 开发者菜单入口
 * ============================================================ */

const CARD_W = 138;
const CARD_H = 88;
const GRID_X0 = (W - 4 * CARD_W - 3 * 10) / 2;
const GRID_Y0 = 118;

export class BossRushScene implements Scene {
  t = 0;
  sel = 0;
  private battleRef: BattleScene | null = null;
  private resultToast: { text: string; color: string; t: number } | null = null;
  private gSnapshot: string = '';
  private lock = false;

  constructor(private ctrl: EngineCtrl, private from: 'title' | 'dev' = 'title') { playMusic('bossrush'); }

  update(dt: number) {
    this.t += dt;
    if (this.resultToast) {
      this.resultToast.t += dt;
      if (this.resultToast.t > 2.6) this.resultToast = null;
    }
    if (this.lock) return;
    const n = BOSSES.length;
    if (Input.pressed('left')) { this.sel = (this.sel + n - 1) % n; sfx('menu'); }
    if (Input.pressed('right')) { this.sel = (this.sel + 1) % n; sfx('menu'); }
    if (Input.pressed('up')) { this.sel = (this.sel + n - 4) % n; sfx('menu'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 4) % n; sfx('menu'); }
    if (Input.pressed('cancel')) {
      sfx('cancel');
      if (this.from === 'dev') this.ctrl.pop();
      else {
        const eng = this.ctrl as any;
        if (eng && eng.toTitle) eng.toTitle();
        else this.ctrl.pop();
      }
    }
    if (Input.pressed('confirm')) this.startBattle();
  }

  /* ---------------- 开战 ---------------- */
  private startBattle() {
    const b = BOSSES[this.sel];
    const def = ENEMIES[b.id];
    if (!def || !b) return;
    sfx('confirm');
    this.lock = true;
    // 快照当前 G（挑战用临时状态，战后恢复）
    this.gSnapshot = JSON.stringify(G);
    // 挑战配置：满状态 · 满能量 · 精神保底
    G.hp = G.maxhp;
    G.energy = 100;
    G.sanity = Math.max(G.sanity, 80);
    const enemies = b.count === 2 ? [b.id, b.id] : [b.id];
    const bs = new BattleScene({
      enemies,
      opts: {
        music: b.final ? 'finalboss'
          : b.id === 'scp682' ? 'rampage'
            : b.id === 'scp1440' ? 'cards'
              : (b.id === 'scp096' || b.id === 'slender') ? 'slender'
                : b.diff >= 4 ? 'boss' : 'battle',
        canFlee: false,
        noKill: !!b.survive,
        surviveTurns: b.survive,
        introText: `【收容协议 · ${b.name}】${b.sub}`,
      },
      ctrl: this.ctrl,
      onEnd: (r) => this.finishBattle(b, r, false),
      onDeath: () => this.finishBattle(b, 'kill', true),
    });
    this.battleRef = bs;
    this.ctrl.push(bs);
  }

  private finishBattle(b: BossEntry, r: BattleResult, died: boolean) {
    if (!this.battleRef) return;   // 防重复回调（死亡动画每帧触发）
    // 恢复快照
    try { setG(JSON.parse(this.gSnapshot)); } catch { /* ignore */ }
    const store = readRush();
    const rec = store[b.id] || {};
    rec.tries = (rec.tries || 0) + 1;
    const cleared = !died && (r === 'kill' || r === 'spare' || r === 'survive');
    if (cleared) {
      rec.cleared = true;
      const bs = this.battleRef as any;
      const ms = bs ? Math.round((bs.tAll || 0) * 1000) : undefined;
      if (ms !== undefined && (!rec.bestMs || ms < rec.bestMs)) rec.bestMs = ms;
    }
    store[b.id] = rec;
    writeRush(store);
    saveCfg();
    // 复位音乐（回到选人界面的挑战主题曲）
    playMusic('bossrush');
    // 弹回本场景（战斗场景已由引擎按 onEnd 流程弹出/或仍在栈中——手动移除）
    const eng = this.ctrl as any;
    if (eng && eng.scenes) {
      // 移除栈顶的战斗场景（若存在）
      const stack = eng.scenes as Scene[];
      const idx = stack.indexOf(this.battleRef as unknown as Scene);
      if (idx >= 0) stack.splice(idx, 1);
    }
    this.battleRef = null;
    this.lock = false;
    const timeTxt = rec.bestMs ? ` · 最速 ${(rec.bestMs / 1000).toFixed(1)}s` : '';
    this.resultToast = cleared
      ? { text: `目标已清缴：${b.name}${timeTxt}`, color: PAL.yellow, t: 0 }
      : { text: `目标仍在收容中：${b.name} —— 再试一次？`, color: PAL.danger, t: 0 };
    sfx(cleared ? 'save' : 'deny');
  }

  /* ---------------- 绘制 ---------------- */
  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    // 底纹：扫描网格
    g.globalAlpha = 0.05;
    g.strokeStyle = PAL.cyan;
    for (let y = 0; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1;

    drawText(g, '收容协议 · BOSS RUSH', W / 2 - 108, 16, PAL.suit, 19, true);
    drawText(g, 'SITE 档案 · 14 个目标 · 击破全部目标以点亮「清缴完成」', W / 2 - 208, 44, PAL.uiDim, 11);
    drawRule(g, 20, 62, W - 40, '#4a3b1c');

    // 进度
    const store = readRush();
    const cleared = BOSSES.filter((b) => store[b.id]?.cleared).length;
    drawText(g, `已清缴 ${cleared}/${BOSSES.length}`, W - 130, 18, cleared === BOSSES.length ? PAL.yellow : PAL.cyan, 12, true);
    if (cleared === BOSSES.length) {
      drawText(g, '◆ 全部清缴 ◆', W - 132, 38, PAL.yellow, 10, true);
    }

    // 卡片网格
    BOSSES.forEach((b, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = GRID_X0 + col * (CARD_W + 10);
      const y = GRID_Y0 + row * (CARD_H + 10);
      const on = i === this.sel;
      const rec = store[b.id];

      // 卡底
      drawPanel(g, x, y, CARD_W, CARD_H, {
        alpha: on ? 0.95 : 0.72,
        border: rec?.cleared ? (on ? PAL.yellow : '#8f7a2f') : (on ? (b.final ? PAL.danger : PAL.suit) : '#232a33'),
        accent: on && b.final ? PAL.danger : 'none',
      });
      // 选中扫光
      if (on) {
        const sweep = ((this.t * 120) % (CARD_W + 60)) - 30;
        g.globalAlpha = 0.12;
        g.fillStyle = PAL.yellow;
        g.fillRect(x + sweep, y + 2, 14, CARD_H - 4);
        g.globalAlpha = 1;
      }
      // 编号
      drawText(g, `${String(i + 1).padStart(2, '0')}`, x + 8, y + 6, on ? PAL.suit : '#4a5560', 10, true);
      // 立绘（contain 适配）
      this.drawArt(g, b, x + CARD_W / 2, y + 46, on);
      // 名字 + 星级
      drawText(g, b.name, x + CARD_W / 2 - b.name.length * 6.5, y + CARD_H - 26, on ? PAL.yellow : PAL.ui, 12, on);
      const stars = '★'.repeat(b.diff) + '☆'.repeat(5 - b.diff);
      drawText(g, stars, x + CARD_W / 2 - 35, y + CARD_H - 12, b.final ? PAL.danger : PAL.warn, 9);
      // 清缴徽章
      if (rec?.cleared) {
        drawText(g, '✔', x + CARD_W - 22, y + 5, PAL.yellow, 12, true);
      } else if (rec?.tries) {
        drawText(g, '✖', x + CARD_W - 22, y + 5, '#5a3038', 11, true);
      }
      // 最终试炼标记
      if (b.final) {
        drawText(g, '最终试炼', x + 26, y + 6, PAL.danger, 9, true);
      }
    });

    // 底部信息栏：选中目标详情
    const b = BOSSES[this.sel];
    if (b) {
      const def = ENEMIES[b.id];
      drawPanel(g, 20, H - 66, W - 40, 54, { alpha: 0.92, border: b.final ? PAL.danger : PAL.suit, accent: 'none' });
      drawText(g, b.name, 36, H - 58, b.final ? PAL.danger : PAL.suit, 14, true);
      drawText(g, b.sub, 36 + b.name.length * 16 + 14, H - 57, PAL.uiDim, 11);
      const rec = readRush()[b.id];
      const recTxt = rec?.cleared
        ? `已清缴 · 最速 ${(rec.bestMs! / 1000).toFixed(1)}s · 尝试 ${rec.tries} 次`
        : rec?.tries ? `未清缴 · 尝试 ${rec.tries} 次` : '未收容记录';
      drawText(g, recTxt, W - 240, H - 58, rec?.cleared ? PAL.yellow : PAL.uiDim, 11);
      const desc = (def?.checkText || '').slice(0, 46);
      drawText(g, desc + ((def?.checkText || '').length > 46 ? '…' : ''), 36, H - 36, PAL.ui, 11);
    }

    // 结果提示
    if (this.resultToast) {
      const a = clamp(2.6 - this.resultToast.t, 0, 1);
      g.globalAlpha = Math.min(1, a * 2);
      const bw = this.resultToast.text.length * 13 + 40;
      drawPanel(g, W / 2 - bw / 2, 78, bw, 30, { alpha: 0.95, border: this.resultToast.color, accent: 'none' });
      drawText(g, this.resultToast.text, W / 2 - bw / 2 + 20, 86, this.resultToast.color, 13, true);
      g.globalAlpha = 1;
    }

    drawText(g, '↑↓←→ 选择目标 · Z 交战 · X 返回', 20, H - 12, PAL.uiDim, 10);
    drawCRT(g, this.t);
  }

  /** 立绘 contain 适配绘制 */
  private drawArt(g: CanvasRenderingContext2D, b: BossEntry, cx: number, cy: number, on: boolean) {
    const spr = SPR[b.sprite];
    if (!spr) return;
    const maxW = CARD_W - 26;
    const maxH = 52;
    const scale = Math.min(maxW / spr.width, maxH / spr.height) * (b.scale || 1) * (on ? 1.06 : 1);
    const w = spr.width * scale;
    const h = spr.height * scale;
    const bob = on ? Math.sin(this.t * 3) * 2 : 0;
    g.drawImage(spr, cx - w / 2, cy - h + bob, w, h);
    // 选中辉光
    if (on) {
      g.globalAlpha = 0.12 + Math.sin(this.t * 4) * 0.04;
      const grd = g.createRadialGradient(cx, cy - h / 2, 4, cx, cy - h / 2, Math.max(w, h) * 0.7);
      grd.addColorStop(0, b.final ? '#e05252' : '#ffd93d');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(cx - w, cy - h * 1.4, w * 2, h * 2.4);
      g.globalAlpha = 1;
    }
  }
}
