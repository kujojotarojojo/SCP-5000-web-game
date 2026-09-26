/* ============================================================
 * SCP-5000：绝对排斥 —— 像素美术库（全面重制版）
 * 全部精灵以字符画定义，运行时烘焙为离屏 Canvas（无外部素材）
 * 角色网格 16×20 · 战斗立绘 v2 见 battle_art.ts · 大型单位 32 宽
 * ============================================================ */

import {
  B682_A, B682_B, B096_A, B096_R, MTF_B2, ELITE_B2, SIGMA_B2,
  FLICKERER_B2, BLOB_B2, ECHO_B2, SLENDER_B2, SHADOW_B2,
  BEAR_B2, FLESH_B2, EGGMAN_B2, OLDMAN_B2,
} from './battle_art';

const COLORS: Record<string, string> = {
  k: '#10131a',   // 轮廓黑
  y: '#d8a43a',   // 护具琥珀
  d: '#8f6d1f',   // 护具暗琥珀
  Y: '#f0cf7a',   // 护具高光
  v: '#10181f',   // 面罩暗
  c: '#58d6c8',   // 面罩辉光青
  g: '#2a323b',   // MTF装甲
  G: '#46525f',   // MTF装甲亮
  e: '#3f8f7a',   // MTF面罩绿
  E: '#c8433c',   // 红色（精英/伤害/红宝石）
  s: '#8f9aa3',   // 闪烁者混凝土
  S: '#b9c2c9',   // 混凝土亮
  f: '#2c3036',   // 混凝土裂纹
  w: '#e8e6dd',   // 白
  W: '#a9a698',   // 灰白
  b: '#6e1d24',   // 血暗
  r: '#a8323c',   // 血亮
  o: '#5a5548',   // 橄榄布料
  O: '#7a7460',   // 橄榄亮
  n: '#4a3b2f',   // 棕
  N: '#6b543f',   // 棕亮
  h: '#b08a62',   // 皮肤
  p: '#b06fd8',   // 紫（055/布莱特）
  t: '#3f5a40',   // 深绿
  T: '#5f7a4e',   // 亮绿
  q: '#1c2026',   // 极暗灰（细长人影西装）
  m: '#2e6b62',   // 暗青
  l: '#ffd93d',   // 亮黄
  x: '#37c8ff',   // 冲刺蓝
  u: '#245a4e',   // 深青
  i: '#c8a03a',   // 金线
  R: '#ff7a86',   // 灵魂高光
  X: '#9fe5ff',   // 冲刺灵魂高光
  z: '#4a7d3a',   // 682 绿
  Z: '#6f9e50',   // 682 亮绿
  C: '#33502a',   // 682 暗绿
  a: '#c03540',   // 红宝石
  j: '#d8e2e6',   // 防护服白
  J: '#93a8b0',   // 防护服影
  F: '#e08a3c',   // 火焰橙
  M: '#3a4a5a',   // 藏青衣
  P: '#7a5aa0',   // 紫衫
  /* ---- 战斗立绘 v2 扩展色 ---- */
  A: '#7d1f2e',   // 口腔深红（682/096/610）
  B: '#e8ddc0',   // 骨白（牙/爪/骨牌/3199卵）
  D: '#384a30',   // 682 鳞甲暗纹
  H: '#d4707e',   // 桃红肉（610/096耳）
  I: '#232a33',   // 枪械钢灰
  K: '#5a6470',   // 枪械亮灰
  L: '#f7f3e2',   // 骨亮白
  Q: '#4d1030',   // 腐肉暗紫/咽喉深处
  U: '#ffb56b',   // 枪口焰亮橙
  V: '#556b46',   // 背棘绿
};

export function makeSprite(rows: string[], scale = 2, remap?: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const cv = document.createElement('canvas');
  cv.width = w * scale;
  cv.height = h * scale;
  const g = cv.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      let ch = rows[y][x];
      if (ch === '.' || ch === ' ') continue;
      if (remap && remap[ch]) ch = remap[ch];
      const col = COLORS[ch] || '#ff00ff';
      g.fillStyle = col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return cv;
}

export function flipH(src: HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const g = cv.getContext('2d')!;
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return cv;
}

/* ============================================================
 * 威尔逊（绝对排斥护具形态）16×20 · 4向 × 2帧
 * ============================================================ */

const WILSON_DOWN_0 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyvvvvvvyk...',
  '...kyvccvccyk...',
  '...kyvvvvvvyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kydyyyyyyyydyk.',
  '.kydyyYyyYyydyk.',
  '.ksyyyyccyyyysk.',
  '.ksyyyYyYyyysk..',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '....kdyyyydk....',
  '....kddkkddk....',
  '....kddkkddk....',
  '....kddkkddk....',
  '...kdddkkdddk...',
  '...kkkk..kkkk...',
];
const WILSON_DOWN_1 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyvvvvvvyk...',
  '...kyvccvccyk...',
  '...kyvvvvvvyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kydyyyyyyyydyk.',
  '.kydyyYyyYyydyk.',
  '.ksyyyyccyyyysk.',
  '.ksyyyYyYyyysk..',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '....kdyyyydk....',
  '....kddkkddk....',
  '...kddk.kddk....',
  '...kddk..kddk...',
  '..kdddk..kdddk..',
  '..kkkk....kkkk..',
];
const WILSON_UP_0 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyyyyyyyyk...',
  '...kyyddyyddk...',
  '...kyyyyyyyyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kydyyyyyyyydyk.',
  '.kydddddddddyk..',
  '.ksyyyyccyyyysk.',
  '.ksyydyyyydyysk.',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '....kdyyyydk....',
  '....kddkkddk....',
  '....kddkkddk....',
  '....kddkkddk....',
  '...kdddkkdddk...',
  '...kkkk..kkkk...',
];
const WILSON_UP_1 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyyyyyyyyk...',
  '...kyyddyyddk...',
  '...kyyyyyyyyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kydyyyyyyyydyk.',
  '.kydddddddddyk..',
  '.ksyyyyccyyyysk.',
  '.ksyydyyyydyysk.',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '....kdyyyydk....',
  '....kddkkddk....',
  '...kddk.kddk....',
  '...kddk..kddk...',
  '..kdddk..kdddk..',
  '..kkkk....kkkk..',
];
/* 侧面原生朝右 */
const WILSON_SIDE_0 = [
  '.....kkkkk......',
  '....kyyyyyk.....',
  '...kyyyyyyyk....',
  '...kyyyyvvvk....',
  '...kyyyvccvk....',
  '...kyyyyvvvk....',
  '....kyyyyyyk....',
  '...kkyyyyyykk...',
  '..kydyyyyydyk...',
  '..kydyyYyydyk...',
  '..ksyyyyyyysk...',
  '..ksyywwwyysk...',
  '...ksyyyyyysk...',
  '....kyyyyyyk....',
  '.....kdykdyk....',
  '.....kdykdyk....',
  '.....kdykdyk....',
  '....kddykddyk...',
  '....kkkk.kkkk...',
  '................',
];
const WILSON_SIDE_1 = [
  '.....kkkkk......',
  '....kyyyyyk.....',
  '...kyyyyyyyk....',
  '...kyyyyvvvk....',
  '...kyyyvccvk....',
  '...kyyyyvvvk....',
  '....kyyyyyyk....',
  '...kkyyyyyykk...',
  '..kydyyyyydyk...',
  '..kydyyYyydyk...',
  '..ksyyyyyyysk...',
  '..ksyywwwyysk...',
  '...ksyyyyyysk...',
  '....kyyyyyyk....',
  '....kdy.kdyk....',
  '...kdyk..kdyk...',
  '...kdyk..kdyk...',
  '..kdddk..kdddk..',
  '...kkk....kkk...',
  '................',
];

/* ============================================================
 * 威尔逊（平民形态 · 电网技术员工装）16×20 · 4向 × 2帧
 * ============================================================ */

const WILSONCIV_DOWN_0 = [
  '.....kkkkk......',
  '....kNNNNNk.....',
  '...kNNNNNNNk....',
  '...kNhhhhhhk....',
  '...kNhhhhhhk....',
  '...kNhkhhkhk....',
  '....khhkhhk.....',
  '.....khhhk......',
  '....koooooOk....',
  '...koOoooooOk...',
  '..kooiiooooOok..',
  '..kooiiooooOok..',
  '..koooooooooOk..',
  '...kooooooOk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '..kNNNk.kNNNk...',
  '..kkkk...kkkk...',
];
const WILSONCIV_DOWN_1 = [
  '.....kkkkk......',
  '....kNNNNNk.....',
  '...kNNNNNNNk....',
  '...kNhhhhhhk....',
  '...kNhhhhhhk....',
  '...kNhkhhkhk....',
  '....khhkhhk.....',
  '.....khhhk......',
  '....koooooOk....',
  '...koOoooooOk...',
  '..kooiiooooOok..',
  '..kooiiooooOok..',
  '..koooooooooOk..',
  '...kooooooOk....',
  '...kMMk.kMMk....',
  '..kMMk...kMMk...',
  '..kMMk...kMMk...',
  '.kNNNk....kNNNk.',
  '.kkkk......kkkk.',
  '................',
];
const WILSONCIV_UP_0 = [
  '.....kkkkk......',
  '....kNNNNNk.....',
  '...kNNNNNNNk....',
  '...kNNNNNNNk....',
  '...kNNNNNNNk....',
  '...kNNNNNNNk....',
  '....kNNNNNk.....',
  '.....kooOk......',
  '....koooooOk....',
  '...koOoooooOk...',
  '..kooooioooOok..',
  '..kooooioooOok..',
  '..kooooooooOok..',
  '...kooooooOk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '...kMMk.kMMk....',
  '..kNNNk.kNNNk...',
  '..kkkk...kkkk...',
];
const WILSONCIV_UP_1 = WILSONCIV_UP_0.map((r) => r);
const WILSONCIV_SIDE_0 = [
  '.....kkkkk......',
  '....kNNNNk......',
  '....kNNNNNk.....',
  '....kNhhhhk.....',
  '....kNhhhhk.....',
  '....kNhkkhk.....',
  '.....khhhhk.....',
  '.....khhk.......',
  '....kooooOk.....',
  '...koOooooOk....',
  '...kooiioooOk...',
  '...kooiioooOk...',
  '...koooooooOk...',
  '....koooooOk....',
  '.....kMMkMMk....',
  '.....kMMkMMk....',
  '.....kMMkMMk....',
  '....kMMMkMMk....',
  '....kkkk.kkkk...',
  '................',
];
const WILSONCIV_SIDE_1 = [
  '.....kkkkk......',
  '....kNNNNk......',
  '....kNNNNNk.....',
  '....kNhhhhk.....',
  '....kNhhhhk.....',
  '....kNhkkhk.....',
  '.....khhhhk.....',
  '.....khhk.......',
  '....kooooOk.....',
  '...koOooooOk....',
  '...kooiioooOk...',
  '...kooiioooOk...',
  '...koooooooOk...',
  '....koooooOk....',
  '....kMMk.kMMk...',
  '...kMMk...kMMk..',
  '...kMMk...kMMk..',
  '..kMMk.....kMMk.',
  '..kkkk.....kkkk.',
  '................',
];

/* ============================================================
 * MTF 士兵 16×20 · down/side × 2帧（side 原生朝右）
 * ============================================================ */

