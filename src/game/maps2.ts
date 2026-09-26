/* ============================================================
 * SCP-5000：绝对排斥 —— 地图数据 B（第二章 + 第三章 + 终章）
 * ============================================================ */

import { MapDef } from './maptypes';

/* 荒漠地图：程序构建保证宽度精确 */
const desertRows = (() => {
  const MW = 40, MH = 15;
  const grid: string[][] = [];
  for (let y = 0; y < MH; y++) {
    const row: string[] = [];
    for (let x = 0; x < MW; x++) {
      let ch = 's';
      if (x === 0 || x === MW - 1 || y === 0 || y === MH - 1) ch = '#';
      else if (x === 19 || x === 20) ch = (y >= 10 && y <= 12) ? 'v' : '#';
      else if (x >= 16 && x <= 17) ch = 'r';
      else if (x >= 22 && x <= 23) ch = 'r';
      else if ((x * 7 + y * 13) % 23 === 3) ch = 'x';
      else if ((x * 5 + y * 11) % 19 === 5) ch = 'T';
      row.push(ch);
    }
    grid.push(row);
  }
  grid[2][4] = 'K'; grid[13][36] = 'B'; grid[5][16] = 'N';
  grid[5][18] = 'F';   // GOC 篝火营地
  // 荒漠细节：仙人掌/骨骸/石堆/里程碑/路牌/锥/电线杆/破旗
  // （避开 y=7 横穿线、x16-17 竖路、x22-23 触发区、GOC 营地）
  const dsProps: [string, number, number][] = [
    ['P', 3, 3], ['P', 34, 12],
    ['C', 7, 3], ['C', 12, 12], ['C', 28, 3], ['C', 36, 10], ['C', 25, 13], ['C', 33, 5],
    ['b', 10, 5], ['b', 30, 12], ['b', 13, 9],
    ['R', 5, 11], ['R', 28, 9], ['R', 36, 13],
    ['m', 14, 5], ['m', 24, 5],
    ['i', 26, 4], ['i', 9, 10],
    ['c', 17, 12], ['c', 23, 12],
    ['f', 7, 5],
  ];
  for (const [pc, px, py] of dsProps) {
    if (grid[py] && grid[py][px] !== '#') grid[py][px] = pc;
  }
  return grid.map((r) => r.join(''));
})();

/* 死城地图：程序构建 */
const cityRows = (() => {
  const MW = 36, MH = 15;
  const grid: string[][] = [];
  for (let y = 0; y < MH; y++) {
    const row: string[] = [];
    for (let x = 0; x < MW; x++) {
      let ch = 'a';
      if (x === 0 || x === MW - 1 || y === 0 || y === MH - 1) ch = '#';
      else if (x === 2 || x === 4 || x === 31 || x === 33) ch = 's';
      else if (y >= 2 && y <= 7 && x >= 5 && x <= 12) ch = '.';
      else if (y === 2 && x >= 5 && x <= 12) ch = '#';
      else if (x === 5 && y >= 2 && y <= 7) ch = '#';
      else if (x === 12 && (y === 3 || y >= 5)) ch = '#';
      else if (y === 7 && x >= 6 && x <= 11) ch = '#';
      else if ((x * 3 + y * 7) % 17 === 4) ch = 'x';
      else if ((x * 5 + y * 3) % 21 === 7) ch = 'T';
      row.push(ch);
    }
    grid.push(row);
  }
  grid[3][8] = 'J'; grid[3][9] = 'J'; grid[4][8] = 'J'; grid[4][9] = 'J';   // 柜台
  grid[5][7] = 'K'; grid[13][30] = 'B';
  // 死城街景：路灯/长椅/邮筒/垃圾桶/购物车/锥/公交站/报纸
  // （避开 y=9 横穿线、x15-19 触发区、珠宝店与少女）
  const ctProps: [string, number, number][] = [
    ['L', 2, 7], ['L', 4, 11], ['L', 31, 7], ['L', 33, 12], ['L', 2, 3], ['L', 4, 13],
    ['h', 6, 12], ['h', 21, 12],
    ['o', 33, 3],
    ['t', 28, 12], ['t', 15, 13],
    ['u', 24, 13],
    ['c', 26, 11],
    ['Q', 31, 13],
    ['n', 10, 10], ['n', 20, 12],
  ];
  for (const [pc, px, py] of ctProps) {
    if (grid[py] && grid[py][px] !== '#') grid[py][px] = pc;
  }
  for (let y = 8; y <= 13; y++) { grid[y][17] = 'a'; grid[y][18] = 'a'; }
  return grid.map((r) => r.join(''));
})();

