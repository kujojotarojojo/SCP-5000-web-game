import { ItemDef } from '../types';

/** 游戏内全部物品定义 */
export const ITEMS: Record<string, ItemDef> = {
  water: {
    id: 'water',
    name: '瓶装水',
    kind: 'consumable',
    desc: '半升装矿泉水，瓶身印着早已不存在的品牌商标。在荒野里，这就是命。',
    effects: { energy: 15 },
  },
  food: {
    id: 'food',
    name: '压缩罐头',
    kind: 'consumable',
    desc: '军用口粮，保质期印到了2035年。讽刺的是，人类未必能活到那时候。',
    effects: { energy: 25, hp: 5 },
  },
  medkit: {
    id: 'medkit',
    name: '军用医疗包',
    kind: 'consumable',
    desc: '含止血带、吗啡注射器和烧伤敷料。说明卡上写着"仅供基金会员工使用"。',
    effects: { hp: 45 },
  },
  battery: {
    id: 'battery',
    name: '备用电池组',
    kind: 'consumable',
    desc: '护具兼容的锂陶瓷电池。标签上的闪电标志还剩一半亮度。',
    effects: { energy: 55 },
  },
  ammo: {
    id: 'ammo',
    name: '步枪弹匣',
    kind: 'ammo',
    desc: '一匣5.56mm弹药。每一发都可能救你的命——或者让你犯下不可挽回的错。',
  },
  crowbar: {
    id: 'crowbar',
    name: '撬棍',
    kind: 'weapon',
    desc: '红色的柄，磨亮的尖端。它撬过门，也……你不想回忆它撬过什么。',
  },
  radio_parts: {
    id: 'radio_parts',
    name: '无线电零件',
    kind: 'key',
    desc: '从废墟里拆下来的电容、线圈和一根天线。足够修好一台老式电台。',
  },
  credentials: {
    id: 'credentials',
    name: '高级职员凭证',
    kind: 'key',
    desc: '4级权限生物特征卡，卡面上是某个再也不会使用它的人的名字。布莱特说它会让你"被机器记住"。',
  },
  briefcase: {
    id: 'briefcase',
    name: '[无法回忆的物品]',
    kind: 'key',
    desc: '你无法描述它。每次看向它，你的记忆就像被手指抹过的湿墨水。你只知道：打开它，跳跃就会发生。',
  },
};