const MTF_DOWN_0 = [
  '......kkkk......',
  '....kkggggkk....',
  '...kgggggggGk...',
  '...kgeeeeeeGk...',
  '...kgekeekeGk...',
  '...kgeeeeeeGk...',
  '....kgggggGk....',
  '..kkgggggggGkk..',
  '.kGGggggggggGGk.',
  '.kgggggkkggggGk.',
  '.kgggkGGkGGggGk.',
  '.kgggggkkggggGk.',
  '..kgggggggggk...',
  '...kgggggggGk...',
  '....kggkkggk....',
  '....kggkkggk....',
  '....kggkkggk....',
  '....kggkkggk....',
  '...kgggkkgggk...',
  '...kkkk..kkkk...',
];
const MTF_DOWN_1 = [
  '......kkkk......',
  '....kkggggkk....',
  '...kgggggggGk...',
  '...kgeeeeeeGk...',
  '...kgekeekeGk...',
  '...kgeeeeeeGk...',
  '....kgggggGk....',
  '..kkgggggggGkk..',
  '.kGGggggggggGGk.',
  '.kgggggkkggggGk.',
  '.kgggkGGkGGggGk.',
  '.kgggggkkggggGk.',
  '..kgggggggggk...',
  '...kgggggggGk...',
  '...kggk.kggk....',
  '..kggk...kggk...',
  '..kggk...kggk...',
  '.kgggk...kgggk..',
  '.kkkk.....kkkk..',
  '................',
];
const MTF_SIDE_0 = [
  '.....kkkkk......',
  '....kkgggGk.....',
  '...kgggggGk.....',
  '...kggeeegGk....',
  '...kggekegGk....',
  '...kggeeegGk....',
  '....kgggGk......',
  '...kkggggGkk....',
  '..kGkgggggGk....',
  '..kggggkkggk....',
  '..kgggkkkkggk...',
  '..kggggkkggk....',
  '...kggggggk.....',
  '....kggggGk.....',
  '.....kgkggk.....',
  '.....kgkggk.....',
  '.....kgkggk.....',
  '....kggkgggk....',
  '....kkkkkkkk....',
  '................',
];
const MTF_SIDE_1 = [
  '.....kkkkk......',
  '....kkgggGk.....',
  '...kgggggGk.....',
  '...kggeeegGk....',
  '...kggekegGk....',
  '...kggeeegGk....',
  '....kgggGk......',
  '...kkggggGkk....',
  '..kGkgggggGk....',
  '..kggggkkggk....',
  '..kgggkkkkggk...',
  '..kggggkkggk....',
  '...kggggggk.....',
  '....kggggGk.....',
  '....kgk.kggk....',
  '...kggk..kgk....',
  '...kggk..kgk....',
  '..kgggk..kgggk..',
  '...kkk....kkk...',
  '................',
];

/* ============================================================
 * 闪烁者（MTF 制服石像 · 空眼窝 · 刀锋手臂）—— 原著设定
 * ============================================================ */

const FLICKERER = [
  '......kkkk......',
  '....kksssskk....',
  '...kssssssssk...',
  '...ksSSSSSSsk...',
  '...ksSkkSkSsk...',
  '...ksSkkSkSsk...',
  '...kssSSSSssk...',
  '....kssssssk....',
  '..kksssssssskk..',
  '.kssksssssskssk.',
  'ksskksssssskkssk',
  'kskkfssssssfkkSk',
  'kskfssssssssfksk',
  '.kffksssssskffk.',
  '..kkkssssskkk...',
  '....kssssssk....',
  '....ksk.ksk.....',
  '....ksk.ksk.....',
  '...kssk.kssk....',
  '...kkk...kkk....',
];
/* 刀锋手臂（战斗/警戒姿态） */
const FLICKERER_BLADE = [
  '......kkkk......',
  '....kksssskk....',
  '...kssssssssk...',
  '...ksSSSSSSsk...',
  '...ksSkkSkSsk...',
  '...ksSkkSkSsk...',
  '...kssSSSSssk...',
  '....kssssssk....',
  '.fkksssssssskkf.',
  'fssksssssssskssf',
  'fskksssssssskksf',
  'fkkfssssssssfkkf',
  'fkfssssssssssfkf',
  '.kffksssssskffk.',
  '..kkkssssskkk...',
  '....kssssssk....',
  '....ksk.ksk.....',
  '....ksk.ksk.....',
  '...kssk.kssk....',
  '...kkk...kkk....',
];

/* ============================================================
 * 被拉伸的人（原著：空间被拉伸 · 下巴呈直角 · 黑色间隙如翼）
 * ============================================================ */

const SLENDER = [
  '.....kwwk.....',
  '....kwwwwk....',
  '...kwwwwwwk...',
  '...kwkkwkwk...',
  '...kwwwwwwk...',
  '...kwwkkwwk...',
  '....kwwwwk....',
  '.....kqqk.....',
  '...kkqqqqkk...',
  '..kqqqqqqqqk..',
  '..kqqqqqqqqk..',
  'qkqqkqqqqkqqkq',
  'qkqqkqqqqkqqkq',
  'qqkqkqqqqkqkqq',
  'qqkqkqqqqkqkqq',
  'q.kqkqqqqkqk.q',
  'q.kqkqqqqkqk.q',
  '..kkkqqqqkkk..',
  '...kqqqqqqk...',
  '...kqqqqqqk...',
  '...kqq..qqk...',
  '...kqq..qqk...',
  '...kqq..qqk...',
  '...kqq..qqk...',
  '...kqq..qqk...',
  '..kqqq..qqqk..',
  '..kkkk..kkkk..',
];

/* ============================================================
 * SCP-682（不可阻挡的爬行巨兽 · 32 宽侧面朝右）
 * ============================================================ */

const SCP682_0 = [
  '..............................kk',
  '.....................kk..kkkkzzZ',
  '..................kkkzzkzzzzzzZz',
  '..............kkkzzzzzzzzzzzZzzk',
  '.........kkkzzzzzzzzzzzzzzzzzZzk',
  'kk....kkzzzzzzzzzzzzzzzzzzzzzZzk',
  'kzkkkkzzzzzCCzzzzzzzzzzzEEzzzzzk',
  'kzzzzzzzCCCCCzzzzzzzzzzEEzzzzzzk',
  '.kzzzzzCCCCCCCzzzzzzzzzzzzzzzzzk',
  '..kzzzzzCCCCCzzzzzzzzzzzzzzzzzk.',
  '...kzzzzzCCzzzzzzzzzzzzzzzzzzk..',
  '....kzzzzzzzzzzzzzzzzzzzzzzzk...',
  '.....kzzzzzzzzzzzzzzzzzzzzzk....',
  '.....kzzzkkzzzzkkzzzzkkzzzk.....',
  '....kzzk..kzzk..kzzk..kzzk......',
  '....kzk....kzk...kzk...kzk......',
  '...kzzk...kzzk..kzzk..kzzk......',
  '...kkk.....kkk...kkk...kkk......',
];
const SCP682_1 = [
  '..............................kk',
  '.....................kk..kkkkzzZ',
  '..................kkkzzkzzzzzzZz',
  '..............kkkzzzzzzzzzzzZzzk',
  '.........kkkzzzzzzzzzzzzzzzzzZzk',
  'kk....kkzzzzzzzzzzzzzzzzzzzzzZzk',
  'kzkkkkzzzzzCCzzzzzzzzzzzEEzzzzzk',
  'kzzzzzzzCCCCCzzzzzzzzzzEEzzzzzzk',
  '.kzzzzzCCCCCCCzzzzzzzzzzzzzzzzzk',
  '..kzzzzzCCCCCzzzzzzzzzzzzzzzzzk.',
  '...kzzzzzCCzzzzzzzzzzzzzzzzzzk..',
  '....kzzzzzzzzzzzzzzzzzzzzzzzk...',
  '.....kzzzzzzzzzzzzzzzzzzzzzk....',
  '....kzzzkkzzzzkkzzzzkkzzzk......',
  '...kzzk..kzzk..kzzk..kzzk.......',
  '...kzk...kzzk...kzzk..kzk.......',
  '..kzzk..kzzk...kzzk..kzzk.......',
  '..kkk....kkk....kkk...kkk.......',
];

/* ============================================================
 * NPC 精灵 v2 —— 16×24 高细节重制（配件/服装层次/轮廓高光）
 * ============================================================ */

