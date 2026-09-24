'use client';

import { create } from 'zustand';
import {
  Choice,
  ChoiceEffects,
  EndingKind,
  FlagValue,
  GameSnapshot,
  MinigameSpec,
} from './types';
import { getScene, HALLUCINATIONS } from './content';
import { resolveEnding } from './content/scenes-finale';
import { DOC_LIST } from './content/documents';
import { ITEMS } from './content/items';
import { audioEngine } from './audio';

const SAVE_KEY = 'scp5000_save_v1';
const CHECKPOINT_KEY = 'scp5000_checkpoint_v1';

export const MAX_STAT = 100;
export const FILTER_DRAIN = 6;

export interface EndingData {
  endingKind: EndingKind;
  title: string;
  subtitle: string;
  paragraphs: string[];
  humanityLabel: string;
  docCount: number;
  day: number;
}

interface SerializedState {
  sceneId: string;
  hp: number;
  energy: number;
  sanity: number;
  humanity: number;
  day: number;
  filterOn: boolean;
  items: Record<string, number>;
  documents: string[];
  flags: Record<string, FlagValue>;
  checkpoint: string | null;
}

interface GameStore extends SerializedState {
  phase: 'title' | 'playing' | 'ending';
  view: 'scene' | 'result';
  resultText: string[];
  resultNext: string;
  pendingMinigame: MinigameSpec | null;
  hallucination: string | null;
  systemAlert: string | null;
  shake: number;
  enterCount: number;
  ending: EndingData | null;
  hasSave: boolean;
  muted: boolean;

  snapshot: () => GameSnapshot;
  checkSave: () => void;
  newGame: () => void;
  continueGame: () => void;
  backToTitle: () => void;
  enterScene: (id: string) => void;
  choose: (choice: Choice) => void;
  applyEffects: (e: ChoiceEffects) => void;
  showResult: (text: string[], next: string) => void;
  confirmResult: () => void;
  startMinigame: (spec: MinigameSpec) => void;
  finishMinigame: (success: boolean) => void;
  cancelMinigame: () => void;
  useItem: (id: string) => void;
  toggleFilter: () => void;
  reviveFromCheckpoint: () => void;
  setMuted: (m: boolean) => void;
  saveNow: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function serialize(state: GameStore): SerializedState {
  return {
    sceneId: state.sceneId,
    hp: state.hp,
    energy: state.energy,
    sanity: state.sanity,
    humanity: state.humanity,
    day: state.day,
    filterOn: state.filterOn,
    items: { ...state.items },
    documents: [...state.documents],
    flags: { ...state.flags },
    checkpoint: state.checkpoint,
  };
}

function defaultPlayState(): SerializedState {
  return {
    sceneId: 'p_alarm',
    hp: 100,
    energy: 100,
    sanity: 100,
    humanity: 0,
    day: 1,
    filterOn: false,
    items: { water: 2, food: 1 },
    documents: [],
    flags: {},
    checkpoint: 'p_alarm',
  };
}

export const useGame = create<GameStore>((set, get) => ({
  ...defaultPlayState(),
  phase: 'title',
  view: 'scene',
  resultText: [],
  resultNext: '',
  pendingMinigame: null,
  hallucination: null,
  systemAlert: null,
  shake: 0,
  enterCount: 0,
  ending: null,
  hasSave: false,
  muted: false,

  snapshot: () => {
    const s = get();
    return {
      hp: s.hp,
      energy: s.energy,
      sanity: s.sanity,
      humanity: s.humanity,
      day: s.day,
      filterOn: s.filterOn,
      items: s.items,
      documents: s.documents,
      flags: s.flags,
    };
  },

  checkSave: () => {
    if (typeof window === 'undefined') return;
    set({ hasSave: !!window.localStorage.getItem(SAVE_KEY) });
  },

  newGame: () => {
    audioEngine.start();
    set({
      ...defaultPlayState(),
      phase: 'playing',
      view: 'scene',
      resultText: [],
      pendingMinigame: null,
      hallucination: null,
      systemAlert: null,
      ending: null,
      enterCount: get().enterCount + 1,
    });
    get().saveNow();
  },

  continueGame: () => {
    audioEngine.start();
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    try {
      const data = JSON.parse(raw) as SerializedState;
      set({
        ...data,
        phase: 'playing',
        view: 'scene',
        resultText: [],
        pendingMinigame: null,
        hallucination: null,
        systemAlert: null,
        ending: null,
        enterCount: get().enterCount + 1,
      });
    } catch {
      set({ phase: 'playing', ...defaultPlayState() });
    }
  },

  backToTitle: () => {
    set({ phase: 'title', pendingMinigame: null, view: 'scene', ending: null });
    get().checkSave();
  },

  saveNow: () => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(serialize(get())));
    } catch {
      /* 存储不可用时忽略 */
    }
  },

