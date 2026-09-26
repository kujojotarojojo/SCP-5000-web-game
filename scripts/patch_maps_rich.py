#!/usr/bin/env python3
# 地图丰富化补丁：为 9 张地图注入 SCP-5000 世界观细节道具
# 所有放置点已核对：避开剧情模式路线格、触发区、巡逻线、门与交互物
import io

M1 = '/home/z/my-project/src/game/maps1.ts'
M2 = '/home/z/my-project/src/game/maps2.ts'

def load(p):
    return io.open(p, encoding='utf-8').read()

def save(p, s):
    io.open(p, 'w', encoding='utf-8').write(s)

def rep(src, old, new, cnt=1):
    assert old in src, 'NOT FOUND: ' + old[:70]
    assert src.count(old) == cnt, 'COUNT %d!=%d: %s' % (src.count(old), cnt, old[:70])
    return src.replace(old, new, cnt)

def setch(rows_src, y, x, ch, allow):
    """在字面量 rows 列表里替换 (y,x) 字符；rows_src 为该 rows 数组源文本"""
    import re
    lines = rows_src.split('\n')
    idx = None
    ln = 0
    for i, l in enumerate(lines):
        if l.strip().startswith("'#") or l.strip().startswith("'#"):
            if ln == y:
                idx = i
                break
            ln += 1
    assert idx is not None, 'row %d not found' % y
    line = lines[idx]
    st = line.index("'") + 1
    cur = line[st + x]
    assert cur in allow, '(%d,%d) cur=%r not in %r' % (y, x, cur, allow)
    lines[idx] = line[:st + x] + ch + line[st + x + 1:]
    return '\n'.join(lines)

# ============================================================
# maps1.ts
# ============================================================
s = load(M1)

# ---- 1. wildRows 生成器：公路沿途细节 ----
s = rep(s, """  // 物资
  g[2][3] = 'K'; g[12][36] = 'B';""",
"""  // 物资
  g[2][3] = 'K'; g[12][36] = 'B';
  // 公路沿途细节：电线杆/里程桩/仙人掌/骨骸/路牌/广告牌/锥/落线/破旗
  // （避开 y=9 主走廊与触发区 x18-21/y5-10、x30-34/y9-11）
  const wildProps: [string, number, number][] = [
    ['P', 5, 7], ['P', 11, 11], ['P', 23, 7], ['P', 29, 11], ['P', 35, 6],
    ['m', 8, 10], ['m', 27, 8],
    ['C', 3, 12], ['C', 15, 5], ['C', 33, 4], ['C', 37, 13],
    ['b', 12, 13], ['b', 26, 12], ['b', 32, 3],
    ['i', 20, 12], ['i', 36, 5],
    ['A', 2, 5],
    ['c', 28, 10], ['c', 31, 12],
    ['w', 10, 8], ['w', 24, 10],
    ['f', 14, 12],
  ];
  for (const [pc, px, py] of wildProps) {
    if (g[py] && g[py][px] !== '#') g[py][px] = pc;
  }""")

# ---- wild_road legend ----
s = rep(s, """      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:food' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
    },
    enc: { rate: 0.11, pool: 'wild' },""",
"""      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:food' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'P': { tile: 'grass', prop: 'p_pole', solid: true },
      'm': { tile: 'grass', prop: 'p_mile', solid: true },
      'C': { tile: 'grass', prop: 'p_cactus', solid: true },
      'b': { tile: 'grass', prop: 'p_bones' },
      'i': { tile: 'grass', prop: 'p_sign', solid: true },
      'A': { tile: 'grass', prop: 'p_billboard', solid: true },
      'c': { tile: 'grass', prop: 'p_cone', solid: true },
      'w': { tile: 'grass', prop: 'p_wires' },
      'f': { tile: 'grass', prop: 'p_flag_0', solid: true },
    },
    enc: { rate: 0.11, pool: 'wild' },""")

# ---- 2. gwRows 生成器：绿水镇街景 ----
s = rep(s, """  // 街景
  g[13][8] = 'T'; g[13][27] = 'T'; g[1][18] = 'T';""",
"""  // 街景
  g[13][8] = 'T'; g[13][27] = 'T'; g[1][18] = 'T';
  // 城镇细节：路灯/长椅/邮筒/垃圾桶/购物车/公交站/报纸
  // （避开剧情路线：y7-y10 的 x7-22、x28-34 走廊与建筑内部）
  const gwProps: [string, number, number][] = [
    ['L', 5, 7], ['L', 24, 7], ['L', 30, 7],
    ['L', 8, 12], ['L', 14, 12], ['L', 20, 12], ['L', 26, 12], ['L', 32, 12],
    ['h', 10, 13], ['h', 22, 13],
    ['o', 3, 7],
    ['t', 12, 7], ['t', 26, 12],
    ['u', 33, 13],
    ['Q', 3, 12],
    ['n', 15, 9], ['n', 23, 8], ['n', 9, 13],
  ];
  for (const [pc, px, py] of gwProps) {
    if (g[py] && g[py][px] !== '#') g[py][px] = pc;
  }""")