/* 老盖尔：猎装老人（宽檐猎帽+白胡+橄榄猎装+肩背猎枪+皮带） */
const NPC_GALE = [
  '.....kkkkkk.....',
  '....knnnnnnk....',
  '...knnnnnnnnk...',
  '..knnnnnnnnnnk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhkwhhwkhhk..',
  '..khhhhhhhhhhk..',
  '..kwwwwwwwwwwk..',
  '...kwwwwwwwwk...',
  '....kwwwwwwk....',
  '.....kwwwwk.....',
  '..kIIooooooIIk..',
  '..kIkoooookoIk..',
  '..kIoooNnoooIk..',
  '..kooooNnooook..',
  '..kooNNooNNook..',
  '..kooooooooook..',
  '...kooo..oook...',
  '...koo....ook...',
  '...kNN....NNk...',
  '...kNNN..NNNk...',
  '..kkk......kkk..',
  '................',
];
/* 莎拉：绿水镇镇民 v2（棕长发+发卡+暖红毛衣+白围裙+挎篮） */
const NPC_SARA = [
  '.....kkkkkk.....',
  '....knnnnnnk....',
  '...knnnnnnnnk...',
  '..knnnnnnnnnnk..',
  '..knnhhhhhhnnk..',
  '..knhhhhhhhhnk..',
  '..knhkwhhwkhnk..',
  '..knhhhhhhhhnk..',
  '..knnhhhhhhnnk..',
  '..knnhhkkhhnnk..',
  '...knnkkkknnk...',
  '..krrrrrrrrrrk..',
  '..krrnrrrrnrrk..',
  '..krrrWWWWrrrk..',
  '..krrWWkkWWrrk..',
  '..krrWWWWWWrrk..',
  '..kooWWWWWWook..',
  '...knnn..nnnk...',
  '...knn....nnk...',
  '...kNN....NNk...',
  '...kNN....NNk...',
  '...kNNN..NNNk...',
  '..kkkk....kkkk..',
  '................',
];
/* 珠宝店少女 v2：兜帽衫阴影 + 红宝石护身符发光（原著 记录文件0001-3） */
const NPC_GIRL = [
  '.....kkkkkk.....',
  '....kPPPPPPk....',
  '...kPPPPPPPPk...',
  '..kPPPPPPPPPPk..',
  '..kPPqqqqqqPPk..',
  '..kPqhhhhhhqPk..',
  '..kPqhkhhkhqPk..',
  '..kPqhhhhhhqPk..',
  '..kPPqqqqqqPPk..',
  '..kPPPPkkPPPPk..',
  '..kPPPPPPPPPPk..',
  '..kPPkallakPPk..',
  '..kPPPPPPPPPPk..',
  '..kPPPPnnPPPPk..',
  '..kPPPPnnPPPPk..',
  '..kPPPPPPPPPPk..',
  '..kPPPPPPPPPPk..',
  '...kqqq..qqqk...',
  '...kqq....qqk...',
  '...kqq....qqk...',
  '...kqq....qqk...',
  '...kkkk..kkkk...',
  '..kkk......kkk..',
  '................',
];
/* 餐厅技术员同事 v2（白大褂+青框眼镜+ID徽章+手持平板） */
const NPC_TECH = [
  '.....kkkkkk.....',
  '....knnnnnnk....',
  '...knnnnnnnnk...',
  '..knnnnnnnnnnk..',
  '..knnhhhhhhnnk..',
  '..knhkckkckhnk..',
  '..knhhhhhhhhnk..',
  '..knhhhkkhhhnk..',
  '...kkhhhhhhkk...',
  '..kwwwwwwwwwwk..',
  '..kwwwccwwwwwk..',
  '..kwwkqqqqkwwk..',
  '..kwwkqqqqkwwk..',
  '..kwwkqccqkwwk..',
  '..kwwkqqqqkwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '...kqqq..qqqk...',
  '...kqq....qqk...',
  '...kqq....qqk...',
  '...kqq....qqk...',
  '...kkkk..kkkk...',
  '..kkk......kkk..',
  '................',
];
/* 餐厅厨房员工 v2（厨师帽+青色围裙+肩搭白巾） */
const NPC_COOK = [
  '.....kkkkkk.....',
  '....kwwwwwwk....',
  '...kwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwwkkkkkkwwk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhkwhhwkhhk..',
  '..khhhhnnhhhhk..',
  '...khhhhhhhhk...',
  '...kkmmmmmmkk...',
  '..kmmmmmmmmmmk..',
  '..kmmkkkkkkmmk..',
  '..kmmWmmmmWmmk..',
  '..kmmWmmmmWmmk..',
  '..kmmmmmmmmmmk..',
  '..kmmmmmmmmmmk..',
  '...kNNN..NNNk...',
  '...kNN....NNk...',
  '...kqq....qqk...',
  '...kqq....qqk...',
  '...kkkk..kkkk...',
  '..kkk......kkk..',
  '................',
];
/* 记者 Maria Henderson v2（卡其马甲+金头话筒+挂胸牌） */
const MARIA_0 = [
  '.....kkkkkk.....',
  '....knnnnnnk....',
  '...knnnnnnnnk...',
  '..knnnnnnnnnnk..',
  '..knnhhhhhhnnk..',
  '..knhhhhhhhhnk..',
  '..knhkwhhwkhnk..',
  '..knhhhhhhhhnk..',
  '..knnhhhhhhnnk..',
  '..knnnkkkknnlk..',
  '...kkooooooIlk..',
  '..koooooooIIk...',
  '.kooOooooooIIk..',
  '.kooOkOOookhIk..',
  '.kooOooooooooook',
  '..kooooooooook..',
  '..kooooooooook..',
  '...kMMM..MMMk...',
  '...kMM....MMk...',
  '...kMM....MMk...',
  '...kNN....NNk...',
  '...kNNN..NNNk...',
  '..kkkk....kkkk..',
  '................',
];
const MARIA_1 = MARIA_0.map((r) => r);
/* GOC 军医 v2（连体防护服+蓝色面罩+红十字胸标+白靴） */
const NPC_DOCTOR = [
  '.....kkkkkk.....',
  '....kjjjjjjk....',
  '...kjjjjjjjjk...',
  '..kjjjjjjjjjjk..',
  '..kjjjjjjjjjjk..',
  '..kjJxxxxxxJjk..',
  '..kjJJJJJJJJjk..',
  '..kjjjjjjjjjjk..',
  '...kjjjjjjjjk...',
  '..kjjjjjjjjjjk..',
  '..kjjwEEEwjjjk..',
  '..kjjjwEwjjjjk..',
  '..kjjwEEEwjjjk..',
  '..kjjjjjjjjjjk..',
  '..kjjjnnnnjjjk..',
  '..kjjjjjjjjjjk..',
  '..kjjjjjjjjjjk..',
  '...kJJJ..JJJk...',
  '...kJJ....JJk...',
  '...kJJ....JJk...',
  '...kjj....jjk...',
  '...kjjj..jjjk...',
  '..kkkk....kkkk..',
  '................',
];
/* GOC 士兵 v2（蓝白盔+护目镜+战术背心弹匣袋+护膝） */
const NPC_GOCS = [
  '.....kkkkkk.....',
  '....kwwwwwwk....',
  '...kwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwMMMMMMMMwk..',
  '..kwMxxxxxxMwk..',
  '..kwwwwwwwwwwk..',
  '...khhhhhhhhk...',
  '...kkMMMMMMkk...',
  '..kgggGGGGgggk..',
  '..kgkggggggkgk..',
  '..kggggkkggggk..',
  '.kggggkkgggggk..',
  '.kggMMggggMMggk.',
  '.kggggggggggggk.',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '...kggg..gggk...',
  '...kgg....ggk...',
  '...kMM....MMk...',
  '...kMM....MMk...',
  '...kMMM..MMMk...',
  '..kkkk....kkkk..',
  '................',
];
/* 难民母亲 v2（紫披巾盖头+怀抱襁褓婴儿） */
const NPC_REFUGEE = [
  '.....kkkkkk.....',
  '....kPPPPPPk....',
  '...kPPPPPPPPk...',
  '..kPPPPPPPPPPk..',
  '..kPPhhhhhhPPk..',
  '..kPhhhhhhhhPk..',
  '..kPhkwhhwkhPk..',
  '..kPhhhhhhhhPk..',
  '..kPPhhhhhhPPk..',
  '..kPPPPkkPPPPk..',
  '..kPPPPPPPPPPk..',
  '..kPPppppppPPk..',
  '.kPPwwwwwwwwPPk.',
  '.kPwwhkkhwwwwPk.',
  '.kPPwwwwwwwwPPk.',
  '.kPPwwwwwwwwPPk.',
  '..kPPPPPPPPPPk..',
  '...kPPP..PPPk...',
  '...kPP....PPk...',
  '...kNN....NNk...',
  '...kNN....NNk...',
  '...kNNN..NNNk...',
  '..kkkk....kkkk..',
  '................',
];
/* Zeta-19 指挥官 v2（红贝雷+天线+黑甲金线+红色臂章+腰带） */
const NPC_COMMANDER = [
  '......kgk.......',
  '....kkkkkkkk....',
  '...kEEEEEEEEk...',
  '..kEEEEEEEEEEk..',
  '..kggggggggggk..',
  '..kgeeeeeeeegk..',
  '..kggggggggggk..',
  '...kggggggggk...',
  '..kgGggggggGgk..',
  '.kgGggggggggGgk.',
  '.kggiiiiiiiiggk.',
  '.kggggEEggggggk.',
  '.kggggggggggggk.',
  '.kgkkkkkkkkkkgk.',
  '.kggggggggggggk.',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '...kggg..gggk...',
  '...kgg....ggk...',
  '...kgg....ggk...',
  '...kGG....GGk...',
  '...kGGG..GGGk...',
  '..kkkk....kkkk..',
  '................',
];

/* ============================================================
 * 战斗立绘 v2 —— 由 battle_art.ts 导入（参考 SCP Wiki 经典形象）
 * ============================================================ */

const HEART = [
  '.rr.rr.',
  'rrrrrrr',
  'rRrrrrr',
  'rrrrrrr',
  '.rrrrr.',
  '..rrr..',
  '...r...',
];
const HEART_DASH = [
  '.xx.xx.',
  'xxxxxxx',
  'xXxxxxx',
  'xxxxxxx',
  '.xxxxx.',
  '..xxx..',
  '...x...',
];

/* ============================================================
 * 道具 / 场景物
 * ============================================================ */

/* ============================================================
 * 交互设备 v2 —— 存档点（全息记录终端·双帧）/ 开关 / 充电桩
 * ============================================================ */

/* 存档点：钢制基座 + 斜面数据屏 + 顶部悬浮全息光点（双帧呼吸） */
const PROP_SAVE_TERM_0 = [
  '.......ll.......',
  '......kYYk......',
  '......kyyk......',
  '.......yy.......',
  '......kyyk......',
  '.......yy.......',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkcccccckGk..',
  '..kGkcllllckGk..',
  '..kGkcccccckGk..',
  '..kGkckkkkckGk..',
  '..kGkkkkkkkkGk..',
  '..kGGGGGGGGGGk..',
  '...kykykykyk....',
  '...kkkkkkkkk....',
  '....kGGGGGGk....',
  '...kGGGGGGGGk...',
  '...kgggggggGk...',
  '...kkkkkkkkkk...',
];
const PROP_SAVE_TERM_1 = [
  '.......YY.......',
  '......kyyk......',
  '......kyyk......',
  '.......yy.......',
  '......kYYk......',
  '.......yy.......',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkcccccckGk..',
  '..kGkcklllckGk..',
  '..kGkcclccckGk..',
  '..kGkcccllckGk..',
  '..kGkkkkkkkkGk..',
  '..kGGGGGGGGGGk..',
  '...kykykykyk....',
  '...kkkkkkkkk....',
  '....kGGGGGGk....',
  '...kGGGGGGGGk...',
  '...kgggggggGk...',
  '...kkkkkkkkkk...',
];
/* 充电桩 v2：能量指示灯条 + 闪电铭牌（运行时辉光） */
const PROP_CHARGER = [
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkllllllkGk..',
  '..kGkkkkkkkkGk..',
  '..kGkIxx..IkGk..',
  '..kGkIxxx.IkGk..',
  '..kGkI.xxxIkGk..',
  '..kGk..xx.IkGk..',
  '..kGkkkkkkkkGk..',
  '..kGGGGGGGGGGk..',
  '..kgggggggggGk..',
  '..kkkkkkkkkkkk..',
];
/* 开关面板 v2：立体外框 + 铆钉 + 大圆按钮（红关/绿开）+ 状态灯条 */
const PROP_SWITCH_OFF = [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkIIIIIIkGk..',
  '..kGkIrrrrIkGk..',
  '..kGkIrEErIkGk..',
  '..kGkIrrrrIkGk..',
  '..kGkIIIIIIkGk..',
  '..kGkkkkkkkkGk..',
  '..kGkkEkkEkkGk..',
  '..kGGGGGGGGGGk..',
  '..kgggggggggGk..',
  '..kkkkkkkkkkkk..',
];
const PROP_SWITCH_ON = [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkIIIIIIkGk..',
  '..kGkIttttIkGk..',
  '..kGkItTTtIkGk..',
  '..kGkIttttIkGk..',
  '..kGkIIIIIIkGk..',
  '..kGkkkkkkkkGk..',
  '..kGkllllllkGk..',
  '..kGGGGGGGGGGk..',
  '..kgggggggggGk..',
  '..kkkkkkkkkkkk..',
];
const PROP_CRATE = [
  'kkkkkkkkkkkkkkkk',
  'kNnnnnnnnnnnnnNk',
  'kNnkkkkkkkkknnNk',
  'kNnkNNNNNNNNknNk',
  'kNnkNnnnnnnNknNk',
  'kNnkNnnnnnnNknNk',
  'kNnkNNNNNNNNknNk',
  'kNnkkkkkkkkknnNk',
  'kNnnnnnnnnnnnnNk',
  'kNnkkkkkkkkknnNk',
  'kNnkNNNNNNNNknNk',
  'kNnkNnnnnnnNknNk',
  'kNnkNnnnnnnNknNk',
  'kNnkNNNNNNNNknNk',
  'kNnkkkkkkkkknnNk',
  'kNNnnnnnnnnnnNNk',
];
const PROP_BARREL = [
  '...kkkkkkkk...',
  '..kGGggggGGk..',
  '..kggggggggk..',
  '..kgGGGGGGgk..',
  '..kggggggggk..',
  '..kggggggggk..',
  '..kgGGGGGGgk..',
  '..kggggggggk..',
  '..kggggggggk..',
  '..kgGGGGGGgk..',
  '..kggggggggk..',
  '..kGGggggGGk..',
  '...kkkkkkkk...',
];
const PROP_LOCKER = [
  'kkkkkkkkkkkkkk',
  'kGgggggggkGGgk',
  'kGgggggggkGGgk',
  'kGgggkkggkGGgk',
  'kGgggggggkGGgk',
  'kGgggggggkGGgk',
  'kGgggggggkGGgk',
  'kGgggkkggkGGgk',
  'kGgggggggkGGgk',
  'kGgggggggkGGgk',
  'kGgggggggkGGgk',
  'kGGGGGGGGGGGGk',
  'kkkkkkkkkkkkkk',
];
const PROP_RADIO = [
  '................',
  '.....kkkkkk.....',
  '....kGGGGGGk....',
  '...kGggggggk..k.',
  '...kGkcccckgk.k.',
  '...kGkcccckgk.k.',
  '...kGggggggGk.k.',
  '...kGgkgkgGGk.k.',
  '...kGGGGGGGGk.k.',
  '...kgggggggGk.k.',
  '...kkkkkkkkkk.k.',
  '.......kkkkkkkk.',
];
const PROP_TENT = [
  '.......kk.......',
  '......kook......',
  '.....koook......',
  '....koooook.....',
  '...koooooook....',
  '..koOoookOook...',
  '.koOooookooOok..',
  'koOoooooooOOook.',
  'koOoooooooOOook.',
  'koooooooookooook',
  'kkkkkkkkkkkkkkkk',
];
const PROP_BRIEFCASE = [
  '....kkkkkkkkkk....',
  '....k........k....',
  '..kkkkkkkkkkkkkk..',
  '..kpppppppppppk...',
  '..kpppplllppppk...',
  '..kppllllllpppk...',
  '..kpppplllppppk...',
  '..kpppppppppppk...',
  '..kppkppppkpppk...',
  '..kkkkkkkkkkkkk...',
];
const PROP_BLOOD = [
  '................',
  '....rr..........',
  '...rrrr..r......',
  '....rrr.rrr.....',
  '..r..rrrrrr.....',
  '.rrrr.rbbb......',
  '..rrrbbbbbb.....',
  '...rbbbbbbbr....',
  '....bbbbbbbb....',
  '.....bbbbbb.....',
  '......bbbb......',
  '................',
];
const PROP_RUBBLE = [
  '................',
  '................',
  '......kk........',
  '.....kSSk...kk..',
  '..kk.kSSSk.kSSk.',
  '.kSSkkSSSSkkSSk.',
  'kSSSSSSSSSSSSSk.',
  'kSSfSSSSfSSSSfk.',
  '.kffkkffkkffk...',
  '................',
];
const PROP_TREE = [
  '.....kkkkk......',
  '...kkTTTTTkk....',
  '..kTTTTTTTTTk...',
  '.kTTTkTTTkTTTk..',
  '.kTTkTTTTTkTTk..',
  'kTTTTkTTkTTTTTk.',
  'kTTTTTTTTTTTTTk.',
  'kTTTkTTTTTkTTTk.',
  '.kTTkTTTTTkTTk..',
  '.kTTTTkkTTTTTk..',
  '..kTTTkkTTTTk...',
  '...kkknnkkkk....',
  '.....knnk.......',
  '.....knnk.......',
  '.....knnk.......',
  '.....knnk.......',
  '....knnnnk......',
  '....kkkkkk......',
];
const PROP_DEADTREE = [
  '..k..kk.........',
  '.kqk.kqk...k....',
  '..kqkkqk..kq....',
  '...kqqqkkkqk....',
  '....kqqqqqk.....',
  '.....kqqqk......',
  '......kqk.......',
  '...k...kqk......',
  '..kqk..kqk......',
  '...kqkkqqk......',
  '....kqqqqk......',
  '.....kqqk.......',
  '.....kqqk.......',
  '.....kqqk.......',
  '....kqqqqk......',
  '....kkkkkk......',
];
/* 摇摆帧：树冠/枝头向右侧倾 1px（主干不动，配慢速摆动） */
const PROP_TREE_1 = [
  '......kkkkk.....',
  '....kkTTTTTkk...',
  '...kTTTTTTTTTk..',
  '..kTTTkTTTkTTTk.',
  '..kTTkTTTTTkTTk.',
  '.kTTTTkTTkTTTTTk',
  '.kTTTTTTTTTTTTTk',
  '.kTTTkTTTTTkTTTk',
  '..kTTkTTTTTkTTk.',
  '..kTTTTkkTTTTTk.',
  '...kTTTkkTTTTk..',
  '...kkknnkkkk....',
  '.....knnk.......',
  '.....knnk.......',
  '.....knnk.......',
  '.....knnk.......',
  '....knnnnk......',
  '....kkkkkk......',
];
const PROP_DEADTREE_1 = [
  '...k..kk........',
  '..kqk.kqk...k...',
  '...kqkkqk..kq...',
  '....kqqqkkkqk...',
  '.....kqqqqqk....',
  '......kqqqk.....',
  '......kqk.......',
  '...k...kqk......',
  '..kqk..kqk......',
  '...kqkkqqk......',
  '....kqqqqk......',
  '.....kqqk.......',
  '.....kqqk.......',
  '.....kqqk.......',
  '....kqqqqk......',
  '....kkkkkk......',
];
const PROP_FENCE = [
  '................',
  '.k...........k..',
  'knk.........knk.',
  'knk.........knk.',
  'knnnnnnnnnnnnnk.',
  'knk.........knk.',
  'knk.........knk.',
  'knnnnnnnnnnnnnk.',
  'knk.........knk.',
  '.k...........k..',
];
const PROP_CONSOLE = [
  '................',
  '..kkkkkkkkkkk...',
  '..kGGGGGGGGGk...',
  '..kGccckccckk...',
  '..kGkkckkccGk...',
  '..kGGGGGGGGGk...',
  '..kGggkkggkGk...',
  '..kGggkkggkGk...',
  '..kGGGGGGGGGk...',
  '..kggggggggGk...',
  '..kkkkkkkkkkk...',
];
/* ============================================================
 * 室内装饰精灵包 —— 房屋丰富化（书架/地毯/盆栽/挂画/衣柜/灶台
 * /水槽/落地灯/窗/床垫/碗柜/软木板/纸箱/挂钟/暖气/办公桌/椅/金属架）
 * ============================================================ */

