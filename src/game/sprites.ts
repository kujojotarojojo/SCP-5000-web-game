/* ============================================================
 * SCP-5000：绝对排斥 —— 像素美术库
 * 全部精灵以字符画定义，运行时烘焙为离屏 Canvas（无外部素材）
 * ============================================================ */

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
  E: '#c8433c',   // 红色（精英/伤害）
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
 * 角色精灵
 * ============================================================ */

const WILSON_DOWN_0 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyvvvvvvvk...',
  '...kyvcccvvyk...',
  '...kyvvvvvvyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kyddyyyyyyddky.',
  '.kydyyyyyyyydyk.',
  '.ksyyyyyyyyyysk.',
  '.ksyyywwwyyyysk.',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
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
  '...kyvvvvvvvk...',
  '...kyvcccvvyk...',
  '...kyvvvvvvyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kyddyyyyyyddky.',
  '.kydyyyyyyyydyk.',
  '.ksyyyyyyyyyysk.',
  '.ksyyywwwyyyysk.',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '...kddkkkddk....',
  '..kddk..kddk....',
  '..kddk..kddk....',
  '.kdddk..kdddk...',
  '.kkkk....kkkk...',
];
const WILSON_UP_0 = [
  '......kkkk......',
  '....kkyyyykk....',
  '...kyyyyyyyyk...',
  '...kyyyyyyyyk...',
  '...kyydyydyyk...',
  '...kyyyyyyyyk...',
  '....kyyyyyyk....',
  '..kkyyyyyyyykk..',
  '.kyddddddddddky.',
  '.kyddYYYYYYddyk.',
  '.ksyyyyyyyyyysk.',
  '.ksyydyyyydyysk.',
  '..ksyyyyyyyysk..',
  '...kyyyyyyyyk...',
  '....kddkkddk....',
  '....kddkkddk....',
  '....kddkkddk....',
  '...kdddkkdddk...',
  '...kkkk..kkkk...',
];
const WILSON_UP_1 = WILSON_UP_0.map((r) => r); // 简化：背面走路共用
const WILSON_SIDE_0 = [
  '.....kkkkk......',
  '...kkyyyyyk.....',
  '..kyyyyyyyk.....',
  '..kyyyyvvvk.....',
  '..kyyyvccvk.....',
  '..kyyyyvvvk.....',
  '...kyyyyyyk.....',
  '..kkyyyyyykk....',
  '.kyddyyyyddk....',
  '.kydyyyyydyk....',
  '.ksyyyyyyysk....',
  '.ksyywwwyysk....',
  '..ksyyyyyysk....',
  '...kyyyyyyk.....',
  '....kdykdyk.....',
  '....kdykdyk.....',
  '....kdykdyk.....',
  '...kddykddyk....',
  '...kkkk.kkkk....',
];
const WILSON_SIDE_1 = [
  '.....kkkkk......',
  '...kkyyyyyk.....',
  '..kyyyyyyyk.....',
  '..kyyyyvvvk.....',
  '..kyyyvccvk.....',
  '..kyyyyvvvk.....',
  '...kyyyyyyk.....',
  '..kkyyyyyykk....',
  '.kyddyyyyddk....',
  '.kydyyyyydyk....',
  '.ksyyyyyyysk....',
  '.ksyywwwyysk....',
  '..ksyyyyyysk....',
  '...kyyyyyyk.....',
  '...kdy.kdyk.....',
  '..kdyk..kdyk....',
  '..kdyk..kdyk....',
  '.kdddk..kdddk...',
  '..kkk....kkk....',
];

const MTF_DOWN_0 = [
  '......kkkk......',
  '....kkggggkk....',
  '...kgggggggGk...',
  '...kgeeeeeeGk...',
  '...kgekkkeeGk...',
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
  '...kgggkkgggk...',
  '...kkkk..kkkk...',
];
const MTF_DOWN_1 = MTF_DOWN_0.slice(0, 14).concat([
  '...kggkkgggk....',
  '..kggk..kggk....',
  '..kggk..kggk....',
  '.kgggk..kgggk...',
  '.kkkk....kkkk...',
]);
const MTF_SIDE_0 = [
  '.....kkkkk......',
  '...kkggggGk.....',
  '..kggggggGk.....',
  '..kggeeegGk.....',
  '..kggekegGk.....',
  '..kggeeegGk.....',
  '...kggggGk......',
  '..kkgggggGkk....',
  '.kGkggggggGk....',
  '.kggggkkgggk....',
  '.kgggkkkkggk....',
  '.kggggkkgggk....',
  '..kgggggggk.....',
  '...kgggggGk.....',
  '....kgkggk......',
  '....kgkggk......',
  '....kgkggk......',
  '...kggkgggk.....',
  '...kkkkkkkk.....',
];
const MTF_SIDE_1 = MTF_SIDE_0.slice(0, 14).concat([
  '...kgk.kggk.....',
  '..kggk..kgk.....',
  '..kggk..kgk.....',
  '.kgggk..kgggk...',
  '..kkk....kkk....',
]);

