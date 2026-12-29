import { countConqueredKeys, countMasteredRadicals } from './progression';
import type { PersistedState } from './types';

export type AchievementIconKind =
  | 'sword'
  | 'flame'
  | 'zap'
  | 'shield'
  | 'crown'
  | 'anvil'
  | 'trophy'
  | 'star'
  | 'heart'
  | 'sparkles'
  | 'compass'
  | 'rocket'
  | 'gem'
  | 'award'
  | 'medal'
  | 'target'
  | 'sun';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  rewardXp: number;
  icon: AchievementIconKind;
  /** Vibrant Nintendo enamel-pin gradient & border classes */
  pinBg: string;
  category: '冒险' | '连击' | '神速' | '关主' | '收藏' | '工坊';
  check: (state: PersistedState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- 冒险里程碑 ---
  {
    id: 'first_run',
    title: '初次冒险',
    desc: '完成第 1 局节奏闯关',
    rewardXp: 100,
    icon: 'compass',
    pinBg: 'from-emerald-400 to-teal-500 border-emerald-600',
    category: '冒险',
    check: (s) => s.stats.runsCompleted >= 1,
  },
  {
    id: 'runs_5',
    title: '元气旅人',
    desc: '累计完成 5 局节奏闯关',
    rewardXp: 150,
    icon: 'sword',
    pinBg: 'from-sky-400 to-blue-500 border-sky-600',
    category: '冒险',
    check: (s) => s.stats.runsCompleted >= 5,
  },
  {
    id: 'runs_20',
    title: '乐园常客',
    desc: '累计完成 20 局节奏闯关',
    rewardXp: 350,
    icon: 'rocket',
    pinBg: 'from-indigo-400 to-violet-500 border-indigo-600',
    category: '冒险',
    check: (s) => s.stats.runsCompleted >= 20,
  },
  {
    id: 'runs_50',
    title: '资深冒险王',
    desc: '累计完成 50 局节奏闯关',
    rewardXp: 700,
    icon: 'crown',
    pinBg: 'from-amber-400 to-orange-500 border-amber-600',
    category: '冒险',
    check: (s) => s.stats.runsCompleted >= 50,
  },
  {
    id: 'streak_3',
    title: '三日全勤',
    desc: '连续打卡冒险达到 3 天',
    rewardXp: 250,
    icon: 'sun',
    pinBg: 'from-amber-300 to-amber-500 border-amber-600',
    category: '冒险',
    check: (s) => s.stats.streakDays >= 3,
  },
  {
    id: 'streak_7',
    title: '七日之约',
    desc: '连续打卡冒险达到 7 天',
    rewardXp: 600,
    icon: 'flame',
    pinBg: 'from-orange-400 to-rose-500 border-rose-600',
    category: '冒险',
    check: (s) => s.stats.streakDays >= 7,
  },

  // --- 连击殿堂 ---
  {
    id: 'combo_15',
    title: '顺风连击',
    desc: '达成 15 连击不断',
    rewardXp: 150,
    icon: 'flame',
    pinBg: 'from-orange-400 to-amber-500 border-orange-600',
    category: '连击',
    check: (s) => s.stats.bestCombo >= 15,
  },
  {
    id: 'combo_30',
    title: '阳光旋风',
    desc: '达成 30 连击势如破竹',
    rewardXp: 220,
    icon: 'sparkles',
    pinBg: 'from-yellow-400 to-orange-500 border-amber-600',
    category: '连击',
    check: (s) => s.stats.bestCombo >= 30,
  },
  {
    id: 'combo_50',
    title: '星光狂热',
    desc: '达成 50 连击进入彩虹星光时刻',
    rewardXp: 350,
    icon: 'zap',
    pinBg: 'from-sky-400 to-cyan-500 border-sky-600',
    category: '连击',
    check: (s) => s.stats.bestCombo >= 50,
  },
  {
    id: 'combo_75',
    title: '行云流水',
    desc: '达成 75 连击进入大师境界',
    rewardXp: 500,
    icon: 'star',
    pinBg: 'from-violet-400 to-purple-500 border-violet-600',
    category: '连击',
    check: (s) => s.stats.bestCombo >= 75,
  },
  {
    id: 'combo_100',
    title: '百连大明星',
    desc: '达成 100 连击登峰造极',
    rewardXp: 800,
    icon: 'crown',
    pinBg: 'from-rose-400 via-amber-400 to-sky-400 border-amber-600',
    category: '连击',
    check: (s) => s.stats.bestCombo >= 100,
  },

  // --- 反应神速 & 大招 ---
  {
    id: 'godspeed_first',
    title: '闪电一击',
    desc: '单组字根反应速度 ≤ 480ms',
    rewardXp: 150,
    icon: 'zap',
    pinBg: 'from-cyan-400 to-sky-500 border-cyan-600',
    category: '神速',
    check: (s) => s.stats.godspeedHits >= 1,
  },
  {
    id: 'godspeed_20',
    title: '疾风指尖',
    desc: '累计打出 20 次闪电一击',
    rewardXp: 300,
    icon: 'rocket',
    pinBg: 'from-sky-400 to-indigo-500 border-blue-600',
    category: '神速',
    check: (s) => s.stats.godspeedHits >= 20,
  },
  {
    id: 'godspeed_100',
    title: '光速传说',
    desc: '累计打出 100 次闪电一击',
    rewardXp: 650,
    icon: 'gem',
    pinBg: 'from-violet-400 to-fuchsia-500 border-purple-600',
    category: '神速',
    check: (s) => s.stats.godspeedHits >= 100,
  },
  {
    id: 'fury_3',
    title: '彩虹星光',
    desc: '累计释放 3 次彩虹星光冲击',
    rewardXp: 200,
    icon: 'sparkles',
    pinBg: 'from-amber-400 to-rose-500 border-rose-600',
    category: '神速',
    check: (s) => s.stats.furyTriggers >= 3,
  },
  {
    id: 'fury_15',
    title: '星光交响曲',
    desc: '累计释放 15 次彩虹星光冲击',
    rewardXp: 450,
    icon: 'star',
    pinBg: 'from-pink-400 to-violet-500 border-pink-600',
    category: '神速',
    check: (s) => s.stats.furyTriggers >= 15,
  },

  // --- 关主挑战 ---
  {
    id: 'boss_1',
    title: '初胜关主',
    desc: '首次战胜任意 1 位明星关主',
    rewardXp: 180,
    icon: 'medal',
    pinBg: 'from-rose-400 to-red-500 border-rose-600',
    category: '关主',
    check: (s) => s.stats.bossesDefeated >= 1,
  },
  {
    id: 'boss_5',
    title: '五冠勇者',
    desc: '累计战胜 5 位明星关主',
    rewardXp: 350,
    icon: 'trophy',
    pinBg: 'from-amber-400 to-yellow-500 border-amber-600',
    category: '关主',
    check: (s) => s.stats.bossesDefeated >= 5,
  },
  {
    id: 'boss_15',
    title: '大满贯冠军',
    desc: '累计战胜 15 位明星关主',
    rewardXp: 700,
    icon: 'crown',
    pinBg: 'from-rose-500 to-amber-500 border-rose-700',
    category: '关主',
    check: (s) => s.stats.bossesDefeated >= 15,
  },
  {
    id: 'flawless_boss',
    title: '满心完美通关',
    desc: '以满 3 颗红心零失误战胜关主',
    rewardXp: 250,
    icon: 'heart',
    pinBg: 'from-rose-400 to-pink-500 border-rose-600',
    category: '关主',
    check: (s) => s.stats.flawlessBosses >= 1,
  },
  {
    id: 'flawless_boss_5',
    title: '不动明心',
    desc: '累计达成 5 次满心完美通关',
    rewardXp: 600,
    icon: 'shield',
    pinBg: 'from-emerald-400 to-sky-500 border-emerald-600',
    category: '关主',
    check: (s) => s.stats.flawlessBosses >= 5,
  },

  // --- 26 键与字根收藏 ---
  {
    id: 'master_30',
    title: '三十而立',
    desc: '累计熟练掌握 30 组虎码字根',
    rewardXp: 250,
    icon: 'award',
    pinBg: 'from-emerald-400 to-green-500 border-emerald-600',
    category: '收藏',
    check: (s) => countMasteredRadicals(s).mastered >= 30,
  },
  {
    id: 'master_100',
    title: '百根收藏家',
    desc: '累计熟练掌握 100 组虎码字根',
    rewardXp: 600,
    icon: 'gem',
    pinBg: 'from-sky-400 to-teal-500 border-teal-600',
    category: '收藏',
    check: (s) => countMasteredRadicals(s).mastered >= 100,
  },
  {
    id: 'master_220',
    title: '字根全图鉴',
    desc: '累计熟练掌握 220 组虎码字根',
    rewardXp: 1200,
    icon: 'crown',
    pinBg: 'from-violet-500 via-fuchsia-500 to-amber-400 border-violet-700',
    category: '收藏',
    check: (s) => countMasteredRadicals(s).mastered >= 220,
  },
  {
    id: 'key_1',
    title: '单键满星',
    desc: '彻底点亮任意 1 座大码键位冒险岛',
    rewardXp: 300,
    icon: 'star',
    pinBg: 'from-amber-400 to-orange-400 border-amber-600',
    category: '收藏',
    check: (s) => countConqueredKeys(s) >= 1,
  },
  {
    id: 'key_5',
    title: '五键大满贯',
    desc: '累计点亮 5 座大码键位冒险岛',
    rewardXp: 600,
    icon: 'trophy',
    pinBg: 'from-yellow-400 to-amber-500 border-amber-600',
    category: '收藏',
    check: (s) => countConqueredKeys(s) >= 5,
  },
  {
    id: 'key_13',
    title: '半壁江山',
    desc: '累计点亮 13 座大码键位冒险岛',
    rewardXp: 900,
    icon: 'target',
    pinBg: 'from-indigo-400 to-sky-500 border-indigo-600',
    category: '收藏',
    check: (s) => countConqueredKeys(s) >= 13,
  },

  // --- 拼字工坊 ---
  {
    id: 'forge_10',
    title: '拼字小能手',
    desc: '在拼字工坊中成功拼出 10 个汉字',
    rewardXp: 200,
    icon: 'anvil',
    pinBg: 'from-amber-400 to-orange-500 border-amber-600',
    category: '工坊',
    check: (s) => s.stats.forgedChars >= 10,
  },
  {
    id: 'forge_50',
    title: '工坊巧匠',
    desc: '在拼字工坊中成功拼出 50 个汉字',
    rewardXp: 450,
    icon: 'medal',
    pinBg: 'from-teal-400 to-emerald-500 border-teal-600',
    category: '工坊',
    check: (s) => s.stats.forgedChars >= 50,
  },
  {
    id: 'forge_100',
    title: '百字宗师',
    desc: '在打字道场中成功拼出 100 个汉字',
    rewardXp: 800,
    icon: 'gem',
    pinBg: 'from-rose-400 to-purple-500 border-purple-600',
    category: '工坊',
    check: (s) => s.stats.forgedChars >= 100,
  },
  {
    id: 'typing_first_passage',
    title: '妙笔生花',
    desc: '在打字道场完整打完 1 篇中文句段',
    rewardXp: 250,
    icon: 'sparkles',
    pinBg: 'from-emerald-400 to-cyan-500 border-emerald-600',
    category: '工坊',
    check: (s) => (s.typing?.totalPassages ?? 0) >= 1,
  },
  {
    id: 'typing_short_50',
    title: '简码飞人',
    desc: '累计使用虎码简码直出 50 个汉字',
    rewardXp: 320,
    icon: 'zap',
    pinBg: 'from-amber-400 to-emerald-500 border-emerald-600',
    category: '工坊',
    check: (s) => (s.typing?.shortCommits ?? 0) >= 50,
  },
  {
    id: 'typing_cpm_30',
    title: '指尖生风',
    desc: '打字道场单局速度突破 30 字/分',
    rewardXp: 380,
    icon: 'rocket',
    pinBg: 'from-sky-400 to-indigo-500 border-sky-600',
    category: '工坊',
    check: (s) => (s.typing?.bestCpm ?? 0) >= 30,
  },
  {
    id: 'typing_cpm_55',
    title: '疾风快手',
    desc: '打字道场单局速度突破 55 字/分',
    rewardXp: 750,
    icon: 'flame',
    pinBg: 'from-orange-400 to-rose-500 border-rose-600',
    category: '工坊',
    check: (s) => (s.typing?.bestCpm ?? 0) >= 55,
  },
  {
    id: 'typing_combo_30',
    title: '行云连打',
    desc: '打字道场达成 30 字零失误连击',
    rewardXp: 420,
    icon: 'star',
    pinBg: 'from-yellow-400 to-amber-500 border-amber-600',
    category: '工坊',
    check: (s) => (s.typing?.bestCombo ?? 0) >= 30,
  },
  {
    id: 'typing_master_100',
    title: '百字成章',
    desc: '打字道场累计熟练征服 100 个常用汉字',
    rewardXp: 900,
    icon: 'crown',
    pinBg: 'from-violet-400 via-fuchsia-500 to-amber-400 border-violet-700',
    category: '工坊',
    check: (s) => {
      const m = s.typing?.charMastery ?? {};
      let n = 0;
      for (const r of Object.values(m)) {
        if (r.hits >= 2) n += 1;
      }
      return n >= 100;
    },
  },
];