const PROP_BOOKSHELF = [
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knEkwkEkwknk..',
  '..knwktkwktknk..',
  '..knnnnnnnnnnk..',
  '..knkkkkkkkknk..',
  '..knMktkwkEknk..',
  '..knwktkEkwknk..',
  '..knnnnnnnnnnk..',
  '..knkkkkkkkknk..',
  '..kntkwktkwknk..',
  '..knEktkwktknk..',
  '..knnnnnnnnnnk..',
  '..knkkkkkkkknk..',
  '..kNNnnnnnnNNk..',
  '..kkkkkkkkkkkk..',
];
const PROP_RUG = [
  '................',
  '..kkkkkkkkkkkk..',
  '.krrrrrrrrrrrrk.',
  '.krwwwwwwwwwwrk.',
  '.krwkkkkkkkkwrk.',
  '.krwkrrrrrrkwrk.',
  '.krwkrrrrrrkwrk.',
  '.krwkkkkkkkkwrk.',
  '.krwwwwwwwwwwrk.',
  '.krrrrrrrrrrrrk.',
  '..kkkkkkkkkkkk..',
];
const PROP_PLANT = [
  '....kTtTTtTk....',
  '...kTtTTTTtTk...',
  '....kTtTTtTk....',
  '.....kTtTtk.....',
  '......ktk.......',
  '......ktk.......',
  '....kknnnnkk....',
  '...knnnnnnnnk...',
  '...kNNnnnnNNk...',
  '...knnnnnnnnk...',
  '....kkkkkkkk....',
];
const PROP_PAINT = [
  '..kkkkkkkkkkkk..',
  '..kiiiiiiiiiik..',
  '..kiMMMMMMMMik..',
  '..kiMMllMMMMik..',
  '..kiMMllMMMMik..',
  '..kiMMMMMMttik..',
  '..kittttttttik..',
  '..kiiiiiiiiiik..',
  '..kkkkkkkkkkkk..',
];
const PROP_WARDROBE = [
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knNNNNNNNNnk..',
  '..knNkkNNkkNnk..',
  '..knNkkNNkkNnk..',
  '..knNiNNNNiNnk..',
  '..knNiNNNNiNnk..',
  '..knNkkNNkkNnk..',
  '..knNNNNNNNNnk..',
  '..knnkkkkkknnk..',
  '..knNnkkknNnnk..',
  '..knnkkkkkknnk..',
  '..knNNNNNNNNnk..',
  '..knNkkNNkkNnk..',
  '..knNNNNNNNNnk..',
  '..knnnnnnnnnnk..',
  '..kkkkkkkkkkkk..',
];
const PROP_STOVE = [
  '...kkkkkkkkkk...',
  '..kIIIIIIIIIIk..',
  '..kIKKKKKKKKIk..',
  '..kIkkkkkkkkIk..',
  '..kIkIIIIIIkIk..',
  '..kIkIKKKkIkIk..',
  '..kIkkkkkkkkIk..',
  '..kIIIIIIIIIIk..',
  '..kIkkkIIkkkIk..',
  '..kIkIIIIIIkIk..',
  '..kIkkkIIkkkIk..',
  '..kIIIIIIIIIIk..',
  '..kkkkkkkkkkkk..',
];
const PROP_SINK = [
  '.....kkk........',
  '....kwwwk.......',
  '....kwwwwwk.....',
  '..kkkkkkkkkkkk..',
  '..kwwwwwwwwwwk..',
  '..kwkkkkkkkkwk..',
  '..kwkcccccckwk..',
  '..kwkkkkkkkkwk..',
  '..kwwwwwwwwwwk..',
  '..kWwwwwwwwwWk..',
  '..kkkkkkkkkkkk..',
  '..kgggggggggGk..',
  '..kkkkkkkkkkkk..',
];
const PROP_FLOORLAMP = [
  '....kkkkkkkk....',
  '...kllllllllk...',
  '...kllllllllk...',
  '....kllllllk....',
  '....kllllllk....',
  '.....kkkkkk.....',
  '......kIIk......',
  '......kIIk......',
  '......kIIk......',
  '......kIIk......',
  '......kIIk......',
  '......kIIk......',
  '.....kIIIIk.....',
  '....kIIIIIIk....',
  '....kkkkkkkk....',
];
const PROP_WINDOW = [
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knMMMMMMMMnk..',
  '..knMMllMMMMnk..',
  '..knMMllMMMMnk..',
  '..knMMMMMMMMnk..',
  '..knMkkMMMMMnk..',
  '..knMMMMMMMMnk..',
  '..knnnnnnnnnnk..',
  '..knMMMMMMMMnk..',
  '..knMMMMMMMMnk..',
  '..knMMMMMMMMnk..',
  '..knnnnnnnnnnk..',
  '..kkkkkkkkkkkk..',
];
const PROP_MATTRESS = [
  '................',
  '..kkkkkkkkkkkk..',
  '..kwwwwwwwwwwk..',
  '..kwwrrwwrrwwk..',
  '..kwwwwwwwwwwk..',
  '..kWwwwwwwwwWk..',
  '..kkkkkkkkkkkk..',
  '...kNN....NNk...',
  '...kNN....NNk...',
];
const PROP_CABINET = [
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knwccwccwcnk..',
  '..knwcwwcwwcnk..',
  '..knwccwccwcnk..',
  '..knnnnnnnnnnk..',
  '..knkkkkkkkknk..',
  '..knwBwBwBwcnk..',
  '..knwBwBwBwcnk..',
  '..knnnnnnnnnnk..',
  '..knkkkkkkkknk..',
  '..knEwwwEwwEnk..',
  '..knnnnnnnnnnk..',
  '..kkkkkkkkkkkk..',
];
const PROP_BOARD = [
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knwwwkkwwwnk..',
  '..knwwkkkwwwnk..',
  '..knEkwkkwkwnk..',
  '..knnnnnnnnnnk..',
  '..knkkwwwwkknk..',
  '..knwwkkkwwwkn..',
  '..knwkwkkEwknk..',
  '..knnnnnnnnnnk..',
  '..kkkkkkkkkkkk..',
];
const PROP_BOXED = [
  '................',
  '....kkkkkkkk....',
  '....knnnnnnk....',
  '....knkknnnk....',
  '....knnnnnnk....',
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knnnkkkknnnk..',
  '..knnnnkknnnnk..',
  '..knnnnnnnnnnk..',
  '..kkkkkkkkkkkk..',
];
const PROP_CLOCK = [
  '.....kkkkkk.....',
  '....kwwwwwwk....',
  '...kwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwkwwwwk..',
  '..kwwwwwkwwwwk..',
  '..kwwwwwwwwwwk..',
  '...kwwwwwwwwk...',
  '....kwwwwwwk....',
  '.....kkkkkk.....',
];
const PROP_HEATER = [
  '..kkkkkkkkkkkk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWwwWwwWwwWk..',
  '..kWWWWWWWWWWk..',
  '..kkkkkkkkkkkk..',
];
const PROP_DESK = [
  '................',
  '..kkkkkkkkkkkk..',
  '..knnnnnnnnnnk..',
  '..knNNNNNNNNnk..',
  '..knNwNkNwNNnk..',
  '..knNNNNNNNNnk..',
  '..knkkkkkkkknk..',
  '..knk......knk..',
  '..knk......knk..',
  '..knk......knk..',
  '..kkk......kkk..',
];
const PROP_CHAIR = [
  '....kkkkkkk.....',
  '....knnnnnk.....',
  '....knNNNnk.....',
  '....knnnnnk.....',
  '....knNNNnk.....',
  '....knnnnnk.....',
  '..kkkkkkkkkkk...',
  '..knnnnnnnnnk...',
  '..knk.....knk...',
  '..knk.....knk...',
  '..knk.....knk...',
  '..kkk.....kkk...',
];
const PROP_RACKIND = [
  '..kIkkkkkkkkkI..',
  '..kIk......kIk..',
  '..kIkGGGGGGkIk..',
  '..kIk......kIk..',
  '..kIknnnnnnkIk..',
  '..kIknnkknnkIk..',
  '..kIk......kIk..',
  '..kIkGGGGGGkIk..',
  '..kIk......kIk..',
  '..kIkBBBBBBkIk..',
  '..kIkBBkkBBkIk..',
  '..kIk......kIk..',
  '..kIkGGGGGGkIk..',
  '..kIk......kIk..',
  '..kIk......kIk..',
  '..kkk......kkk..',
];

