import { Choice, GameSnapshot, Scene } from '../types';

const BG = {
  wasteland: '/images/scenes/wasteland.png',
  safehouse: '/images/scenes/safehouse.png',
  radio: '/images/scenes/radio.png',
  mtf: '/images/scenes/mtf.png',
};

/** 第一幕：荒野中的真相碎片 */
export const ACT1_SCENES: Scene[] = [
  {
    id: 'a1_road',
    chapter: 'act1',
    bg: BG.wasteland,
    location: '内华达 375 号公路 · 沿线荒漠',
    chapterCard: {
      no: '第一幕',
      title: '荒野中的真相碎片',
      subtitle: '第 3 天 · 主干道已废弃',
    },
    text: [
      '你沿着 375 号公路走了两天。公路上挤满了抛锚的车，车门敞开着，像一排被掏空的贝壳。有些车里还有尸体。更多的车里什么都没有——只有融化的雪糕、开着的手电和没打完的投诉电话录音。',
      '护具的能量在稳定下降。你学会了像管理口粮一样管理它：关闭非必要传感器、把步频降到最省电的节奏。每当能量低于一半，面罩上那行数字就开始变得像倒计时。',
      '远处有一座小镇的路牌：GREENWATER · 人口 1,204。这个数字现在读起来像个冷笑话。',
    ],
    choices: [
      {
        id: 'highway',
        label: '沿公路直线推进，穿越镇子',
        sub: '快，但公路上随时可能有"检查"的巡逻队',
        danger: true,
        effects: { energy: -10, flags: { route: 'fast' } },
        result: [
          '你沿着路肩快步前进。中午时分，你在一辆倾覆的房车顶上看到了旋翼扬起的沙暴——一架运输直升机降落在两公里外的公路交叉口，放下一队士兵，又拔地而起。',
          '你及时伏进了一条干涸的排水沟。这一次不需要护具出手——你的运气还在。等你再抬头，公路上只剩下新鲜的履带印。',
        ],
        next: 'a1_town',
      },
      {
        id: 'inland',
        label: '绕行内陆荒漠，避开一切道路',
        sub: '多花一天，消耗更大，但绝不会撞见任何人',
        effects: { energy: -18, hp: -8, day: 1, flags: { route: 'slow' } },
        result: [
          '你离开公路，扎进内陆的戈壁。没有路，只有盐碱地和风。护具的陀螺仪在夜里替你盯着方向，你盯着星星——它们是这世界上唯一还没变的东西。',
          '第二天傍晚，你从荒漠边缘重新切回公路线，远远看见了绿水镇的轮廓。镇子安静得像一张照片。',
        ],
        next: 'a1_town',
      },
    ],
  },
  {
    id: 'a1_town',
    chapter: 'act1',
    bg: BG.safehouse,
    location: '绿水市 · 市镇中心',
    text: (s: GameSnapshot) => {
      const done = s.flags.town_done;
      if (done) {
        return [
          '你站在镇中心的十字路口。该拿的都拿了，该看的都看过了。风穿过一家倒闭银行的旋转门，发出缓慢的、机械的叹息。',
          '镇子东边的加油站在暮色里只剩一个空架子。你的地图上，下一个标记是二十公里外的一处矿道安全屋——护具数据库里标注的基金会应急设施。',
        ];
      }
      return [
        '绿水市的主街保存得出奇完好，仿佛灾难只是路过时忘了拐进来。超市的自动门还开着，货架上空了大半——但"空了大半"意味着"还剩小半"。',
        '药店、五金店、警察局。还有一间教堂，门上用红漆写着潦草的一行字：它们不进这里。不知道"它们"指什么，也不知道写字的人去了哪里。',
        '护具的传感器扫过整条街：无移动热源。暂时安全。',
      ];
    },
    choices: (s: GameSnapshot): Choice[] => {
      const list: Choice[] = [];
      if (!s.flags.town_grocery) {
        list.push({
          id: 'grocery',
          label: '搜刮超市与五金店',
          sub: '食物、水、也许还有工具',
          effects: {
            gain: [
              { id: 'food', count: 2 },
              { id: 'water', count: 2 },
              { id: 'crowbar', count: 1 },
            ],
            energy: -8,
            flags: { town_grocery: true },
          },
          result: [
            '超市里你能带走的食物比你预想的多：两罐没被砸扁的军用罐头，几瓶矿泉水。五金店的卷帘门卡死了，你用一根钢管撬开它——顺手把那根钢管也带上了。',
            '收银台后面贴着一张排班表，最后一天的记录停在下午两点，"收银员：L. 门多萨"。表格下方有人用铅笔写了半句话：如果有人看到这个，我妈家在凤凰城，请告诉她——后面没有了。',
          ],
          next: 'a1_town',
        });
      }
      if (!s.flags.town_pharmacy) {
        list.push({
          id: 'pharmacy',
          label: '搜刮药店与诊所',
          sub: '医疗物资。你迟早会需要它们',
          effects: {
            gain: [{ id: 'medkit', count: 1 }, { id: 'battery', count: 1 }],
            energy: -6,
            sanity: -5,
            flags: { town_pharmacy: true },
          },
          result: [
            '药店的处方柜台后面藏着一只完整的急救箱，还有柜台充电座上……一只护具兼容的备用电池。巧合得让你多看了两眼。',
            '诊所里间的情况让你迅速退了出来。你提醒自己：不是所有门后面都该看。',
          ],
          next: 'a1_town',
        });
      }
      if (!s.flags.town_office) {
        list.push({
          id: 'office',
          label: '翻查镇公所的公告板与警局',
          sub: '信息也算物资',
          effects: {
            gain: [{ id: 'radio_parts', count: 1 }],
            docs: ['doc_journal1'],
            energy: -5,
            sanity: -5,
            flags: { town_office: true },
          },
          result: [
            '警局的公告板上钉满了寻人启事，最新的日期是1月4日——灾难后的第三天，还有人在这座镇子里等消息。你在值班桌上找到一页从别人日记里撕下来的纸，纸角有一台摔坏的手持电台，你拆下它还能用的零件。',
            '那页纸上的字迹属于一个和你做着同样事情的人：往东走，别走主路，别相信任何穿基金会制服的东西。你把纸折好，收进护具的存储槽。',
          ],
          next: 'a1_town',
        });
      }
      const remaining =
        (s.flags.town_grocery ? 0 : 1) +
        (s.flags.town_pharmacy ? 0 : 1) +
        (s.flags.town_office ? 0 : 1);
      list.push({
        id: 'leave',
        label: remaining > 0 ? '离开镇子，前往矿道安全屋（放弃剩余搜刮）' : '离开镇子，前往矿道安全屋',
        effects: { energy: -10, flags: { town_done: true } },
        next: 'a1_safehouse',
      });
      return list;
    },
  },
  {
    id: 'a1_safehouse',
    chapter: 'act1',
    bg: BG.safehouse,
    location: '矿道安全屋 NE-7 · 地下九米',
    checkpoint: true,
    text: [
      '安全屋藏在一段废弃银矿的尽头。防爆门上的三箭头标志已经斑驳，门内的设施却还完好：一组净水器、一张行军床、一套还亮着待机灯的旧式通讯台。',
      '你把护具接上维护架。能量传输的间隙，面罩弹出一条你一直不敢点开的缓存——护具在离线状态下截获的、过去七十二小时的全球加密广播。',
      '广播列表很长。大部分是各站点的求救信号，一条接一条地熄灭。只有一条广播没有熄灭——它在所有频道上循环。发信人签名：O5-1。',
    ],
    onEnter: { energy: 30 },
    choices: [
      {
        id: 'listen',
        label: '播放那条循环广播',
        sub: '有些真相，听了就再也回不去',
        effects: { sanity: -15, docs: ['doc_o5'] },
        result: [
          '广播只有四十秒。一个疲惫、克制、几乎称得上温柔的声音，宣读着人类的死亡判决书。',
          '"人类存在之终止，是为必要。"你听了三遍。第三遍的时候你注意到一个细节：这个声音在念到"仁慈"两个字的时候，停顿了半秒。像是有什么东西卡在了喉咙里。',
          '净水器的嗡鸣声把你拉回现实。安全屋的墙上贴着值班表，最后一人签退于1月2日 22:47。签名栏旁边画了一个潦草的笑脸。你忽然非常、非常疲惫。',
        ],
        next: 'a1_radio',
      },
    ],
  },
  {
    id: 'a1_radio',
    chapter: 'act1',
    bg: BG.radio,
    location: '矿道安全屋 NE-7 · 通讯台',
    text: (s: GameSnapshot) => {
      if (s.flags.radio_done) {
        return [
          '通讯台安静地亮着待机灯。你把那段神秘广播的誊本又读了一遍。每一次重读，那个声音都像是离你更近一步——或者说，更像是从你脑袋里面发出来的。',
          '该动身了。',
        ];
      }
      return [
        '广播结束后你以为可以睡了，但通讯台的示波器忽然自己抽搐了一下。',
        '不是O5的频道。是一个不该存在的频段——短波民用波段的夹缝里，一段被压到几乎无法辨识的信号，正以固定的间隔重复。护具的面罩上跳出一行提示：检测到规律性内容，疑似语音。可解码。需要手动校准载波频率。',
        '你在绿水镇拆来的零件，正好够修好通讯台那根断掉的天线。',
      ];
    },
    choices: (s: GameSnapshot): Choice[] => {
      if (s.flags.radio_done) {
        return [
          {
            id: 'go',
            label: '整理行装，天亮出发',
            next: 'a1_mtf',
          },
        ];
      }
      return [
        {
          id: 'fix',
          label: '【校准频率，解码信号】',
          requires: (st: GameSnapshot) => (st.items.radio_parts ?? 0) > 0,
          requiresHint: '需要无线电零件（绿水镇搜刮可得）',
          consume: [{ id: 'radio_parts', count: 1 }],
          next: 'a1_radio_game',
        },
        {
          id: 'skip',
          label: '不管它。睡觉。',
          sub: '你太累了，累到不想知道更多',
          effects: { sanity: 5, flags: { radio_skipped: true } },
          next: 'a1_mtf',
        },
      ];
    },
  },
  {
    id: 'a1_radio_game',
    chapter: 'act1',
    bg: BG.radio,
    location: '矿道安全屋 NE-7 · 通讯台',
    text: ['天线焊接完毕。你把手放在调谐旋钮上，开始追踪那个躲藏在噪声海洋里的频率。'],
    choices: [
      {
        id: 'start',
        label: '【开始调频】',
        next: 'a1_mtf',
        minigame: {
          kind: 'radio',
          title: '频率校准',
          desc: '拖动旋钮寻找目标频率。示波器越接近目标，信号越清晰。将信号强度锁满即可完成解码。',
          onSuccess: 'a1_radio_success',
          onFail: 'a1_radio_fail',
          successEffects: { sanity: -8, docs: ['doc_broadcast'], energy: -8, flags: { radio_done: true } },
          failEffects: { energy: -6, sanity: -4, flags: { radio_done: true } },
        },
      },
    ],
  },
  {
    id: 'a1_radio_success',
    chapter: 'act1',
    bg: BG.radio,
    location: '矿道安全屋 NE-7 · 通讯台',
    text: [
      '信号浮出噪声水面的一瞬间，一个声音填满了整个安全屋。沙哑、急促、每句话之间都留着大口喘息的空隙——像一个人一边跑一边录下的。',
      '它讲了"普纽玛"。讲了人类脑子里的那个东西。讲了有一个箱子、有一个洞。',
      '然后是最后一句。那句让你汗毛倒竖的话——"皮特罗，如果你在听：对不起。"',
      '信号中断。示波器重新归于噪声。你坐在原地很久，久到待机灯自动熄灭。它知道你的名字。有什么东西——不管是什么东西——知道你的名字。',
    ],
    choices: [
      {
        id: 'go',
        label: '天亮出发。',
        next: 'a1_mtf',
      },
    ],
  },
  {
    id: 'a1_radio_fail',
    chapter: 'act1',
    bg: BG.radio,
    location: '矿道安全屋 NE-7 · 通讯台',
    text: [
      '你在噪声里追踪了将近一个小时。有几次，你觉得自己听见了人声的边缘——那种句子即将成形前的毛边。但每次你逼近，信号就滑开，像水里的手指。',
      '最终，天线过热熔断了。示波器暗下去，只剩你自己的呼吸声。',
      '你只捕捉到几个碎片：普纽玛。箱子。洞。还有一句没有主语的话——"……对不起。"你不知道是谁在对谁抱歉。这个悬念像一根刺，扎在你接下来所有的路程里。',
    ],
    choices: [
      {
        id: 'go',
        label: '天亮出发。',
        next: 'a1_mtf',
      },
    ],
  },
  {
    id: 'a1_mtf',
    chapter: 'act1',
    bg: BG.mtf,
    location: '93 号州道 · 高地检查站',
    text: [
      '第二天下午，你在一片高地的反斜面看到了它们：四辆装甲车组成的车队，停在州道交叉口的检查站。士兵们正在做一种你不能理解的事。',
      '他们把公路上所有的尸体——不是基金会的，是平民的——拖到路肩排成一列。然后一名军士逐个走近，俯身，用一种你从没见过的仪器贴住尸体额头，等待读数。大部分尸体读数完毕就被搬上车。偶尔，某一具会触发仪器上的红光——',
      '红光的尸体不会被搬上车。它们会被单独拖到路边，补一枪，然后浇上汽油。',
      '他们在筛选。筛选什么东西"还会疼"。',
    ],
    onEnter: { sanity: -10 },
    choices: [
      {
        id: 'filter',
        label: '启动认知过滤，直接从他们中间走过去',
        sub: '护具的排斥场会让他们的大脑拒绝处理你的存在',
        needsFilter: true,
        effects: { energy: -15, sanity: -8, flags: { mtf_method: 'filter' } },
        result: [
          '你从车队中间穿了过去。近到能看清一名士兵护目镜上的指纹，近到他转身时枪口扫过你的面罩——什么都没有发生。',
          '他的目光触到你，像雨点触到油布，顺着排斥场的弧线滑开了。你听见他对接到的命令回答"收到，继续清扫"，声音毫无起伏。',
          '你从另一侧走出五十米，才敢重新呼吸。这是护具第一次让你觉得自己不是活下来，而是……被免除了。',
        ],
        next: 'a1_mtf_witness',
      },
      {
        id: 'crawl',
        label: '关闭过滤，从排水涵洞匍匐绕行',
        sub: '节省能量，但恐惧是真实的',
        effects: { energy: -8, sanity: -14, hp: -6, flags: { mtf_method: 'crawl' } },
        result: [
          '涵洞比看起来窄，也比看起来长。你在齐膝的淤泥里爬了四十分钟，头顶的格栅缝隙里漏下装甲车发动机的震动。',
          '中途，一束手电光扫过涵洞入口。你把脸埋进污水，心跳大得像要撞穿护具——那束光在你身后二十厘米处停了三秒。三秒。然后移开了。',
          '从涵洞另一头钻出来时，你在积水里看见了自己的倒影：一个趴在泥里的、连狗都懒得闻一闻的东西。你居然笑了。笑完之后觉得有点不对劲。',
        ],
        next: 'a1_mtf_witness',
      },
      {
        id: 'ambush',
        label: '伏击落单的士兵',
        sub: '他离开了队伍五十米。你有撬棍。做完这件事，你会拿到弹药和补给',
        danger: true,
        requires: (s: GameSnapshot) => (s.items.crowbar ?? 0) > 0,
        requiresHint: '需要一件武器（撬棍）',
        effects: {
          humanity: -15,
          sanity: -20,
          energy: -12,
          gain: [
            { id: 'ammo', count: 2 },
            { id: 'food', count: 1 },
            { id: 'battery', count: 1 },
          ],
          flags: { mtf_method: 'ambush', has_gun: true },
        },
        result: [
          '他蹲在岩石后面抽烟。你从背后抡下撬棍的时候，他在最后一刻偏了一下头——撬棍砸在锁骨上，而不是后脑。',
          '他倒下去的时候还睁着眼，看着你，用一种困惑的、几乎孩子气的语气问："你怎么……看得见你？"你补完了一切。',
          '你拿到了他的步枪、弹匣和背包。背包里有食物和一块电池。你还拿到了别的东西：他护目镜里那双不再困惑的眼睛。它们会在你之后每一个睡不着的夜里准时睁开。',
        ],
        next: 'a1_mtf_witness',
      },
      {
        id: 'wait',
        label: '在高地背面等他们撤走',
        sub: '耗时间，但你一枪未发，一步未错',
        effects: { day: 1, energy: -10, sanity: 3, flags: { mtf_method: 'wait' } },
        result: [
          '你退回反斜面，关掉所有传感器，像一块石头那样等。四个小时后，车队完成"清扫"，装甲车碾过路肩那排焦黑的痕迹，向东开走了。',
          '你重新上路前，去检查了他们留下的东西：一整排烧过的尸体，和一本遗落的战地手册。手册的"任务说明"页只有一行字：清除一切仍具"感受性"的载体。',
          '你合上手册。你今天什么都没做错。你只是知道了这个世界正在发生什么。',
        ],
        next: 'a1_mtf_witness',
      },
    ],
  },
  {
    id: 'a1_mtf_witness',
    chapter: 'act1',
    bg: BG.mtf,
    location: '93 号州道 · 黄昏',
    text: [
      '黄昏时分，你在检查站以东两公里的位置，撞上了这场"清扫"的另一面。',
      '一名士兵跪在路边，双手反剪。三名同僚围着他。他的作战服被扒掉了一半，胸口贴着那种仪器——仪器的灯是红的。',
      '"我还能感觉到。"跪着的士兵说。他的声音很平静，平静得像在汇报天气，"疼痛。我一直都能感觉到。从第一天就能。我没有瞒报，长官，我只是——"枪声打断了他。',
      '他们把尸体抬上车，和之前那具平民的尸体放在同一层。动作没有区别。计数没有区别。',
      '你站在暮色里，第一次真正理解了你面对的东西：他们不是在杀"人"。他们在系统性地、逐个地，移除"痛苦"存在的证据。',
    ],
    onEnter: { sanity: -15, humanity: 5, docs: [] },
    choices: [
      {
        id: 'decide',
        label: '继续向东。你需要答案，而答案在 Site-19。',
        next: 'a1_decide',
      },
    ],
  },
  {
    id: 'a1_decide',
    chapter: 'act1',
    bg: BG.wasteland,
    location: '荒野 · 夜',
    checkpoint: true,
    text: [
      '夜里扎营时，你把这几天攒下的所有碎片摊在护具的虚拟桌面上：O5的灭世宣言。筛选"还会疼"的尸体。处决有感受性的士兵。广播里那句"皮特罗，对不起"。',
      '碎片指向同一个地方。你曾经在培训课上听过它的名字——Site-19，基金会最古老的旗帜站点之一，数据库的骨干节点。如果这世上还留着一个能解释"为什么"的终端，它就在那里。',
      '护具数据库标出了路线：向东北，四百公里，穿过盐湖城废墟的边缘。',
      '你睡了四个小时。梦里没有怪物，只有一个又一个排队走进黑暗的人。他们路过你的时候，全都对你微微点头，像是在跟一件家具道别。',
    ],
    choices: [
      {
        id: 'next',
        label: '【第二幕 · Site-19】',
        next: 'a2_approach',
      },
    ],
  },
];
