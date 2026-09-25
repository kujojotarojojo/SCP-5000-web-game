#!/usr/bin/env python3
# 地图丰富化补丁 2：jrn_tunnel / jrn_market / jrn_coast / s19_data / hallRows
import io

M2 = '/home/z/my-project/src/game/maps2.ts'
s = io.open(M2, encoding='utf-8').read()

def rep(old, new, cnt=1):
    global s
    assert old in s, 'NOT FOUND: ' + old[:70]
    assert s.count(old) == cnt, 'COUNT %d!=%d: %s' % (s.count(old), cnt, old[:70])
    s = s.replace(old, new, cnt)

def qset(line, x, ch, allow=None):
    st = line.index("'") + 1
    cur = line[st + x]
    if allow is None:
        allow = ['.', 'a', 'r', 's']
    assert cur in allow, 'x%d cur=%r' % (x, cur)
    return line[:st + x] + ch + line[st + x + 1:]

# ============================================================
# 1. jrn_tunnel rows：应急电话亭/故障灯/锥/落线
# ============================================================
old = """      '####################################',
      '#aaaav.....x......x......x.....vaaa#',
      '#aaa............................aaa#',
      '#..K.............oo.............B..#',
      '#........v.......v.......v.........#',
      '#rrrrrr#rrrrrrr#rrrrrrr#rrrrrrr#rrr#',
      '#.....v......v......v..............#',
      '#..................................#',
      '#..C....S........M........K........#',
      '#aaa...........oo...............v..#',
      '#aaa.....x.......x.................#',
      '#aaaav.........................vaaa#',
      '####################################',"""
l = old.split('\n')
# y7: x5 电话亭 E、x32 电话亭 E；y10: x20 故障灯 k；y6: x8/x26 锥 c；y9: x16 落线 w；y2: x28 落线 w
l[7] = qset(l[7], 5, 'E')
l[7] = qset(l[7], 32, 'E')
l[10] = qset(l[10], 20, 'k')
l[6] = qset(l[6], 8, 'c')
l[6] = qset(l[6], 26, 'c')
l[9] = qset(l[9], 18, 'w')
l[2] = qset(l[2], 28, 'w', ['.', 'a'])
new = '\n'.join(l)
rep(old, new)

# tunnel legend
rep("""      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_096' },
      'o': { prop: 'p_car', solid: true },
    },""",
"""      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_096' },
      'o': { prop: 'p_car', solid: true },
      'E': { tile: 'asphalt', prop: 'p_payphone', solid: true },
      'k': { tile: 'asphalt', prop: 'p_spark', solid: true },
      'c': { tile: 'asphalt', prop: 'p_cone', solid: true },
      'w': { tile: 'asphalt', prop: 'p_wires' },
    },""")

# ============================================================
# 2. jrn_market rows：货架/冷柜/收银台/广播/购物车
# ============================================================
old = """      '##################################',
      '#...LL....LL....LL....LL....LL...#',
      '#................................#',
      '#..K............V.............B..#',
      '#................................#',
      '#...LL....LL....LL....LL....LL...#',
      '#................................#',
      '#aaaaaaaCaaaaaaaaaaaaaaaaaaaaaaaa#',
      '#...LL....LL....LL....LL....LL...#',
      '#................................#',
      '#..S...........M.................#',
      '#................................#',
      '#...LL....LL....LL....LL....LL...#',
      '#..K.........x.........x.........#',
      '##################################',"""
l = old.split('\n')
# y10: x4/x5 货架H、x18 货架H；y11: x14 货架H、x20 货架H、x7 购物车u；y13: x20/x26 冷柜F、x30/x31 货架H
# y12: x32 收银台X；y9: x22 购物车u；y1: x33 广播q
l[10] = qset(l[10], 4, 'H'); l[10] = qset(l[10], 5, 'H'); l[10] = qset(l[10], 18, 'H')
l[11] = qset(l[11], 14, 'H'); l[11] = qset(l[11], 20, 'H'); l[11] = qset(l[11], 7, 'u')
l[13] = qset(l[13], 20, 'F'); l[13] = qset(l[13], 26, 'F'); l[13] = qset(l[13], 30, 'H'); l[13] = qset(l[13], 31, 'H')
l[12] = qset(l[12], 32, 'X')
l[9] = qset(l[9], 22, 'u')
l[1] = qset(l[1], 32, 'q')
new = '\n'.join(l)
rep(old, new)

# market legend
rep("""      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_1437' },
      'o': { prop: 'p_stretcher', solid: true },
    },""",
"""      'M': { prop: 'p_console', solid: true, interact: 'doc:doc_1437' },
      'o': { prop: 'p_stretcher', solid: true },
      'H': { tile: 'sidewalk', prop: 'p_shelf', solid: true },
      'F': { tile: 'sidewalk', prop: 'p_freezer', solid: true },
      'X': { tile: 'sidewalk', prop: 'p_checkout', solid: true },
      'q': { tile: 'sidewalk', prop: 'p_pa', solid: true },
      'u': { tile: 'sidewalk', prop: 'p_cart' },
    },""")

# ============================================================
# 3. jrn_coast rows：浮标/路牌/电线杆/残骸
# ============================================================
old = """      '##########################',
      '#~~~~~#....R......#..S...#',
      '#~~~~~#....R......#......#',
      '#~~~~~#....p.......C..O..#',
      '#~~~~~#....p.............#',
      '#..g..#....p.......#.....#',
      '#..g...x...p.......#..O..#',
      '#...x......p.......#.....#',
      '#..g..#....p.......#..O..#',
      '#..g..#....p.......#.....#',
      '#..g..#....p.......#.....#',
      '#~~~~~#....p.......#.....#',
      '#~~~~~#....p.......#.....#',
      '##########################',"""