# ---- greenwater legend ----
s = rep(s, """      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_journal1' },
      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:ration' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
    },""",
"""      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_journal1' },
      'K': { tile: 'dirt', prop: 'p_crate', solid: true, interact: 'item:ration' },
      'B': { tile: 'dirt', prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'L': { tile: 'sidewalk', prop: 'p_lamp', solid: true },
      'h': { tile: 'grass', prop: 'p_bench', solid: true },
      'o': { tile: 'sidewalk', prop: 'p_mailbox', solid: true },
      't': { tile: 'sidewalk', prop: 'p_trash', solid: true },
      'u': { tile: 'grass', prop: 'p_cart' },
      'Q': { tile: 'sidewalk', prop: 'p_busstop', solid: true },
      'n': { tile: 'road', prop: 'p_news' },
    },""")

# ---- 3. s06_corridor：贴墙设施（y1/y7，避开 y3 玩家走廊与巡逻行） ----
old_rows = """      '####################################',
      '#..P....L....P.......P.....L....P..#',
      '#..................................#',
      '#..b..........R........R........b..#',
      '#..................................#',
      '#....,,,,.....,,,,......,,,,.......#',
      '#..................................#',
      '#....K.......R..........R......K...#',
      '####################################',"""
new_rows = old_rows
# y1: x22 加故障灯 k；y7: x2 灭火器 E、x8 海报 s、x20 阀门 W（引号内坐标）
l = new_rows.split('\n')
def qset(line, x, ch):
    st = line.index("'") + 1
    assert line[st + x] == '.', '(%r) x%d cur=%r' % (line[:14], x, line[st + x])
    return line[:st + x] + ch + line[st + x + 1:]
l[1] = qset(l[1], 22, 'k')
l[7] = qset(l[7], 2, 'E')
l[7] = qset(l[7], 8, 's')
l[7] = qset(l[7], 20, 'W')
new_rows = '\n'.join(l)
s = rep(s, old_rows, new_rows)
s = rep(s, """      'P': { prop: 'p_pipe', solid: true },
    },""",
"""      'P': { prop: 'p_pipe', solid: true },
      'E': { prop: 'p_exting', solid: true },
      's': { prop: 'p_poster', solid: true },
      'W': { prop: 'p_valve', solid: true },
      'k': { prop: 'p_spark', solid: true },
    },""")

# ---- 4. s06_hall：贴墙设施（y1/y8，避开 y5 玩家走廊与 y3/y7 巡逻） ----
old_rows = """      '######################################',
      '#....b.......E.......................#',
      '#####..........................C...###',
      '#####..............................###',
      '#####..............................###',
      '#....................................#',
      '#####..............................###',
      '#####..........................b...###',
      '#..............b..........E..........#',
      '######################################',"""
l = old_rows.split('\n')
# y1: x1 终端 T、x33 故障灯 k、x35 摄像头 A；y8: x1 灭火器 E、x20 阀门 W、x36 海报 s
l[1] = qset(l[1], 1, 'T')
l[1] = qset(l[1], 33, 'k')
l[1] = qset(l[1], 35, 'A')
l[8] = qset(l[8], 1, 'E')
l[8] = qset(l[8], 20, 'W')
l[8] = qset(l[8], 36, 's')
new_rows = '\n'.join(l)
s = rep(s, old_rows, new_rows)
s = rep(s, """      'E': { prop: 'p_console', solid: true, interact: 'doc:doc_evac' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
    },""",
"""      'E': { prop: 'p_console', solid: true, interact: 'doc:doc_evac' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'b': { tile: 'labFloor', prop: 'p_blood' },
      'T': { prop: 'p_terminal', solid: true },
      'k': { prop: 'p_spark', solid: true },
      'A': { prop: 'p_camera', solid: true },
      'W': { prop: 'p_valve', solid: true },
      's': { prop: 'p_poster', solid: true },
    },""")

save(M1, s)
print('maps1 OK')

# ============================================================
# maps2.ts
# ============================================================
s = load(M2)