const PROP_KEYREADER = [
  '................',
  '...kkkkkkkk.....',
  '...kGGGGGGk.....',
  '...kGccccGk.....',
  '...kGckkcGk.....',
  '...kGccccGk.....',
  '...kGggggGk.....',
  '...kGGGGGGk.....',
  '...kkkkkkkk.....',
];
const PROP_VENT = [
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kGGGGGGGGGGGGk.',
  '.kkkkkkkkkkkkkk.',
  '.kGgggggggggGGk.',
  '.kkkkkkkkkkkkkk.',
  '.kGgggggggggGGk.',
  '.kkkkkkkkkkkkkk.',
  '.kGgggggggggGGk.',
  '.kkkkkkkkkkkkkk.',
];
const PROP_DOOR = [
  'kkkkkkkkkkkkkkkk',
  'kGGGGGGGGGGGGGGk',
  'kGkkkkkkkkkkkkGk',
  'kGkcccccccccckGk',
  'kGkcccccccccckGk',
  'kGkkkkkkkkkkkkGk',
  'kGGGGGGGGGGGGGGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGggggggggggggGk',
  'kGGGGGGGGGGGGGGk',
];
const PROP_JEWELRY = [
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kiiiiiiiiiiiik.',
  '.kikkikikikikkik',
  '.kiiiiiiiiiiiik.',
  '.kGGGGGGGGGGGGk.',
  '.kGgggggggggGGk.',
  '.kGgkkgggkkgGk..',
  '.kGgggggggggGk..',
  '.kGGGGGGGGGGGk..',
  '.kkkkkkkkkkkkk..',
];
const PROP_BED = [
  '................',
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kWWWWWWWWWWWWk.',
  '.kWWWWWWWWWWWWk.',
  '.kooookkkooooik.',
  '.kooookGGkoooik.',
  '.koooookkooooik.',
  '.kGGGGGGGGGGGGk.',
  '.kgggggggggggGk.',
  '.kkkkkkkkkkkkkk.',
];
const PROP_PIT = [
  '....kkkkkkkkkkkkkkkk....',
  '..kkqqqqqqqqqqqqqqqqkk..',
  '.kqqqqqqqqqqqqqqqqqqqqk.',
  'kqqqqqqqqqqqqqqqqqqqqqqk',
  'kqqqqqqqqqqqqqqqqqqqqqqk',
  'kqqkqqqqqqqqqqqqqqqqkqqk',
  'kqqkkqqqqqqqqqqqqqqkkqqk',
  'kqqqkkqqqqqqqqqqqqkkqqqk',
  'kqqqqkkkqqqqqqqqkkkqqqqk',
  'kqqqqqqkkkkkkkkkkqqqqqqk',
];

/* ---- 新增道具 ---- */

/* 餐厅长桌 */
const PROP_TABLE = [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGggggggggGk..',
  '..kGgkggggkgGk..',
  '..kGggggggggGk..',
  '..kGGGGGGGGGGk..',
  '...kgk....kgk...',
  '...kgk....kgk...',
  '...kgk....kgk...',
  '...kgk....kgk...',
];
/* 篝火（两帧） */
const PROP_FIRE_0 = [
  '................',
  '................',
  '......kk........',
  '.....kFFk.......',
  '....kFlFk.......',
  '....kFFlFk......',
  '...kFlFFlFk.....',
  '...kFFllFFk.....',
  '..klFFllFFlk....',
  '..kFFlFFlFFk....',
  '...kFFllFFk.....',
  '..nkkkkkkkkn....',
  '..nnnnnnnnnn....',
];
const PROP_FIRE_1 = [
  '................',
  '................',
  '.......k........',
  '......kFk.......',
  '....kFlFk.......',
  '...kFFlFk.......',
  '...kFlFFlk......',
  '..kFFllFFk......',
  '..klFFlFFlk.....',
  '..kFFlFFlFk.....',
  '...kFFllFFk.....',
  '..nkkkkkkkkn....',
  '..nnnnnnnnnn....',
];
/* 医疗帐篷 */
const PROP_TENTMED = [
  '..........kk..........',
  '........kjjjk.........',
  '.......kjjjjjk........',
  '......kjjjjjjjk.......',
  '.....kjjjjjjjjjk......',
  '....kjjjjaajjjjk......',
  '...kjjjjjaaajjjjk.....',
  '..kjjjjjjjjjjjjjjk....',
  '.kjjjjjjjjjjjjjjjjk...',
  '.kjjjjjjjjjjjjjjjjk...',
  'kjjjjjjjjjjjjjjjjjjk..',
  'kkkkkkkkkkkkkkkkkkkk..',
];
/* 担架（躺着病人） */
const PROP_STRETCHER = [
  '......................',
  '..kkkkkkkkkkkkkkkkkk..',
  '..kwwwwbbbbbbwwwwwwk..',
  '..kwwwbbbbbbbbwwwwwk..',
  '..kwwbbbbEbbbbbwwwwk..',
  '..kwwbbbbbbbbbbwwwkk..',
  '..kkkkkkkkkkkkkkkknn..',
  '..knnkk........knnnn..',
  '......................',
];
/* 汽车残骸 */
const PROP_CAR = [
  '......................',
  '......kkkkkkkkk.......',
  '.....kGgggggggGk......',
  '..kkkkkkkkkkkkkkkkk...',
  '..kGgggggggggggggGkk..',
  '..kgkkkkkGGGkkkkkkgk..',
  '..kgkwwwwgggkwwwwkgk..',
  '..kgkkkkkwwwkkkkkkgk..',
  '..kGggggggggggggggGk..',
  '..kggggggggggggggggk..',
  '..kkkkgk.....kgkkkkk..',
  '.....kgk.....kgk......',
  '.....kkk.....kkk......',
];
/* 自动贩卖机 */
const PROP_VENDING = [
  'kkkkkkkkkkkkkk',
  'kGGGGGGGGGGGGk',
  'kGcccckcccccck',
  'kGclllkclllcGk',
  'kGcccckcccccck',
  'kGcllclkclllGk',
  'kGcccckcccccck',
  'kGkkkkkkkkkkGk',
  'kGgggggggggggk',
  'kGggkgggggkggk',
  'kGGGGGGGGGGGGk',
  'kkkkkkkkkkkkkk',
];
/* 墙管束 */
const PROP_PIPE = [
  'kkkkkkkkkkkkkkkk',
  'kGGggggggggggGGk',
  'kGGGGGGGGGGGGGGk',
  'kggggggggggggggk',
  'kkkkkkkkkkkkkkkk',
  'kmmmmmmmmmmmmmmk',
  'kmmkkkkkkkkkkmmk',
  'kmmmmmmmmmmmmmmk',
  'kkkkkkkkkkkkkkkk',
];
/* 护具维护架（原型机停泊位） */
const PROP_STAND = [
  '.....kkkkk......',
  '....kydddyk.....',
  '...kydyyydyk....',
  '...kydyyydyk....',
  '...ksyyyyysk....',
  '....ksyyysk.....',
  '.....kyyyk......',
  '.....kydyk......',
  '.....kyydk......',
  '....kkyykkk.....',
  '...kGGGGGGGk....',
  '..kGGGGGGGGGk...',
  '..kkkkkkkkkkk...',
];
/* 路障 */
const PROP_BAR = [
  '................',
  '..kkkkkkkkkk....',
  '..kSSSSSSSSk....',
  '..kSsSsSsSsk....',
  '..kSSSSSSSSk....',
  '..kSsSsSsSsk....',
  '..kSSSSSSSSk....',
  '..kkkkkkkkkk....',
  '...kSSk.kSSk....',
  '...kSSk.kSSk....',
];

/* ============================================================
 * 道具扩展包 A（荒野 / 公路 / 城镇 —— SCP-5000 旅途细节）
 * ============================================================ */

