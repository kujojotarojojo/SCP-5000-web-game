/* ============================================================
 * SCP-5000：绝对排斥 —— 地图注册表
 * ============================================================ */

import { MapDef, LegendEntry } from './maptypes';
import { MAPS_A } from './maps1';
import { MAPS_B } from './maps2';

export const MAPS: Record<string, MapDef> = { ...MAPS_A, ...MAPS_B };

/* ============================================================
 * 环境动画道具覆盖放置表（动画加量轮）
 * 程序化注入：不触碰各构建函数，落点已逐一核对避开
 * 剧情路线格 / 触发区 / 巡逻路径 / 门与交互物。
 * 图例字符均为各图空闲字符（校验器 validate_proprefs 保证引用可解析）。
 * ============================================================ */

interface PropOverlay {
  map: string;
  char: string;
  entry: LegendEntry;
  cells: [number, number][];
}

const PROP_OVERLAYS: PropOverlay[] = [
  /* ---- 66号公路：废弃红绿灯 / 流浪者油桶火 / 公路焚毁残骸 ---- */
  { map: 'wild_road', char: '%', entry: { tile: 'grass', prop: 'p_tlight_0', solid: true }, cells: [[36, 10]] },
  { map: 'wild_road', char: '+', entry: { tile: 'dirt', prop: 'p_fbarrel_0', solid: true }, cells: [[4, 5]] },
  { map: 'wild_road', char: '=', entry: { tile: 'road', prop: 'p_smolder_0', solid: true }, cells: [[20, 10]] },
  /* ---- 绿水镇：店铺霓虹（雨夜断路闪烁，置于店门缺口侧旁避开剧情路点）/ 街角油桶火 / 器材店橱窗电视 ---- */
  { map: 'greenwater', char: '/', entry: { tile: 'sidewalk', prop: 'p_neon_0', solid: true }, cells: [[8, 7], [18, 7]] },
  { map: 'greenwater', char: '+', entry: { tile: 'sidewalk', prop: 'p_fbarrel_0', solid: true }, cells: [[33, 12]] },
  { map: 'greenwater', char: '^', entry: { tile: 'dirt', prop: 'p_tv', solid: true }, cells: [[10, 4]] },
  /* ---- 死城：闪烁红绿灯 / 拖出的雪花电视 / 焚毁闷烧点 / 普纽玛残光 / 劫掠者油桶火 ---- */
  { map: 'jrn_city', char: '%', entry: { tile: 'asphalt', prop: 'p_tlight_0', solid: true }, cells: [[11, 10], [25, 11]] },
  { map: 'jrn_city', char: '^', entry: { tile: 'asphalt', prop: 'p_tv', solid: true }, cells: [[14, 13], [29, 12]] },
  { map: 'jrn_city', char: '=', entry: { tile: 'asphalt', prop: 'p_smolder_0', solid: true }, cells: [[6, 3], [28, 4], [26, 12]] },
  { map: 'jrn_city', char: '~', entry: { tile: 'asphalt', prop: 'p_anom_0' }, cells: [[22, 3]] },
  { map: 'jrn_city', char: '+', entry: { tile: 'asphalt', prop: 'p_fbarrel_0', solid: true }, cells: [[29, 13]] },
  /* ---- 仓储卖场：过道雪花电视 / 门面霓虹 / 烧塌货架 ---- */
  { map: 'jrn_market', char: '^', entry: { tile: 'sidewalk', prop: 'p_tv', solid: true }, cells: [[5, 9]] },
  { map: 'jrn_market', char: '/', entry: { tile: 'sidewalk', prop: 'p_neon_0', solid: true }, cells: [[24, 2]] },
  { map: 'jrn_market', char: '=', entry: { tile: 'sidewalk', prop: 'p_smolder_0', solid: true }, cells: [[17, 11]] },
  /* ---- 荒漠公路：GOC 营地油桶火 / 路口红绿灯 / 焚车残骸 ---- */
  { map: 'jrn_desert', char: '+', entry: { tile: 'sand', prop: 'p_fbarrel_0', solid: true }, cells: [[21, 5]] },
  { map: 'jrn_desert', char: '%', entry: { tile: 'sand', prop: 'p_tlight_0', solid: true }, cells: [[5, 10]] },
  { map: 'jrn_desert', char: '=', entry: { tile: 'sand', prop: 'p_smolder_0', solid: true }, cells: [[30, 13]] },
  /* ---- 海岸电台：电台路口红绿灯 / 哨位油桶火 ---- */
  { map: 'jrn_coast', char: '%', entry: { tile: 'dirt', prop: 'p_tlight_0', solid: true }, cells: [[23, 4]] },
  { map: 'jrn_coast', char: '+', entry: { tile: 'dirt', prop: 'p_fbarrel_0', solid: true }, cells: [[9, 8]] },
  /* ---- 应急隧道：破裂蒸汽管 / 火灾残骸 ---- */
  { map: 'jrn_tunnel', char: '&', entry: { tile: 'asphalt', prop: 'p_steam_0' }, cells: [[30, 3]] },
  { map: 'jrn_tunnel', char: '=', entry: { tile: 'asphalt', prop: 'p_smolder_0', solid: true }, cells: [[6, 8]] },
  /* ---- 收容井深层：普纽玛域渗出残光 ×2 / 设施蒸汽 ---- */
  { map: 's62c_deep', char: '~', entry: { tile: 'coreFloor', prop: 'p_anom_0' }, cells: [[8, 6], [16, 8]] },
  { map: 's62c_deep', char: '&', entry: { tile: 'coreFloor', prop: 'p_steam_0' }, cells: [[5, 13]] },
  /* ---- Site-19 大厅：管道蒸汽 ×2 / 弃置监视电视 / 焚毁设备 ---- */
  { map: 's19_hall', char: '&', entry: { tile: 'labFloor', prop: 'p_steam_0' }, cells: [[8, 8], [30, 6]] },
  { map: 's19_hall', char: '^', entry: { tile: 'labFloor', prop: 'p_tv', solid: true }, cells: [[36, 3]] },
  { map: 's19_hall', char: '=', entry: { tile: 'labFloor', prop: 'p_smolder_0', solid: true }, cells: [[7, 10]] },
  /* ---- Site-19 数据室：机柜区蒸汽 ---- */
  { map: 's19_data', char: '&', entry: { tile: 'grate', prop: 'p_steam_0' }, cells: [[13, 6]] },
  /* ---- 特外站点-06 维护走廊：泄漏蒸汽 ×2（序章潜行段的呼吸感） ---- */
  { map: 's06_corridor', char: '&', entry: { tile: 'metal', prop: 'p_steam_0' }, cells: [[22, 4], [32, 5]] },
];

