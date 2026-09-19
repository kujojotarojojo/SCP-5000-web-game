/* ============================================================
 * SCP-5000：绝对排斥 —— 地图数据 A（序章 + 第一章）
 * 复杂地图用程序构建保证尺寸精确
 * ============================================================ */

import { MapDef } from './maptypes';

/* 荒野：斜穿的公路 + 高草丛 */
const wildRows = (() => {
  const MW = 40, MH = 16;
  const g: string[][] = [];
  for (let y = 0; y < MH; y++) {
    const row: string[] = [];
    for (let x = 0; x < MW; x++) {
      let ch: string;
      if (x === 0 || x === MW - 1 || y === 0 || y === MH - 1) ch = '#';
      else {
        const roadL = 6 + y;                    // 公路从西北斜向东南
        if (x >= roadL && x < roadL + 5) ch = 'r';
        else if ((x * 11 + y * 7) % 29 < 6) ch = '"';
        else if ((x * 5 + y * 13) % 31 < 3) ch = 'T';
        else if ((x * 3 + y * 5) % 37 < 2) ch = 'd';
        else ch = 'g';
      }
      row.push(ch);
    }
    g.push(row);
  }
  // 物资
  g[2][3] = 'K'; g[12][36] = 'B';
  // 东西向走廊清障（门在 (0,9) 与 (39,9)）
  for (let x = 1; x < 39; x++) {
    if (g[9][x] === 'T') g[9][x] = 'g';
  }
  g[9][1] = 'g'; g[9][2] = 'g'; g[9][38] = 'g';
  return g.map((r) => r.join(''));
})();

/* 绿水镇：三栋建筑 + 主街 */
const gwRows = (() => {
  const MW = 36, MH = 15;
  const g: string[][] = [];
  for (let y = 0; y < MH; y++) {
    const row: string[] = [];
    for (let x = 0; x < MW; x++) {
      let ch: string;
      if (x === 0 || x === MW - 1 || y === 0 || y === MH - 1) ch = '#';
      else if (y >= 8 && y <= 11) ch = 'r';
      else if (y === 7 || y === 12) ch = 's';
      else if ((x * 7 + y * 5) % 23 < 3) ch = 'x';
      else if ((x * 5 + y * 3) % 29 < 2) ch = 'T';
      else ch = 'g';
      row.push(ch);
    }
    g.push(row);
  }
  // 三栋建筑（南墙留门）
  const buildings: [number, number][] = [[4, 11], [14, 21], [24, 31]];
  for (const [x0, x1] of buildings) {
    for (let x = x0; x <= x1; x++) { g[2][x] = '#'; g[6][x] = '#'; }
    for (let y = 3; y <= 5; y++) { g[y][x0] = '#'; g[y][x1] = '#'; }
    for (let y = 3; y <= 5; y++) for (let x = x0 + 1; x < x1; x++) g[y][x] = '.';
    const mid = (x0 + x1) >> 1;
    g[6][mid] = '.'; g[7][mid] = 's';
  }
  // 杂货店（西）：日志 + 口粮
  g[4][6] = 'M'; g[3][9] = 'K';
  // 警卫队旧址（中）：电池×2 + 医疗包
  g[4][16] = 'B'; g[3][19] = 'B'; g[4][18] = 'K';
  // 民居（东）：电池 + 食物
  g[4][27] = 'B'; g[3][30] = 'K';
  // 街景
  g[13][8] = 'T'; g[13][27] = 'T'; g[1][18] = 'T';
  return g.map((r) => r.join(''));
})();