const FLICKERER = [
  '....kkkkk.....',
  '...kssssssk...',
  '..kssssssssk..',
  '..ksffssffsk..',
  '..ksffssffsk..',
  '..kssssssssk..',
  '..kssfkkfssk..',
  '...kssssssk...',
  '..kssssssssk..',
  '.kssksssskssk.',
  '.kssksssskssk.',
  '.kfkksssskksk.',
  '..kkkssssskkk.',
  '....kssssk....',
  '....kskksk....',
  '....kskksk....',
  '....kskksk....',
  '...ksskkssk...',
  '...kkk..kkk...',
];

const SLENDER = [
  '....kwwwwk....',
  '...kwwwwwwk...',
  '..kwwwwwwwwk..',
  '..kwwwwwwwwk..',
  '..kwwwwwwwwk..',
  '..kwwwwwwwwk..',
  '...kwwwwwwk...',
  '....kkkkkk....',
  '...kkqqqqkk...',
  '..kqqqqqqqqk..',
  '.kqqqqqqqqqqk.',
  '.kqqkqqqqkqqk.',
  '.kqqkqqqqkqqk.',
  '.kqqkqqqqkqqk.',
  '.kqwkqqqqkwqk.',
  '.kqwkqqqqkwqk.',
  '..kkkqqqqkkk..',
  '...kqqqqqqk...',
  '...kqqqqqqk...',
  '...kqqqqqqk...',
  '...kqqqqqqk...',
  '...kqqkkqqk...',
  '...kqqkkqqk...',
  '...kqqkkqqk...',
  '...kqqkkqqk...',
  '...kqqkkqqk...',
  '...kqqkkqqk...',
  '..kqqqkqqqk...',
  '..kkkk.kkkk...',
];

const NPC_GALE = [
  '.....kkkk......',
  '....koooook....',
  '...koooooooOk..',
  '...kohhhhhoOk..',
  '...kohhhhhoO...',
  '...kohhhhhO....',
  '....khhhhk.....',
  '...kkooooOkk...',
  '..kOooooooOOk..',
  '.kOokooooookOk.',
  '.kookoNNkookOk.',
  '.kooookkkoooOk.',
  '..koooooooOOk..',
  '...kooooooOk...',
  '....kNNkNNk....',
  '....kNNkNNk....',
  '....kNNkNNk....',
  '...kNNNkNNNk...',
  '...kkkk.kkkk...',
];

const NPC_SARA = [
  '.....kkkk......',
  '....krrrrk.....',
  '...krrrrrrk....',
  '...krhhhhhk....',
  '...krhhhhhk....',
  '....khhhhk.....',
  '.....khhk......',
  '...kkWWWWkk....',
  '..kWWWWWWWWk...',
  '.kWkWWWWWWkWk..',
  '.kWkWWccWWWkWk.',
  '.kWkWWWWWWkWk..',
  '..kWWWWWWWWk...',
  '...kWWWWWWk....',
  '....kWWWWk.....',
  '....kNkkNk.....',
  '....kNkkNk.....',
  '...kNNkkNNk....',
  '...kkk..kkk....',
];

const NPC_BRIGHT = [
  '.....kkkk......',
  '....kllllk.....',
  '...klllllik....',
  '...klhhhhhk....',
  '...klhhhhhk....',
  '....khhhhk.....',
  '.....khhk......',
  '...kkppppkk....',
  '..kppppppppk...',
  '.kppkpppppkpk..',
  '.kppkpcccpkpk..',
  '.kppkpppppkpk..',
  '..kppppppppk...',
  '...kppppppk....',
  '....kqqqqk.....',
  '....kqqkqqk....',
  '....kqqkqqk....',
  '...kqqqkqqqk...',
  '...kkkk.kkkk...',
];