  applyEffects: (e: ChoiceEffects) => {
    const s = get();
    const items = { ...s.items };
    const documents = [...s.documents];
    const flags = { ...s.flags };
    const alerts: string[] = [];
    let { hp, energy, sanity, humanity, day, filterOn } = s;

    if (e.hp) hp = clamp(hp + e.hp, 0, MAX_STAT);
    if (e.energy) energy = clamp(energy + e.energy, 0, MAX_STAT);
    if (e.sanity) sanity = clamp(sanity + e.sanity, 0, MAX_STAT);
    if (e.humanity) humanity = clamp(humanity + e.humanity, -100, 100);
    if (e.day) day += e.day;
    if (e.setFilter !== undefined) filterOn = e.setFilter;

    e.gain?.forEach(({ id, count }) => {
      items[id] = (items[id] ?? 0) + count;
    });
    e.consume?.forEach(({ id, count }) => {
      items[id] = Math.max(0, (items[id] ?? 0) - count);
      if (items[id] === 0) delete items[id];
    });
    e.docs?.forEach((id) => {
      if (!documents.includes(id)) {
        documents.push(id);
        audioEngine.sfx('unlock');
      }
    });
    if (e.flags) Object.assign(flags, e.flags);

    // 能量耗尽：应急储备
    if (energy <= 0 && (e.energy ?? 0) < 0) {
      energy = 15;
      day += 1;
      sanity = clamp(sanity - 5, 0, MAX_STAT);
      alerts.push('【护具能量耗尽 · 应急储备启用 · 强制休眠一日】');
    }

    set({
      hp,
      energy,
      sanity,
      humanity,
      day,
      filterOn,
      items,
      documents,
      flags,
      systemAlert: alerts[0] ?? null,
    });
  },