export const MAPS_A: Record<string, MapDef> = {
  /* ================= 序章：Site-06-3 ================= */

  s06_vent: {
    id: 's06_vent', name: 'Site-06-3 · 维修夹层', music: 'site06', indoor: true,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metal' },
      ',': { tile: 'grate' },
      'L': { prop: 'p_locker', solid: true, interact: 'item:food:2' },
    },
    rows: [
      '####################',
      '#....L.....,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '#..........,.......#',
      '####################',
    ],
    doors: [
      { x: 11, y: 12, to: 's06_locker', tx: 9, ty: 2 },
    ],
    onEnter: 'ventTutorial',
  },

  s06_locker: {
    id: 's06_locker', name: 'Site-06-3 · 原型机库房 B-7', music: 'site06', indoor: true,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metal' },
      ',': { tile: 'grate' },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_manual' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'T': { tile: 'metal', prop: 'p_rubble' },
    },
    rows: [
      '####################',
      '#........TT........#',
      '#...M..............#',
      '#........KK....B...#',
      '#........KK........#',
      '#..................#',
      '#........,.........#',
      '#........,.........#',
      '#...S....,.........#',
      '#........,.........#',
      '#........,.........#',
      '####################',
    ],
    doors: [
      { x: 9, y: 11, to: 's06_vent', tx: 11, ty: 11, silent: true },
      { x: 19, y: 5, to: 's06_hall', tx: 2, ty: 5, silent: true },
    ],
    onEnter: 'lockerScene',
  },

  s06_hall: {
    id: 's06_hall', name: 'Site-06-3 · 主走廊', music: 'site06', dark: 0.45, indoor: true,
    legend: {
      '#': { tile: 'labWall', solid: true },
      '.': { tile: 'labFloor' },
      'E': { prop: 'p_console', solid: true, interact: 'doc:doc_evac' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
    },
    rows: [
      '######################################',
      '#....b.......E.......................#',
      '#####..........................C...###',
      '#####..............................###',
      '#####..............................###',
      '#....................................#',
      '#####..............................###',
      '#####..........................b...###',
      '#..............b..........E..........#',
      '######################################',
    ],
    entities: [
      {
        id: 'p1', type: 'mtf', x: 12, y: 7, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 8, y: 7 }, { x: 20, y: 7 }], cone: 4.4, spd: 1.6,
      },
      {
        id: 'p2', type: 'mtf', x: 26, y: 3, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 22, y: 3 }, { x: 31, y: 3 }], cone: 4.4, spd: 1.4,
      },
    ],
    doors: [
      { x: 0, y: 5, to: 's06_locker', tx: 17, ty: 5, silent: true },
      { x: 37, y: 5, to: 's06_wing', tx: 2, ty: 8, silent: true },
    ],
    onEnter: 'hallTutorial',
  },

  s06_wing: {
    id: 's06_wing', name: 'Site-06-3 · 收容翼', music: 'site06', indoor: true,
    legend: {
      '#': { tile: 'labWall', solid: true },
      '.': { tile: 'labFloor' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:food' },
      'Q': { prop: 'p_locker', solid: true, interact: 'key:keyW' },
      'A': { prop: 'p_crate', solid: true, interact: 'upgrade:armor1' },
      'w': { prop: 'p_sw_off', solid: true, interact: 'script:sw1' },
      'x': { prop: 'p_sw_off', solid: true, interact: 'script:sw2' },
      'y': { prop: 'p_sw_off', solid: true, interact: 'script:sw3' },
      'n': { prop: 'p_console', solid: true, interact: 'note:wing_note' },
      'D': { prop: 'p_door', solid: true, doorFlag: 'wing_power' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
      'R': { tile: 'labFloor', prop: 'p_rubble' },
    },
    rows: [
      '##########################',
      '#.....R....n....R..#.Q.K.#',
      '#..........w.......#.....#',
      '#..................#.A...#',
      '#..b...............D.....#',
      '#..........x.......#######',
      '#......................C.#',
      '#.S......................#',
      '#..........y.............#',
      '#....R.........R.........#',
      '##########################',
    ],
    entities: [
      { id: 'f1', type: 'flickerer', x: 13, y: 4, sprite: 'flickerer', battle: 'flickerer' },
    ],
    triggers: [
      { id: 'flickintro', x: 11, y: 5, w: 5, h: 4, once: true, script: 'wingFlickerer' },
      { id: 'exitcut', x: 21, y: 5, w: 4, h: 4, once: true, script: 'exitPlatform' },
    ],
    doors: [
      { x: 0, y: 8, to: 's06_hall', tx: 36, ty: 5, silent: true },
      {
        x: 25, y: 7, to: 'wild_road', tx: 2, ty: 9, silent: true,
        needFlag: 'suited',
        lockedText: '（库房的门在你身后锁死了。这条路只向前。）',
      },
    ],
    onEnter: null as any,
  },

  /* ================= 第一章：荒野 ================= */

  wild_road: {
    id: 'wild_road', name: '66号公路 · 荒原', music: 'wild',
    legend: {
      '#': { tile: 'rock', solid: true },
      'g': { tile: 'grass' },
      '"': { tile: 'grassTall', enc: true },
      'd': { tile: 'dirt' },
      'r': { tile: 'road' },
      'T': { tile: 'grass', prop: 'p_deadtree', solid: true },
      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:food' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
    },
    enc: { rate: 0.11, pool: 'wild' },
    rows: wildRows,
    triggers: [
      { id: 'slender1', x: 18, y: 5, w: 4, h: 6, once: true, script: 'wildSlender' },
    ],
    doors: [
      { x: 0, y: 9, to: 's06_wing', tx: 23, ty: 7, silent: true, lockedText: '（身后是屠杀过的站点。别回头。）' },
      { x: 39, y: 9, to: 'greenwater', tx: 2, ty: 10, silent: true },
    ],
    onEnter: 'wildIntro',
  },

  greenwater: {
    id: 'greenwater', name: '绿水镇', music: 'town',
    legend: {
      '#': { tile: 'cityWall', solid: true },
      'g': { tile: 'grass' },
      '"': { tile: 'grassTall', enc: true },
      'r': { tile: 'road' },
      's': { tile: 'sidewalk' },
      'x': { tile: 'rubble', enc: true },
      '.': { tile: 'dirt' },
      'T': { tile: 'grass', prop: 'p_deadtree', solid: true },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_journal1' },
      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:ration' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
    },
    enc: { rate: 0.09, pool: 'town' },
    npcs: [
      { id: 'gale', x: 20, y: 8, sprite: 'npc_gale', name: '老盖尔', dir: 'down', script: 'galeTalk' },
      { id: 'sara', x: 22, y: 8, sprite: 'npc_sara', name: '莎拉', dir: 'down', script: 'saraTalk' },
    ],
    rows: gwRows,
    doors: [
      { x: 0, y: 10, to: 'wild_road', tx: 37, ty: 9, silent: true },
      { x: 35, y: 10, to: 'safehouse', tx: 7, ty: 8, silent: true },
    ],
    onEnter: 'greenwaterIntro',
  },

  safehouse: {
    id: 'safehouse', name: '镇东安全屋', music: 'safehouse', indoor: true,
    legend: {
      '#': { tile: 'cityWall', solid: true },
      '.': { tile: 'plank' },
      'D': { prop: 'p_door', solid: true },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'R': { prop: 'p_radio', solid: true, interact: 'script:radioUse' },
      'E': { prop: 'p_bed', solid: true, interact: 'heal' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
    },
    rows: [
      '################',
      '#....E.........#',
      '#....E....K....#',
      '#..............#',
      '#..............#',
      '#.....R........#',
      '#.....R........#',
      '#..S.......C...#',
      '#..............#',
      '#######DD#######',
    ],
    doors: [
      { x: 7, y: 9, to: 'greenwater', tx: 33, ty: 10, silent: true },
      { x: 8, y: 9, to: 'greenwater', tx: 33, ty: 10, silent: true },
    ],
    onEnter: 'safehouseIntro',
  },
};