/* ============================================================
 * 室内装饰放置表（房屋丰富化轮）
 * 家具按室内功能分区摆放（卧房/厨房/店铺/办公），落点已逐一核对：
 * 不占剧情路线格（STORY_ROUTES）· 不挡 MTF 巡逻线 · 不堵门与触发区。
 * 每图选用该图行数据中从未出现的字符，避免误激活其它格子。
 * ============================================================ */

const INDOOR_OVERLAYS: PropOverlay[] = [
  /* ---- 绿水镇 · 西楼（杂货店）：货架 + 柜台 + 挂钟 + 盆栽 ---- */
  { map: 'greenwater', char: '&', entry: { tile: 'dirt', prop: 'p_bookshelf', solid: true }, cells: [[5, 3]] },
  { map: 'greenwater', char: '!', entry: { tile: 'dirt', prop: 'p_desk', solid: true }, cells: [[5, 5]] },
  { map: 'greenwater', char: '~', entry: { tile: 'dirt', prop: 'p_plant', solid: true }, cells: [[10, 3]] },
  { map: 'greenwater', char: '?', entry: { tile: 'dirt', prop: 'p_boxed', solid: true }, cells: [[10, 5]] },
  { map: 'greenwater', char: 'j', entry: { tile: 'dirt', prop: 'p_clock' }, cells: [[7, 3]] },
  { map: 'greenwater', char: 'z', entry: { tile: 'dirt', prop: 'p_rug' }, cells: [[8, 4]] },
  /* ---- 绿水镇 · 中楼（警卫队旧址）：行军床 + 器材架 + 布告板 + 暖气 ---- */
  { map: 'greenwater', char: '%', entry: { tile: 'dirt', prop: 'p_mattress', solid: true }, cells: [[15, 3]] },
  { map: 'greenwater', char: '*', entry: { tile: 'dirt', prop: 'p_rackind', solid: true }, cells: [[20, 3]] },
  { map: 'greenwater', char: ':', entry: { tile: 'dirt', prop: 'p_heater', solid: true }, cells: [[20, 5]] },
  { map: 'greenwater', char: 'E', entry: { tile: 'dirt', prop: 'p_board' }, cells: [[15, 5]] },
  { map: 'greenwater', char: 'y', entry: { tile: 'dirt', prop: 'p_paint' }, cells: [[17, 3]] },
  /* ---- 绿水镇 · 东楼（民居）：衣柜 + 床垫 + 厨房 + 餐椅 + 落地灯 ---- */
  { map: 'greenwater', char: '=', entry: { tile: 'dirt', prop: 'p_wardrobe', solid: true }, cells: [[25, 3]] },
  { map: 'greenwater', char: '(', entry: { tile: 'dirt', prop: 'p_stove', solid: true }, cells: [[25, 5]] },
  { map: 'greenwater', char: ')', entry: { tile: 'dirt', prop: 'p_sink', solid: true }, cells: [[26, 5]] },
  { map: 'greenwater', char: ';', entry: { tile: 'dirt', prop: 'p_chair', solid: true }, cells: [[28, 4]] },
  { map: 'greenwater', char: '@', entry: { tile: 'dirt', prop: 'p_floorlamp', solid: true }, cells: [[30, 5]] },
  { map: 'greenwater', char: 'W', entry: { tile: 'dirt', prop: 'p_window' }, cells: [[29, 5]] },
  /* ---- 安全屋：书架 + 碗柜 + 地毯 + 挂画 + 餐椅 + 暖气 + 落地灯 ---- */
  { map: 'safehouse', char: '&', entry: { tile: 'plank', prop: 'p_bookshelf', solid: true }, cells: [[2, 1]] },
  { map: 'safehouse', char: '%', entry: { tile: 'plank', prop: 'p_cabinet', solid: true }, cells: [[13, 1]] },
  { map: 'safehouse', char: '*', entry: { tile: 'plank', prop: 'p_plant', solid: true }, cells: [[13, 2]] },
  { map: 'safehouse', char: '(', entry: { tile: 'plank', prop: 'p_chair', solid: true }, cells: [[8, 6]] },
  { map: 'safehouse', char: ')', entry: { tile: 'plank', prop: 'p_heater', solid: true }, cells: [[13, 7]] },
  { map: 'safehouse', char: '=', entry: { tile: 'plank', prop: 'p_floorlamp', solid: true }, cells: [[1, 8]] },
  { map: 'safehouse', char: '~', entry: { tile: 'plank', prop: 'p_clock' }, cells: [[9, 1]] },
  { map: 'safehouse', char: ':', entry: { tile: 'plank', prop: 'p_rug' }, cells: [[9, 3]] },
  { map: 'safehouse', char: ';', entry: { tile: 'plank', prop: 'p_paint' }, cells: [[2, 3]] },
  { map: 'safehouse', char: '@', entry: { tile: 'plank', prop: 'p_window' }, cells: [[14, 3]] },
  /* ---- 员工餐厅：吧台盆栽 + 挂钟 + 软木板 + 窗边餐椅 + 厨房灶台/水槽 ---- */
  { map: 's06_cafe', char: '&', entry: { tile: 'cafeFloor', prop: 'p_plant', solid: true }, cells: [[2, 1], [21, 1]] },
  { map: 's06_cafe', char: '%', entry: { tile: 'cafeFloor', prop: 'p_cabinet', solid: true }, cells: [[22, 1]] },
  { map: 's06_cafe', char: '*', entry: { tile: 'cafeFloor', prop: 'p_chair', solid: true }, cells: [[7, 5], [15, 5], [21, 5]] },
  { map: 's06_cafe', char: '=', entry: { tile: 'cafeFloor', prop: 'p_board', solid: true }, cells: [[22, 2]] },
  { map: 's06_cafe', char: '?', entry: { tile: 'cafeFloor', prop: 'p_boxed', solid: true }, cells: [[18, 1]] },
  { map: 's06_cafe', char: '~', entry: { tile: 'cafeFloor', prop: 'p_clock' }, cells: [[11, 1]] },
  { map: 's06_cafe', char: ':', entry: { tile: 'cafeFloor', prop: 'p_paint' }, cells: [[1, 5], [22, 8]] },
  { map: 's06_cafe', char: '(', entry: { tile: 'kitchen', prop: 'p_stove', solid: true }, cells: [[4, 10]] },
  { map: 's06_cafe', char: ')', entry: { tile: 'kitchen', prop: 'p_sink', solid: true }, cells: [[5, 10]] },
  /* ---- 原型机库房 B-7：金属器材架 + 纸箱 + 布告板 ---- */
  { map: 's06_locker', char: '&', entry: { tile: 'metal', prop: 'p_rackind', solid: true }, cells: [[2, 2], [2, 8]] },
  { map: 's06_locker', char: '%', entry: { tile: 'metal', prop: 'p_boxed', solid: true }, cells: [[16, 2], [14, 10]] },
  { map: 's06_locker', char: '*', entry: { tile: 'metal', prop: 'p_board', solid: true }, cells: [[17, 8]] },
  { map: 's06_locker', char: '~', entry: { tile: 'metal', prop: 'p_clock' }, cells: [[1, 5]] },
  { map: 's06_locker', char: ':', entry: { tile: 'metal', prop: 'p_paint' }, cells: [[6, 8]] },
  /* ---- Site-19 数据库：办公桌椅 + 软木板 + 纸箱 + 盆栽 ---- */
  { map: 's19_data', char: '(', entry: { tile: 'grate', prop: 'p_desk', solid: true }, cells: [[2, 2]] },
  { map: 's19_data', char: ')', entry: { tile: 'grate', prop: 'p_chair', solid: true }, cells: [[1, 2]] },
  { map: 's19_data', char: '*', entry: { tile: 'grate', prop: 'p_board', solid: true }, cells: [[1, 4]] },
  { map: 's19_data', char: '%', entry: { tile: 'grate', prop: 'p_boxed', solid: true }, cells: [[9, 8]] },
  { map: 's19_data', char: '~', entry: { tile: 'grate', prop: 'p_clock' }, cells: [[12, 2]] },
  { map: 's19_data', char: 'z', entry: { tile: 'grate', prop: 'p_plant', solid: true }, cells: [[14, 8]] },
  /* ---- Site-19 中央大厅：挂钟 + 纸箱 + 角落盆栽 ---- */
  { map: 's19_hall', char: '~', entry: { tile: 'labFloor', prop: 'p_clock' }, cells: [[20, 1]] },
  { map: 's19_hall', char: '%', entry: { tile: 'labFloor', prop: 'p_boxed', solid: true }, cells: [[24, 10]] },
  { map: 's19_hall', char: 'z', entry: { tile: 'labFloor', prop: 'p_plant', solid: true }, cells: [[38, 7]] },
  /* ---- 死城 · 珠宝店（少女所在）：玻璃展柜 + 地毯 + 挂画 + 盆栽 ---- */
  { map: 'jrn_city', char: 'W', entry: { tile: 'dirt', prop: 'p_cabinet', solid: true }, cells: [[10, 3], [10, 4]] },
  { map: 'jrn_city', char: 'j', entry: { tile: 'dirt', prop: 'p_plant', solid: true }, cells: [[11, 6]] },
  { map: 'jrn_city', char: 'z', entry: { tile: 'dirt', prop: 'p_rug' }, cells: [[8, 6]] },
  { map: 'jrn_city', char: 'y', entry: { tile: 'dirt', prop: 'p_paint' }, cells: [[6, 3]] },
  { map: 'jrn_city', char: 'E', entry: { tile: 'dirt', prop: 'p_window' }, cells: [[6, 6]] },
  /* ---- 大卖场：入口挂钟 + 库存纸箱 + 盆栽 ---- */
  { map: 'jrn_market', char: '~', entry: { tile: 'sidewalk', prop: 'p_clock' }, cells: [[2, 2]] },
  { map: 'jrn_market', char: '%', entry: { tile: 'sidewalk', prop: 'p_boxed', solid: true }, cells: [[31, 2]] },
  { map: 'jrn_market', char: 'z', entry: { tile: 'sidewalk', prop: 'p_plant', solid: true }, cells: [[1, 4]] },
];

for (const ov of [...PROP_OVERLAYS, ...INDOOR_OVERLAYS]) {
  const m = MAPS[ov.map];
  if (!m) continue;
  m.legend[ov.char] = ov.entry;
  for (const [x, y] of ov.cells) {
    const row = m.rows[y];
    if (!row || x < 0 || x >= row.length) continue;
    m.rows[y] = row.slice(0, x) + ov.char + row.slice(x + 1);
  }
}

export function getMap(id: string): MapDef {
  return MAPS[id];
}