/* Site-19 大厅：程序构建 */
const hallRows = (() => {
  const MW = 40, MH = 13;
  const g: string[][] = [];
  for (let y = 0; y < MH; y++) {
    const row: string[] = [];
    for (let x = 0; x < MW; x++) {
      const ch = (x === 0 || x === MW - 1 || y === 0 || y === MH - 1) ? '#' : '.';
      row.push(ch);
    }
    g.push(row);
  }
  // 三个房间（南墙各留一扇门）
  const rooms: [number, number, string][] = [[3, 9, 'D'], [14, 24, '.'], [28, 35, '.']];
  for (const [x0, x1, doorCh] of rooms) {
    for (let x = x0; x <= x1; x++) { g[2][x] = '#'; g[5][x] = '#'; }
    for (let y = 3; y <= 4; y++) { g[y][x0] = '#'; g[y][x1] = '#'; }
    g[5][(x0 + x1) >> 1] = doorCh;
  }
  // 装甲库（西）：门 D 需要 A 级权限
  g[3][5] = 'A'; g[4][7] = 'a'; g[3][7] = 'K';
  // 中室：A 级权限卡终端 + 血迹
  g[3][18] = 'B'; g[4][20] = 'b';
  // 东室：供电终端 + 存档点
  g[3][30] = 'P'; g[3][33] = 'S'; g[4][32] = 'v';
  // 大厅散布
  g[8][6] = 'R'; g[8][30] = 'R'; g[9][15] = 'b'; g[9][22] = 'v';
  g[7][35] = 'C'; g[9][4] = 'K';
  // 设施细节：服务器/终端/摄像头/灭火器/阀门/故障灯/海报
  // （避开 y8 主通道 x12-31、y4-y6 东侧走廊、精英巡逻 y4 x16-22）
  const hlProps: [string, number, number][] = [
    ['V', 2, 7], ['V', 3, 7],
    ['T', 8, 7], ['T', 13, 10],
    ['c', 1, 1], ['c', 38, 1],
    ['E', 10, 10], ['E', 25, 10],
    ['k', 5, 10], ['k', 33, 10],
    ['W', 16, 10],
    ['s', 1, 10],
  ];
  for (const [pc, px, py] of hlProps) {
    if (g[py] && g[py][px] === '.') g[py][px] = pc;
  }
  return g.map((r) => r.join(''));
})();

