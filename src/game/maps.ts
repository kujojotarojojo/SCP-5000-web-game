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

for (const ov of PROP_OVERLAYS) {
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
