/* 精灵数据校验：静态解析 sprites.ts，检查每个 const 块内行宽一致性 */
import * as fs from 'fs';

const src = fs.readFileSync('src/game/sprites.ts', 'utf8')
  + fs.readFileSync('src/game/battle_art.ts', 'utf8');
const re = /const ([A-Z0-9_]+) = \[([\s\S]*?)\];/g;
let m: RegExpExecArray | null;
let bad = 0;
let total = 0;
while ((m = re.exec(src))) {
  const name = m[1];
  const rows = (m[2].match(/'[^']*'/g) || []).map((s) => s.slice(1, -1));
  if (rows.length === 0) continue;
  total++;
  const widths = new Set(rows.map((r) => r.length));
  if (widths.size > 1) {
    bad++;
    const w = [...widths].join('/');
    const detail = rows.map((r, i) => (r.length !== Math.max(...[...widths]) ? `  行${i}:${r.length} "${r}"` : '')).filter(Boolean).join('\n');
    console.error(`✗ ${name} (${rows.length}行) 行宽不一致: ${w}\n${detail}`);
  } else {
    console.log(`✓ ${name} ${[...widths][0]}×${rows.length}`);
  }
}
console.log(`\n共 ${total} 个精灵，${bad} 个异常`);
process.exit(bad ? 1 : 0);
