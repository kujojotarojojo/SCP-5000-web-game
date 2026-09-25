/* ============================================================
 * SCP-5000：绝对排斥 —— 剧情模式自动寻路路线
 * 每张主线地图一串路点：走到 (x,y)；带 act 的路点走到后面向 (actX,actY) 自动按 Z
 * 剧情模式 = 对话/选择/战斗自动演出（core/battle）+ 本模块的自动行走
 * ============================================================ */

export interface RouteStep {
  x: number;
  y: number;
  actX?: number;             // 面向的目标格
  actY?: number;
  act?: 'interact';
  needFlag?: string;         // 前提不满足 → 跳过该路点
  skipFlag?: string;         // 已满足 → 跳过该路点
}

export const STORY_ROUTES: Record<string, RouteStep[]> = {
  /* 序章：餐厅屠杀 → 走廊 → 库房（自动穿护具）→ 主走廊 → 收容翼（开关3-1-2） */
  s06_cafe: [
    { x: 12, y: 9 },
    { x: 5, y: 9 },                                   // 触发屠杀剧本
    { x: 9, y: 10 },
    { x: 9, y: 10, actX: 9, actY: 11, act: 'interact' },
  ],
  s06_corridor: [
    { x: 18, y: 3 },
    { x: 6, y: 3 },
    { x: 1, y: 3 },
    { x: 1, y: 3, actX: 0, actY: 3, act: 'interact' },
  ],
  s06_locker: [
    { x: 14, y: 4 },
    { x: 18, y: 5 },
    { x: 18, y: 5, actX: 19, actY: 5, act: 'interact' },
  ],
  s06_hall: [
    { x: 10, y: 5 },
    { x: 30, y: 5 },
    { x: 36, y: 5 },
    { x: 36, y: 5, actX: 37, actY: 5, act: 'interact' },
  ],
  s06_wing: [
    { x: 11, y: 6 },                                   // 触发闪烁者遭遇（自动饶恕）
    { x: 14, y: 7 },
    { x: 14, y: 9 },
    { x: 11, y: 9 },
    { x: 11, y: 9, actX: 11, actY: 8, act: 'interact' },   // 开关 3（y）
    { x: 12, y: 9 },
    { x: 12, y: 3 },
    { x: 11, y: 3 },
    { x: 11, y: 3, actX: 11, actY: 2, act: 'interact' },   // 开关 1（w）
    { x: 12, y: 3 },
    { x: 12, y: 6 },
    { x: 11, y: 6 },
    { x: 11, y: 6, actX: 11, actY: 5, act: 'interact' },   // 开关 2（x）
    { x: 15, y: 6 },
    { x: 15, y: 8 },
    { x: 22, y: 8 },
    { x: 22, y: 7 },                                   // 触发出站剧本 → 传送荒野
  ],

  /* 第一章：荒野 → 绿水镇（NPC+补给）→ 安全屋（电台+队长战） */
  wild_road: [
    { x: 14, y: 9 },
    { x: 24, y: 9 },                                   // 触发细长人影
    { x: 32, y: 9 },                                   // 触发插叙三
    { x: 38, y: 9 },
    { x: 38, y: 9, actX: 39, actY: 9, act: 'interact' },
  ],
  greenwater: [
    { x: 14, y: 10 },
    { x: 20, y: 9, actX: 20, actY: 8, act: 'interact' },   // 老盖尔
    { x: 22, y: 9, actX: 22, actY: 8, act: 'interact' },   // 莎拉
    // 西楼（杂货店）：门洞在 (7,6)
    { x: 7, y: 7 },
    { x: 7, y: 6 },
    { x: 7, y: 5 },
    { x: 6, y: 5, actX: 6, actY: 4, act: 'interact' },     // 日志终端
    { x: 7, y: 5 },
    { x: 9, y: 4, actX: 9, actY: 3, act: 'interact' },     // 口粮
    { x: 7, y: 5 },
    { x: 7, y: 6 },
    { x: 7, y: 7 },
    // 中楼（警卫队旧址）：门洞在 (17,6)
    { x: 17, y: 7 },
    { x: 17, y: 6 },
    { x: 17, y: 5 },
    { x: 16, y: 5, actX: 16, actY: 4, act: 'interact' },   // 能量电池
    { x: 17, y: 5 },
    { x: 17, y: 6 },
    { x: 17, y: 7 },
    // 东门 → 安全屋
    { x: 28, y: 10 },
    { x: 34, y: 10 },
    { x: 34, y: 10, actX: 35, actY: 10, act: 'interact' },
  ],
  safehouse: [
    { x: 7, y: 6 },
    { x: 7, y: 5, actX: 6, actY: 5, act: 'interact' },     // 修电台（连环战斗自动演出）
    { x: 12, y: 4 },
    { x: 14, y: 4 },
    { x: 14, y: 4, actX: 15, actY: 4, act: 'interact' },   // 东门 → Site-19
  ],

  /* 第二章：Site-19 外围 → 大厅（供电）→ 雕像厅（开关）→ 荒漠 */
  s19_out: [
    { x: 30, y: 4 },
    { x: 34, y: 4 },
    { x: 34, y: 4, actX: 35, actY: 4, act: 'interact' },
  ],
  s19_hall: [
    { x: 12, y: 8 },
    { x: 19, y: 8 },
    { x: 31, y: 8 },
    { x: 31, y: 6 },
    { x: 31, y: 5 },
    { x: 31, y: 4 },
    { x: 30, y: 4, actX: 30, actY: 3, act: 'interact' },   // 供电终端
    { x: 31, y: 4 },
    { x: 31, y: 6 },
    { x: 19, y: 9 },
    { x: 18, y: 11 },
    { x: 18, y: 11, actX: 18, actY: 12, act: 'interact' }, // → 雕像厅
  ],
  s19_maze: [
    { x: 8, y: 13 },
    { x: 4, y: 13 },                                   // 入口介绍剧本
    { x: 12, y: 9 },
    { x: 19, y: 6 },
    { x: 19, y: 3 },                                   // 触发细长人影接触战
    { x: 14, y: 9 },
    { x: 17, y: 13 },
    { x: 17, y: 13, actX: 18, actY: 13, act: 'interact' }, // 闸门开关
    { x: 20, y: 9 },
    { x: 22, y: 6 },
    { x: 22, y: 6, actX: 23, actY: 6, act: 'interact' },   // → 荒漠
  ],

  /* 第三章：荒漠（穿闸口）→ 隧道（096）→ 死城 → 大卖场（1048/610）→ 海岸（电台/682/乘船） */
  jrn_desert: [
    { x: 6, y: 7 },
    { x: 13, y: 7 },                                   // GOC 篝火剧本
    { x: 16, y: 8 },
    { x: 16, y: 11 },
    { x: 22, y: 11 },
    { x: 22, y: 7 },
    { x: 32, y: 7 },
    { x: 38, y: 7 },
    { x: 38, y: 7, actX: 39, actY: 7, act: 'interact' },   // → 隧道
  ],
  jrn_tunnel: [
    { x: 6, y: 5 },
    { x: 10, y: 4 },
    { x: 14, y: 4 },
    { x: 17, y: 5 },                                   // 触发 096
    { x: 22, y: 5 },
    { x: 26, y: 4 },
    { x: 30, y: 5 },
    { x: 34, y: 5 },
    { x: 34, y: 5, actX: 35, actY: 5, act: 'interact' },   // → 死城
  ],
  jrn_city: [
    { x: 8, y: 9 },
    { x: 17, y: 9 },                                   // 触发细长人影触碰
    { x: 28, y: 9 },
    { x: 34, y: 9 },
    { x: 34, y: 9, actX: 35, actY: 9, act: 'interact' },   // → 大卖场
  ],
  jrn_market: [
    { x: 2, y: 6 },
    { x: 2, y: 3 },
    { x: 9, y: 3 },
    { x: 13, y: 3 },                                   // 触发 1048 造物熊
    { x: 13, y: 7 },
    { x: 26, y: 7 },
    { x: 26, y: 10 },                                  // 触发 610 腐肉
    { x: 26, y: 7 },
    { x: 32, y: 7 },
    { x: 32, y: 7, actX: 33, actY: 7, act: 'interact' },   // → 海岸
  ],
  jrn_coast: [
    { x: 8, y: 7 },
    { x: 13, y: 8 },                                   // 触发 682 拦截战
    { x: 11, y: 5 },
    { x: 11, y: 3, actX: 11, actY: 2, act: 'interact' },   // 海岸电台：问"为什么"
    { x: 17, y: 4 },                                   // 经第4行绕过充电桩
    { x: 20, y: 4 },
    { x: 21, y: 3 },
    { x: 21, y: 3, actX: 22, actY: 3, act: 'interact' },   // 第一次：触发精英拦截战
    { x: 20, y: 4 },
    { x: 21, y: 3 },
    { x: 21, y: 3, actX: 22, actY: 3, act: 'interact' },   // 第二次：解缆出海
  ],

  /* 终章：收容井（防爆门抉择）→ 579 深坑（最终战） */
  s62c_deep: [
    { x: 11, y: 3 },
    { x: 11, y: 9 },                                   // 防爆门抉择（自动选055）
    { x: 13, y: 9 },
    { x: 13, y: 11 },
    { x: 13, y: 16 },
    { x: 8, y: 17 },                                   // 闪烁者砍腿剧本
    { x: 11, y: 19 },
    { x: 11, y: 19, actX: 11, actY: 20, act: 'interact' }, // → 579 深坑
  ],
  pit: [
    { x: 8, y: 6 },
    { x: 8, y: 8 },                                    // 抵达 + 最终战（普纽玛之影）
    { x: 8, y: 9 },
    { x: 8, y: 9, actX: 8, actY: 10, act: 'interact' }, // 与坑交互 → 最后的抉择 → 结局
  ],
};
