/* ============================================================
 * SCP-5000：绝对排斥 —— 结局文本（ending_text.ts）
 * EndingScene 与记录室（结局图鉴回放）共用，单一数据源。
 * ============================================================ */

import { PAL } from './core';
import { DOC_COUNT } from './story';

export interface EndLine { text: string; color?: string; big?: boolean; }

export function buildEndingLines(id: 'A' | 'B', isTrue: boolean): EndLine[] {
  if (id === 'A') {
    const lines: EndLine[] = [
      { text: '白。彻底的白。', color: PAL.ui, big: true },
      { text: '055 与 579 在坑底相遇。"它存在过"与"它存在过"，相互抵消。' },
      { text: '你没有听见爆炸。你听见的是静音——整个宇宙的静音。' },
      { text: '然后，世界像一台重启的终端，一行一行地回来了：' },
      { text: '2020年1月2日，特外站点-06。电网技师皮特罗·威尔逊在下班路上，忽然被一阵没有来由的悲伤击中。' },
      { text: '他在更衣室坐了十分钟。然后回家，煮了汤，睡了个好觉。' },
      { text: '第二天，全世界的人都做了同一个梦：一套黄色的护具，往一个深不见底的坑里跳。' },
      { text: '没有人记得梦的结尾。', color: PAL.cyan },
    ];
    if (isTrue) {
      lines.push(
        { text: '那颗以痛苦为食的东西，连同"它存在过"这个事实，一起被抹掉了。', color: PAL.suit },
        { text: '蜷缩在心智圈最底层的古老难民，在寂静里，重新舒展开身体。' },
        { text: '在某个没有毁灭的世界，基金会回收了一套损毁的排斥护具。护具里有一具尸体——不属于任何时间线。' },
        { text: '他们把它火化了，骨灰撒进大海。' },
        { text: '没有人记得发生了什么。这大概就是最好的结局。', color: PAL.cyan },
        { text: '为什么？——因为总得有人走到那一步。仅此而已。', color: PAL.suit, big: true },
      );
    } else {
      lines.push(
        { text: `（护具的存储器里，还剩一段无法读取的碎片。收集全部 ${DOC_COUNT} 篇档案，也许能拼出完整的真相。）`, color: PAL.uiDim },
      );
    }
    lines.push({ text: '—— 结局 A · 为什么 ——', color: PAL.suit, big: true });
    return lines;
  }
  return [
    { text: '你在坑边坐下。护具的能源读数一点点暗下去。', color: PAL.ui, big: false },
    { text: '【排斥场：关闭。概念剥离：终止。】欢迎回来，皮特罗·威尔逊。你重新是一个人了。' },
    { text: '你听见自己的心跳。很响。整个世界只剩下这一种声音。' },
    { text: '风从坑里吹上来，带着很老很老的、不属于任何星球的气味。' },
    { text: '那东西会继续吃。但痛苦会在某一刻，彻底结束。' },
    { text: '你想，这大概就是他们说的仁慈。' },
    { text: '为什么……', color: PAL.suit, big: true },
    { text: '—— 结局 B · 寂静 ——', color: PAL.sanity, big: true },
  ];
}
