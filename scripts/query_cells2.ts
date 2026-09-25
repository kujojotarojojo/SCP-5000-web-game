/** 查询指定坐标的原始字符 */
import { MAPS } from '../src/game/maps';
const queries: [string, number, number][] = [
  // greenwater 霓虹：店门缺口两侧
  ['greenwater', 5, 7], ['greenwater', 6, 7], ['greenwater', 8, 7], ['greenwater', 9, 7],
  ['greenwater', 15, 7], ['greenwater', 16, 7], ['greenwater', 18, 7], ['greenwater', 19, 7],
  // greenwater 电视：店内其它格
  ['greenwater', 5, 4], ['greenwater', 10, 4], ['greenwater', 5, 3], ['greenwater', 10, 3], ['greenwater', 5, 5],
  // greenwater 油桶：确认 33,12 不在路线上（校验器没报，应该没问题）
  // jrn_coast 红绿灯：路点旁
  ['jrn_coast', 21, 4], ['jrn_coast', 22, 4], ['jrn_coast', 23, 4], ['jrn_coast', 22, 5], ['jrn_coast', 23, 5], ['jrn_coast', 22, 6], ['jrn_coast', 23, 6],
];
for (const [id, x, y] of queries) {
  const mp: any = (MAPS as any)[id];
  const ch = mp.rows[y][x];
  const leg = mp.legend[ch] || {};
  console.log(`${id} (${x},${y}) = '${ch}'  tile=${leg.tile || '-'} prop=${leg.prop || '-'} solid=${!!leg.solid}`);
}
