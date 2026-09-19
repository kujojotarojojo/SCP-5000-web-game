import { Scene } from '../types';
import { PROLOGUE_SCENES } from './scenes-prologue';
import { ACT1_SCENES } from './scenes-act1';
import { ACT2_SCENES } from './scenes-act2';
import { ACT3_SCENES } from './scenes-act3';
import { FINALE_SCENES, SYSTEM_SCENES } from './scenes-finale';

export const ALL_SCENES: Scene[] = [
  ...PROLOGUE_SCENES,
  ...ACT1_SCENES,
  ...ACT2_SCENES,
  ...ACT3_SCENES,
  ...FINALE_SCENES,
  ...SYSTEM_SCENES,
];

export const SCENE_MAP: Record<string, Scene> = Object.fromEntries(
  ALL_SCENES.map((s) => [s.id, s])
);

export function getScene(id: string): Scene {
  const s = SCENE_MAP[id];
  if (!s) {
    console.error(`[SCP-5000] 未找到场景: ${id}，回退到序章`);
    return SCENE_MAP['p_alarm'];
  }
  return s;
}

/** 理智过低时的幻象插入文本池 */
export const HALLUCINATIONS: string[] = [
  '（你听见有人在你耳边数数。声音很像你自己的，但节奏不对——它数的数字里有负数。）',
  '（走廊的墙纸上浮现出排队的人脸。它们同时对你露出"你好"的口型。你想还嘴，但忘了嘴怎么用。）',
  '（有那么两秒钟，你非常确定护具里面不是你。是个提着你这个名字的、别的东西。然后那两秒过去了。）',
  '（你闻到了D区食堂周三的炸鸡味。这个味道没有理由出现在这里。可它比这里的一切都真实。）',
  '（远处的黑暗里，有个声音用广播里的语气说：皮特罗，别回头。你没有回头。可那声音是从你前面传来的。）',
  '（你低头看手套，指缝里长出了细小的、陶瓷质感的白色裂纹。你眨了眨眼。裂纹还在。你又眨了眨眼。好吧。）',
  '（护具面罩上飘过一行不属于任何系统的字：你知道你已经死过一次了吗？字迹很新。你决定当没看见。）',
  '（所有的声音都远去了，只剩一种极轻的、玻璃碎片互相摩擦的歌声。你听懂了它在唱什么。它唱的是你的名字，用一百个不是你的人的声音。）',
];

/** 精神崩溃事件文本 */
export const BREAKDOWN_TEXT = [
  '【理智临界警告】',
  '有什么东西在你脑子里断开了。你跪倒在地，双手抱住头盔——不是因为疼，是因为"不疼"：你忽然感觉不到自己和护具的边界，像一勺糖融进了一杯黑水。',
  '你在原地站了很久，久到护具自动播放了三遍"穿戴者状态确认"。你最后回答了一句"在"。声音是从很远的地方传来的。',
];
