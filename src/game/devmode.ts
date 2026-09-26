/* ============================================================
 * SCP-5000：绝对排斥 —— 开发者模式
 * O5AuthScene：隐藏入口的身份验证（作弊码 055579）
 * DevChapterScene：全章节 / 全地图跳转图形界面
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, G, PAL, W, H, drawText, drawPanel, drawRule, drawCRT,
  readMeta, writeMeta, changeHp, addItem, sfxMenu, sfxDeny,
} from './core';
import { DOCS } from './story';
import { sfx, playMusic } from './audio';

/* ---------------- 通行码（大小写不敏感） ---------------- */
const DEV_CODES = ['055579', 'WHY579', 'SITE62C'];

/* ============================================================
 * O5 身份验证（菜单 · 系统页隐藏「· · ·」行进入）
 * ============================================================ */

const AUTH_GRID = [
  '0123456789',
  'ABCDEFGHIJ',
  'KLMNOPQRST',
  'UVWXYZ.-?',
];

export class O5AuthScene implements Scene {
  t = 0;
  gx = 0; gy = 0;
  code = '';
  private state: 'input' | 'ok' | 'deny' = 'input';
  private msgT = 0;
  private shake = 0;

  constructor(private ctrl: EngineCtrl, private onUnlocked: () => void) {}

  update(dt: number) {
    this.t += dt;
    if (this.shake > 0) this.shake -= dt;
    if (this.msgT > 0) this.msgT += dt;

    if (this.state === 'ok') {
      if (this.msgT > 1.4 && (Input.pressed('confirm') || Input.pressed('cancel'))) {
        sfx('confirm');
        this.onUnlocked();
        this.ctrl.pop();
      }
      return;
    }
    if (this.state === 'deny') {
      if (this.msgT > 1.2 && (Input.pressed('confirm') || Input.pressed('cancel') || true)) {
        if (this.msgT > 1.6) {
          this.state = 'input';
          this.code = '';
          this.msgT = 0;
        }
      }
      return;
    }

    const rows = AUTH_GRID;
    const cols = rows[0].length;
    if (Input.pressed('up')) { this.gy = (this.gy + rows.length - 1) % rows.length; sfxMenu(); }
    if (Input.pressed('down')) { this.gy = (this.gy + 1) % rows.length; sfxMenu(); }
    if (Input.pressed('left')) { this.gx = (this.gx + cols - 1) % cols; sfxMenu(); }
    if (Input.pressed('right')) { this.gx = (this.gx + 1) % cols; sfxMenu(); }
    if (Input.pressed('cancel')) {
      if (this.code) { this.code = this.code.slice(0, -1); sfx('cancel'); }
      else { sfx('cancel'); this.ctrl.pop(); }
      return;
    }
    if (Input.pressed('confirm')) {
      if (this.code.length < 8) { this.code += rows[this.gy][this.gx]; sfx('blip'); }
      else sfxDeny();
    }
    if (Input.pressed('filter')) this.verify();
  }

