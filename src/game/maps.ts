/* ============================================================
 * SCP-5000：绝对排斥 —— 地图注册表
 * ============================================================ */

import { MapDef } from './maptypes';
import { MAPS_A } from './maps1';
import { MAPS_B } from './maps2';

export const MAPS: Record<string, MapDef> = { ...MAPS_A, ...MAPS_B };

export function getMap(id: string): MapDef {
  return MAPS[id];
}
