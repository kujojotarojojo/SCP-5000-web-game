/* ============================================================
 * SCP-5000：绝对排斥 —— 地图类型定义
 * ============================================================ */

export interface LegendEntry {
  tile?: string;        // 地形贴图 id
  prop?: string;        // 道具精灵 key（绘制在格子上）
  solid?: boolean;
  enc?: boolean;        // 随机遇敌区覆盖
  interact?: string;    // 交互令牌：doc:ID / item:ID[:n] / key:ID / upgrade:ID / save / charge / heal / script:ID / flag:K / note:文本key
  doorFlag?: string;    // 该门在旗标设置后打开（变为可通行）
  doorKey?: string;     // 需要关键道具才能打开
}

export interface NpcDef {
  id: string;
  x: number; y: number;
  sprite: string;
  name?: string;
  dir?: 'up' | 'down' | 'left' | 'right';
  script?: string;
  hideIf?: string;
  showIf?: string;
}

export interface EntityDef {
  id: string;
  type: 'mtf' | 'flickerer' | 'light';
  x: number; y: number;
  sprite?: string;            // mtf/elite/flickerer
  battle?: string;            // 接触触发的战斗敌人们（逗号分隔）
  waypoints?: { x: number; y: number }[];   // mtf 巡逻
  cone?: number;              // 视野半径（格）
  path?: { x: number; y: number }[];        // 探照灯路径
  radius?: number;            // 探照灯半径（像素）
  spd?: number;
  hideIf?: string;
  showIf?: string;
}

export interface TriggerDef {
  id: string;
  x: number; y: number; w?: number; h?: number;
  once?: boolean;
  script?: string;
  hideIf?: string;
  showIf?: string;
}

export interface DoorDef {
  x: number; y: number;
  to: string; tx: number; ty: number;
  needFlag?: string;
  needKey?: string;
  lockedText?: string;
  silent?: boolean;   // 不显示"门开了"
}

export interface MapDef {
  id: string;
  name: string;
  music: string;
  legend: Record<string, LegendEntry>;
  rows: string[];
  dark?: number;
  enc?: { rate: number; pool: string };
  npcs?: NpcDef[];
  entities?: EntityDef[];
  triggers?: TriggerDef[];
  doors?: DoorDef[];
  onEnter?: string;
  indoor?: boolean;
  prologue?: boolean;   // 序章无护具：被发现即死，禁用认知过滤
}
