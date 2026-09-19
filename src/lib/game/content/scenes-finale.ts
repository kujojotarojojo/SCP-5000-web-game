import { EndingKind } from '../types';
import { Choice, GameSnapshot, Scene } from '../types';
import { DOC_LIST } from './documents';

const BG = {
  database: '/images/scenes/database.png',
  pit: '/images/scenes/pit.png',
  endingA: '/images/scenes/ending_a.png',
  endingB: '/images/scenes/ending_b.png',
};

/** 终章：Site-62C */
export const FINALE_SCENES: Scene[] = [
  {
    id: 'f1_descend',
    chapter: 'finale',
    bg: BG.database,
    location: 'Site-62C · 前哨电梯井',
    chapterCard: {
      no: '终章',
      title: 'Site-62C',
      subtitle: '第 17 天?? · 地下六百米',
    },
    text: [
      '前哨电梯井是一部垂直的六百米墓碑。电梯轿厢在上个月就砸到了井底，只剩四根扭曲的导轨像拔掉羽毛的翅膀。',
      '两条路：顺着导轨间的检修梯攀爬下去——六百米的垂直 ladder，护具的液压会辅助你，但你必须自己完成每一次锁定；或者，走螺旋应急楼梯——安全，但要多花六个小时，而且在那个深度，"多花的时间"是会用理智计价的。',
      '你最后检查了一遍装备。罗盘的指针指向正下方，烫得几乎握不住。公文包在你手边，安静得像一个还没讲完的笑话。',
    ],
    choices: [
      {
        id: 'climb',
        label: '【攀爬导轨 · 穿戴锁定辅助】',
        next: 'f1_climb_result',
        minigame: {
          kind: 'qte_climb',
          title: '深井攀爬',
          desc: '在时限内完成每一次锚点锁定。失误过多将从导轨上跌落。',
          onSuccess: 'f1_climb_result',
          onFail: 'f1_climb_fail',
          successEffects: { energy: -18, hp: -8 },
          failEffects: { hp: -20, energy: -20 },
        },
      },
      {
        id: 'stairs',
        label: '走螺旋应急楼梯',
        sub: '慢。台阶上有前任者留下的字条，越往下越密',
        effects: { energy: -15, sanity: -12, day: 1 },
        result: [
          '六百米的螺旋，一万两千级台阶。第七百级开始，台阶的扶手上出现了手写字条："还有多远"。第九百级："别数台阶了"。第三千级："我听见唱歌了"。第五千级只有三个字："它在等"。',
          '最后一级台阶的字条最新，墨迹几乎没干："如果你也走到这里——替我看看它长什么样。"没有署名。你把字条折好放进护具，像放进一块拼图。',
        ],
        next: 'f2_gauntlet',
      },
    ],
  },
  {
    id: 'f1_climb_fail',
    chapter: 'finale',
    bg: BG.database,
    location: 'Site-62C · 电梯井 · 440米处',
    text: [
      '你在四百四十米处错失了一次锁定。液压辅助的抓臂在锈蚀的导轨上打滑，你整个人荡向井壁，肩甲和岩石碰撞出一条四米长的火花轨迹，最后靠应急挂钩才吊住。',
      '挂钩在头顶发出令人不安的呻吟。你悬在黑暗里，上不见天，下不见底，只听见自己的呼吸在面罩里撞来撞去。',
      '护具弹出一行冷静到刻薄的建议：【建议：冷静。建议：换用右侧辅助臂。建议：不要往下看。】你照做了。二十分钟后，你的脚终于踩到了井底。',
    ],
    choices: [
      {
        id: 'go',
        label: '揉揉肩膀，继续前进。',
        next: 'f2_gauntlet',
      },
    ],
  },
  {
    id: 'f1_climb_result',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · B-4 层走廊',
    text: [
      '导轨攀爬的最后一百米几乎是垂直的祈祷。当你的脚踩到井底时，护具的液压系统发出一声漫长的、如释重负的叹息。',
      'B-4层的走廊结构和上面的世界完全不同——墙体从混凝土变成了某种一体成型的黑色物质，触感像骨头又像凝固的夜。这里的照明系统还活着，但光的方式不对：光是"成块"出现的，一块一块悬浮在半空，像被冻结的闪电。',
      '走廊尽头是两扇青铜色的巨门。门缝里透出红光，一明，一暗，一明，一暗——那个节奏不是电路的节奏。是呼吸的节奏。',
      '然后你听见门后传来了那个声音。细小的、多个声部叠加的、像用玻璃碎片唱歌一样的——歌唱。',
    ],
    onEnter: { sanity: -10 },
    choices: [
      {
        id: 'push',
        label: '推开门。',
        next: 'f2_gauntlet',
      },
    ],
  },
  {
    id: 'f2_gauntlet',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · SCP-579 收容前厅',
    text: [
      '门后是一座教堂规模的空腔。横跨空腔的步道尽头，就是579收容室的入口——一个贴满封条的、边缘正在渗出暗红色光的舱门。',
      '但步道上站满了它们。',
      '七个。也许九个——它们闪烁的频率让你的护具无法完成计数。苍白的陶瓷躯体，成排地站在步道两侧，像一场婚礼的仪仗，又像一支等待指挥的合唱团。你在门口出现的瞬间，所有的头颅同时转向了你。',
      '【警告：复数实体 · 排斥场无效 · 唯一已知弱点：直接注视】',
      '【检测到收容室舱门：需在实体触及你之前抵达。舱门正在执行延迟解锁程序】',
      '唱歌声停了。它们在等你眨眼。',
    ],
    onEnter: { sanity: -15 },
    choices: [
      {
        id: 'gaze',
        label: '【凝视队列 · 向舱门推进】',
        next: 'f2_after_gaze',
        minigame: {
          kind: 'gaze2',
          title: '凝视队列',
          desc: '按住【凝视】冻结闪烁者并恢复理智，松开则它们逼近。在理智耗尽前抵达收容舱门。它们会闪烁——注视中断的瞬间，不要浪费时间。',
          onSuccess: 'f3_579',
          onFail: 'f2_caught',
          successEffects: { sanity: -15, energy: -12 },
          failEffects: { hp: -30, sanity: -10 },
        },
      },
    ],
  },
  {
    id: 'f2_after_gaze',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · 收容前厅 · 舱门前',
    text: [
      '你最后一步跨进舱门，反手砸下紧急封闭杆。三秒钟后，第一只闪烁者的陶瓷手掌拍在观察窗上——整扇舱窗布满蛛网裂纹，但没有碎。',
      '它们排成一排贴在窗外，头颅抵着玻璃，用那种没有瞳孔的方式"看"着你。然后，极其缓慢地，它们不再动了——像失去兴趣，像收到指令，像一场演出的谢幕。',
      '你滑坐在地上，允许自己抖了整整一分钟。然后你抬起头，看见了你这一路走来一直在找的东西。',
      '收容室的正中央，是一个坑。',
    ],
    choices: [
      {
        id: 'look',
        label: '走到坑边。',
        next: 'f3_579',
      },
    ],
  },
  {
    id: 'f2_caught',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · 收容前厅',
    text: [
      '最前方那个实体在你眨眼的间隙里跨过了大半个步道。你被一只冰冷的、陶瓷质感的手攥住小腿甲，整个人钉在原地——它的力气不是肌肉的力量，是"你必须停下"这个概念本身在攥你。',
      '你用撬棍砸它的手臂。第一下，纹丝不动。第二下，出现裂纹。第三下，它碎了——像花瓶，不像生物。碎片的断面上密密麻麻全是极小的人脸。',
      '你退回门口，血从你的护具裂缝里渗出来。前面的步道上，剩下的实体依然安静地站在红光里，等着下一次眨眼。',
    ],
    choices: [
      {
        id: 'retry',
        label: '包扎。深呼吸。再来一次。',
        sub: '【再次凝视队列】',
        effects: { sanity: -5 },
        next: 'f3_579',
        minigame: {
          kind: 'gaze2',
          title: '凝视队列（重试）',
          desc: '按住【凝视】冻结它们，松开则它们逼近。抵达舱门即成功。',
          onSuccess: 'f3_579',
          onFail: 'f2_caught',
          successEffects: { sanity: -15, energy: -12 },
          failEffects: { hp: -30, sanity: -10 },
        },
      },
    ],
  },
  {
    id: 'f3_579',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · SCP-579 收容室 · 深坑边缘',
    checkpoint: true,
    text: [
      '坑的直径约三十米，边缘被某种黑色的、会自己缓慢蠕动的密封材料加固过。它没有底。你往下看了三秒，护具主动关闭了你的深度视觉——它告诉你，"底部"这个概念在那下面不成立。',
      '坑边的终端还亮着。你刷了布莱特的凭证，4级权限展开成了5级。两份文件自动弹了出来：SCP-579的档案，和一份署名为"P. 威尔逊"的日志。',
      '后者你从来没写过。字迹是你的。日期是明天。',
      '你把两份文件都存进护具。然后你站在坑边，公文包在你手里轻轻震颤，像一个憋了太久笑话的人。罗盘的指针不再旋转——它指向坑，笔直，滚烫，如释重负。',
      '护具的面罩上浮出最后一行系统提示：【执行与否由穿戴者决定 · 该决定无参考先例 · 祝好运，技师】',
    ],
    onEnter: { docs: ['doc_579', 'doc_journal2'], sanity: -10 },
    choices: [
      {
        id: 'throw',
        label: '打开公文包，将它投入深渊。',
        sub: '两个否定，也许等于一次肯定',
        next: 'f4_throw',
      },
      {
        id: 'sit',
        label: '放下公文包，在坑边坐下。',
        sub: '你走了这么远。你开始怀疑自己有没有资格替所有人做决定',
        next: 'f4_sit',
      },
    ],
  },
  {
    id: 'f4_throw',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · SCP-579 收容室 · 深坑边缘',
    text: [
      '你按下了凹扣。公文包的锁扣弹开的一瞬间，你的记忆像沙堡遇到了涨潮——你感觉到某些东西正在被冲走：绿水镇的名字、布莱特的吊坠、那个加油站的华尔兹……它们在褪色，而你甚至无法挽留，因为挽留它们的那部分你，也在褪色。',
      '你必须现在扔。在"皮特罗·威尔逊"这个概念彻底流干之前。',
      '护具把投掷辅助程序挂载到了你的右臂：一次干净的抛掷，出手角度和力度都有建议值。剩下的，靠你的手。',
    ],
    choices: [
      {
        id: 'throw_game',
        label: '【完成投掷】',
        next: 'f5_a',
        minigame: {
          kind: 'throw',
          title: '最后一步',
          desc: '在标记进入高亮区间时按下按钮。三次机会。投掷质量决定结局的余韵。',
          onSuccess: 'f5_a',
          onFail: 'f5_a',
          successEffects: { flags: { perfect_throw: true } },
          failEffects: { sanity: -10, flags: { dropped_with_case: true } },
        },
      },
    ],
  },
  {
    id: 'f4_sit',
    chapter: 'finale',
    bg: BG.pit,
    location: 'Site-62C · SCP-579 收容室 · 深坑边缘',
    text: [
      '你放下了公文包。你在坑边坐下来，两条腿悬在"没有底"的上方，像小时候坐在码头上。',
      '你想了很多事。想起D区食堂周三有炸鸡。想起你培训时的教官说"技师是最接近站点心脏的人"。想起绿水镇那张排班表后面没写完的话。想起布莱特捡钻石的背影。想起加油站那台收音机里最后的华尔兹。',
      '如果你把箱子扔下去，所有这些——发生过这些事的整个世界——都会被抹掉，连同那个吃痛苦的东西一起。没有审判，没有观众，没有"他们牺牲得有意义"这种话。就是……没有过。',
      '如果你不扔，人类会按基金会的计划表灭绝。痛苦会结束。那个古老的难民会继续被压在最底下，替你们垫背。',
      '坑里的红光一明，一暗。你想起自己的名字，数了数还剩几个字。',
    ],
    choices: [
      {
        id: 'throw_anyway',
        label: '站起来。拿起箱子。',
        sub: '不是因为你确信这是对的——是因为你终于接受了：只有你站在这里',
        effects: { sanity: -5 },
        next: 'f4_throw',
      },
      {
        id: 'final_no',
        label: '不。让它就这样结束。',
        sub: '你合上眼睛。让基金会做完他们开始的事。',
        danger: true,
        next: 'f5_b',
      },
    ],
  },
  {
    id: 'f5_a',
    chapter: 'finale',
    bg: BG.endingA,
    location: '???',
    text: [],
    choices: [],
    onEnter: { flags: {} },
  },
  {
    id: 'f5_b',
    chapter: 'finale',
    bg: BG.endingB,
    location: '???',
    text: [],
    choices: [],
    onEnter: { flags: {} },
  },
];

