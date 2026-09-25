/** 查询指定坐标的原始字符（用于新图例 tile 继承） */
import { MAPS } from '../src/game/maps';

const queries: [string, number, number][] = [
  // wild_road
  ['wild_road', 36, 10], ['wild_road', 4, 5], ['wild_road', 20, 10],
  // greenwater
  ['greenwater', 7, 7], ['greenwater', 17, 7], ['greenwater', 33, 12], ['greenwater', 9, 4],
  // jrn_city
  ['jrn_city', 11, 10], ['jrn_city', 25, 11], ['jrn_city', 14, 13], ['jrn_city', 29, 12],
  ['jrn_city', 6, 3], ['jrn_city', 28, 4], ['jrn_city', 20, 12], ['jrn_city', 22, 3], ['jrn_city', 31, 13],
  // jrn_market
  ['jrn_market', 5, 9], ['jrn_market', 24, 2], ['jrn_market', 17, 11],
  // jrn_desert
  ['jrn_desert', 21, 5], ['jrn_desert', 5, 10], ['jrn_desert', 30, 13],
  // jrn_coast
  ['jrn_coast', 20, 4], ['jrn_coast', 9, 8],
  // jrn_tunnel
  ['jrn_tunnel', 30, 3], ['jrn_tunnel', 6, 8],
  // s62c_deep
  ['s62c_deep', 8, 6], ['s62c_deep', 16, 8], ['s62c_deep', 5, 13],
  // s19_hall
  ['s19_hall', 8, 8], ['s19_hall', 30, 6], ['s19_hall', 36, 3], ['s19_hall', 5, 10],
  // s19_data
  ['s19_data', 13, 6],
  // s06_corridor
  ['s06_corridor', 22, 4], ['s06_corridor', 32, 5],
];

const byMap: Record<string, string> = {};
for (const [id, x, y] of queries) {
  const mp: any = (MAPS as any)[id];
  const ch = mp.rows[y][x];
  const leg = mp.legend[ch] || {};
  byMap[id] = byMap[id] || '';
  console.log(`${id} (${x},${y}) = '${ch}'  tile=${leg.tile || '-'} prop=${leg.prop || '-'}`);
}