l = old.split('\n')
# 水面浮标 U：y1 x2、y2 x4、y5 x1；路牌 i：y10 x7；电线杆 P：y12 x24；残骸 b：y5 x8、y6 x23
l[1] = qset(l[1], 2, 'U', ['~'])
l[2] = qset(l[2], 2, 'U', ['~'])
l[2] = qset(l[2], 4, 'U', ['~'])
l[10] = qset(l[10], 7, 'i', ['.', 'g'])
l[12] = qset(l[12], 24, 'P', ['.', 'g'])
l[5] = qset(l[5], 8, 'b', ['.', 'g'])
l[6] = qset(l[6], 23, 'b', ['.', 'g', 'x'])
new = '\n'.join(l)
rep(old, new)

# coast legend
rep("""      'R': { prop: 'p_radio', solid: true, interact: 'script:coastRadioUse' },
      'O': { prop: 'p_crate', solid: true, interact: 'script:boatGo' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
    },""",
"""      'R': { prop: 'p_radio', solid: true, interact: 'script:coastRadioUse' },
      'O': { prop: 'p_crate', solid: true, interact: 'script:boatGo' },
      'S': { prop: 'p_save', solid: true, interact: 'save' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'U': { tile: 'water', solid: true, prop: 'p_buoy' },
      'i': { tile: 'dirt', prop: 'p_sign', solid: true },
      'P': { tile: 'dirt', prop: 'p_pole', solid: true },
      'b': { tile: 'dirt', prop: 'p_bones' },
    },""")

# ============================================================
# 4. s19_data rows：服务器阵列/终端/摄像头/灭火器
# ============================================================
old = """      '################',
      '#......KK......#',
      '#..............#',
      '#....MMMM......#',
      '#....MMMM......#',
      '#..............#',
      '#..C...........#',
      '#..............#',
      '#..............#',
      '#######DD#######',"""
l = old.split('\n')
# 服务器 V：y1 x13/x14、y4 x13/x14；终端 T：y7 x11；摄像头 A：y1 x1；灭火器 E：y6 x1
l[1] = qset(l[1], 13, 'V'); l[1] = qset(l[1], 14, 'V'); l[1] = qset(l[1], 1, 'A')
l[4] = qset(l[4], 13, 'V'); l[4] = qset(l[4], 14, 'V')
l[7] = qset(l[7], 11, 'T')
l[6] = qset(l[6], 1, 'E')
new = '\n'.join(l)
rep(old, new)

# s19_data legend
rep("""      'M': { prop: 'p_console', solid: true, interact: 'script:s19Data' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:sedative' },
    },""",
"""      'M': { prop: 'p_console', solid: true, interact: 'script:s19Data' },
      'C': { prop: 'p_charger', solid: true, interact: 'charge' },
      'K': { prop: 'p_crate', solid: true, interact: 'item:sedative' },
      'V': { tile: 'grate', prop: 'p_server', solid: true },
      'T': { tile: 'grate', prop: 'p_terminal', solid: true },
      'A': { tile: 'grate', prop: 'p_camera', solid: true },
      'E': { tile: 'grate', prop: 'p_exting', solid: true },
    },""")

# ============================================================
# 5. hallRows 生成器：Site-19 大厅设施
# ============================================================
rep("""  // 大厅散布
  g[8][6] = 'R'; g[8][30] = 'R'; g[9][15] = 'b'; g[9][22] = 'v';
  g[7][35] = 'C'; g[9][4] = 'K';""",
"""  // 大厅散布
  g[8][6] = 'R'; g[8][30] = 'R'; g[9][15] = 'b'; g[9][22] = 'v';
  g[7][35] = 'C'; g[9][4] = 'K';
  // 设施细节：服务器/终端/摄像头/灭火器/阀门/故障灯/海报
  // （避开 y8 主通道 x12-31、y4-y6 东侧走廊、精英巡逻 y4 x16-22）
  const hlProps: [string, number, number][] = [
    ['V', 2, 7], ['V', 3, 7],
    ['T', 8, 7], ['T', 13, 10],
    ['A', 1, 1], ['A', 38, 1],
    ['E', 10, 10], ['E', 25, 10],
    ['k', 5, 10], ['k', 33, 10],
    ['W', 16, 10],
    ['s', 1, 10],
  ];
  for (const [pc, px, py] of hlProps) {
    if (g[py] && g[py][px] === '.') g[py][px] = pc;
  }""")

# s19_hall legend（hallRows 用）
rep("""      'b': { tile: 'labFloor', prop: 'p_blood' },
      'R': { tile: 'labFloor', prop: 'p_rubble' },
    },
    rows: hallRows,""",
"""      'b': { tile: 'labFloor', prop: 'p_blood' },
      'R': { tile: 'labFloor', prop: 'p_rubble' },
      'V': { tile: 'labFloor', prop: 'p_server', solid: true },
      'T': { tile: 'labFloor', prop: 'p_terminal', solid: true },
      'A': { tile: 'labFloor', prop: 'p_camera', solid: true },
      'E': { tile: 'labFloor', prop: 'p_exting', solid: true },
      'k': { tile: 'labFloor', prop: 'p_spark', solid: true },
      'W': { tile: 'labFloor', prop: 'p_valve', solid: true },
      's': { tile: 'labFloor', prop: 'p_poster', solid: true },
    },
    rows: hallRows,""")

io.open(M2, 'w', encoding='utf-8').write(s)
print('maps2 part2 OK')