/* ============================================================
 * 战斗立绘（绘制时放大 3 倍）
 * ============================================================ */

const FLICKERER_B = [
  '......kkkkkk......',
  '....kksssssskk....',
  '...kssssssssssk...',
  '..kssssssssssssk..',
  '..ksfffssssfffsk..',
  '..ksfffssssfffsk..',
  '..ksfffssssfffsk..',
  '..kssssssssssssk..',
  '..kssssffffssssk..',
  '...kssssssssssk...',
  '..kssssssssssssk..',
  '.kssskssssssksssk.',
  '.kssskssssssksssk.',
  '.kssskssffffsksssk',
  '.kfsskssssssskfssk',
  '..kkkkssssssskkkk.',
  '....kssssssssk....',
  '....kssssssssk....',
  '.....ksskkssk.....',
  '.....ksk..ksk.....',
  '.....ksk..ksk.....',
  '....kssk..kssk....',
  '....kkkk..kkkk....',
];

const MTF_B = [
  '.......kkkkk.......',
  '.....kkgggggkk.....',
  '....kgggggggGGk....',
  '...kgggggggggGGk...',
  '...kgeeeeeeeeGgk...',
  '...kgeekkkkeeGgk...',
  '...kgeeeeeeeeGgk...',
  '...kgggggggggGgk...',
  '....kgggggggGgk....',
  '..kkggggggggggGkk..',
  '.kGGgggggggggggGGk.',
  'kGGgggggkkggggggGGk',
  'kGggggkGGkGGkggggGk',
  'kGgggggkkggggggggGk',
  'kGgggggggggggggggGk',
  '.kgggggggggggggGk..',
  '..kgggggggggggGk...',
  '...kggggkkgggGk....',
  '....kgggkkggGk.....',
  '....kgggkkggGk.....',
  '....kgggkkggGk.....',
  '....kgggkkggGk.....',
  '...kggggkkggggk....',
  '...kkkkk..kkkkk....',
];

const BLOB_B = [
  '......kkkkkkkk......',
  '....kkTTTTTTTTkk....',
  '...kTTTTTTTTTTTTk...',
  '..kTTTTTTTTTTTTTTk..',
  '.kTTTkkTTTTkkTTTTTk.',
  '.kTTkwwkTTkwwkTTTTk.',
  'kTTTkwwkTTkwwkTTTTTk',
  'kTTTTkkTTTTkkTTTTTTk',
  'kTTTTTTTTTTTTTTTTTTk',
  'kTTTTTTTkkTTTTTTTTTk',
  'kTTTTTTkkkkTTTTTTTTk',
  '.kTTTTTTkkTTTTTTTTk.',
  '.kTTTTTTTTTTTTTTTTk.',
  '..kTTTTTTTTTTTTTTk..',
  '...kkTTTTTTTTTTkk...',
  '.....kkkkkkkkkk.....',
];

const ECHO_B = [
  '......kkkk......',
  '....kkwwwwkk....',
  '...kwwwwwwwwk...',
  '...kwkkwwkkwk...',
  '...kwkkwwkkwk...',
  '...kwwwwwwwwk...',
  '...kwwwkkwwwk...',
  '....kwwwwwwk....',
  '...kwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '...kwwwwwwwwk...',
  '....kwwwwwwk....',
  '.....kwwwwk.....',
  '......kwwk......',
  '.......kk.......',
  '................',
  '................',
];

const SIGMA_B = [
  '.......kkkkk.......',
  '.....kkrrrrrkk.....',
  '....krrrrrrrrrk....',
  '...krrrrrrrrrrrk...',
  '...krEEEEEEEEEErk..',
  '...krEEkkkkEEErk...',
  '...krEEEEEEEEErk...',
  '...krrrrrrrrrrrk...',
  '....krrrrrrrrrk....',
  '..kkrrrrrrrrrrrkk..',
  '.kEEkrrrrrrrrrkEEk.',
  'kEEEkrrrkkkrrrkEEEk',
  'kEEkrrrkEkkEkrkEEEk',
  'kEEkrrrrkkkrrrrkEEk',
  'kEEkrrrrrrrrrrrkEEk',
  '.kkkrrrrrrrrrrrkkk.',
  '..krrrrrrrrrrrrrk..',
  '...krrrrkkgrrrrk...',
  '....krrrkkgrrrk....',
  '....krrrkkgrrrk....',
  '....krrrkkgrrrk....',
  '...krrrrkkgrrrrk...',
  '...kkkkk..kkkkk....',
];

