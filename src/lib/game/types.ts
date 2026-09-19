// ============ SCP-5000《绝对排斥》 核心类型定义 ============

export type StatKey = 'hp' | 'energy' | 'sanity';

export interface Stats {
  hp: number;
  energy: number;
  sanity: number;
}

export type FlagValue = boolean | number | string;

/** 可见的游戏状态快照（用于条件判定） */
export interface GameSnapshot {
  hp: number;
  energy: number;
  sanity: number;
  humanity: number;
  day: number;
  filterOn: boolean;
  items: Record<string, number>;
  documents: string[];
  flags: Record<string, FlagValue>;
}

export type ItemKind = 'consumable' | 'weapon' | 'ammo' | 'key';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  desc: string;
  /** 消耗品效果 */
  effects?: Partial<Stats>;
}

export interface DocumentDef {
  id: string;
  title: string;
  source: string; // 出现章节/来源
  clearance: string;
  content: string[];
}

/** 选择造成的效果 */
export interface ChoiceEffects {
  hp?: number;
  energy?: number;
  sanity?: number;
  humanity?: number;
  day?: number;
  /** 获得物品 */
  gain?: { id: string; count: number }[];
  /** 消耗物品 */
  consume?: { id: string; count: number }[];
  /** 获得文档 */
  docs?: string[];
  /** 设置旗标 */
  flags?: Record<string, FlagValue>;
  /** 强制打开/关闭认知过滤 */
  setFilter?: boolean;
}

export type MinigameKind =
  | 'qte_suit' // 护具穿戴 QTE
  | 'qte_climb' // 电梯井攀爬 QTE
  | 'radio' // 收音机调频
  | 'hack' // 数据库破解
  | 'gaze1' // 闪烁者凝视战（普通）
  | 'gaze2' // 闪烁者凝视战（强化）
  | 'throw'; // 终局投掷

export interface MinigameSpec {
  kind: MinigameKind;
  title: string;
  desc: string;
  onSuccess: string;
  onFail: string;
  successEffects?: ChoiceEffects;
  failEffects?: ChoiceEffects;
}

export interface Choice {
  id: string;
  label: string;
  sub?: string;
  danger?: boolean;
  /** 是否需要认知过滤开启 */
  needsFilter?: boolean;
  requires?: (s: GameSnapshot) => boolean;
  requiresHint?: string;
  effects?: ChoiceEffects;
  /** 选择后的即时结果文本（先展示再跳转） */
  result?: string[];
  next: string | ((s: GameSnapshot) => string);
  minigame?: MinigameSpec;
}

export interface Scene {
  id: string;
  chapter: ChapterId;
  /** 背景图路径 */
  bg: string;
  /** 场景位置标签 */
  location?: string;
  /** 叙事段落（静态或根据状态生成） */
  text: string[] | ((s: GameSnapshot) => string[]);
  /** 进入场景时的效果 */
  onEnter?: ChoiceEffects;
  choices: Choice[] | ((s: GameSnapshot) => Choice[]);
  /** 是否为章节存档点 */
  checkpoint?: boolean;
  /** 章节过渡标题卡（章节首场景设置） */
  chapterCard?: { no: string; title: string; subtitle: string };
}

export type ChapterId =
  | 'prologue'
  | 'act1'
  | 'act2'
  | 'act3'
  | 'finale'
  | 'system';

export type EndingKind = 'a' | 'b' | 'true';

export const CHAPTER_LABELS: Record<ChapterId, string> = {
  prologue: '序章 · 特外站点的屠杀',
  act1: '第一幕 · 荒野中的真相碎片',
  act2: '第二幕 · Site-19',
  act3: '第三幕 · 横跨大陆的绝望旅程',
  finale: '终章 · Site-62C',
  system: '系统',
};