export function checkAndUnlockAchievements(state: PersistedState): {
  nextState: PersistedState;
  newlyUnlocked: AchievementDef[];
} {
  const owned = new Set(state.stats.unlockedAchievements ?? []);
  const newlyUnlocked: AchievementDef[] = [];
  let bonusXp = 0;

  let cachedMastered: number | null = null;
  let cachedConqueredKeys: number | null = null;

  for (const ach of ACHIEVEMENTS) {
    if (owned.has(ach.id)) continue;
    let passed = false;
    if (ach.id === 'master_30') {
      cachedMastered ??= countMasteredRadicals(state).mastered;
      passed = cachedMastered >= 30;
    } else if (ach.id === 'master_100') {
      cachedMastered ??= countMasteredRadicals(state).mastered;
      passed = cachedMastered >= 100;
    } else if (ach.id === 'master_220') {
      cachedMastered ??= countMasteredRadicals(state).mastered;
      passed = cachedMastered >= 220;
    } else if (ach.id === 'key_1') {
      cachedConqueredKeys ??= countConqueredKeys(state);
      passed = cachedConqueredKeys >= 1;
    } else if (ach.id === 'key_5') {
      cachedConqueredKeys ??= countConqueredKeys(state);
      passed = cachedConqueredKeys >= 5;
    } else if (ach.id === 'key_13') {
      cachedConqueredKeys ??= countConqueredKeys(state);
      passed = cachedConqueredKeys >= 13;
    } else {
      passed = ach.check(state);
    }

    if (passed) {
      owned.add(ach.id);
      newlyUnlocked.push(ach);
      bonusXp += ach.rewardXp;
    }
  }

  if (newlyUnlocked.length === 0) {
    return { nextState: state, newlyUnlocked: [] };
  }

  return {
    nextState: {
      ...state,
      stats: {
        ...state.stats,
        totalXp: state.stats.totalXp + bonusXp,
        unlockedAchievements: Array.from(owned),
      },
    },
    newlyUnlocked,
  };
}
