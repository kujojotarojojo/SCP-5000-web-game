/* ============================================================
 * SCP-5000：绝对排斥 —— 地图数据 A（序章 + 第一章）
 * 复杂地图用程序构建保证尺寸精确
 * 序章：员工餐厅（屠杀现场）→ 维护走廊（无护具潜行）→ B-7 库房（穿护具）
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
  // 公路沿途细节：电线杆/里程桩/仙人掌/骨骸/路牌/广告牌/锥/落线/破旗
  // （避开 y=9 主走廊与触发区 x18-21/y5-10、x30-34/y9-11）
  const wildProps: [string, number, number][] = [
    ['P', 5, 7], ['P', 11, 11], ['P', 23, 7], ['P', 29, 11], ['P', 35, 6],
    ['m', 8, 10], ['m', 27, 8],
    ['C', 3, 12], ['C', 15, 5], ['C', 33, 4], ['C', 37, 13],
    ['b', 12, 13], ['b', 26, 12], ['b', 32, 3],
    ['i', 20, 12], ['i', 36, 5],
    ['A', 2, 5],
    ['c', 28, 10], ['c', 31, 12],
    ['w', 10, 8], ['w', 24, 10],
    ['f', 14, 12],
  ];
  for (const [pc, px, py] of wildProps) {
    if (g[py] && g[py][px] !== '#') g[py][px] = pc;
  }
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
  // 城镇细节：路灯/长椅/邮筒/垃圾桶/购物车/公交站/报纸
  // （避开剧情路线：y7-y10 的 x7-22、x28-34 走廊与建筑内部）
  const gwProps: [string, number, number][] = [
    ['L', 5, 7], ['L', 24, 7], ['L', 30, 7],
    ['L', 8, 12], ['L', 14, 12], ['L', 20, 12], ['L', 26, 12], ['L', 32, 12],
    ['h', 10, 13], ['h', 22, 13],
    ['o', 3, 7],
    ['t', 12, 7], ['t', 26, 12],
    ['u', 33, 13],
    ['Q', 3, 12],
    ['n', 15, 9], ['n', 23, 8], ['n', 9, 13],
  ];
  for (const [pc, px, py] of gwProps) {
    if (g[py] && g[py][px] !== '#') g[py][px] = pc;
  }
  return g.map((r) => r.join(''));
})();

export const MAPS_A: Record<string, MapDef> = {
  /* ================= 序章：特外站点-06 ================= */

  /* 员工餐厅：平静的开端 → Zeta-19 屠杀 */
  s06_cafe: {
    id: 's06_cafe', name: '特外站点-06 · 员工餐厅', music: 'safehouse', indoor: true, prologue: true,
    legend: {
      '#': { tile: 'labWall', solid: true },
      '.': { tile: 'cafeFloor' },
      ',': { tile: 'kitchen' },
      'T': { tile: 'cafeFloor', prop: 'p_table', solid: true },
      'V': { prop: 'p_vending', solid: true, interact: 'note:vending' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:food:2' },
      'D': { prop: 'p_door', solid: true },
      'b': { tile: 'cafeFloor', prop: 'p_blood' },
      'R': { tile: 'cafeFloor', prop: 'p_rubble' },
    },
    rows: [
      '########################',
      '#....V..V....V..V......#',
      '#......................#',
      '#..TTTT....TTTT....TTTT#',
      '#..TTTT....TTTT....TTTT#',
      '#......................#',
      '#..TTTT....TTTT....TTTT#',
      '#..TTTT....TTTT....TTTT#',
      '#......................#',
      '#...,..................#',
      '#...,,,,,..............#',
      '#########DD#########D###',
    ],
    npcs: [
      { id: 'tech1', x: 9, y: 5, sprite: 'npc_tech', name: '技术员同事', dir: 'down', script: 'cafeTechTalk', hideIf: 'massacre' },
      { id: 'cook1', x: 16, y: 9, sprite: 'npc_cook', name: '厨房员工', dir: 'down', script: 'cafeCookTalk', hideIf: 'massacre' },
    ],
    entities: [
      {
        id: 'h1', type: 'mtf', x: 17, y: 2, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 12, y: 2 }, { x: 20, y: 2 }], cone: 4.6, spd: 1.7, showIf: 'massacre',
      },
      {
        id: 'h2', type: 'mtf', x: 6, y: 8, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 4, y: 8 }, { x: 14, y: 8 }], cone: 4.6, spd: 1.6, showIf: 'massacre',
      },
      {
        id: 'h3', type: 'mtf', x: 12, y: 9, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 8, y: 9 }, { x: 17, y: 9 }], cone: 4.0, spd: 1.5, showIf: 'massacre',
      },
    ],
    triggers: [
      // 屠杀触发：去厨房门的路上（或在两位同事都聊过之后由脚本触发）
      { id: 'massacreGo', x: 3, y: 9, w: 4, h: 2, once: true, script: 'cafeMassacre' },
    ],
    doors: [
      { x: 9, y: 11, to: 's06_corridor', tx: 33, ty: 3, needFlag: 'massacre', silent: true, lockedText: '（通往维护区的门禁亮着红灯。晚餐时段禁止通行。）' },
      { x: 10, y: 11, to: 's06_corridor', tx: 33, ty: 3, needFlag: 'massacre', silent: true, lockedText: '（门禁红灯。）' },
      { x: 20, y: 11, to: 's06_corridor', tx: 33, ty: 3, needFlag: 'massacre', silent: true, lockedText: '（员工通道。门禁红灯。禁止通行。）' },
    ],
    onEnter: null as any,
  },

  /* 维护走廊：无护具潜行（36×9 单走廊 + 掩体） */
  s06_corridor: {
    id: 's06_corridor', name: '特外站点-06 · 维护走廊', music: 'chase', indoor: true, dark: 0.5, prologue: true,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metal' },
      ',': { tile: 'grate' },
      'L': { prop: 'p_locker', solid: true, interact: 'item:medkit' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:food' },
      'b': { tile: 'metal', prop: 'p_blood' },
      'R': { tile: 'metal', prop: 'p_rubble' },
      'P': { prop: 'p_pipe', solid: true },
      'E': { prop: 'p_exting', solid: true },
      's': { prop: 'p_poster', solid: true },
      'W': { prop: 'p_valve', solid: true },
      'k': { prop: 'p_spark', solid: true },
    },
    rows: [
      '####################################',
      '#..P....L....P.......Pk....L....P..#',
      '#..................................#',
      '#..b..........R........R........b..#',
      '#..................................#',
      '#....,,,,.....,,,,......,,,,.......#',
      '#..................................#',
      '#.E..K..s....R......W...R......K...#',
      '####################################',
    ],
    entities: [
      {
        id: 'c1', type: 'mtf', x: 10, y: 4, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 5, y: 4 }, { x: 14, y: 4 }], cone: 4.4, spd: 1.6,
      },
      {
        id: 'c2', type: 'mtf', x: 24, y: 2, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 19, y: 2 }, { x: 30, y: 2 }], cone: 4.4, spd: 1.5,
      },
      {
        id: 'c3', type: 'mtf', x: 24, y: 6, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 18, y: 6 }, { x: 30, y: 6 }], cone: 4.2, spd: 1.7,
      },
      {
        id: 'c4', type: 'mtf', x: 15, y: 6, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 15, y: 2 }, { x: 15, y: 6 }], cone: 4.4, spd: 1.3,
      },
    ],
    triggers: [
      { id: 'corridorIntro', x: 30, y: 3, w: 4, h: 2, once: true, script: 'corridorIntro' },
    ],
    doors: [
      { x: 35, y: 3, to: 's06_cafe', tx: 9, ty: 10, silent: true },
      { x: 0, y: 3, to: 's06_locker', tx: 17, ty: 5, silent: true },
    ],
    onEnter: null as any,
  },

  s06_locker: {
    id: 's06_locker', name: '特外站点-06 · 原型机库房 B-7', music: 'site06', indoor: true,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metal' },
      ',': { tile: 'grate' },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_manual' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'T': { tile: 'metal', prop: 'p_rubble' },
      'H': { prop: 'p_stand', solid: true, interact: 'note:suit_stand' },
    },
    rows: [
      '####################',
      '#........TT........#',
      '#...M........H.....#',
      '#........KK........#',
      '#........KK....B...#',
      '#..................#',
      '#........,.........#',
      '#........,.........#',
      '#...S....,.........#',
      '#........,.........#',
      '#........,.........#',
      '####################',
    ],
    doors: [
      { x: 19, y: 5, to: 's06_hall', tx: 2, ty: 5, silent: true },
    ],
    onEnter: 'lockerScene',
  },

  s06_hall: {
    id: 's06_hall', name: '特外站点-06 · 主走廊', music: 'site06', dark: 0.45, indoor: true,
    legend: {
      '#': { tile: 'labWall', solid: true },
      '.': { tile: 'labFloor' },
      'E': { prop: 'p_console', solid: true, interact: 'doc:doc_evac' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
      'T': { prop: 'p_terminal', solid: true },
      'k': { prop: 'p_spark', solid: true },
      'A': { prop: 'p_camera', solid: true },
      'W': { prop: 'p_valve', solid: true },
      's': { prop: 'p_poster', solid: true },
    },
    rows: [
      '######################################',
      '#T...b.......E...................k.A.#',
      '#####..........................C...###',
      '#####..............................###',
      '#####..............................###',
      '#....................................#',
      '#####..............................###',
      '#####..........................b...###',
      '#E.............b....W.....E.........s#',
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
    id: 's06_wing', name: '特外站点-06 · 收容翼', music: 'site06', indoor: true,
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
      'P': { tile: 'grass', prop: 'p_pole', solid: true },
      'm': { tile: 'grass', prop: 'p_mile', solid: true },
      'C': { tile: 'grass', prop: 'p_cactus', solid: true },
      'b': { tile: 'grass', prop: 'p_bones' },
      'i': { tile: 'grass', prop: 'p_sign', solid: true },
      'A': { tile: 'grass', prop: 'p_billboard', solid: true },
      'c': { tile: 'grass', prop: 'p_cone', solid: true },
      'w': { tile: 'grass', prop: 'p_wires' },
      'f': { tile: 'grass', prop: 'p_flag_0', solid: true },
    },
    enc: { rate: 0.11, pool: 'wild' },
    rows: wildRows,
    triggers: [
      { id: 'slender1', x: 18, y: 5, w: 4, h: 6, once: true, script: 'wildSlender' },
      // 插叙三：远处的列队（Epsilon-6 刺痛检查 · 原著记录文件0001-1）
      { id: 'il3', x: 30, y: 9, w: 5, h: 3, once: true, script: 'il3Trigger' },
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
      'L': { tile: 'sidewalk', prop: 'p_lamp', solid: true },
      'h': { tile: 'grass', prop: 'p_bench', solid: true },
      'o': { tile: 'sidewalk', prop: 'p_mailbox', solid: true },
      't': { tile: 'sidewalk', prop: 'p_trash', solid: true },
      'u': { tile: 'grass', prop: 'p_cart' },
      'Q': { tile: 'sidewalk', prop: 'p_busstop', solid: true },
      'n': { tile: 'road', prop: 'p_news' },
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
      // 东门：电台修复 + 队长战后，天亮出发 → Site-19（44号国道）
      {
        x: 15, y: 4, to: 's19_out', tx: 33, ty: 4, silent: true,
        needFlag: 'radio_fixed',
        lockedText: '（东边的天还没亮。电台的事还没办完——先修电台。）',
      },
    ],
    onEnter: 'safehouseIntro',
  },
};