/* 仙人掌（柱状） */
const PROP_CACTUS = [
  '.......kk.......',
  '......ktctk.....',
  '.....kttcttk....',
  'kkkk.ktcttk.....',
  'kttctkttttk.....',
  '.kttcttctk......',
  '.ktttttctk......',
  '..kttttttk......',
  '..ktcttttk......',
  '..ktctttttk.....',
  '...kttttttk.....',
  '...ktctttk......',
  '...kttttk.......',
  '...kttttk.......',
  '..kkttttkkk.....',
  '..kddddddk......',
];
/* 牛头骨 */
const PROP_SKULL = [
  '................',
  '................',
  '................',
  '....kkkkkk......',
  '...kWWWWWWk.....',
  '..kWWkWWkWWk....',
  '..kWWkWWkWWk....',
  '..kWWWWWWWWk....',
  '...kWWWWWWk.....',
  '...kWkWWkWk.....',
  '....kWWWWk......',
  '.....kkkk.......',
];
/* 石堆（大） */
const PROP_ROCKS = [
  '................',
  '................',
  '....kkkk........',
  '...kQQQQk.......',
  '..kQQqQQQk..kk..',
  '..kQQQqQQkkkQQk.',
  '.kQQqQQQQkQQQqQk',
  '.kQQQQQqQQkQqQQk',
  'kkQQqQQQQQkQQQqk',
  'kQqQQQQqQQQQqQQk',
  'kQQQQQQqQQQQQQQk',
  'kkqQqQqQQqQqQQqk',
  '.kkkkkkkkkkkkkk.',
];
/* 弯道警示牌 */
const PROP_SIGN = [
  '.......kk.......',
  '.......kYk......',
  '.......kYk......',
  '....kkkkkkkk....',
  '...kyyyyyyyyk...',
  '..kyykkkkkyyyk..',
  '..kykkEEEEkyyyk.',
  '..kykEEkkEEkyyk.',
  '..kykEEkkEEkyyk.',
  '..kykkEEEEkyyyk.',
  '..kyykkkkkyyyk..',
  '...kyyyyyyyyk...',
  '....kkkkkkkk....',
  '.......kYk......',
  '......kYYk......',
  '.....kkkkk......',
];
/* 褪色广告牌 */
const PROP_BILLBOARD = [
  'kkkkkkkkkkkkkkkk',
  'kNNNNNNNNNNNNNNk',
  'kNkkkkkkkkkkkkNk',
  'kNkWWWWWWWWWWkNk',
  'kNkWyyyyyyyyWkNk',
  'kNkWykkkkkkyWkNk',
  'kNkWykEEEkEyWkNk',
  'kNkWykEEEkEyWkNk',
  'kNkWykkkkkkyWkNk',
  'kNkWyyyyyyyyWkNk',
  'kNkWWWWWWWWWWkNk',
  'kNkkkkkkkkkkkkNk',
  'kNNNNNNNNNNNNNNk',
  'kkkkkkkkkkkkkkkk',
  '...kNNk..kNNk...',
  '...kNNk..kNNk...',
];
/* 电线杆 */
const PROP_POLE = [
  '.....kkkk.......',
  '.....kNNk..k....',
  'kkkkkkNNkkkkk...',
  '.....kNNk..k....',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '.....kNNk.......',
  '....kNNNNk......',
];
/* 残骸肋骨 */
const PROP_BONES = [
  '................',
  '................',
  '................',
  '.....k..k.......',
  '....kWWkWWk.....',
  '...kWkWWWkWk....',
  '...kWkW.WkWk....',
  '...kWkW.WkWk....',
  '....kWkWkWk.....',
  '.....kWWWk......',
  '......kWk.......',
  '.....kWWWk......',
  '....kkkkkkk.....',
];
/* 交通锥 */
const PROP_CONE = [
  '................',
  '................',
  '......kEk.......',
  '......kEk.......',
  '.....kEWEk......',
  '.....kEWEk......',
  '....kEEWEEk.....',
  '....kEWWWEk.....',
  '...kEEEEEwEk....',
  '...kwwwwwwwk....',
  '..kkkkkkkkkkk...',
];
/* 混凝土隔离墩 */
const PROP_BARRIER = [
  '................',
  '................',
  '...kkkkkkkkkk...',
  '..kSSSSSSSSSSk..',
  '..kSlSSlSSlSSk..',
  '..kSSSSSSSSSSk..',
  '..kSlSSlSSlSSk..',
  '..kSSSSSSSSSSk..',
  '.kSSSSSSSSSSSSk.',
  '.kqqqqqqqqqqqqk.',
  '.kkkkkkkkkkkkkk.',
];
/* 里程碑 */
const PROP_MILE = [
  '................',
  '................',
  '....kkkkkk......',
  '...kWWWWWWk.....',
  '..kWWkkkkWWk....',
  '..kWk66k66Wk....',
  '..kWkkkkkkWk....',
  '..kWWWWWWWWk....',
  '...kWkkkWWk.....',
  '...kWkNkWWk.....',
  '...kWkkkWWk.....',
  '...kWWWWWWk.....',
  '....kkkkkk......',
  '.....kNNk.......',
];
/* 落地电线（decal，不阻挡） */
const PROP_WIRES = [
  '................',
  '................',
  '................',
  '..kk............',
  '.kqqk....kkkk...',
  '.kqqqkkkkqqqqkk.',
  '..kqqqqqqqqqqqk.',
  '...kkqqqqqkk....',
  '.....kkkk.......',
];
/* 长椅 */
const PROP_BENCH = [
  '................',
  '................',
  '................',
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kNNNNNNNNNNNNk.',
  '.kNnNnNnNnNnNnk.',
  '.kkkkkkkkkkkkkk.',
  '..kNk......kNk..',
  '..kNk......kNk..',
  '..kNk......kNk..',
  '.kkNkk....kkNkk.',
];
/* 邮筒 */
const PROP_MAILBOX = [
  '................',
  '................',
  '.....kkkkk......',
  '...kkkEEEkkk....',
  '..kEEEEEEEEEk...',
  '..kEEEEEEEEEk...',
  '..kEkkkkkkkEk...',
  '..kEEEEEEEEEk...',
  '..kEEEEEEEEEk...',
  '..kEEEEEEEEEk...',
  '..kEkkkkkkkEk...',
  '..kEEEEEEEEEk...',
  '..kEEEEEEEEEk...',
  '..kEEEEEEEEEk...',
  '..kkkkkkkkkkk...',
  '...kqqqqqqqk....',
];
/* 垃圾桶 */
const PROP_TRASH = [
  '................',
  '................',
  '...kkkkkkkkk....',
  '...kqssssqk.....',
  '...ksssssqk.....',
  '...ksSsSsqk.....',
  '...ksssssqk.....',
  '...kqsSssqk.....',
  '...ksssssqk.....',
  '...kssqsSsk.....',
  '...ksssssqk.....',
  '...kssqsSqk.....',
  '...kqssssqk.....',
  '...kqqqqqqk.....',
  '....kkkkkk......',
];
/* 倾倒的购物车 */
const PROP_CART = [
  '................',
  '................',
  '................',
  '................',
  '......kk..kk..kk',
  '.....ksskksskks.',
  'kkkkkkssssssskss',
  'ksssssssssssssks',
  '.kssskssskssskss',
  '..kk.kkk.kkk.kk.',
  '..k...k...k.....',
  '..kk.kk..kk.....',
];
/* 公交站牌 */
const PROP_BUSSTOP = [
  '.....kkkkk......',
  '....kyyyyyk.....',
  '...kywEEwyk.....',
  '...kyEEEEyk.....',
  '...kywEEwyk.....',
  '....kyyyyyk.....',
  '.....kkkkk......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.....kkkkkk.....',
];
/* 散落报纸（decal） */
const PROP_NEWS = [
  '................',
  '................',
  '................',
  '................',
  '...wwwww........',
  '..wWkWkWww.wwwww',
  '..wWkWkWkwwwWkWk',
  '..wwwwwwwwwWkWkW',
  '..wWkWkWkwwwwwww',
  '...wwwwwwwwwWkWk',
  '..........wwwwww',
];
/* 路灯（两帧：坏灯闪烁） */
const PROP_LAMP_0 = [
  '.......kk.......',
  '......kqqk......',
  '.....kqllqk.....',
  '.....kqlqk......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];
const PROP_LAMP_1 = [
  '.......kk.......',
  '......kqqk......',
  '.....kq..qk.....',
  '.....kq.qk......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];
/* 破旗（两帧飘动） */
const PROP_FLAG_0 = [
  '.kk.............',
  '.kNk............',
  '.kNk.kkkkkkkk...',
  '.kNkkEEEEEEEEEk.',
  '.kNkkEwEEwEEEk..',
  '.kNkkEEEEEEk....',
  '.kNkkEwEEwEEk...',
  '.kNk.kEEEEEk....',
  '.kNk..kkkkkk....',
  '.kNk............',
  '.kNk............',
  '.kNk............',
  '.kNk............',
  'kkkk............',
];
const PROP_FLAG_1 = [
  '.kk.............',
  '.kNk............',
  '.kNk..kkkkkkk...',
  '.kNk.kEEEEEEEEk.',
  '.kNkkEEwEEwEEEk.',
  '.kNkkkEEEEEEk...',
  '.kNkkEwEEwEEk...',
  '.kNk.kEEEEEk....',
  '.kNk..kkkkkk....',
  '.kNk............',
  '.kNk............',
  '.kNk............',
  '.kNk............',
  'kkkk............',
];
/* 风滚草（两帧滚动） */
const PROP_TUMBLE_0 = [
  '................',
  '................',
  '....kk..kk......',
  '...kNNkkNNk.....',
  '..kNnNNnNNnk....',
  '..kNNnNNnNNk....',
  '.kNnNNnNNnNNk...',
  '.kNNnNNnNNnNk...',
  '.kNnNNnNNnNNk...',
  '..kNNnNNnNNk....',
  '..kNnNNnNNnk....',
  '...kNNkkNNk.....',
  '....kk..kk......',
];
const PROP_TUMBLE_1 = [
  '................',
  '................',
  '...kk....kk.....',
  '..kNNk..kNNk....',
  '.kNnNNkkNNnNk...',
  '.kNNnNNNNnNNk...',
  '..kNnNNnNNNk....',
  '.kNNnNNnNNnNk...',
  '.kNnNNnNNnNNk...',
  '..kNNnNNnNNk....',
  '...kNNnNNNk.....',
  '....kNNNNk......',
  '.....kkkk.......',
];
/* 乌鸦（两帧飞行剪影） */
const PROP_CROW_0 = [
  '................',
  '................',
  '................',
  'kk...........kk.',
  '.kkk.......kkk..',
  '..kkkk...kkkk...',
  '...kkkkkkkkk....',
  '....kkkkkkk.....',
  '.....kkkkk......',
  '......kEk.......',
  '.....kEEk.......',
  '......kk........',
];
const PROP_CROW_1 = [
  '................',
  '................',
  '.....kkkkk......',
  '...kkkkkkkkk....',
  '..kkkk...kkkk...',
  '.kkk.......kkk..',
  'kk...........kk.',
  '......kkk.......',
  '.....kEkk.......',
  '......kEk.......',
  '.....kEEk.......',
  '......kk........',
];

/* ============================================================
 * 道具扩展包 B（设施 / 海岸 / 隧道 / 卖场 —— SCP 基金会细节）
 * ============================================================ */

/* 服务器机柜（两帧：LED 闪烁） */
const PROP_SERVER_0 = [
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqkkkkkkkkkkkkqk',
  'kqkccckckckcckqk',
  'kqkkkkkkkkkkkkqk',
  'kqksssssssssskqk',
  'kqkssksskssksskq',
  'kqkkkkkkkkkkkkqk',
  'kqkcckckckcccckq',
  'kqkkkkkkkkkkkkqk',
  'kqksssssssssskqk',
  'kqkssksskssksskq',
  'kqkkkkkkkkkkkkqk',
  'kqkckckcccckckqk',
  'kqkkkkkkkkkkkkqk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
];
const PROP_SERVER_1 = [
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqkkkkkkkkkkkkqk',
  'kqkcckckckccckqk',
  'kqkkkkkkkkkkkkqk',
  'kqksssssssssskqk',
  'kqkssksskssksskq',
  'kqkkkkkkkkkkkkqk',
  'kqkcckckckcckcqk',
  'kqkkkkkkkkkkkkqk',
  'kqksssssssssskqk',
  'kqkssksskssksskq',
  'kqkkkkkkkkkkkkqk',
  'kqkckckckcccckqk',
  'kqkkkkkkkkkkkkqk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
];
/* 计算机终端（两帧：光标闪烁） */
const PROP_TERM_0 = [
  '...kkkkkkkkkk...',
  '..kqqqqqqqqqqk..',
  '..kqkkkkkkkkqk..',
  '..kqkcccccccqk..',
  '..kqkcCCCCCcqk..',
  '..kqkcCkkkCcqk..',
  '..kqkcCcCCccqk..',
  '..kqkccccccCqk..',
  '..kqkCCcccccqk..',
  '..kqkkkkkkkkqk..',
  '..kqqqqqqqqqqk..',
  '...kkkkkkkkkk...',
  '.....kqqqqk.....',
  '.....kqqqqk.....',
  '....kqqqqqqk....',
  '...kkkkkkkkkk...',
];
const PROP_TERM_1 = [
  '...kkkkkkkkkk...',
  '..kqqqqqqqqqqk..',
  '..kqkkkkkkkkqk..',
  '..kqkcccccccqk..',
  '..kqkcCCCCCcqk..',
  '..kqkcCkkkCcqk..',
  '..kqkcCcCCccqk..',
  '..kqkccccccCqk..',
  '..kqkCCccccwcqk.',
  '..kqkkkkkkkkqk..',
  '..kqqqqqqqqqqk..',
  '...kkkkkkkkkk...',
  '.....kqqqqk.....',
  '.....kqqqqk.....',
  '....kqqqqqqk....',
  '...kkkkkkkkkk...',
];
/* 监控摄像头（两帧：转头） */
const PROP_CAM_0 = [
  '................',
  '....kkkkk.......',
  '...kqqqqqk......',
  '..kqqkkqqqk.....',
  '..kqqkcqkqk.....',
  '..kqqkkqqqkkkkk.',
  '...kqkcqkqqqqqk.',
  '...kqqkkqqqkqk..',
  '....kqqqqqqkkk..',
  '.....kkkkk......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];
const PROP_CAM_1 = [
  '................',
  '......kkkkk.....',
  '.....kqqqqqk....',
  '.....kqqkkqqk...',
  '.....kqqkcqkk...',
  'kkkkkkqkkqqqk...',
  'kqqqqqqkcqkqk...',
  '..kqkqkkqqqk....',
  '..kkkqqqqqqk....',
  '.....kkkkk......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];
/* 灭火器箱 */
const PROP_EXTING = [
  '...kkkkkkkkk....',
  '..kwwwwwwwwwk...',
  '..kwwEEEEEwwk...',
  '..kwEkwwwkEwk...',
  '..kwEkwEwkEwk...',
  '..kwEkwEwkEwk...',
  '..kwEkkkwkEwk...',
  '..kwEwwwwkEwk...',
  '..kwEEEEEEEwk...',
  '..kwwwwwwwwwk...',
  '..kwkkkkkkkwk...',
  '..kwwwwwwwwwk...',
  '..kwwwwwwwwwk...',
  '...kkkkkkkkk....',
];
/* 墙面警示海报 */
const PROP_POSTER = [
  '..kkkkkkkkkk....',
  '..kwwwwwwwwk....',
  '..kwkkkkkwk.....',
  '..kwkEEEkwkk....',
  '..kwkEEEkwkwk...',
  '..kwkkkkkwkwk...',
  '..kwwwwwwwwkwk..',
  '..kwwEEwwwwkwk..',
  '..kwwEEwwwwkk...',
  '..kwwwwwwwwk....',
  '..kwkkwkkwwk....',
  '..kwwwwwwwwk....',
  '..kkkkkkkkkk....',
];
/* 横向管线束 */
const PROP_PIPEH = [
  '................',
  '................',
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqkqkqkqkqkqkqqk',
  'kkkkkkkkkkkkkkkk',
  'kSSSSSSSSSSSSSSk',
  'kSkSkSkSkSkSkSSk',
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqqkqqkqqkqqkqqk',
  'kkkkkkkkkkkkkkkk',
];
/* 阀门轮 */
const PROP_VALVE = [
  '................',
  '....kkkkkkk.....',
  '...kqkSSSqk.....',
  '...kkkSSkkk.....',
  'kkkkkSSSkkkkkk..',
  'kSSSSkSkSSSSSk..',
  'kkkkkkSkSSkkk...',
  '.....kSSSkk.....',
  '.....kSkSkk.....',
  'kkkkkkSkSSkkkk..',
  'kSSSSkSSSSSSSk..',
  'kkkkkSSSkkkkkk..',
  '...kkkSkkkk.....',
  '...kqkSSkqk.....',
  '....kkkkkkk.....',
];
/* 故障灯（两帧：电火花） */
const PROP_SPARK_0 = [
  '................',
  '.....kkkkk......',
  '.....klllk......',
  '.....klllk......',
  '....klllllk.....',
  '.....klllk......',
  '.....klllk......',
  '.....kkkkk......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kkkkk......',
];
const PROP_SPARK_1 = [
  '..x.............',
  '...x.xkkkkx.....',
  '..x..klllk......',
  '.....klllk..x...',
  '....klllllk.....',
  '.....klllk......',
  '.....klllk.x....',
  '.....kkkkk......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kkkkk......',
];
/* 浮标（海岸） */
const PROP_BUOY = [
  '................',
  '................',
  '......kkk.......',
  '.....kEEEk......',
  '....kEEEEEk.....',
  '....kWkEkWk.....',
  '....kEEEEEk.....',
  '...kEWWWWWEk....',
  '...kEWWWWWEk....',
  '....kEEEEEk.....',
  '.....kEEEk......',
  '....~kEEk~......',
];
/* 应急电话亭（隧道） */
const PROP_PAYPHONE = [
  '....kkkkkkkk....',
  '...kyyyyyyyyk...',
  '...kywwwwwwyk...',
  '...kywkkkkwyk...',
  '...kywkcwckwyk..',
  '...kywkcwckwyk..',
  '...kywkkkkwyk...',
  '...kywcwwcwyk...',
  '...kywkcwkwk....',
  '...kywkkkkwyk...',
  '...kywcccwwyk...',
  '...kywwwwwwyk...',
  '...kyyyyyyyyk...',
  '...kkkkkkkkkk...',
];
/* 卖场货架 */
const PROP_SHELF = [
  'kkkkkkkkkkkkkkkk',
  'kqnnnnnnnnnnnnqk',
  'kqkkkkkkkkkkkkqk',
  'kqnEEkwwkEEknkqk',
  'kqnnnnnnnnnnnnqk',
  'kqkkkkkkkkkkkkqk',
  'kqnwwkEEkwwknnqk',
  'kqnnnnnnnnnnnnqk',
  'kqkkkkkkkkkkkkqk',
  'kqnEEkNNkEEknkqk',
  'kqnnnnnnnnnnnnqk',
  'kqkkkkkkkkkkkkqk',
  'kqnNNkwwkNNknkqk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
];
/* 冷柜（发光） */
const PROP_FREEZER = [
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqkkkkkkkkkkkkqk',
  'kqkAAAAAAAAAAqk.',
  'kqkAkkkkkkkkAqk.',
  'kqkAkwwwwwwkAqk.',
  'kqkAkwwwwwwkAqk.',
  'kqkAkwwwwwwkAqk.',
  'kqkAkwwwwwwkAqk.',
  'kqkAkkkkkkkkAqk.',
  'kqkAAAAAAAAAAqk.',
  'kqkkkkkkkkkkkkqk',
  'kqkAAkAAkAAkAAqk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
];
/* 收银台 */
const PROP_CHECKOUT = [
  '................',
  '................',
  'kkkkkkkkkkkkkkkk',
  'kSSSSSSSSSSSSSSk',
  'kSSkkSSSSkkSSSSk',
  'kSSkkSSSSkkSSSSk',
  'kSSSSSSSSSSSSSSk',
  'kSSSSSSSSSSSSSSk',
  'kkkkkkkkkkkkkkkk',
  'kqqqqqqqqqqqqqqk',
  'kqqkkqqqqqkkqqqk',
  'kqqkkqqqqqkkqqqk',
  'kqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkk',
];
/* 广播喇叭 */
const PROP_PA = [
  '................',
  '....kkk.........',
  '...ksssk..kkkk..',
  '..kssssskkssssk.',
  '..ksSSssksssSk..',
  '..ksSSssksssSk..',
  '..kssssskkssssk.',
  '...ksssk..kkkk..',
  '....kkk.........',
  '.....kqk........',
  '.....kqk........',
  '....kkkkk.......',
];

/* ---- 扩展包 C：环境动画加量 ---- */

/* 燃烧油桶（两帧火焰，篝火强化版） */
const PROP_FBARREL_0 = [
  '.....F...F......',
  '....FlF..F..F...',
  '....FFlFF.F.F...',
  '...FllFFlFFlF...',
  '...FlFFllFFlF...',
  '....FFlFFF.F....',
  '....klllkk......',
  '...kMMMMMMk.....',
  '..kMmMMMMmMk....',
  '..kMMMMMMMMk....',
  '..kMmMllMmMk....',
  '..kMMMllMMMk....',
  '..kmMMMMMMmk....',
  '...kkkkkkkk.....',
];
const PROP_FBARREL_1 = [
  '.......F...F....',
  '..F...FlF..F....',
  '..lF..FFlFF.....',
  '...FFllFFlFF....',
  '...FlFFFllFF....',
  '....FFlFFF......',
  '....klllkk......',
  '...kMMMMMMk.....',
  '..kMmMMMMmMk....',
  '..kMMMMMMMMk....',
  '..kMmMllMmMk....',
  '..kMMMllMMMk....',
  '..kmMMMMMMmk....',
  '...kkkkkkkk.....',
];

/* 蒸汽喷口（两帧：地格栅 + 蒸汽丝） */
const PROP_STEAM_0 = [
  '..ww.....ww.....',
  '..wWw...wWw.....',
  '...ww....ww.....',
  '....w......w....',
  '................',
  '................',
  '................',
  '.kkkkkkkkkkkkk..',
  'kGgGGgGGgGGgGGk.',
  '.kkkkkkkkkkkkk..',
];
const PROP_STEAM_1 = [
  '.....ww.....ww..',
  '....wWw....wWw..',
  '.....ww.....ww..',
  '......w......w..',
  '................',
  '................',
  '................',
  '.kkkkkkkkkkkkk..',
  'kGgGGgGGgGGgGGk.',
  '.kkkkkkkkkkkkk..',
];

/* 红绿灯（两帧：黄灯闪烁——末世约定俗成的警示闪烁） */
const PROP_TLIGHT_0 = [
  '.....kkkkkk.....',
  '.....kgEEgk.....',
  '.....kkkkkk.....',
  '.....kgllgk.....',
  '.....kkkkkk.....',
  '.....kgzgzk.....',
  '.....kkkkkk.....',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];
const PROP_TLIGHT_1 = [
  '.....kkkkkk.....',
  '.....kgEEgk.....',
  '.....kkkkkk.....',
  '.....kggggk.....',
  '.....kkkkkk.....',
  '.....kgzgzk.....',
  '.....kkkkkk.....',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '......kqk.......',
  '.....kqqqk......',
  '....kkkkkkk.....',
];

/* 霓虹招牌（两帧：通电亮管 / 老化断路闪烁） */
const PROP_NEON_0 = [
  '..kkkkkkkkkkkk..',
  '.kqqqqqqqqqqqqk.',
  '.kqq....x....qk.',
  '.kqq...xpx...qk.',
  '.kqq..xpxpx..qk.',
  '.kqq.xpxpxpx.qk.',
  '.kqq....p....qk.',
  '.kqqqqqqqqqqqqk.',
  '.kkkkkkkkkkkkkk.',
  '..kqqqk..kqqqk..',
  '...kkk....kkk...',
];
const PROP_NEON_1 = [
  '..kkkkkkkkkkkk..',
  '.kqqqqqqqqqqqqk.',
  '.kqq....q....qk.',
  '.kqq...qpq...qk.',
  '.kqq..qpqpq..qk.',
  '.kqq.qpqpqpq.qk.',
  '.kqq....p....qk.',
  '.kqqqqqqqqqqqqk.',
  '.kkkkkkkkkkkkkk.',
  '..kqqqk..kqqqk..',
  '...kkk....kkk...',
];

/* 电视机（雪花由运行时动态绘制） */
const PROP_TV = [
  '..kkkkkkkkkkkk..',
  '.kGGGGGGGGGGGGk.',
  '.kGkkkkkkkkkkGk.',
  '.kGkvvvvvvvvkGk.',
  '.kGkvvvvvvvvkGk.',
  '.kGkvvvvvvvvkGk.',
  '.kGkkkkkkkkkkGk.',
  '.kGGGGGGGGGGGGk.',
  '.kGGGGkkkkGGGGk.',
  '.kGGGGkGGkGGGGk.',
  '.kkkkkkkkkkkkkk.',
  '...kqk....kqk...',
  '...kk......kk...',
];

/* 异常残光（两帧：普纽玛域渗出物的微弱脉动） */
const PROP_ANOM_0 = [
  '................',
  '......m.m.......',
  '...m..c..m......',
  '....mcXcm.......',
  '..m.cXXc..m.....',
  '....mcXcm..m....',
  '...m..c..m......',
  '......m.m.......',
  '................',
];
const PROP_ANOM_1 = [
  '................',
  '...m........m...',
  '......m.c.......',
  '...m.mcXcm......',
  '....ccXXcc.m....',
  '..m.mcXcm.......',
  '......m.c.......',
  '...m........m...',
  '................',
];

/* 闷烧残骸（两帧：余烬明灭 + 持续冒烟源） */
const PROP_SMOLDER_0 = [
  '................',
  '....f......f....',
  '...kfk..f.kfk...',
  '..ksfkfkfkfsk...',
  '.ksfsSfsSfsfsk..',
  '.kfsSlfflSfsfk..',
  'kkfsffSfffsfkk..',
  '..kkkkkkkkkk....',
];
const PROP_SMOLDER_1 = [
  '................',
  '......f...f.....',
  '...kfk..f..kfk..',
  '..ksfkfkfkfsk...',
  '.ksfsSfsSfsfsk..',
  '.kfsSffSffSfsk..',
  'kkfslffSfflfkk..',
  '..kkkkkkkkkk....',
];

/* 老鼠（两帧窜行，城市环境生物） */
const PROP_RAT_0 = [
  '............',
  '......kk..k.',
  '...kkkNNkkE.',
  '..kNNNnnnkk.',
  '.kqk..kk....',
];
const PROP_RAT_1 = [
  '............',
  '......kk....',
  '...kkkNNkkE.',
  '..kNNNnnnkk.',
  '.....kqk.k..',
];

/* ============================================================
 * 注册表
 * ============================================================ */

export const SPR: Record<string, HTMLCanvasElement> = {};

export function initSprites() {
  if (SPR._inited) return;
  SPR._inited = true as any;

  const add = (key: string, rows: string[], scale = 2, remap?: Record<string, string>) => {
    SPR[key] = makeSprite(rows, scale, remap);
  };

  // Wilson（护具形态）：side 原生朝右 → right=side，left=翻转
  add('wilson_down_0', WILSON_DOWN_0);
  add('wilson_down_1', WILSON_DOWN_1);
  add('wilson_up_0', WILSON_UP_0);
  add('wilson_up_1', WILSON_UP_1);
  add('wilson_side_0', WILSON_SIDE_0);
  add('wilson_side_1', WILSON_SIDE_1);
  SPR.wilson_right_0 = SPR.wilson_side_0;
  SPR.wilson_right_1 = SPR.wilson_side_1;
  SPR.wilson_left_0 = flipH(SPR.wilson_side_0);
  SPR.wilson_left_1 = flipH(SPR.wilson_side_1);

  // Wilson（平民形态）
  add('wilsonciv_down_0', WILSONCIV_DOWN_0);
  add('wilsonciv_down_1', WILSONCIV_DOWN_1);
  add('wilsonciv_up_0', WILSONCIV_UP_0);
  add('wilsonciv_up_1', WILSONCIV_UP_1);
  add('wilsonciv_side_0', WILSONCIV_SIDE_0);
  add('wilsonciv_side_1', WILSONCIV_SIDE_1);
  SPR.wilsonciv_right_0 = SPR.wilsonciv_side_0;
  SPR.wilsonciv_right_1 = SPR.wilsonciv_side_1;
  SPR.wilsonciv_left_0 = flipH(SPR.wilsonciv_side_0);
  SPR.wilsonciv_left_1 = flipH(SPR.wilsonciv_side_1);

  // MTF：side 原生朝右
  add('mtf_down_0', MTF_DOWN_0);
  add('mtf_down_1', MTF_DOWN_1);
  add('mtf_side_0', MTF_SIDE_0);
  add('mtf_side_1', MTF_SIDE_1);
  SPR.mtf_right_0 = SPR.mtf_side_0;
  SPR.mtf_right_1 = SPR.mtf_side_1;
  SPR.mtf_left_0 = flipH(SPR.mtf_side_0);
  SPR.mtf_left_1 = flipH(SPR.mtf_side_1);

  // 精英 MTF：红色面罩
  add('elite_down_0', MTF_DOWN_0, 2, { e: 'E' });
  add('elite_down_1', MTF_DOWN_1, 2, { e: 'E' });
  add('elite_side_0', MTF_SIDE_0, 2, { e: 'E' });
  add('elite_side_1', MTF_SIDE_1, 2, { e: 'E' });
  SPR.elite_right_0 = SPR.elite_side_0;
  SPR.elite_right_1 = SPR.elite_side_1;
  SPR.elite_left_0 = flipH(SPR.elite_side_0);
  SPR.elite_left_1 = flipH(SPR.elite_side_1);

  // 闪烁者 / 被拉伸的人 / SCP-682
  add('flickerer', FLICKERER);
  add('flickerer_blade', FLICKERER_BLADE);
  add('slender', SLENDER);
  add('scp682_0', SCP682_0);
  add('scp682_1', SCP682_1);

  // NPC
  add('npc_gale', NPC_GALE);
  add('npc_sara', NPC_SARA);
  add('npc_girl', NPC_GIRL);
  add('npc_tech', NPC_TECH);
  add('npc_cook', NPC_COOK);
  add('maria_0', MARIA_0);
  add('maria_1', MARIA_1);
  add('npc_doctor', NPC_DOCTOR);
  add('npc_gocs', NPC_GOCS);
  add('npc_refugee', NPC_REFUGEE);
  add('npc_commander', NPC_COMMANDER);

  // 战斗立绘 v2（battle_art.ts · 3x）
  add('b_flickerer', FLICKERER_B2, 3);
  add('b_mtf', MTF_B2, 3);
  add('b_elite', ELITE_B2, 3);
  add('b_blob', BLOB_B2, 3);
  add('b_echo', ECHO_B2, 3);
  add('b_sigma', SIGMA_B2, 3);
  add('b_slender', SLENDER_B2, 3);
  add('b_shadow', SHADOW_B2, 3);
  add('b_682', B682_A, 3);
  add('b_682b', B682_B, 3);       // 682 咆哮帧（死亡翻滚时换装）
  // 基金会释放的收容物
  add('b_096', B096_A, 3);
  add('b_096r', B096_R, 3);       // 096 暴怒帧（捂脸尖叫时换装）
  add('b_bear', BEAR_B2, 3);
  add('b_flesh', FLESH_B2, 3);
  add('b_egg', EGGMAN_B2, 3);
  add('b_oldman', OLDMAN_B2, 3);

  // 灵魂
  add('heart', HEART, 2);
  add('heart_dash', HEART_DASH, 2);

  // 道具
  add('p_save_0', PROP_SAVE_TERM_0);
  add('p_save_1', PROP_SAVE_TERM_1);
  SPR.p_save = SPR.p_save_0;          // 兼容旧引用（渲染门解析为双帧动画）
  add('p_charger', PROP_CHARGER);
  add('p_crate', PROP_CRATE);
  add('p_barrel', PROP_BARREL);
  add('p_locker', PROP_LOCKER);
  add('p_radio', PROP_RADIO);
  add('p_tent', PROP_TENT);
  add('p_case', PROP_BRIEFCASE);
  add('p_blood', PROP_BLOOD);
  add('p_rubble', PROP_RUBBLE);
  add('p_tree', PROP_TREE);
  add('p_tree_1', PROP_TREE_1);
  add('p_deadtree', PROP_DEADTREE);
  add('p_deadtree_1', PROP_DEADTREE_1);
  add('p_fence', PROP_FENCE);
  add('p_console', PROP_CONSOLE);
  add('p_sw_off', PROP_SWITCH_OFF);
  add('p_sw_on', PROP_SWITCH_ON);
  add('p_reader', PROP_KEYREADER);
  add('p_vent', PROP_VENT);
  add('p_door', PROP_DOOR);
  add('p_jewel', PROP_JEWELRY);
  add('p_bed', PROP_BED);
  add('p_pit', PROP_PIT);
  add('p_table', PROP_TABLE);
  add('p_fire_0', PROP_FIRE_0);
  add('p_fire_1', PROP_FIRE_1);
  add('p_tentmed', PROP_TENTMED);
  add('p_stretcher', PROP_STRETCHER);
  add('p_car', PROP_CAR);
  add('p_bar', PROP_BAR);
  add('p_vending', PROP_VENDING);
  add('p_pipe', PROP_PIPE);
  add('p_stand', PROP_STAND);
  // ---- 扩展包 A：荒野 / 公路 / 城镇 ----
  add('p_cactus', PROP_CACTUS);
  add('p_skull', PROP_SKULL);
  add('p_rockS', PROP_ROCKS);
  add('p_sign', PROP_SIGN);
  add('p_billboard', PROP_BILLBOARD);
  add('p_pole', PROP_POLE);
  add('p_bones', PROP_BONES);
  add('p_cone', PROP_CONE);
  add('p_barrier', PROP_BARRIER);
  add('p_mile', PROP_MILE);
  add('p_wires', PROP_WIRES);
  add('p_bench', PROP_BENCH);
  add('p_mailbox', PROP_MAILBOX);
  add('p_trash', PROP_TRASH);
  add('p_cart', PROP_CART);
  add('p_busstop', PROP_BUSSTOP);
  add('p_news', PROP_NEWS);
  add('p_lamp_0', PROP_LAMP_0);
  add('p_lamp_1', PROP_LAMP_1);
  add('p_flag_0', PROP_FLAG_0);
  add('p_flag_1', PROP_FLAG_1);
  add('p_tumble_0', PROP_TUMBLE_0);
  add('p_tumble_1', PROP_TUMBLE_1);
  add('p_crow_0', PROP_CROW_0);
  add('p_crow_1', PROP_CROW_1);
  // ---- 扩展包 B：设施 / 海岸 / 隧道 / 卖场 ----
  add('p_server_0', PROP_SERVER_0);
  add('p_server_1', PROP_SERVER_1);
  add('p_terminal_0', PROP_TERM_0);
  add('p_terminal_1', PROP_TERM_1);
  add('p_camera_0', PROP_CAM_0);
  add('p_camera_1', PROP_CAM_1);
  add('p_exting', PROP_EXTING);
  add('p_poster', PROP_POSTER);
  add('p_pipeH', PROP_PIPEH);
  add('p_valve', PROP_VALVE);
  add('p_spark_0', PROP_SPARK_0);
  add('p_spark_1', PROP_SPARK_1);
  add('p_buoy', PROP_BUOY);
  add('p_payphone', PROP_PAYPHONE);
  add('p_shelf', PROP_SHELF);
  add('p_freezer', PROP_FREEZER);
  add('p_checkout', PROP_CHECKOUT);
  add('p_pa', PROP_PA);
  // ---- 扩展包 C：环境动画加量 ----
  add('p_fbarrel_0', PROP_FBARREL_0);
  add('p_fbarrel_1', PROP_FBARREL_1);
  add('p_steam_0', PROP_STEAM_0);
  add('p_steam_1', PROP_STEAM_1);
  add('p_tlight_0', PROP_TLIGHT_0);
  add('p_tlight_1', PROP_TLIGHT_1);
  add('p_neon_0', PROP_NEON_0);
  add('p_neon_1', PROP_NEON_1);
  add('p_tv', PROP_TV);
  add('p_anom_0', PROP_ANOM_0);
  add('p_anom_1', PROP_ANOM_1);
  add('p_smolder_0', PROP_SMOLDER_0);
  add('p_smolder_1', PROP_SMOLDER_1);
  add('p_rat_0', PROP_RAT_0);
  add('p_rat_1', PROP_RAT_1);
  // ---- 室内装饰包（房屋丰富化） ----
  add('p_bookshelf', PROP_BOOKSHELF);
  add('p_rug', PROP_RUG);
  add('p_plant', PROP_PLANT);
  add('p_paint', PROP_PAINT);
  add('p_wardrobe', PROP_WARDROBE);
  add('p_stove', PROP_STOVE);
  add('p_sink', PROP_SINK);
  add('p_floorlamp', PROP_FLOORLAMP);
  add('p_window', PROP_WINDOW);
  add('p_mattress', PROP_MATTRESS);
  add('p_cabinet', PROP_CABINET);
  add('p_board', PROP_BOARD);
  add('p_boxed', PROP_BOXED);
  add('p_clock', PROP_CLOCK);
  add('p_heater', PROP_HEATER);
  add('p_desk', PROP_DESK);
  add('p_chair', PROP_CHAIR);
  add('p_rackind', PROP_RACKIND);
}

/** 绘制精灵（锚点：底部中心；flip=水平翻转） */
export function drawSprite(
  g: CanvasRenderingContext2D, key: string, x: number, y: number, alpha = 1, flip = false,
) {
  const s = SPR[key];
  if (!s) return;
  if (alpha < 1) g.globalAlpha = alpha;
  if (flip) {
    g.save();
    g.translate(Math.round(x), 0);
    g.scale(-1, 1);
    g.drawImage(s, Math.round(s.width / 2), Math.round(y - s.height));
    g.restore();
  } else {
    g.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height));
  }
  g.globalAlpha = 1;
}