const SLENDER_B = [
  '......kwwwwwwk......',
  '.....kwwwwwwwwk.....',
  '....kwwwwwwwwwwk....',
  '....kwwwwwwwwwwk....',
  '....kwwwwwwwwwwk....',
  '....kwwwwwwwwwwk....',
  '.....kwwwwwwwwk.....',
  '......kkkkkkkk......',
  '......kkqqqqkk......',
  '.....kqqqqqqqqk.....',
  '....kqqqqqqqqqqk....',
  '...kqqqqqqqqqqqqk...',
  '..kqqkqqqqqqqqkqqk..',
  '..kqqkqqqqqqqqkqqk..',
  '..kqqkqqqqqqqqkqqk..',
  '..kqqkqqqqqqqqkqqk..',
  '..kqqkqqqqqqqqkqqk..',
  '..kqwkqqqqqqqqkwqk..',
  '..kqwkqqqqqqqqkwqk..',
  '...kkkqqqqqqqqkkk...',
  '....kqqqqqqqqqqk....',
  '....kqqqqqqqqqqk....',
  '....kqqqqqqqqqqk....',
  '....kqqqqqqqqqqk....',
  '....kqqqqqqqqqqk....',
  '....kqqqqkkqqqqk....',
  '....kqqqqkkqqqqk....',
  '....kqqqqkkqqqqk....',
  '....kqqqqkkqqqqk....',
  '....kqqqqkkqqqqk....',
  '....kqqqqkkqqqqk....',
  '...kqqqqqkqqqqqk...',
  '...kkkkkk..kkkkkk...',
];

const SHADOW_B = [
  '..........kkkkkkkkkk..........',
  '.......kkqqqqqqqqqqqqkk.......',
  '.....kkqqqqqqqqqqqqqqqqkk.....',
  '....kqqqqqqqqqqqqqqqqqqqqk....',
  '...kqqqqqqqqqqqqqqqqqqqqqqk...',
  '..kqqqqkccqqqqqqqqqqcckqqqqk..',
  '..kqqqqkccqqqqqqqqqqcckqqqqk..',
  '.kqqqqqqkqqqqqqqqqqqqkqqqqqqk.',
  '.kqqqqqqqqqqqqqqqqqqqqqqqqqqk.',
  'kqqqqqkccqqqqqqqqqqkccqqqqqqqk',
  'kqqqqqqkqqqqqqqqqqqqqqkqqqqqqk',
  'kqqqqqqqqqqqcckkccqqqqqqqqqqk',
  'kqqqqqqqqqqqcckkccqqqqqqqqqqk',
  'kqqqqqqqqqqqqqqqqqqqqqqqqqqqqk',
  'kqqqqqqqqqkqqqqqqqqkqqqqqqqqqk',
  'kqqqqqqqqqqkqqqqqqkqqqqqqqqqqk',
  '.kqqqqqqqqqqkqqqqkqqqqqqqqqqk.',
  '.kqqqqqqqqqqqkqqkqqqqqqqqqqqk.',
  '..kqqqqqqqqqqqkkqqqqqqqqqqqk..',
  '...kqqqqqqqqqqqqqqqqqqqqqqk...',
  '....kqqqqqqqqqqqqqqqqqqqqk....',
  '.....kkqqqqqqqqqqqqqqqqkk.....',
  '.......kkqqqqqqqqqqqqkk.......',
  '..........kkkkkkkkkk..........',
];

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