  enterScene: (id: string) => {
    const raw = get();
    if (raw.phase !== 'playing') return;

    // 终局路由
    if (id === 'f5_a' || id === 'f5_b') {
      const snap = raw.snapshot();
      const kind = id === 'f5_a' ? 'a' : 'b';
      const data = resolveEnding(kind, snap);
      if (data.endingKind === 'true' && !snap.documents.includes('doc_why')) {
        set({ documents: [...snap.documents, 'doc_why'] });
      }
      set({
        phase: 'ending',
        view: 'scene',
        ending: {
          ...data,
          docCount: get().documents.length,
          day: snap.day,
        },
      });
      get().saveNow();
      return;
    }

    const scene = getScene(id);
    let patch: Partial<GameStore> = {
      sceneId: scene.id,
      view: 'scene',
      resultText: [],
      pendingMinigame: null,
      hallucination: null,
      systemAlert: null,
      enterCount: raw.enterCount + 1,
    };

    set(patch as GameStore);

    if (scene.onEnter) get().applyEffects(scene.onEnter);

    // 认知过滤能量流失
    const st = get();
    let patch2: Partial<GameStore> = {};
    if (st.filterOn && scene.chapter !== 'system') {
      const energy = clamp(st.energy - FILTER_DRAIN, 0, MAX_STAT);
      if (energy <= 0) {
        patch2 = {
          energy: 15,
          filterOn: false,
          day: st.day + 1,
          sanity: clamp(st.sanity - 5, 0, MAX_STAT),
          systemAlert: '【排斥场能量枯竭 · 认知过滤强制关闭 · 系统休眠一日】',
        };
      } else {
        patch2 = { energy };
      }
    }

    // 理智幻象
    const st2 = get();
    let hallucination: string | null = null;
    if (st2.sanity < 35 && scene.chapter !== 'system' && Math.random() < 0.42) {
      hallucination = HALLUCINATIONS[Math.floor(Math.random() * HALLUCINATIONS.length)];
    }

    // 精神崩溃
    let alert = st2.systemAlert;
    let { hp, sanity, humanity, flags } = st2;
    if (sanity <= 8 && scene.chapter !== 'system') {
      hallucination = null;
      alert = '【理智临界 · 精神崩溃事件 · 部分自我认知暂时丢失】';
      sanity = 24;
      hp = clamp(hp - 8, 0, MAX_STAT);
      humanity = clamp(humanity - 5, -100, 100);
      flags = { ...flags, breakdowns: Number(flags.breakdowns ?? 0) + 1 };
      audioEngine.sfx('glitch');
    }

    set({ ...patch2, hallucination, systemAlert: alert, hp, sanity, humanity, flags, shake: get().shake + (sanity < 25 ? 1 : 0) });

    // 死亡判定
    if (get().hp <= 0) {
      audioEngine.setHeartbeat(0);
      set({ sceneId: 'sys_death', enterCount: get().enterCount + 1, pendingMinigame: null });
      return;
    }

    // 检查点
    if (scene.checkpoint) {
      const snapshotData = serialize(get());
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(snapshotData));
        } catch {
          /* ignore */
        }
      }
      set({ checkpoint: scene.id });
    }

    get().saveNow();
  },

  choose: (choice: Choice) => {
    const s = get();
    if (s.phase !== 'playing') return;
    audioEngine.sfx('click');

    // 特殊路由
    if (choice.next === '__revive') {
      get().reviveFromCheckpoint();
      return;
    }
    if (choice.next === '__title') {
      get().backToTitle();
      return;
    }

    if (choice.effects) get().applyEffects(choice.effects);

    // 死亡判定（选择效果可能致死）
    if (get().hp <= 0) {
      audioEngine.setHeartbeat(0);
      set({ sceneId: 'sys_death', pendingMinigame: null, view: 'scene', enterCount: get().enterCount + 1 });
      return;
    }

    if (choice.minigame) {
      get().startMinigame(choice.minigame);
      return;
    }

    const nextId = typeof choice.next === 'function' ? choice.next(get().snapshot()) : choice.next;
    if (choice.result && choice.result.length > 0) {
      get().showResult(choice.result, nextId);
    } else {
      get().enterScene(nextId);
    }
  },

  showResult: (text: string[], next: string) => {
    set({ view: 'result', resultText: text, resultNext: next });
  },

  confirmResult: () => {
    const s = get();
    if (s.view !== 'result') return;
    get().enterScene(s.resultNext);
  },

  startMinigame: (spec: MinigameSpec) => {
    set({ pendingMinigame: spec });
  },

  cancelMinigame: () => {
    set({ pendingMinigame: null });
  },

  finishMinigame: (success: boolean) => {
    const s = get();
    const spec = s.pendingMinigame;
    if (!spec) return;
    set({ pendingMinigame: null, view: 'scene' });
    audioEngine.sfx(success ? 'success' : 'fail');
    if (success && spec.successEffects) get().applyEffects(spec.successEffects);
    if (!success && spec.failEffects) get().applyEffects(spec.failEffects);

    if (get().hp <= 0) {
      audioEngine.setHeartbeat(0);
      set({ sceneId: 'sys_death', enterCount: get().enterCount + 1 });
      return;
    }
    get().enterScene(success ? spec.onSuccess : spec.onFail);
  },

  useItem: (id: string) => {
    const s = get();
    if ((s.items[id] ?? 0) <= 0) return;
    const def = ITEMS[id];
    if (!def || def.kind !== 'consumable' || !def.effects) return;
    get().applyEffects({ ...def.effects, consume: [{ id, count: 1 }] });
    get().saveNow();
  },

  toggleFilter: () => {
    const s = get();
    if (!s.filterOn && s.energy < 10) {
      set({ systemAlert: '【能量不足 · 认知过滤无法启动（需≥10）】' });
      return;
    }
    audioEngine.sfx('click');
    set({ filterOn: !s.filterOn, systemAlert: null });
  },

  reviveFromCheckpoint: () => {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(CHECKPOINT_KEY);
    const keepDocs = get().documents;
    let data: SerializedState | null = null;
    if (raw) {
      try {
        data = JSON.parse(raw) as SerializedState;
      } catch {
        data = null;
      }
    }
    const base = data ?? defaultPlayState();
    set({
      ...base,
      hp: Math.max(base.hp, 45),
      energy: Math.max(base.energy, 40),
      sanity: Math.max(base.sanity, 35),
      day: base.day + 1,
      documents: Array.from(new Set([...keepDocs, ...base.documents])),
      phase: 'playing',
      view: 'scene',
      pendingMinigame: null,
      hallucination: null,
      systemAlert: '【生命体征稳定 · 记忆部分保留 · 从检查点恢复】',
      enterCount: get().enterCount + 1,
    });
    get().saveNow();
  },

  setMuted: (m: boolean) => {
    audioEngine.setMuted(m);
    set({ muted: m });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('scp5000_muted', m ? '1' : '0');
      } catch {
        /* ignore */
      }
    }
  },
}));

/** 文档总数（供 UI 显示进度） */
export function docTotal(): number {
  return DOC_LIST.length;
}
