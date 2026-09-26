/** 校验地图图例引用的 prop 是否已在 SPR 注册（捕捉悬空引用） */
import { readFileSync } from 'fs';
import * as path from 'path';

const GDIR = path.resolve(__dirname, '../src/game');
const sprites = readFileSync(path.join(GDIR, 'sprites.ts'), 'utf8');
const registered = new Set<string>();
for (const m of sprites.matchAll(/add\('([a-z_0-9]+)'/g)) registered.add(m[1]);
for (const m of sprites.matchAll(/SPR\.([a-zA-Z_0-9]+)\s*=/g)) registered.add(m[1]);

const files = ['maps1.ts', 'maps2.ts', 'maps.ts'];
const errors: string[] = [];
for (const f of files) {
  const src = readFileSync(path.join(GDIR, f), 'utf8');
  for (const m of src.matchAll(/prop:\s*'([a-z_0-9]+)'/g)) {
    const p = m[1];
    // p_lamp 这类基名引用：若存在 p_lamp_0/1 帧则可解析为动画（但 draw 门 SPR[propKey] 会挡 → 报警）
    if (!registered.has(p)) {
      if (registered.has(p + '_0') && registered.has(p + '_1')) {
        // 帧基名引用：overworld 渲染门已支持（SPR[propKey] 或 _0/_1 帧对均可解析）
        continue;
      } else {
        errors.push(`${f}: prop '${p}' 完全未注册！`);
      }
    }
  }
}
if (errors.length) {
  console.error('✗ 发现 ' + errors.length + ' 处悬空引用：');
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}
console.log('✓ 所有图例 prop 引用均可解析（' + registered.size + ' 个注册精灵）');