const PROP_SAVE_TERM = [
  'kkkkkkkkkkkkkk..',
  'kGGGGGGGGGGGGk..',
  'kGkkkkkkkkkkGk..',
  'kGkcccccccckGk..',
  'kGkcCccCccckGk..',
  'kGkcccCcccckGk..',
  'kGkcCccCccckGk..',
  'kGkcccccccckGk..',
  'kGkkkkkkkkkkGk..',
  'kGGGGGGGGGGGGk..',
  'kGggggggggggGk..',
  'kGggggggggggGk..',
  'kGGGGGGGGGGGGk..',
  'kkkkkkkkkkkkkk..',
];
const PROP_CHARGER = [
  '..kkkkkkkkkk....',
  '..kGGGGGGGGk....',
  '..kGkkkkkkGk....',
  '..kGkxxxxkGk....',
  '..kGkx..xkGk....',
  '..kGkx.xxkGk....',
  '..kGkx..xkGk....',
  '..kGkxxxxkGk....',
  '..kGkkkkkkGk....',
  '..kGGGGGGGGk....',
  '..kggggggggk....',
  '..kkkkkkkkkk....',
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
  'kGgggggggkGgk',
  'kGgggggggkGgk',
  'kGgggkkggkGgk',
  'kGgggggggkGgk',
  'kGgggggggkGgk',
  'kGgggggggkGgk',
  'kGgggkkggkGgk',
  'kGgggggggkGgk',
  'kGgggggggkGgk',
  'kGgggggggkGgk',
  'kGGGGGGGGGGGk',
  'kkkkkkkkkkkkk',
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
const PROP_SWITCH_OFF = [
  '................',
  '..kkkkkkkkkk....',
  '..kGGGGGGGGk....',
  '..kGkkkkkkGk....',
  '..kGkrrrrkGk....',
  '..kGkrrrrkGk....',
  '..kGkkkkkkGk....',
  '..kGGGGGGGGk....',
  '..kgggggggGk....',
  '..kkkkkkkkkk....',
];
const PROP_SWITCH_ON = [
  '................',
  '..kkkkkkkkkk....',
  '..kGGGGGGGGk....',
  '..kGkkkkkkGk....',
  '..kGkllllkGk....',
  '..kGkllllkGk....',
  '..kGkkkkkkGk....',
  '..kGGGGGGGGk....',
  '..kgggggggGk....',
  '..kkkkkkkkkk....',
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

  // Wilson
  add('wilson_down_0', WILSON_DOWN_0);
  add('wilson_down_1', WILSON_DOWN_1);
  add('wilson_up_0', WILSON_UP_0);
  add('wilson_up_1', WILSON_UP_1);
  add('wilson_side_0', WILSON_SIDE_0);
  add('wilson_side_1', WILSON_SIDE_1);
  SPR.wilson_left_0 = flipH(SPR.wilson_side_0);
  SPR.wilson_left_1 = flipH(SPR.wilson_side_1);

  // MTF
  add('mtf_down_0', MTF_DOWN_0);
  add('mtf_down_1', MTF_DOWN_1);
  add('mtf_side_0', MTF_SIDE_0);
  add('mtf_side_1', MTF_SIDE_1);
  SPR.mtf_left_0 = flipH(SPR.mtf_side_0);
  SPR.mtf_left_1 = flipH(SPR.mtf_side_1);

  // 精英 MTF：红色面罩
  add('elite_down_0', MTF_DOWN_0, 2, { e: 'E' });
  add('elite_down_1', MTF_DOWN_1, 2, { e: 'E' });
  add('elite_side_0', MTF_SIDE_0, 2, { e: 'E' });
  add('elite_side_1', MTF_SIDE_1, 2, { e: 'E' });
  SPR.elite_left_0 = flipH(SPR.elite_side_0);
  SPR.elite_left_1 = flipH(SPR.elite_side_1);

  // 闪烁者 / 细长人影
  add('flickerer', FLICKERER);
  add('slender', SLENDER);

  // NPC
  add('npc_gale', NPC_GALE);
  add('npc_sara', NPC_SARA);
  add('npc_bright', NPC_BRIGHT);

  // 战斗立绘
  add('b_flickerer', FLICKERER_B, 3);
  add('b_mtf', MTF_B, 3);
  add('b_elite', MTF_B, 3, { e: 'E' });
  add('b_blob', BLOB_B, 3);
  add('b_echo', ECHO_B, 3);
  add('b_sigma', SIGMA_B, 3);
  add('b_slender', SLENDER_B, 3);
  add('b_shadow', SHADOW_B, 3);

  // 灵魂
  add('heart', HEART, 2);
  add('heart_dash', HEART_DASH, 2);

  // 道具
  add('p_save', PROP_SAVE_TERM);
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
  add('p_deadtree', PROP_DEADTREE);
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
}

/** 绘制精灵（锚点：底部中心） */
export function drawSprite(
  g: CanvasRenderingContext2D, key: string, x: number, y: number, alpha = 1,
) {
  const s = SPR[key];
  if (!s) return;
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height));
  g.globalAlpha = 1;
}