  private verify() {
    if (!this.code) { sfxDeny(); return; }
    if (DEV_CODES.includes(this.code.toUpperCase())) {
      this.state = 'ok'; this.msgT = 0.0001;
      G.flags.devMode = true;
      const meta = readMeta();
      meta.devMode = true;
      writeMeta(meta);
      sfx('save');
    } else {
      this.state = 'deny'; this.msgT = 0.0001;
      this.shake = 0.4;
      sfxDeny();
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = 'rgba(2,3,4,0.96)';
    g.fillRect(0, 0, W, H);
    const ox = this.shake > 0 ? Math.sin(this.t * 60) * 3 : 0;

    drawText(g, 'O5 身份验证', W / 2 - 64 + ox, 30, PAL.suit, 20, true);
    drawText(g, 'SITE-06 终端 · 检测到未授权的访问请求', W / 2 - 168 + ox, 58, PAL.uiDim, 11);
    drawRule(g, W / 2 - 190 + ox, 80, 380, '#4a3b1c');

    if (this.state === 'ok') {
      // 授权成功：金色仪式感
      const breathe = 0.6 + Math.sin(this.t * 4) * 0.3;
      const grd = g.createRadialGradient(W / 2, 200, 10, W / 2, 200, 170);
      grd.addColorStop(0, `rgba(216,164,58,${0.2 * breathe})`);
      grd.addColorStop(1, 'rgba(216,164,58,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      drawPanel(g, W / 2 - 220, 160, 440, 150, { border: PAL.suit, accent: PAL.suit });
      drawText(g, '◆ 权限已确认 ◆', W / 2 - 76, 182, PAL.yellow, 17, true);
      drawText(g, '欢迎回来，O5-█。', W / 2 - 80, 216, PAL.suit, 14);
      drawText(g, '开发者工具已解锁：菜单将出现「开发」页签。', W / 2 - 160, 244, PAL.ui, 12);
      drawText(g, '（章节跳转 · 直连战斗 · 无敌 · 游戏倍速）', W / 2 - 132, 268, PAL.uiDim, 11);
      if (this.msgT > 1.4 && Math.floor(this.t * 2) % 2 === 0) {
        drawText(g, 'Z —— 返回菜单', W / 2 - 52, 300, PAL.cyan, 12, true);
      }
      drawCRT(g, this.t);
      return;
    }

    if (this.state === 'deny') {
      drawPanel(g, W / 2 - 220, 180, 440, 110, { border: PAL.danger, accent: PAL.danger });
      drawText(g, '✕ 权限不足', W / 2 - 52, 204, PAL.danger, 17, true);
      drawText(g, '该次访问已被记录。O5 议会不认识你。', W / 2 - 144, 238, PAL.ui, 12);
      drawCRT(g, this.t);
      return;
    }

    // ---- 输入态 ----
    // 通行码显示框
    drawPanel(g, W / 2 - 170 + ox, 96, 340, 44, { border: PAL.suit });
    const shown = this.code || '_';
    drawText(g, shown.split('').join(' '), W / 2 - this.code.length * 10 - 8, 110, this.code ? PAL.yellow : PAL.uiDim, 19, true);
    drawText(g, `${this.code.length}/8`, W / 2 + 140, 116, PAL.uiDim, 10);

    // 字符网格
    const rows = AUTH_GRID;
    const cols = rows[0].length;
    const cw = 46, chh = 30;
    const gx0 = W / 2 - (cols * cw) / 2 + cw / 2;
    const gy0 = 158;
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
        drawText(g, row[x], cx - 5, cy - 9, on ? PAL.yellow : PAL.ui, 16, on);
      }
    });

    // 功能提示
    const fy = gy0 + rows.length * chh + 12;
    const tips: [string, string][] = [
      ['Z', '输入'], ['X', '退格 / 关闭'], ['Shift', '验证'],
    ];
    let tx = W / 2 - 170;
    for (const [k, v] of tips) {
      g.fillStyle = '#1a2027';
      g.fillRect(tx, fy, 28, 18);
      g.strokeStyle = '#3a434d';
      g.strokeRect(tx + 0.5, fy + 0.5, 27, 17);
      drawText(g, k, tx + 6, fy + 3, PAL.cyan, 11, true);
      drawText(g, v, tx + 32, fy + 4, PAL.uiDim, 11);
      tx += 120;
    }

    // 谜语式提示（主题化，不完全明示）
    drawText(g, '【拦截到的残缺日志】', W / 2 - 190, fy + 32, '#3f4750', 10);
    drawText(g, '"两个不该存在的编号……把它们连在一起，就能消掉这个世界。"', W / 2 - 190, fy + 48, '#3f4750', 10);
    drawText(g, '"一个是自我保守密的球体……另一个在井底。"', W / 2 - 190, fy + 64, '#3f4750', 10);

    drawCRT(g, this.t);
  }
}

/* ============================================================
 * 章节跳转 GUI（全章节 / 全地图）
 * ============================================================ */

export interface DevMapEntry {
  id: string;
  name: string;
  x: number;
  y: number;
  flags?: Record<string, any>;
  note?: string;
}