# ---- 5. desertRows 生成器：荒漠细节 ----
s = rep(s, """  grid[2][4] = 'K'; grid[13][36] = 'B'; grid[5][16] = 'N';
  grid[5][18] = 'F';   // GOC 篝火营地""",
"""  grid[2][4] = 'K'; grid[13][36] = 'B'; grid[5][16] = 'N';
  grid[5][18] = 'F';   // GOC 篝火营地
  // 荒漠细节：仙人掌/骨骸/石堆/里程碑/路牌/锥/电线杆/破旗
  // （避开 y=7 横穿线、x16-17 竖路、x22-23 触发区、GOC 营地）
  const dsProps: [string, number, number][] = [
    ['P', 3, 3], ['P', 34, 12],
    ['C', 7, 3], ['C', 12, 12], ['C', 28, 3], ['C', 36, 10], ['C', 25, 13], ['C', 33, 5],
    ['b', 10, 5], ['b', 30, 12], ['b', 13, 9],
    ['R', 5, 11], ['R', 28, 9], ['R', 36, 13],
    ['m', 14, 5], ['m', 24, 5],
    ['i', 26, 4], ['i', 9, 10],
    ['c', 17, 12], ['c', 23, 12],
    ['f', 7, 5],
  ];
  for (const [pc, px, py] of dsProps) {
    if (grid[py] && grid[py][px] !== '#') grid[py][px] = pc;
  }""")

# ---- jrn_desert legend ----
s = rep(s, """      'F': { prop: 'p_fire_0', solid: true, interact: 'script:gocFire' },
      'G': { tile: 'dirt' },
    },""",
"""      'F': { prop: 'p_fire_0', solid: true, interact: 'script:gocFire' },
      'G': { tile: 'dirt' },
      'P': { tile: 'sand', prop: 'p_pole', solid: true },
      'C': { tile: 'sand', prop: 'p_cactus', solid: true },
      'b': { tile: 'sand', prop: 'p_bones' },
      'R': { tile: 'sand', prop: 'p_rockS', solid: true },
      'm': { tile: 'sand', prop: 'p_mile', solid: true },
      'i': { tile: 'sand', prop: 'p_sign', solid: true },
      'c': { tile: 'road', prop: 'p_cone', solid: true },
      'f': { tile: 'sand', prop: 'p_flag_0', solid: true },
    },""")

# ---- 6. cityRows 生成器：死城街景 ----
s = rep(s, """  grid[3][8] = 'J'; grid[3][9] = 'J'; grid[4][8] = 'J'; grid[4][9] = 'J';   // 柜台
  grid[5][7] = 'K'; grid[13][30] = 'B';""",
"""  grid[3][8] = 'J'; grid[3][9] = 'J'; grid[4][8] = 'J'; grid[4][9] = 'J';   // 柜台
  grid[5][7] = 'K'; grid[13][30] = 'B';
  // 死城街景：路灯/长椅/邮筒/垃圾桶/购物车/锥/公交站/报纸
  // （避开 y=9 横穿线、x15-19 触发区、珠宝店与少女）
  const ctProps: [string, number, number][] = [
    ['L', 2, 7], ['L', 4, 11], ['L', 31, 7], ['L', 33, 12], ['L', 2, 3], ['L', 4, 13],
    ['h', 6, 12], ['h', 21, 12],
    ['o', 33, 3],
    ['t', 28, 12], ['t', 15, 13],
    ['u', 24, 13],
    ['c', 26, 11],
    ['Q', 31, 13],
    ['n', 10, 10], ['n', 20, 12],
  ];
  for (const [pc, px, py] of ctProps) {
    if (grid[py] && grid[py][px] !== '#') grid[py][px] = pc;
  }""")

# ---- jrn_city legend ----
s = rep(s, """      'J': { prop: 'p_jewel', solid: true },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
    },""",
"""      'J': { prop: 'p_jewel', solid: true },
      'K': { prop: 'p_crate', solid: true, interact: 'item:medkit' },
      'B': { prop: 'p_barrel', solid: true, interact: 'item:battery' },
      'L': { tile: 'sidewalk', prop: 'p_lamp', solid: true },
      'h': { tile: 'asphalt', prop: 'p_bench', solid: true },
      'o': { tile: 'sidewalk', prop: 'p_mailbox', solid: true },
      't': { tile: 'asphalt', prop: 'p_trash', solid: true },
      'u': { tile: 'asphalt', prop: 'p_cart' },
      'c': { tile: 'asphalt', prop: 'p_cone', solid: true },
      'Q': { tile: 'sidewalk', prop: 'p_busstop', solid: true },
      'n': { tile: 'asphalt', prop: 'p_news' },
    },""")

save(M2, s)
print('maps2 part1 OK')