/** 系统场景：死亡 */
export const SYSTEM_SCENES: Scene[] = [
  {
    id: 'sys_death',
    chapter: 'system',
    bg: '/images/scenes/site06.png',
    location: '信号丢失',
    text: [
      '【生物电信号归零】',
      '【排斥场坍缩 · 穿戴者已重新登记为"人类残余"】',
      '【日志已保存 · 保存者：无】',
      '黑暗里，那个以痛苦为食的东西，漫不经心地舔了舔嘴唇。',
    ],
    choices: [],
  },
];

/** 结局判定与尾声文本 */
export function resolveEnding(
  kind: 'a' | 'b',
  snapshot: GameSnapshot
): { endingKind: EndingKind; title: string; subtitle: string; paragraphs: string[]; humanityLabel: string } {
  const docCount = snapshot.documents.filter((d) => DOC_LIST.slice(0, 12).includes(d)).length;
  const allDocs = docCount >= 12;
  const humanity = snapshot.humanity;
  const humanityLabel =
    humanity >= 30
      ? '人性守护者 —— 你在末日里保住了不肯放开的那只手'
      : humanity <= -30
        ? '效率主义者 —— 你活到了最后，用你交出去的一切'
        : '摇摆的灵魂 —— 你在人和工具之间走完了钢丝';

  if (kind === 'a') {
    const base = [
      '箱子脱手的瞬间，你的名字从世界上漏掉了。',
      '没有轰鸣。没有白光淹没一切的慢镜头。只有一个很轻的、像书页翻过去的"啪"——然后，坑不再是坑，收容室不再是收容室，Site-62C 从来没有存在过。',
      '在"没有发生"的另一侧，一个完整的世界继续转动。拉斯维加斯的灯还亮着，绿水镇的超市下午三点会有点吵，一名叫皮特罗·威尔逊的技师在一月二日正常下了班，回家，热了隔夜的披萨，睡了这辈子最普通的一觉。',
      '只是偶尔——非常偶尔——他会在某个完全不相干的黄昏，毫无理由地停下来，看着东边的天空，眼眶发热。他说不上来那是什么。医生说这叫"既视感"，是记忆的小故障。他点点头，把那阵没有来由的悲伤咽回去，继续走。',
      '在某片不属于任何图纸的大海里，一套损毁的护具沉向海底。没有人记得它，所以没有人打捞它。它怀里抱着的那具尸体睡得很平静——像一个终于交完班的人。',
    ];
    if (allDocs) {
      base.push(
        '而在没有人能查询的数据库里、在不存在于任何服务器的档案上，最后一份文件自己写完了自己——',
        '问题：为什么是他？答案：因为一个不在世界账本上的人，是唯一能绕过那个东西的人。它吃遍了人类的痛苦，却唯独尝不到他。古老者递出广播，布莱特递出凭证，055递出自己——那不是巧合的接力，那是所有被压在最底层的东西，用尽全力的一张纸条。',
        '为什么？——因为总得有人走到那一步。而这一次，走到了。'
      );
      return {
        endingKind: 'true',
        title: '结局 · 为什么',
        subtitle: '真相已完整 —— 你集齐了全部 12 份档案',
        paragraphs: base,
        humanityLabel,
      };
    }
    if (humanity >= 30) {
      base.push('你留给那个新世界的最后一件事，是加油站地窖里没有熄灭的半根蜡烛。有人会捡到它。有人总会捡到它。');
    } else if (humanity <= -30) {
      base.push('你留给那个新世界的最后一件事，是一份很干净、很有效率、没有任何多余痕迹的账单。世界清了账，忘了债主。');
    }
    return {
      endingKind: 'a',
      title: '结局 A · 未曾发生',
      subtitle: 'CK级现实重构 · 执行完毕 · 无人记得',
      paragraphs: base,
      humanityLabel,
    };
  }

  // Ending B
  const base = [
    '你没有拿起箱子。',
    '你坐在坑边，直到护具的能量耗尽，直到排斥场像肥皂泡一样破掉，直到你重新"存在"于世界的账本上。在那个以痛苦为食的东西眼里，你像一盏迟到的灯，终于亮了。',
    '基金会找到了你。他们很有礼貌，非常礼貌。他们确认了你"仍具感受性"，然后为你做了他们为所有人做的事。',
    '这之后的事情没有人见证，所以我们只能这样讲述：人类按计划表灭绝了。战争停止了，因为没有了发起战争的心智。酷刑停止了。产房里的尖叫停止了。那个吃痛苦的东西在最后一顿饱餐之后，开始了漫长的、没有尽头的饥饿。',
    '它没有死。它只是饿着。在一片没有心智可供进食的荒芜里，饿着。直到时间本身失去刻度。',
    '至于那个古老的难民——它终于从最底层爬了出来。它站在一颗安静下来的星球上，没有脸的脸上像是有了一点表情。它替这个世界合上了灯，然后，蜷缩进人类留下的、空荡荡的梦的位置，继续它被打断亿万年的睡眠。',
    '痛苦终结了。以痛苦为生的东西没有终结，但它再也不会饱。',
    '这是你选的结局。没有观众，没有审判。只有深坑里一明一暗的红光，慢慢地，暗了下去。',
  ];
  if (allDocs) {
    base.push(
      '护具的存储器在能量归零前写完了最后一行：如果有人——任何世界的任何人——捡到这段日志：答案是存在的。第三条路是存在的。我们只是……这一次没有走。',
      '把箱子带进洞里。替我们把它扔进去。'
    );
  }
  return {
    endingKind: 'b',
    title: '结局 B · 终结一切',
    subtitle: '人类存在之终止 · 完成',
    paragraphs: base,
    humanityLabel,
  };
}
