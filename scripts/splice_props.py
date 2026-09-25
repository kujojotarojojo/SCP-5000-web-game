#!/usr/bin/env python3
# 把 props_a.ts / props_b.ts 的精灵定义拼入 sprites.ts，并注册到 initSprites()
import io, re

SPR = '/home/z/my-project/src/game/sprites.ts'
with io.open(SPR, 'r', encoding='utf-8') as f:
    src = f.read()

with io.open('/home/z/my-project/scripts/props_a.ts', 'r', encoding='utf-8') as f:
    pa = f.read()
with io.open('/home/z/my-project/scripts/props_b.ts', 'r', encoding='utf-8') as f:
    pb = f.read()

# 1) 在注册表注释前插入道具定义
anchor = "/* ============================================================\n * 注册表\n * ============================================================ */"
assert anchor in src, 'anchor not found'
src = src.replace(anchor, pa + '\n' + pb + '\n' + anchor, 1)

# 2) 在 initSprites 的道具注册末尾（add('p_stand'...) 之后）追加注册
reg_anchor = "  add('p_stand', PROP_STAND);"
assert reg_anchor in src, 'reg anchor not found'
regs = """  add('p_stand', PROP_STAND);
  // ---- 扩展包 A：荒野 / 公路 / 城镇 ----
  add('p_cactus', PROP_CACTUS);
  add('p_skull', PROP_SKULL);
  add('p_rockS', PROP_ROCKS);
  add('p_sign', PROP_SIGN);
  add('p_billboard', PROP_BILLBOARD);
  add('p_pole', PROP_POLE);
  add('p_bones', PROP_BONES);
  add('p_cone', PROP_CONE);
  add('p_barrier', PROP_BARRIER);
  add('p_mile', PROP_MILE);
  add('p_wires', PROP_WIRES);
  add('p_bench', PROP_BENCH);
  add('p_mailbox', PROP_MAILBOX);
  add('p_trash', PROP_TRASH);
  add('p_cart', PROP_CART);
  add('p_busstop', PROP_BUSSTOP);
  add('p_news', PROP_NEWS);
  add('p_lamp_0', PROP_LAMP_0);
  add('p_lamp_1', PROP_LAMP_1);
  add('p_flag_0', PROP_FLAG_0);
  add('p_flag_1', PROP_FLAG_1);
  add('p_tumble_0', PROP_TUMBLE_0);
  add('p_tumble_1', PROP_TUMBLE_1);
  add('p_crow_0', PROP_CROW_0);
  add('p_crow_1', PROP_CROW_1);
  // ---- 扩展包 B：设施 / 海岸 / 隧道 / 卖场 ----
  add('p_server_0', PROP_SERVER_0);
  add('p_server_1', PROP_SERVER_1);
  add('p_terminal_0', PROP_TERM_0);
  add('p_terminal_1', PROP_TERM_1);
  add('p_camera_0', PROP_CAM_0);
  add('p_camera_1', PROP_CAM_1);
  add('p_exting', PROP_EXTING);
  add('p_poster', PROP_POSTER);
  add('p_pipeH', PROP_PIPEH);
  add('p_valve', PROP_VALVE);
  add('p_spark_0', PROP_SPARK_0);
  add('p_spark_1', PROP_SPARK_1);
  add('p_buoy', PROP_BUOY);
  add('p_payphone', PROP_PAYPHONE);
  add('p_shelf', PROP_SHELF);
  add('p_freezer', PROP_FREEZER);
  add('p_checkout', PROP_CHECKOUT);
  add('p_pa', PROP_PA);"""
src = src.replace(reg_anchor, regs, 1)

with io.open(SPR, 'w', encoding='utf-8') as f:
    f.write(src)

# 3) 校验行宽一致性（新道具字符画每行长度）
bad = []
for m in re.finditer(r'const (PROP_\w+) = \[(.*?)\];', pa + pb, re.S):
    name, body = m.group(1), m.group(2)
    rows = re.findall(r"'([^']*)'", body)
    ws = set(len(r) for r in rows)
    if len(ws) > 1:
        bad.append((name, sorted(ws)))
if bad:
    print('WIDTH MISMATCH:', bad)
else:
    print('props spliced OK, all widths consistent')