export const DEV_CHAPTERS: { no: string; title: string; maps: DevMapEntry[] }[] = [
  {
    no: '序章', title: '特外站点-06',
    maps: [
      { id: 's06_cafe', name: '员工餐厅 · 屠杀前夜', x: 19, y: 9, flags: {}, note: '重新见证平静的十分钟' },
      { id: 's06_corridor', name: '维护走廊 · 潜行', x: 32, y: 3, flags: { massacre: 1 }, note: '没有护具。被看见就是死。' },
      { id: 's06_locker', name: '原型机库房 B-7', x: 17, y: 5, flags: { massacre: 1 }, note: '穿上那套东西' },
      { id: 's06_hall', name: '主走廊', x: 2, y: 5, flags: { massacre: 1, suited: 1 }, note: '认知过滤教学' },
      { id: 's06_wing', name: '收容翼 · 开关谜题', x: 2, y: 8, flags: { massacre: 1, suited: 1 }, note: '3-1-2' },
    ],
  },
  {
    no: '第一章', title: '荒野 · 66号公路',
    maps: [
      { id: 'wild_road', name: '66号公路', x: 2, y: 9, flags: { massacre: 1, suited: 1, wing_power: 1 }, note: '初见荒野' },
      { id: 'greenwater', name: '绿水镇', x: 2, y: 10, flags: { massacre: 1, suited: 1, wing_power: 1 }, note: '老盖尔与莎拉' },
      { id: 'safehouse', name: '镇东安全屋', x: 7, y: 8, flags: { massacre: 1, suited: 1, wing_power: 1 }, note: '修电台 → 队长战' },
    ],
  },
  {
    no: '第二章', title: 'Site-19',
    maps: [
      { id: 's19_out', name: 'Site-19 外围平台', x: 33, y: 4, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1 }, note: '探照灯潜行' },
      { id: 's19_hall', name: '中央大厅 · 供电', x: 2, y: 8, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1 }, note: '供电终端 → 雕像厅' },
      { id: 's19_data', name: '数据库', x: 7, y: 8, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1 }, note: '支线：普纽玛档案' },
      { id: 's19_maze', name: '收容区 B · 雕像厅', x: 11, y: 13, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1 }, note: '闪烁者迷宫' },
    ],
  },
  {
    no: '第三章', title: '横跨大陆',
    maps: [
      { id: 'jrn_desert', name: '荒漠公路 · 苏醒之地', x: 2, y: 7, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1 }, note: '断层之后' },
      { id: 'jrn_tunnel', name: '州际隧道 · 40号', x: 2, y: 5, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1 }, note: '不要看它的脸' },
      { id: 'jrn_city', name: '死城 · 市中心', x: 3, y: 9, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1, e096: 'spare' }, note: '兜帽少女' },
      { id: 'jrn_market', name: '大卖场', x: 2, y: 7, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1, e096: 'spare' }, note: '造物熊 · 腐肉' },
      { id: 'jrn_coast', name: '海岸电台', x: 3, y: 7, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1, e096: 'spare', e1048: 'spare', e610: 'spare' }, note: '682 拦截 · 出海' },
    ],
  },
  {
    no: '终章', title: 'Site-62C · 579 收容井',
    maps: [
      { id: 's62c_deep', name: '收容井 · 深层', x: 11, y: 2, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1, e096: 'spare', e1048: 'spare', e610: 'spare', e682: 'spare', radio_asked: 1, goc_done: 1 }, note: '防爆门抉择' },
      { id: 'pit', name: '579 收容室 · 最终战', x: 8, y: 6, flags: { massacre: 1, suited: 1, wing_power: 1, radio_fixed: 1, maze_switch: 1, e096: 'spare', e1048: 'spare', e610: 'spare', e682: 'spare', radio_asked: 1, goc_done: 1, bulkhead_done: 1 }, note: '无数只眼睛' },
    ],
  },
];

export class DevChapterScene implements Scene {
  t = 0;
  ch = 0;
  mi = 0;
  private jumped = false;

  constructor(private ctrl: EngineCtrl) { playMusic('datacore'); }