export const MAPS_B: Record<string, MapDef> = {
  /* ================= 第二章：Site-19 ================= */

  s19_out: {
    id: 's19_out', name: 'Site-19 · 外围平台', music: 's19', dark: 0.35,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metal' },
      ',': { tile: 'metalAlt' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:battery' },
      'R': { tile: 'metal', prop: 'p_rubble' },
    },
    rows: [
      '####################################',
      '#....R....,....R.......R.....,..R..#',
      '#..,..............................,#',
      '#......KK..................KK......#',
      '#..................................#',
      '#..,..............................,#',
      '#....R....,....R.......R.....,..R..#',
      '#..................................#',
      '####################################',
    ],
    entities: [
      {
        id: 'l1', type: 'light', x: 10, y: 3, radius: 78, spd: 2.2,
        path: [{ x: 5, y: 2 }, { x: 16, y: 6 }, { x: 5, y: 2 }],
      },
      {
        id: 'l2', type: 'light', x: 28, y: 6, radius: 78, spd: 2.0,
        path: [{ x: 31, y: 7 }, { x: 22, y: 3 }, { x: 31, y: 7 }],
      },
      {
        id: 'm1', type: 'mtf', x: 18, y: 2, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 14, y: 2 }, { x: 24, y: 2 }], cone: 4.2, spd: 1.5,
      },
    ],
    doors: [
      { x: 0, y: 4, to: 'safehouse', tx: 7, ty: 8, silent: true },
      { x: 0, y: 5, to: 'safehouse', tx: 7, ty: 8, silent: true },
      { x: 35, y: 4, to: 's19_hall', tx: 2, ty: 8, silent: true },
      { x: 35, y: 5, to: 's19_hall', tx: 2, ty: 8, silent: true },
    ],
    onEnter: 's19Intro',
  },

  s19_hall: {
    id: 's19_hall', name: 'Site-19 · 中央大厅', music: 's19', indoor: true,
    legend: {
      '#': { tile: 'labWall', solid: true },
      '.': { tile: 'labFloor' },
      'v': { tile: 'grate' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'P': { prop: 'p_console', solid: true, interact: 'script:s19Power' },
      'B': { prop: 'p_console', solid: true, interact: 'key:keyA' },
      'D': { prop: 'p_door', solid: true, doorKey: 'keyA' },
      'A': { prop: 'p_crate', solid: true, interact: 'upgrade:armor2' },
      'a': { prop: 'p_crate', solid: true, interact: 'upgrade:calib' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
      'R': { tile: 'labFloor', prop: 'p_rubble' },
      'V': { tile: 'labFloor', prop: 'p_server', solid: true },
      'T': { tile: 'labFloor', prop: 'p_terminal', solid: true },
      'c': { tile: 'labFloor', prop: 'p_camera', solid: true },
      'E': { tile: 'labFloor', prop: 'p_exting', solid: true },
      'k': { tile: 'labFloor', prop: 'p_spark', solid: true },
      'W': { tile: 'labFloor', prop: 'p_valve', solid: true },
      's': { tile: 'labFloor', prop: 'p_poster', solid: true },
    },
    rows: hallRows,
    entities: [
      {
        id: 'm2', type: 'mtf', x: 20, y: 8, sprite: 'mtf', battle: 'mtf',
        waypoints: [{ x: 12, y: 8 }, { x: 28, y: 8 }], cone: 4.2, spd: 1.5,
      },
      {
        id: 'e1', type: 'mtf', x: 16, y: 4, sprite: 'elite', battle: 'elite',
        waypoints: [{ x: 16, y: 4 }, { x: 22, y: 4 }], cone: 4.6, spd: 1.7, showIf: 's19_power',
      },
    ],
    doors: [
      { x: 0, y: 9, to: 's19_out', tx: 33, ty: 4, silent: true },
      { x: 39, y: 9, to: 's19_data', tx: 7, ty: 8, silent: true },
      { x: 18, y: 12, to: 's19_maze', tx: 11, ty: 13, silent: true },
      { x: 19, y: 12, to: 's19_maze', tx: 12, ty: 13, silent: true },
    ],
    onEnter: 's19Hall',
  },

  s19_data: {
    id: 's19_data', name: 'Site-19 · 数据库', music: 'datacore', indoor: true, dark: 0.25,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'grate' },
      'D': { prop: 'p_door', solid: true },
      'M': { prop: 'p_console', solid: true, interact: 'script:s19Data' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:sedative' },
      'V': { tile: 'grate', prop: 'p_server', solid: true },
      'T': { tile: 'grate', prop: 'p_terminal', solid: true },
      'A': { tile: 'grate', prop: 'p_camera', solid: true },
      'E': { tile: 'grate', prop: 'p_exting', solid: true },
    },
    rows: [
      '################',
      '#A.....KK....VV#',
      '#..............#',
      '#....MMMM......#',
      '#....MMMM....VV#',
      '#..............#',
      '#E.C...........#',
      '#..........T...#',
      '#..............#',
      '#######DD#######',
    ],
    doors: [
      { x: 7, y: 9, to: 's19_hall', tx: 37, ty: 9, silent: true },
      { x: 8, y: 9, to: 's19_hall', tx: 37, ty: 9, silent: true },
    ],
    onEnter: null as any,
  },

  s19_maze: {
    id: 's19_maze', name: 'Site-19 · 收容区 B · 雕像厅', music: 'statues', indoor: true, dark: 0.5,
    legend: {
      '#': { tile: 'metalWall', solid: true },
      '.': { tile: 'metalAlt' },
      'v': { tile: 'grate' },
      'm': { prop: 'p_sw_off', solid: true, interact: 'script:mazeSwitch' },
      'G': { prop: 'p_door', solid: true, doorFlag: 'maze_switch' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
    },
    rows: [
      '########################',
      '#v..v....v.....v....v..#',
      '#......................#',
      '#..v....v....v.....v...#',
      '#......................#',
      '#....v.....v....v....v.#',
      '#......................#',
      '#..v.....v....v.....v..#',
      '#......................#',
      '#.....v....v....v....v.#',
      '#......................#',
      '#..v....v.....v....v...#',
      '#S.....................#',
      '#.................m....#',
      '########################',
    ],
    entities: [
      { id: 's1', type: 'flickerer', x: 6, y: 3, sprite: 'flickerer', battle: 'flickerer' },
      { id: 's2', type: 'flickerer', x: 16, y: 3, sprite: 'flickerer', battle: 'flickerer' },
      { id: 's3', type: 'flickerer', x: 10, y: 6, sprite: 'flickerer', battle: 'flickerer' },
      { id: 's4', type: 'flickerer', x: 18, y: 8, sprite: 'flickerer', battle: 'flickerer' },
      { id: 's5', type: 'flickerer', x: 6, y: 10, sprite: 'flickerer', battle: 'flickerer' },
      { id: 's6', type: 'flickerer', x: 14, y: 12, sprite: 'flickerer', battle: 'flickerer' },
    ],
    triggers: [
      { id: 'mazeIntro', x: 2, y: 12, w: 4, h: 2, once: true, script: 's19MazeIntro' },
      { id: 'slenderClash', x: 18, y: 2, w: 4, h: 3, once: true, script: 's19Slender' },
    ],
    doors: [
      { x: 11, y: 14, to: 's19_hall', tx: 18, ty: 11, silent: true },
      { x: 12, y: 14, to: 's19_hall', tx: 19, ty: 11, silent: true },
      { x: 23, y: 6, to: 'jrn_desert', tx: 2, ty: 7, silent: true, needFlag: 'maze_switch', lockedText: '（门锁死了。厅内某处应该有闸门开关。）' },
    ],
    onEnter: null as any,
  },

  /* ================= 第三章：横跨大陆 ================= */

  jrn_desert: {
    id: 'jrn_desert', name: '荒漠公路 · 苏醒之地', music: 'wild',
    legend: {
      '#': { tile: 'rock', solid: true },
      's': { tile: 'sand' },
      'r': { tile: 'road' },
      'x': { tile: 'rubble', enc: true },
      'T': { tile: 'sand', prop: 'p_deadtree', solid: true },
      'K': { prop: 'p_crate', solid: true, interact: 'item:food' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'N': { prop: 'p_case', solid: true, interact: 'script:jrnOverpass' },
      'v': { tile: 'grate' },
      'F': { prop: 'p_fire_0', solid: true, interact: 'script:gocFire' },
      'G': { tile: 'dirt' },
      'P': { tile: 'sand', prop: 'p_pole', solid: true },
      'C': { tile: 'sand', prop: 'p_cactus', solid: true },
      'b': { tile: 'sand', prop: 'p_bones' },
      'R': { tile: 'sand', prop: 'p_rockS', solid: true },
      'm': { tile: 'sand', prop: 'p_mile', solid: true },
      'i': { tile: 'sand', prop: 'p_sign', solid: true },
      'c': { tile: 'road', prop: 'p_cone', solid: true },
      'f': { tile: 'sand', prop: 'p_flag_0', solid: true },
    },
    enc: { rate: 0.1, pool: 'wildDeep' },
    rows: desertRows,
    npcs: [
      { id: 'goc1', x: 17, y: 5, sprite: 'npc_gocs', name: 'GOC士兵', dir: 'down', script: 'gocFire' },
      { id: 'goc2', x: 14, y: 4, sprite: 'npc_gocs', name: 'GOC士兵', dir: 'down', script: 'gocFire' },
      { id: 'goc3', x: 18, y: 4, sprite: 'npc_gocs', name: 'GOC军官', dir: 'down', script: 'gocFire' },
    ],
    entities: [
      { id: 'f1', type: 'flickerer', x: 19, y: 11, sprite: 'flickerer', battle: 'flickerer' },
      { id: 'f2', type: 'flickerer', x: 20, y: 12, sprite: 'flickerer', battle: 'flickerer,flickerer' },
    ],
    triggers: [
      { id: 'case', x: 1, y: 6, w: 5, h: 3, once: true, script: 'jrnCase' },
      { id: 'gocfire', x: 16, y: 6, w: 5, h: 2, once: true, script: 'gocFire' },
      // SCP-1440 无处老人：荒漠废墟中的牌局（原著：在难民营之间被运送）
      { id: 'oldman', x: 22, y: 9, w: 2, h: 3, once: true, script: 'desertOldman' },
    ],
    doors: [
      { x: 0, y: 7, to: 's19_maze', tx: 21, ty: 6, silent: true },
      { x: 39, y: 7, to: 'jrn_tunnel', tx: 2, ty: 5, silent: true },
    ],
    onEnter: 'jrnGap',
  },

  jrn_city: {
    id: 'jrn_city', name: '死城 · 市中心', music: 'deadcity', dark: 0.25,
    legend: {
      '#': { tile: 'cityWall', solid: true },
      'a': { tile: 'asphalt' },
      's': { tile: 'sidewalk' },
      '.': { tile: 'sidewalk' },
      'x': { tile: 'rubble', enc: true },
      'T': { tile: 'sidewalk', prop: 'p_deadtree', solid: true },
      'J': { prop: 'p_jewel', solid: true },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'L': { tile: 'sidewalk', prop: 'p_lamp', solid: true },
      'h': { tile: 'asphalt', prop: 'p_bench', solid: true },
      'o': { tile: 'sidewalk', prop: 'p_mailbox', solid: true },
      't': { tile: 'asphalt', prop: 'p_trash', solid: true },
      'u': { tile: 'asphalt', prop: 'p_cart' },
      'c': { tile: 'asphalt', prop: 'p_cone', solid: true },
      'Q': { tile: 'sidewalk', prop: 'p_busstop', solid: true },
      'n': { tile: 'asphalt', prop: 'p_news' },
    },
    enc: { rate: 0.1, pool: 'city' },
    npcs: [
      { id: 'girl', x: 8, y: 5, sprite: 'npc_girl', name: '兜帽少女', dir: 'down', script: 'girlTalk' },
    ],
    rows: cityRows,
    triggers: [
      // 孩子事件（原著日记 0001-12）：进城后先遇到
      { id: 'child', x: 3, y: 9, w: 4, h: 3, once: true, script: 'childEvent' },
      { id: 'touch', x: 15, y: 9, w: 5, h: 3, once: true, script: 'slenderTouch' },
    ],
    doors: [
      { x: 0, y: 9, to: 'jrn_tunnel', tx: 33, ty: 5, silent: true },
      { x: 35, y: 9, to: 'jrn_market', tx: 2, ty: 7, silent: true },
    ],
    onEnter: 'jrnCityIntro',
  },

  jrn_coast: {
    id: 'jrn_coast', name: '海岸电台', music: 'coast',
    legend: {
      '#': { tile: 'rock', solid: true },
      '.': { tile: 'dirt' },
      'g': { tile: 'grass' },
      'p': { tile: 'plank' },
      '~': { tile: 'water', solid: true },
      'x': { tile: 'rubble', enc: true },
      'R': { prop: 'p_radio', solid: true, interact: 'script:coastRadioUse' },
      'O': { prop: 'p_crate', solid: true, interact: 'script:boatGo' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'U': { tile: 'water', solid: true, prop: 'p_buoy' },
      'i': { tile: 'dirt', prop: 'p_sign', solid: true },
      'P': { tile: 'dirt', prop: 'p_pole', solid: true },
      'b': { tile: 'dirt', prop: 'p_bones' },
    },
    enc: { rate: 0.07, pool: 'coast' },
    rows: [
      '##########################',
      '#~U~~~#....R......#..S...#',
      '#~U~U~#....R......#......#',
      '#~~~~~#....p.......C..O..#',
      '#~~~~~#....p.............#',
      '#..g..#.b..p.......#.....#',
      '#..g...x...p.......#..Ob.#',
      '#...x......p.......#.....#',
      '#..g..#....p.......#..O..#',
      '#..g..#....p.......#.....#',
      '#..g..#i...p.......#.....#',
      '#~~~~~#....p.......#.....#',
      '#~~~~~#....p.......#....P#',
      '##########################',
    ],
    triggers: [
      // SCP-682 拦截战（原著：682 被释放）——码头必经之路
      { id: 'lizard', x: 13, y: 5, w: 6, h: 7, once: true, script: 'coast682' },
    ],
    doors: [
      { x: 0, y: 7, to: 'jrn_market', tx: 31, ty: 7, silent: true },
    ],
    onEnter: null as any,
  },

  /* ================= 第三章·新：州际隧道（SCP-096） ================= */

  jrn_tunnel: {
    id: 'jrn_tunnel', name: '州际隧道 · 40号', music: 'tunnel', indoor: true, dark: 0.45,
    legend: {
      '#': { tile: 'rock', solid: true },
      'a': { tile: 'asphalt' },
      '.': { tile: 'asphalt' },
      'r': { tile: 'road' },
      'v': { tile: 'grate', enc: true },
      'x': { tile: 'rubble', enc: true },
      'K': { prop: 'p_crate', solid: true, interact: 'item:food' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_096' },
      'o': { prop: 'p_car', solid: true },
      'E': { tile: 'asphalt', prop: 'p_payphone', solid: true },
      'k': { tile: 'asphalt', prop: 'p_spark', solid: true },
      'c': { tile: 'asphalt', prop: 'p_cone', solid: true },
      'w': { tile: 'asphalt', prop: 'p_wires' },
    },
    enc: { rate: 0.09, pool: 'tunnel' },
    rows: [
      '####################################',
      '#aaaav.....x......x......x.....vaaa#',
      '#aaa........................w...aaa#',
      '#..K.............oo.............B..#',
      '#........v.......v.......v.........#',
      '#rrrrrr#rrrrrrr#rrrrrrr#rrrrrrr#rrr#',
      '#.....v.c....v......v.....c........#',
      '#....E..........................E..#',
      '#..C....S........M........K........#',
      '#aaa...........oo.w.............v..#',
      '#aaa.....x.......x..k..............#',
      '#aaaav.........................vaaa#',
      '####################################',
    ],
    entities: [
      { id: 't1', type: 'flickerer', x: 12, y: 3, sprite: 'flickerer', battle: 'flickerer' },
      { id: 't2', type: 'flickerer', x: 24, y: 8, sprite: 'flickerer', battle: 'flickerer' },
      {
        id: 'tl1', type: 'light', x: 18, y: 5, radius: 72, spd: 1.6,
        path: [{ x: 10, y: 5 }, { x: 26, y: 5 }, { x: 10, y: 5 }],
      },
    ],
    triggers: [
      { id: 'tintro', x: 2, y: 4, w: 4, h: 3, once: true, script: 'tunnelIntro' },
      // SCP-096 事件（隧道中段）：直面释放的收容物
      { id: 's096', x: 15, y: 3, w: 7, h: 6, once: true, script: 'tunnel096' },
    ],
    doors: [
      { x: 0, y: 5, to: 'jrn_desert', tx: 37, ty: 7, silent: true },
      { x: 35, y: 5, to: 'jrn_city', tx: 3, ty: 9, silent: true },
    ],
    onEnter: null as any,
  },

  /* ================= 第三章·新：死城大卖场（SCP-610 / SCP-1048） ================= */

  jrn_market: {
    id: 'jrn_market', name: '死城 · 山姆会员大卖场', music: 'market', indoor: true, dark: 0.3,
    legend: {
      '#': { tile: 'cityWall', solid: true },
      'a': { tile: 'asphalt' },
      '.': { tile: 'sidewalk' },
      'v': { tile: 'grate', enc: true },
      'x': { tile: 'rubble', enc: true },
      'L': { prop: 'p_locker', solid: true },
      'V': { prop: 'p_vending', solid: true, interact: 'item:food' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_1437' },
      'o': { prop: 'p_stretcher', solid: true },
      'H': { tile: 'sidewalk', prop: 'p_shelf', solid: true },
      'F': { tile: 'sidewalk', prop: 'p_freezer', solid: true },
      'X': { tile: 'sidewalk', prop: 'p_checkout', solid: true },
      'q': { tile: 'sidewalk', prop: 'p_pa', solid: true },
      'u': { tile: 'sidewalk', prop: 'p_cart' },
    },
    enc: { rate: 0.1, pool: 'market' },
    rows: [
      '##################################',
      '#...LL....LL....LL....LL....LL..q#',
      '#................................#',
      '#..K............V.............B..#',
      '#................................#',
      '#...LL....LL....LL....LL....LL...#',
      '#................................#',
      '#aaaaaaaCaaaaaaaaaaaaaaaaaaaaaaaa#',
      '#...LL....LL....LL....LL....LL...#',
      '#.....................u..........#',
      '#..SHH.........M..H..............#',
      '#......u......H.....H............#',
      '#...LL....LL....LL....LL....LL..X#',
      '#..K.........x......F..x..F...HH.#',
      '##################################',
    ],
    triggers: [
      { id: 'mkintro', x: 2, y: 5, w: 4, h: 5, once: true, script: 'marketIntro' },
      // 玩具区：SCP-1048 造物熊
      { id: 'bear', x: 10, y: 2, w: 10, h: 4, once: true, script: 'marketBear' },
      // 生鲜区：SCP-610 感染群
      { id: 'flesh', x: 24, y: 8, w: 8, h: 5, once: true, script: 'marketFlesh' },
    ],
    doors: [
      { x: 0, y: 7, to: 'jrn_city', tx: 33, ty: 9, silent: true },
      { x: 33, y: 7, to: 'jrn_coast', tx: 3, ty: 7, silent: true },
    ],
    onEnter: null as any,
  },

  /* ================= 终章：Site-62C ================= */

  s62c_deep: {
    id: 's62c_deep', name: 'Site-62C · 收容井', music: 'final', indoor: true, dark: 0.55,
    legend: {
      '#': { tile: 'coreWall', solid: true },
      '.': { tile: 'coreFloor' },
      'v': { tile: 'grate', enc: true },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_579' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'D': { prop: 'p_door', solid: true, doorFlag: 'bulkhead_done' },
    },
    enc: { rate: 0.09, pool: 'deep' },
    rows: [
      '########################',
      '#...S....v.......v.....#',
      '#......................#',
      '#......C.....v.........#',
      '#..v..........K........#',
      '#......................#',
      '#.......v........v.....#',
      '#......................#',
      '#..v........v..........#',
      '#......................#',
      '###vv#######DD##########',
      '#......................#',
      '#...v..........v....v..#',
      '#......................#',
      '#.........v............#',
      '#..M...................#',
      '#......................#',
      '#...v.......v......v...#',
      '#..........S...........#',
      '#......................#',
      '########################',
    ],
    entities: [
      { id: 'f1', type: 'flickerer', x: 17, y: 4, sprite: 'flickerer', battle: 'flickerer' },
      { id: 'f2', type: 'flickerer', x: 4, y: 11, sprite: 'flickerer', battle: 'flickerer' },
      {
        id: 'm1', type: 'mtf', x: 17, y: 15, sprite: 'elite', battle: 'elite',
        waypoints: [{ x: 15, y: 15 }, { x: 21, y: 15 }], cone: 4.4, spd: 1.6,
      },
    ],
    triggers: [
      { id: 'deep1', x: 6, y: 2, w: 5, h: 3, once: true, script: 's62Deep' },
      { id: 'bulk', x: 11, y: 9, w: 4, h: 1, once: true, script: 's62Bulkhead' },
      // 闪烁者刀锋（原著日记 0001-15：砍到了我的一条腿）
      { id: 'legwound', x: 6, y: 17, w: 5, h: 2, once: true, script: 's62LegWound' },
    ],
    doors: [
      { x: 11, y: 0, to: 'jrn_coast', tx: 12, ty: 11, silent: true },
      { x: 11, y: 20, to: 'pit', tx: 8, ty: 2, silent: true },
    ],
    onEnter: 's62Intro',
  },

  pit: {
    id: 'pit', name: 'Site-62C · 579 收容室', music: 'final', indoor: true, dark: 0.6,
    legend: {
      '#': { tile: 'voidT', solid: true },
      '.': { tile: 'pitFloor' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'O': { prop: 'p_pit', solid: true, interact: 'script:pitChoice' },
    },
    rows: [
      '##################',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#.......OO.......#',
      '#................#',
      '##################',
    ],
    triggers: [
      { id: 'arrive', x: 4, y: 7, w: 10, h: 3, once: true, script: 'pitArrive' },
      { id: 'fbattle', x: 4, y: 8, w: 10, h: 2, once: true, script: 'finalBattle', showIf: 'at_pit' },
    ],
    doors: [
      { x: 8, y: 0, to: 's62c_deep', tx: 11, ty: 17, silent: true },
    ],
    onEnter: null as any,
  },
};
