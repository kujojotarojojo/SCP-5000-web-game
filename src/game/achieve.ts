/* ============================================================
 * SCP-5000：绝对排斥 —— 成就系统（achieve.ts）
 * 跨周目档案：成就解锁 / 收容图鉴统计 / 生涯累计。
 * 数据持久化于 meta（scp5000_ut_meta_v2），与结局徽记同库。
 * 注意：本模块只依赖 core（core 不得反向 import 本文件）。
 * ============================================================ */

import { G, addDoc, readMeta, writeMeta, Meta, EnemyStat } from './core';

/* ---------------- 成就定义 ---------------- */

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  /** 分类：用于记录室分组显示 */
  group: 'journey' | 'mercy' | 'combat' | 'collect' | 'challenge';
  /** 解锁条件摘要（记录室右侧详情行） */
  hint: string;
}

export const ACH_GROUPS: { key: AchievementDef['group']; label: string }[] = [
  { key: 'journey', label: '旅途' },
  { key: 'mercy', label: '抉择' },
  { key: 'combat', label: '战斗' },
  { key: 'collect', label: '收集' },
  { key: 'challenge', label: '挑战' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  // —— 旅途 ——
  { id: 'ach_boot', name: 'WHY DO YOU DO IT?', desc: '注册护具使用者，开始新的旅程。', group: 'journey', hint: '完成命名并进入游戏' },
  { id: 'ach_suit', name: '绝对排斥', desc: '在库房穿上那套黄色的护具。世界从此看不见你——你也再回不去了。', group: 'journey', hint: '序章获得护具' },
  { id: 'ach_sanity0', name: '认知崩溃', desc: '精神值归零，却还在走。幻觉也是一种护甲。', group: 'journey', hint: '精神值降至 0' },
  { id: 'ach_died1', name: '还不能停下', desc: '第一次死亡。世界还欠你一个答案。', group: 'journey', hint: '死亡 1 次' },
  { id: 'ach_died10', name: '九条命', desc: '累计死亡 10 次。护具的存储器开始记录你的固执。', group: 'journey', hint: '累计死亡 10 次' },
  // —— 抉择 ——
  { id: 'ach_spare1', name: '另一条路', desc: '第一次饶恕。在灭世的世界里，这比开枪更难。', group: 'mercy', hint: '饶恕 1 名敌人' },
  { id: 'ach_kill1', name: '血的重量', desc: '第一次击杀。人性值不会忘记。', group: 'mercy', hint: '击杀 1 名敌人' },
  { id: 'ach_pacifist', name: '绝对仁慈', desc: '零击杀走完全程。他们本可以不用死——你也本可以不用来。', group: 'mercy', hint: '0 击杀达成任意结局' },
  { id: 'ach_slayer', name: '清道夫', desc: '单周目击杀 30 名敌人。护具开始理解"必要之恶"。', group: 'mercy', hint: '单周目击杀 30' },
  { id: 'ach_name_egg', name: '命名的力量', desc: '护具拒绝了你输入的某个名字。有些编号不该被念出来。', group: 'mercy', hint: '触发命名彩蛋' },
  // —— 战斗 ——
  { id: 'ach_will5', name: '不杀之意志', desc: '意志等级达到 5。每三次不杀，生命就更有分量。', group: 'combat', hint: '意志等级 LV5' },
  { id: 'ach_near_death', name: '濒死收容', desc: '生命值 ≤ 3 时赢下一场战斗。心跳比枪声更响。', group: 'combat', hint: '残血赢得战斗' },
  { id: 'ach_energy100', name: '满载', desc: '认知过滤能量充至 100。整个世界都在你的盲区里。', group: 'combat', hint: '能量达到 100' },
  // —— 收集 ——
  { id: 'ach_doc1', name: '纸屑中的真相', desc: '收集第一份档案。历史正在从碎纸机里漏出来。', group: 'collect', hint: '收集 1 份档案' },
  { id: 'ach_docs_all', name: '档案管理员', desc: '集齐全部 21 份档案。真相没有权限等级。', group: 'collect', hint: '收集全部 21 份档案' },
  { id: 'ach_end_a', name: '为什么', desc: '把 055 与 579 一起扔进深坑。达成结局 A。', group: 'collect', hint: '达成结局 A' },
  { id: 'ach_end_b', name: '寂静', desc: '在坑边坐下，把世界让给那东西。达成结局 B。', group: 'collect', hint: '达成结局 B' },
  { id: 'ach_true', name: '真相 · 已抵达', desc: '集齐全部档案后抵达结局 A 的最深处。为什么？——因为总得有人走到那一步。', group: 'collect', hint: '真结局（21 档案 + 结局 A）' },
  // —— 挑战 ——
  { id: 'ach_rush1', name: '初次清缴', desc: '在 BOSS RUSH 中清缴第一个收容目标。', group: 'challenge', hint: '清缴任意 1 个目标' },
  { id: 'ach_rush_all', name: '收容协议 · 清缴完成', desc: '清缴全部 14 个收容目标。站点已经空了。', group: 'challenge', hint: '清缴全部 14 个目标' },
  { id: 'ach_rush_fast', name: '迅速收容', desc: '20 秒内清缴任意 BOSS RUSH 目标。电网技师的效率。', group: 'challenge', hint: '20 秒内清缴目标' },
  { id: 'ach_rush_perfect', name: '完美收容', desc: '无伤清缴任意 BOSS RUSH 目标。弹幕只是参考意见。', group: 'challenge', hint: '无伤清缴任意目标' },
  { id: 'ach_gallery', name: '全员记录', desc: '收容图鉴中遭遇过全部 14 种实体。你见过的东西够写三份报告了。', group: 'challenge', hint: '遭遇全部 14 种敌人' },
];

export const ACH_COUNT = ACHIEVEMENTS.length;

/* ---------------- 解锁 & 查询 ---------------- */

export function isUnlocked(id: string): boolean {
  return !!readMeta().achievements?.includes(id);
}

export function achUnlockedCount(): number {
  return readMeta().achievements?.length || 0;
}

/** 解锁横幅队列（engine 主循环渲染） */
interface AchToast { id: string; t: number; }
let toasts: AchToast[] = [];
/** 引擎轮询新横幅时回调放音（避免 audio 反向依赖） */
let onNewToast: (() => void) | null = null;
export function registerAchToastHook(fn: () => void) { onNewToast = fn; }

/** 幂等解锁：已解锁则跳过；新解锁写盘并推入横幅队列 */
export function unlockAch(id: string): boolean {
  const meta = readMeta();
  if (meta.achievements?.includes(id)) return false;
  meta.achievements = meta.achievements || [];
  meta.achievements.push(id);
  writeMeta(meta);
  toasts.push({ id, t: 0 });
  onNewToast?.();
  return true;
}

/** 引擎主循环驱动横幅 */
export function updateAchToasts(dt: number) {
  for (const t of toasts) t.t += dt;
  toasts = toasts.filter((t) => t.t < 4.2);
}
export function achToasts(): AchToast[] { return toasts; }

/* ---------------- 收容图鉴统计 ---------------- */

function bumpEnemy(id: string, key: keyof EnemyStat) {
  const meta = readMeta();
  meta.enemyStats = meta.enemyStats || {};
  const st = meta.enemyStats[id] || {};
  st[key] = (st[key] || 0) + 1;
  meta.enemyStats[id] = st;
  writeMeta(meta);
}

/** 战斗开始：记录遭遇（同场多人各计一次） */
export function noteEncounter(ids: string[]) {
  const meta = readMeta();
  meta.enemyStats = meta.enemyStats || {};
  let changed = false;
  for (const id of ids) {
    const st = meta.enemyStats[id] || {};
    st.enc = (st.enc || 0) + 1;
    meta.enemyStats[id] = st;
    changed = true;
  }
  if (changed) writeMeta(meta);
}

export function noteKill(id: string) {
  bumpEnemy(id, 'kill');
}
export function noteSpare(id: string) {
  bumpEnemy(id, 'spare');
}

/** 图鉴进度：遭遇过的敌人数（GALLERY_IDS 由 records.ts 传入以避免依赖 enemies） */
export function galleryProgress(ids: string[]): number {
  const stats = readMeta().enemyStats || {};
  return ids.filter((id) => (stats[id]?.enc || 0) > 0).length;
}

/* ---------------- 档案 / 结局 / 生涯累计 ---------------- */

/** 收集档案（跨周目累计发现 + 成就判定）。返回是否新发现。 */
export function noteDoc(id: string, totalCount: number): boolean {
  const meta = readMeta();
  meta.docsFound = meta.docsFound || [];
  const isNew = !meta.docsFound.includes(id);
  if (isNew) meta.docsFound.push(id);
  writeMeta(meta);
  unlockAch('ach_doc1');
  if (meta.docsFound.length >= totalCount) unlockAch('ach_docs_all');
  // 隐藏真相档案：集齐全部可收集档案后，由护具损毁的存储器自行拼合浮现
  if (G.docs.length >= totalCount && !G.docs.includes('doc_why')) {
    addDoc('doc_why');
  }
  return isNew;
}

/** 结局达成：记录图鉴 + 成就。trueEnd = 结局A 且档案集齐 */
export function noteEnding(id: 'A' | 'B', isTrue: boolean) {
  const meta = readMeta();
  meta.endingsSeen = meta.endingsSeen || [];
  const key = isTrue ? 'A_true' : id;
  if (!meta.endingsSeen.includes(key)) meta.endingsSeen.push(key);
  writeMeta(meta);
  unlockAch(id === 'A' ? 'ach_end_a' : 'ach_end_b');
  if (isTrue) unlockAch('ach_true');
  if (G.kills === 0) unlockAch('ach_pacifist');
}

/** 死亡：周目计数由调用方写 G.deaths，这里累计生涯 */
export function noteDeath() {
  const meta = readMeta();
  meta.totals = meta.totals || {};
  meta.totals.deaths = (meta.totals.deaths || 0) + 1;
  writeMeta(meta);
  unlockAch('ach_died1');
  if (meta.totals.deaths >= 10) unlockAch('ach_died10');
}

/**
 * 生涯累计合并：把本周目 kills/spares/playtime 相对上次快照的增量并入 totals。
 * 在 gameOver / ending / 返回标题 / 存档点调用（幂等，靠 merged 快照防重复）。
 */
export function mergeRunTotals() {
  const meta = readMeta();
  meta.totals = meta.totals || {};
  const m = meta.merged || {};
  const dk = Math.max(0, G.kills - (m.kills || 0));
  const ds = Math.max(0, G.spares - (m.spares || 0));
  const dp = Math.max(0, G.playtime - (m.playtime || 0));
  if (dk || ds || dp) {
    meta.totals.kills = (meta.totals.kills || 0) + dk;
    meta.totals.spares = (meta.totals.spares || 0) + ds;
    meta.totals.playtime = (meta.totals.playtime || 0) + dp;
  }
  meta.merged = { kills: G.kills, spares: G.spares, playtime: G.playtime };
  writeMeta(meta);
}

/** 生涯统计（记录室显示用） */
export function lifetimeStats(): { deaths: number; kills: number; spares: number; playtime: number } {
  const t = readMeta().totals || {};
  return { deaths: t.deaths || 0, kills: t.kills || 0, spares: t.spares || 0, playtime: t.playtime || 0 };
}