  update(dt: number) {
    this.t += dt;
    if (Input.pressed('cancel')) { sfx('cancel'); this.ctrl.pop(); return; }
    if (Input.pressed('left')) {
      if (this.mi > 0) { this.mi--; sfxMenu(); }
      else if (this.ch > 0) { this.ch--; this.mi = DEV_CHAPTERS[this.ch].maps.length - 1; sfxMenu(); }
    }
    if (Input.pressed('right')) {
      const m = DEV_CHAPTERS[this.ch];
      if (this.mi < m.maps.length - 1) { this.mi++; sfxMenu(); }
      else if (this.ch < DEV_CHAPTERS.length - 1) { this.ch++; this.mi = 0; sfxMenu(); }
    }
    if (Input.pressed('up')) {
      if (this.ch > 0) { this.ch--; this.mi = Math.min(this.mi, DEV_CHAPTERS[this.ch].maps.length - 1); sfxMenu(); }
    }
    if (Input.pressed('down')) {
      if (this.ch < DEV_CHAPTERS.length - 1) { this.ch++; this.mi = Math.min(this.mi, DEV_CHAPTERS[this.ch].maps.length - 1); sfxMenu(); }
    }
    if (Input.pressed('confirm') && !this.jumped) {
      const entry = DEV_CHAPTERS[this.ch].maps[this.mi];
      if (!entry) return;
      this.jumped = true;
      sfx('save');
      // 合并进度 flag（不覆盖已有剧情状态的关键差异）
      Object.assign(G.flags, entry.flags);
      // 落点状态保护：确保护具在身（除序章前两图）
      if (entry.flags && entry.flags.suited) G.flags.suited = true;
      G.map = entry.id;
      G.x = entry.x;
      G.y = entry.y;
      G.dir = 'down';
      changeHp(G.maxhp);            // 顺手回满（开发者便利）
      const eng = this.ctrl as any;
      if (eng && eng.startGameAt) eng.startGameAt(entry.id, entry.x, entry.y);
    }
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = 'rgba(2,3,4,0.97)';
    g.fillRect(0, 0, W, H);
    drawText(g, '章节跳转', W / 2 - 56, 18, PAL.suit, 19, true);
    drawText(g, 'O5 权限 · 时间线重构', W / 2 - 140, 46, PAL.uiDim, 11);
    drawRule(g, 20, 62, W - 40, '#4a3b1c');

    // 左：章节列表
    const chW = 150;
    drawPanel(g, 20, 74, chW, H - 128, { alpha: 0.5, border: '#232a33', accent: 'none' });
    DEV_CHAPTERS.forEach((c, i) => {
      const y = 96 + i * 62;
      const on = i === this.ch;
      if (on) {
        g.fillStyle = 'rgba(216,164,58,0.12)';
        g.fillRect(28, y - 10, chW - 16, 52);
        drawText(g, '❤', 32, y - 4, PAL.soul, 12);
      }
      drawText(g, c.no, 48, y - 6, on ? PAL.yellow : PAL.suit, 15, on);
      drawText(g, c.title, 48, y + 16, on ? PAL.ui : PAL.uiDim, 11);
    });

    // 右：地图条目
    const rx = 190;
    const rw = W - rx - 24;
    const maps = DEV_CHAPTERS[this.ch].maps;
    maps.forEach((m, i) => {
      const y = 92 + i * 58;
      const on = i === this.mi;
      if (on) {
        drawPanel(g, rx, y - 8, rw, 50, { alpha: 0.85, border: PAL.suit, accent: PAL.suit });
        drawText(g, '❤', rx + 10, y - 2, PAL.soul, 13);
      }
      drawText(g, m.name, rx + 32, y - 4, on ? PAL.yellow : PAL.ui, 14, on);
      drawText(g, m.note || '', rx + 32, y + 18, on ? PAL.cyan : PAL.uiDim, 11);
      drawText(g, `(${m.x},${m.y})`, rx + rw - 74, y - 4, PAL.uiDim, 10);
    });

    // 底部提示
    drawText(g, '↑↓ 选章节 · ←→ 选地点 · Z 跳转（状态回满） · X 返回', 20, H - 36, PAL.uiDim, 11);
    drawText(g, '跳转不自动存档', W - 140, H - 36, PAL.danger, 10);
    drawCRT(g, this.t);
  }
}

/** 开发者工具：状态全满（供菜单调用） */
export function devFullRestore() {
  changeHp(G.maxhp);
  G.energy = 100;
  G.sanity = 100;
}

/** 开发者工具：物资补给（供菜单调用） */
export function devSupplies() {
  addItem('medkit', 2);
  addItem('food', 3);
  addItem('battery', 2);
  addItem('sedative', 1);
}

/** 开发者工具：解锁全部档案（供菜单调用） */
export function devUnlockDocs() {
  for (const id of Object.keys(DOCS)) {
    if (!G.docs.includes(id)) G.docs.push(id);
  }
}

/** 倍速档位（供菜单循环切换） */
export const SPEED_STEPS = [0.5, 1, 1.5, 2, 3, 4];
export function cycleSpeed(cur: number): number {
  const i = SPEED_STEPS.indexOf(cur);
  return SPEED_STEPS[(i + 1 + SPEED_STEPS.length) % SPEED_STEPS.length];
}
