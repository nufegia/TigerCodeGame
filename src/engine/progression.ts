import {
  KEYBOARD_ZONE_ORDER,
  RADICALS,
  RADICAL_BY_ID,
  computeRetention,
  createEmptyDaily,
  evaluateMastery,
  getKeyHeatmapStats,
  getLocalDateKey,
  getOrderedRadicals,
  getReviewQueueIds,
} from './scheduler';
import type {
  BossArchetype,
  BossSpriteId,
  DailyState,
  PersistedState,
  RadicalGroup,
  RunConfig,
} from './types';

export interface DojoRank {
  index: number;
  danLabel: string;
  title: string;
  minMastered: number;
  minXp: number;
  badgeCls: string;
  accentColor: string;
}

export const DOJO_RANKS: DojoRank[] = [
  {
    index: 0,
    danLabel: 'Lv.1',
    title: '嫩芽见习生',
    minMastered: 0,
    minXp: 0,
    badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    accentColor: '#10B981',
  },
  {
    index: 1,
    danLabel: 'Lv.2',
    title: '橡果巡游者',
    minMastered: 24,
    minXp: 1200,
    badgeCls: 'border-amber-300 bg-amber-50 text-amber-700',
    accentColor: '#F59E0B',
  },
  {
    index: 2,
    danLabel: 'Lv.3',
    title: '晴空旅法师',
    minMastered: 60,
    minXp: 4500,
    badgeCls: 'border-sky-300 bg-sky-50 text-sky-700',
    accentColor: '#0EA5E9',
  },
  {
    index: 3,
    danLabel: 'Lv.4',
    title: '星光探险家',
    minMastered: 110,
    minXp: 11000,
    badgeCls: 'border-yellow-400 bg-yellow-50 text-amber-700',
    accentColor: '#EAB308',
  },
  {
    index: 4,
    danLabel: 'Lv.5',
    title: '彩虹大明星',
    minMastered: 170,
    minXp: 22000,
    badgeCls: 'border-rose-300 bg-rose-50 text-rose-600',
    accentColor: '#F43F5E',
  },
  {
    index: 5,
    danLabel: 'Lv.6',
    title: '传说星之冠',
    minMastered: 225,
    minXp: 38000,
    badgeCls:
      'border-violet-300 bg-violet-50 text-violet-700 shadow-[0_2px_10px_rgba(139,92,246,0.2)]',
    accentColor: '#8B5CF6',
  },
];

export function countMasteredRadicals(state: PersistedState): {
  unlocked: number;
  mastered: number;
  reflex: number;
} {
  let unlocked = 0;
  let mastered = 0;
  let reflex = 0;
  for (const r of RADICALS) {
    const p = state.progress[r.id];
    if (p.unlocked) unlocked += 1;
    if (p.tier === 'mastered' || p.tier === 'reflex') mastered += 1;
    if (p.tier === 'reflex') reflex += 1;
  }
  return { unlocked, mastered, reflex };
}

export interface HeroWeaponTier {
  index: number;
  name: string;
  minMastered: number;
  damageMult: number;
  furyMult: number;
  badgeCls: string;
  desc: string;
}

export const HERO_WEAPONS: HeroWeaponTier[] = [
  {
    index: 0,
    name: '橡木小锤',
    minMastered: 0,
    damageMult: 1.0,
    furyMult: 1.0,
    badgeCls: 'border-amber-300 bg-amber-50 text-amber-800',
    desc: '初入乐园的顺手星光木锤',
  },
  {
    index: 1,
    name: '蜂蜜星杖',
    minMastered: 15,
    damageMult: 1.15,
    furyMult: 1.06,
    badgeCls: 'border-yellow-400 bg-yellow-50 text-amber-700',
    desc: '威力 ×1.15 · 星光充能 +6%',
  },
  {
    index: 2,
    name: '晴空回旋镖',
    minMastered: 35,
    damageMult: 1.3,
    furyMult: 1.12,
    badgeCls: 'border-sky-300 bg-sky-50 text-sky-700',
    desc: '威力 ×1.30 · 星光充能 +12%',
  },
  {
    index: 3,
    name: '樱花团扇',
    minMastered: 60,
    damageMult: 1.45,
    furyMult: 1.18,
    badgeCls: 'border-pink-300 bg-pink-50 text-pink-700',
    desc: '威力 ×1.45 · 星光充能 +18%',
  },
  {
    index: 4,
    name: '翡翠音叉剑',
    minMastered: 90,
    damageMult: 1.6,
    furyMult: 1.24,
    badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    desc: '威力 ×1.60 · 星光充能 +24%',
  },
  {
    index: 5,
    name: '珊瑚泡泡杖',
    minMastered: 120,
    damageMult: 1.78,
    furyMult: 1.3,
    badgeCls: 'border-orange-300 bg-orange-50 text-orange-700',
    desc: '威力 ×1.78 · 星光充能 +30%',
  },
  {
    index: 6,
    name: '极光冰晶枪',
    minMastered: 150,
    damageMult: 1.96,
    furyMult: 1.36,
    badgeCls: 'border-cyan-300 bg-cyan-50 text-cyan-700',
    desc: '威力 ×1.96 · 星光充能 +36%',
  },
  {
    index: 7,
    name: '雷鸣太鼓槌',
    minMastered: 180,
    damageMult: 2.15,
    furyMult: 1.42,
    badgeCls: 'border-rose-300 bg-rose-50 text-rose-700',
    desc: '威力 ×2.15 · 星光充能 +42%',
  },
  {
    index: 8,
    name: '星穹月轮刃',
    minMastered: 210,
    damageMult: 2.35,
    furyMult: 1.48,
    badgeCls: 'border-indigo-300 bg-indigo-50 text-indigo-700',
    desc: '威力 ×2.35 · 星光充能 +48%',
  },
  {
    index: 9,
    name: '彩虹星之冠',
    minMastered: 235,
    damageMult: 2.6,
    furyMult: 1.55,
    badgeCls:
      'border-violet-300 bg-violet-50 text-violet-700 shadow-[0_2px_10px_rgba(139,92,246,0.2)]',
    desc: '威力 ×2.60 · 星光充能 +55%',
  },
];

export function getHeroPowerInfo(state: PersistedState): {
  weapon: HeroWeaponTier;
  highestWeapon: HeroWeaponTier;
  unlockedWeaponsCount: number;
  nextWeapon: HeroWeaponTier | null;
  attackPower: number;
  masteredCount: number;
} {
  const { unlocked, mastered, reflex } = countMasteredRadicals(state);
  let highestWeapon = HERO_WEAPONS[0];
  let unlockedWeaponsCount = 1;
  for (const w of HERO_WEAPONS) {
    if (mastered >= w.minMastered) {
      highestWeapon = w;
      unlockedWeaponsCount = w.index + 1;
    }
  }
  const preferredIdx = state.equippedWeaponIndex;
  const equipped =
    typeof preferredIdx === 'number' &&
    preferredIdx >= 0 &&
    preferredIdx < HERO_WEAPONS.length &&
    mastered >= HERO_WEAPONS[preferredIdx].minMastered
      ? HERO_WEAPONS[preferredIdx]
      : highestWeapon;

  const nextWeapon = HERO_WEAPONS[highestWeapon.index + 1] ?? null;
  const attackPower = 100 + unlocked * 2 + mastered * 6 + reflex * 10;
  return {
    weapon: equipped,
    highestWeapon,
    unlockedWeaponsCount,
    nextWeapon,
    attackPower,
    masteredCount: mastered,
  };
}

export function getDojoRankInfo(state: PersistedState): {
  current: DojoRank;
  next: DojoRank | null;
  masteredCount: number;
  xp: number;
  progressPct: number;
} {
  const { mastered } = countMasteredRadicals(state);
  const xp = state.stats.totalXp;

  let current = DOJO_RANKS[0];
  for (const rank of DOJO_RANKS) {
    if (mastered >= rank.minMastered && xp >= rank.minXp) {
      current = rank;
    }
  }
  const next = DOJO_RANKS[current.index + 1] ?? null;

  let progressPct = 100;
  if (next) {
    const xpSpan = Math.max(1, next.minXp - current.minXp);
    const masteredSpan = Math.max(1, next.minMastered - current.minMastered);
    const xpRatio = Math.max(0, Math.min(1, (xp - current.minXp) / xpSpan));
    const mRatio = Math.max(
      0,
      Math.min(1, (mastered - current.minMastered) / masteredSpan)
    );
    progressPct = Math.round(((xpRatio + mRatio) / 2) * 100);
  }

  return { current, next, masteredCount: mastered, xp, progressPct };
}

export type TerritoryTier =
  | 'untouched'
  | 'frontier'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'reflex';

export interface TerritoryMeta {
  tier: TerritoryTier;
  label: string;
  badgeCls: string;
  keyBorderCls: string;
}

export function getKeyTerritoryTier(stat: {
  total: number;
  unlocked: number;
  mastered: number;
  reflex: number;
}): TerritoryMeta {
  if (stat.total > 0 && stat.reflex >= stat.total) {
    return {
      tier: 'reflex',
      label: '星光满星',
      badgeCls: 'border-violet-300 bg-violet-50 text-violet-700',
      keyBorderCls: 'border-violet-400',
    };
  }
  if (stat.total > 0 && stat.mastered >= stat.total) {
    return {
      tier: 'gold',
      label: '金星通关',
      badgeCls: 'border-amber-300 bg-amber-50 text-amber-700',
      keyBorderCls: 'border-amber-400',
    };
  }
  const ratio = stat.total > 0 ? stat.mastered / stat.total : 0;
  if (ratio >= 0.7) {
    return {
      tier: 'silver',
      label: '绿芽稳固',
      badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
      keyBorderCls: 'border-emerald-400',
    };
  }
  if (ratio >= 0.35) {
    return {
      tier: 'bronze',
      label: '暖阳进阶',
      badgeCls: 'border-orange-300 bg-orange-50 text-orange-700',
      keyBorderCls: 'border-orange-400',
    };
  }
  if (stat.unlocked > 0) {
    return {
      tier: 'frontier',
      label: '探索中',
      badgeCls: 'border-sky-300 bg-sky-50 text-sky-700',
      keyBorderCls: 'border-sky-400',
    };
  }
  return {
    tier: 'untouched',
    label: '未解锁',
    badgeCls: 'border-slate-200 bg-slate-100 text-slate-500',
    keyBorderCls: 'border-slate-200',
  };
}

export function countConqueredKeys(state: PersistedState): number {
  const heatmap = getKeyHeatmapStats(state);
  return Object.values(heatmap).filter((s) => s.total > 0 && s.mastered >= s.total)
    .length;
}

export interface ChapterInfo {
  index: number; // 1-based
  id: string;
  title: string;
  subtitle: string;
  focusKey?: string;
  radicalIds: string[];
  previewChars: string[];
  unlockedCount: number;
  masteredCount: number;
  status: 'conquered' | 'active' | 'available';
  bossArchetype: BossArchetype;
  bossName: string;
  bossSpriteId: BossSpriteId;
}

const CHAPTER_SIZE = 6;

const FREQ_CHAPTER_THEMES: string[] = [
  '阳光起步村',
  '清泉草地',
  '风车果园',
  '云端集市',
  '星辰灯塔',
  '田园牧场',
  '橡果森林',
  '晨露山谷',
  '织梦工坊',
  '蘑菇广场',
  '彩虹港口',
  '枫叶小径',
  '云海钟楼',
  '萤火竹林',
  '琥珀溪谷',
  '风铃小镇',
  '月光梯田',
  '珊瑚海湾',
  '蒲公英坡',
  '蜜糖花园',
  '松果营地',
  '琉璃瀑布',
  '飞艇驿站',
  '樱花步道',
  '暖阳温室',
  '奇幻书塔',
  '微风峡湾',
  '水晶矿洞',
  '棉花云岛',
  '极光雪原',
  '星砂沙滩',
  '翡翠迷宫',
  '天空农场',
  '银河索桥',
  '铃兰湖畔',
  '光年天文台',
  '梦境游乐园',
  '云顶音乐厅',
  '星辉圣殿',
  '传说星之王城',
];

export const CHAPTER_STAR_BOSSES: Array<{
  name: string;
  spriteId: BossSpriteId;
}> = [
  // 1-12: 全部 12 位完全不重样的主题明星关主！
  { name: '麦穗狸猫学徒', spriteId: 'phantom_variants' },
  { name: '清泉蜜糖布丁', spriteId: 'slime_king' },
  { name: '风车橡果骑士', spriteId: 'acorn_knight' },
  { name: '云端樱花狐仙', spriteId: 'sakura_fox' },
  { name: '灯塔守夜猫头鹰', spriteId: 'blind_mirror' },
  { name: '田园蘑菇帽巫师', spriteId: 'mushroom_mage' },
  { name: '橡果林蟹钳船长', spriteId: 'crab_captain' },
  { name: '晨露云朵幼龙', spriteId: 'cloud_dragon' },
  { name: '织梦水晶晶石兽', spriteId: 'crystal_golem' },
  { name: '蘑菇广场幽灵伯爵', spriteId: 'nemesis_confusion' },
  { name: '彩虹港企鹅指挥官', spriteId: 'penguin_maestro' },
  { name: '枫叶小径星辉幼狮', spriteId: 'star_lion' },
  // 13-24: 12 位主题轮换（任意相邻 10 关绝不重复）
  { name: '云海钟楼魔术狸', spriteId: 'phantom_variants' },
  { name: '萤火竹林猫头鹰', spriteId: 'blind_mirror' },
  { name: '琥珀溪谷蜂蜜王', spriteId: 'slime_king' },
  { name: '风铃小镇节拍企鹅', spriteId: 'penguin_maestro' },
  { name: '月光梯田灵尾狐', spriteId: 'sakura_fox' },
  { name: '珊瑚海湾大副蟹', spriteId: 'crab_captain' },
  { name: '蒲公英橡果卫士', spriteId: 'acorn_knight' },
  { name: '蜜糖花园红帽巫师', spriteId: 'mushroom_mage' },
  { name: '松果营地天际云龙', spriteId: 'cloud_dragon' },
  { name: '琉璃瀑布晶石守护', spriteId: 'crystal_golem' },
  { name: '飞艇驿站淘气幽灵', spriteId: 'nemesis_confusion' },
  { name: '樱花步道金鬃狮', spriteId: 'star_lion' },
  // 25-36: 12 位主题轮换（零相邻重复）
  { name: '暖阳温室金蜜王', spriteId: 'slime_king' },
  { name: '奇幻书塔老馆长', spriteId: 'blind_mirror' },
  { name: '微风峡湾海盗蟹', spriteId: 'crab_captain' },
  { name: '水晶矿洞晶石巨人', spriteId: 'crystal_golem' },
  { name: '棉花云岛小云龙', spriteId: 'cloud_dragon' },
  { name: '极光雪原企鹅大师', spriteId: 'penguin_maestro' },
  { name: '星砂沙滩变脸狸', spriteId: 'phantom_variants' },
  { name: '翡翠迷宫蘑菇大法师', spriteId: 'mushroom_mage' },
  { name: '天空农场橡果大将', spriteId: 'acorn_knight' },
  { name: '银河索桥樱花狐王', spriteId: 'sakura_fox' },
  { name: '铃兰湖畔幻雾幽灵', spriteId: 'nemesis_confusion' },
  { name: '光年天文台星辰狮', spriteId: 'star_lion' },
  // 37-40: 终章星城四天王
  { name: '梦境游乐园幽灵王', spriteId: 'nemesis_confusion' },
  { name: '云顶音乐厅交响企鹅', spriteId: 'penguin_maestro' },
  { name: '星辉圣殿天际云龙', spriteId: 'cloud_dragon' },
  { name: '传说星辉大狮王', spriteId: 'star_lion' },
];

const KEY_BOSS_SPRITE_CYCLE: BossSpriteId[] = [
  'phantom_variants',
  'slime_king',
  'acorn_knight',
  'sakura_fox',
  'blind_mirror',
  'mushroom_mage',
  'crab_captain',
  'cloud_dragon',
  'crystal_golem',
  'nemesis_confusion',
  'penguin_maestro',
  'star_lion',
];

export const BOSS_ARCHETYPE_META: Record<
  BossArchetype,
  { name: string; tag: string; desc: string; badgeCls: string }
> = {
  blind_mirror: {
    name: '迷雾猫头鹰馆长',
    tag: '无提示考验',
    desc: '收起提示卡片，在 3 颗红心内凭直觉完成本章挑战！',
    badgeCls: 'border-rose-300 bg-rose-50 text-rose-600',
  },
  phantom_variants: {
    name: '百变狸猫魔术师',
    tag: '字形变身秀',
    desc: '顽皮狸猫施展变身魔法，把字根变成各种变体形态来考考你！',
    badgeCls: 'border-violet-300 bg-violet-50 text-violet-700',
  },
  nemesis_confusion: {
    name: '捣蛋幽灵国王',
    tag: '易混大挑战',
    desc: '专门挑出你最容易按错的字根来捉弄你，一次把它们全记住！',
    badgeCls: 'border-amber-300 bg-amber-50 text-amber-700',
  },
};

function pickBossArchetype(
  state: PersistedState,
  radicalIds: string[],
  chapterNum: number
): BossArchetype {
  const confusedCount = radicalIds.filter((id) => {
    const p = state.progress[id];
    return p && (p.missCount > 0 || Object.keys(p.confusedWith).length > 0);
  }).length;
  const variantCount = radicalIds.filter(
    (id) => (RADICAL_BY_ID[id]?.variants.length ?? 0) > 0
  ).length;

  if (confusedCount >= 2 && chapterNum % 3 === 0) return 'nemesis_confusion';
  if (variantCount >= 4 && chapterNum % 3 === 2) return 'phantom_variants';
  return 'blind_mirror';
}

export function getChapters(state: PersistedState): ChapterInfo[] {
  if (state.settings.route === 'keyboard') {
    let foundActive = false;
    return KEYBOARD_ZONE_ORDER.map((key, idx) => {
      const items = RADICALS.filter((r) => r.bigCode === key).sort(
        (a, b) => a.rank - b.rank
      );
      const ids = items.map((r) => r.id);
      const unlockedCount = ids.filter((id) => state.progress[id].unlocked).length;
      const masteredCount = ids.filter((id) => {
        const t = state.progress[id].tier;
        return t === 'mastered' || t === 'reflex';
      }).length;
      const isConquered = ids.length > 0 && masteredCount >= ids.length;
      let status: ChapterInfo['status'] = 'available';
      if (isConquered) {
        status = 'conquered';
      } else if (!foundActive) {
        status = 'active';
        foundActive = true;
      }
      const keyBossSprite =
        KEY_BOSS_SPRITE_CYCLE[idx % KEY_BOSS_SPRITE_CYCLE.length];
      return {
        index: idx + 1,
        id: `key-${key}`,
        title: `${key.toUpperCase()} 键冒险岛`,
        subtitle: `大码 ${key.toUpperCase()} · 共 ${ids.length} 组字根`,
        focusKey: key,
        radicalIds: ids,
        previewChars: items.slice(0, 5).map((r) => r.main),
        unlockedCount,
        masteredCount,
        status,
        bossArchetype: pickBossArchetype(state, ids, idx + 1),
        bossName: `${key.toUpperCase()} 岛守关明星`,
        bossSpriteId: keyBossSprite,
      };
    });
  }

  const ordered = getOrderedRadicals('frequency');
  const chapters: ChapterInfo[] = [];
  let foundActive = false;

  let i = 0;
  let num = 1;
  while (i < ordered.length) {
    // Merge tiny trailing remainder (e.g. 241st radical) into Chapter 40 so there are 40 balanced chapters
    const remainingAfterThis = ordered.length - (i + CHAPTER_SIZE);
    const takeCount =
      remainingAfterThis > 0 && remainingAfterThis <= 2
        ? CHAPTER_SIZE + remainingAfterThis
        : CHAPTER_SIZE;
    const slice = ordered.slice(i, i + takeCount);
    i += takeCount;

    const ids = slice.map((r) => r.id);
    const unlockedCount = ids.filter((id) => state.progress[id].unlocked).length;
    const masteredCount = ids.filter((id) => {
      const t = state.progress[id].tier;
      return t === 'mastered' || t === 'reflex';
    }).length;
    const isConquered = ids.length > 0 && masteredCount >= Math.ceil(ids.length * 0.8);

    let status: ChapterInfo['status'] = 'available';
    if (isConquered) {
      status = 'conquered';
    } else if (!foundActive) {
      status = 'active';
      foundActive = true;
    }

    const themeName =
      FREQ_CHAPTER_THEMES[num - 1] ?? `星海秘境 ${num}`;
    const archetype = pickBossArchetype(state, ids, num);
    const starBoss = CHAPTER_STAR_BOSSES[num - 1] ?? {
      name: BOSS_ARCHETYPE_META[archetype].name,
      spriteId: archetype,
    };

    chapters.push({
      index: num,
      id: `freq-${num}`,
      title: `第 ${String(num).padStart(2, '0')} 关 · ${themeName}`,
      subtitle: `探索 ${ids.length} 组新字根 + 已学会伙伴助阵 · 挑战 ${starBoss.name}`,
      radicalIds: ids,
      previewChars: slice.slice(0, 7).map((r) => r.main),
      unlockedCount,
      masteredCount,
      status,
      bossArchetype: archetype,
      bossName: starBoss.name,
      bossSpriteId: starBoss.spriteId,
    });
    num += 1;
  }

  return chapters;
}

function formatChapterShortLabel(chapter: ChapterInfo): string {
  return chapter.focusKey
    ? `${chapter.focusKey.toUpperCase()} 键冒险岛`
    : `第 ${String(chapter.index).padStart(2, '0')} 关`;
}

/**
 * Picks the chapter the player should play next.
 * - While any chapter is still unconquered, returns the active progression chapter.
 * - Once all chapters are conquered, ranks chapters by review urgency:
 *   unmastered radicals -> decaying radicals -> lowest retention -> lowest proficiency -> oldest practiced.
 */
export function getRecommendedChapter(
  state: PersistedState,
  chapters: ChapterInfo[] = getChapters(state),
  options?: { excludeChapterIndex?: number; nowMs?: number }
): ChapterInfo {
  const active = chapters.find((c) => c.status === 'active');
  if (active) return active;

  const nowMs = options?.nowMs ?? Date.now();
  const candidates =
    options?.excludeChapterIndex !== undefined && chapters.length > 1
      ? chapters.filter((c) => c.index !== options.excludeChapterIndex)
      : chapters;

  const scored = candidates.map((chapter) => {
    const ids = chapter.radicalIds;
    const count = Math.max(1, ids.length);
    let unmasteredCount = 0;
    let decayingCount = 0;
    let retentionSum = 0;
    let proficiencySum = 0;
    let lastPracticedSum = 0;

    for (const id of ids) {
      const p = state.progress[id];
      if (!p) continue;
      const ev = evaluateMastery(p, nowMs);
      if (ev.tier !== 'mastered' && ev.tier !== 'reflex') {
        unmasteredCount += 1;
      }
      if (ev.isDecaying) {
        decayingCount += 1;
      }
      retentionSum += ev.retention;
      proficiencySum += ev.proficiency;
      lastPracticedSum += p.lastPracticedAt ?? 0;
    }

    return {
      chapter,
      unmasteredCount,
      decayingCount,
      avgRetention: Math.round((retentionSum / count) * 1000) / 1000,
      avgProficiency: Math.round((proficiencySum / count) * 10) / 10,
      avgLastPracticedAt: lastPracticedSum / count,
    };
  });

  scored.sort(
    (a, b) =>
      b.unmasteredCount - a.unmasteredCount ||
      b.decayingCount - a.decayingCount ||
      a.avgRetention - b.avgRetention ||
      a.avgProficiency - b.avgProficiency ||
      a.avgLastPracticedAt - b.avgLastPracticedAt ||
      a.chapter.index - b.chapter.index
  );

  return scored[0]?.chapter ?? chapters[0];
}

export interface RecommendedNextRun {
  kind: 'chapter' | 'decay_review';
  label: string;
  config: RunConfig;
  chapter?: ChapterInfo;
}

/**
 * Computes the target run and CTA label for "继续冒险".
 * - Before full clear: advances along the active chapter.
 * - After full clear: prioritizes due decay review if any radicals need consolidation;
 *   otherwise recommends the chapter most in need of reinforcement (avoiding repeating the chapter just cleared).
 */
export function getRecommendedNextRun(
  state: PersistedState,
  options?: { currentRunConfig?: RunConfig; nowMs?: number }
): RecommendedNextRun {
  const nowMs = options?.nowMs ?? Date.now();
  const chapters = getChapters(state);
  const active = chapters.find((c) => c.status === 'active');

  if (active) {
    return {
      kind: 'chapter',
      chapter: active,
      label: formatChapterShortLabel(active),
      config: buildChapterRun(active, state),
    };
  }

  const reviewIds = getReviewQueueIds(state, 18, nowMs);
  if (reviewIds.length > 0) {
    return {
      kind: 'decay_review',
      label: `到期复习（${reviewIds.length} 组）`,
      config: buildDecayReviewRun(reviewIds),
    };
  }

  const nextChapter = getRecommendedChapter(state, chapters, {
    excludeChapterIndex: options?.currentRunConfig?.chapterIndex,
    nowMs,
  });
  return {
    kind: 'chapter',
    chapter: nextChapter,
    label: `温故 · ${formatChapterShortLabel(nextChapter)}`,
    config: buildChapterRun(nextChapter, state),
  };
}

export function buildChapterRun(
  chapter: ChapterInfo,
  state?: PersistedState
): RunConfig {
  const waveCount = Math.max(12, Math.min(20, chapter.radicalIds.length * 3));
  let arsenalIds: string[] = [];
  // Only mix previously learned radicals ("温故知新") in the main frequency route;
  // 26-key island chapters (focusKey) should stay strictly focused on that single key's radicals.
  if (state && !chapter.focusKey) {
    const now = Date.now();
    const chapterSet = new Set(chapter.radicalIds);
    arsenalIds = Object.values(state.progress)
      .filter((p) => p.unlocked && p.seenCount >= 2 && !chapterSet.has(p.id))
      .sort((a, b) => {
        const ra = computeRetention(a, now);
        const rb = computeRetention(b, now);
        const aSlip =
          a.tier === 'learning' || a.tier === 'consolidating' || ra < 0.82
            ? 0
            : 1;
        const bSlip =
          b.tier === 'learning' || b.tier === 'consolidating' || rb < 0.82
            ? 0
            : 1;
        if (aSlip !== bSlip) return aSlip - bSlip;
        return ra - rb || a.dueStep - b.dueStep;
      })
      .slice(0, 24)
      .map((p) => p.id);
  }
  return {
    mode: 'trial',
    title: chapter.title,
    subtitle:
      arsenalIds.length > 0
        ? `温故知新（已学会 ${arsenalIds.length} 组字根助阵 + 本关 ${chapter.radicalIds.length} 组新根）`
        : chapter.subtitle,
    chapterIndex: chapter.index,
    focusKey: chapter.focusKey,
    subsetIds: chapter.radicalIds,
    arsenalIds: arsenalIds.length > 0 ? arsenalIds : null,
    waveTargetCount: waveCount,
    bossTargetCount: Math.min(6, Math.max(4, chapter.radicalIds.length)),
    bossArchetype: chapter.bossArchetype,
    bossName: chapter.bossName,
    bossSpriteId: chapter.bossSpriteId,
  };
}

export function buildKeyTerritoryRun(
  state: PersistedState,
  key: string
): RunConfig {
  const items = RADICALS.filter((r) => r.bigCode === key).sort(
    (a, b) => a.rank - b.rank
  );
  const ids = items.map((r) => r.id);
  const waveCount = Math.max(10, Math.min(14, ids.length + 4));
  const keyIdx = Math.max(0, KEYBOARD_ZONE_ORDER.indexOf(key));
  return {
    mode: 'trial',
    title: `${key.toUpperCase()} 键冒险岛`,
    subtitle: `大码 ${key.toUpperCase()} 专属 ${ids.length} 组字根 · 挑战岛屿关主`,
    focusKey: key,
    subsetIds: ids,
    waveTargetCount: waveCount,
    bossTargetCount: 6,
    bossArchetype: pickBossArchetype(state, ids, key.charCodeAt(0)),
    bossName: `${key.toUpperCase()} 岛守关明星`,
    bossSpriteId: KEY_BOSS_SPRITE_CYCLE[keyIdx % KEY_BOSS_SPRITE_CYCLE.length],
  };
}

export function buildEndlessRun(): RunConfig {
  return {
    mode: 'endless',
    title: '无尽星光 · 快乐连击',
    subtitle: '已解锁字根自由畅打 · 冲刺 100 连击与最高纪录',
    subsetIds: null,
    waveTargetCount: 0,
    bossTargetCount: 0,
    bossArchetype: 'blind_mirror',
  };
}

export function buildRevengeDrillRun(
  ids: string[],
  title = '易混特训营',
  subtitle = '专攻易混薄弱字根 · 12 题轻松巩固'
): RunConfig {
  return {
    mode: 'drill',
    title,
    subtitle,
    subsetIds: ids,
    waveTargetCount: 12,
    bossTargetCount: 4,
    bossArchetype: 'nemesis_confusion',
  };
}

export function buildDecayReviewRun(ids: string[]): RunConfig {
  const uniqueIds = Array.from(new Set(ids)).slice(0, 18);
  const waveCount = Math.max(12, Math.min(24, uniqueIds.length * 2));
  return {
    mode: 'drill',
    title: '记忆巩固 · 到期复习',
    subtitle: `集中收割 ${uniqueIds.length} 组衰减/待稳固字根 · 跨关高效续命`,
    subsetIds: uniqueIds,
    waveTargetCount: waveCount,
    bossTargetCount: Math.min(6, Math.max(4, Math.ceil(uniqueIds.length / 3))),
    bossArchetype: 'blind_mirror',
    bossName: '记忆守护猫头鹰',
    bossSpriteId: 'blind_mirror',
  };
}

// Fast lookup maps for Confusion Diff Feedback
const RADICAL_BY_CODE: Record<string, RadicalGroup> = Object.fromEntries(
  RADICALS.map((r) => [r.code, r])
);

const TOP_RADICALS_BY_BIG: Record<string, RadicalGroup[]> = {};
for (const r of [...RADICALS].sort((a, b) => a.rank - b.rank)) {
  const list = (TOP_RADICALS_BY_BIG[r.bigCode] ??= []);
  if (list.length < 3) list.push(r);
}

export interface ConfusionDiffInfo {
  wrongKey: string;
  expectedKey: string;
  headline: string;
  conflictRadical: RadicalGroup | null;
  wrongKeySamples: RadicalGroup[];
}

export function findConfusionHint(
  expectedGroup: RadicalGroup,
  typedSoFar: string,
  wrongLetter: string,
  isBigOnly: boolean
): ConfusionDiffInfo {
  const targetIdx = typedSoFar.length;
  const expectedChar = (isBigOnly ? expectedGroup.bigCode : expectedGroup.code)[
    targetIdx
  ] ?? expectedGroup.bigCode;

  if (targetIdx === 1 && !isBigOnly) {
    const mistakenFull = typedSoFar + wrongLetter;
    const conflict = RADICAL_BY_CODE[mistakenFull] ?? null;
    if (conflict && conflict.id !== expectedGroup.id) {
      return {
        wrongKey: wrongLetter.toUpperCase(),
        expectedKey: expectedChar.toUpperCase(),
        headline: `误按 ${mistakenFull.toUpperCase()}（那是「${conflict.main}」）→ 当前「${expectedGroup.main}」应按 ${expectedGroup.code.toUpperCase()}`,
        conflictRadical: conflict,
        wrongKeySamples: [],
      };
    }
    return {
      wrongKey: wrongLetter.toUpperCase(),
      expectedKey: expectedChar.toUpperCase(),
      headline: `小码误按 ${wrongLetter.toUpperCase()} → 「${expectedGroup.main}」小码为 ${expectedGroup.smallCode.toUpperCase()}`,
      conflictRadical: null,
      wrongKeySamples: [],
    };
  }

  // First key (big code) mistake
  const samples = TOP_RADICALS_BY_BIG[wrongLetter] ?? [];
  const sampleText = samples.map((s) => s.main).join('·');
  return {
    wrongKey: wrongLetter.toUpperCase(),
    expectedKey: expectedChar.toUpperCase(),
    headline: sampleText
      ? `误按 ${wrongLetter.toUpperCase()}（${wrongLetter.toUpperCase()}区: ${sampleText}）→「${expectedGroup.main}」在大码 ${expectedGroup.bigCode.toUpperCase()}`
      : `误按 ${wrongLetter.toUpperCase()} → 应按大码 ${expectedGroup.bigCode.toUpperCase()}`,
    conflictRadical: null,
    wrongKeySamples: samples,
  };
}

export function findRadicalByCode(code: string): RadicalGroup | null {
  return RADICAL_BY_CODE[code.toLowerCase()] ?? null;
}

export interface DailyQuestStatus {
  id: string;
  title: string;
  desc: string;
  current: number;
  target: number;
  rewardXp: number;
  completed: boolean;
}

interface DailyQuestTemplate {
  id: string;
  title: string;
  desc: string;
  target: number;
  rewardXp: number;
  getCurrent: (d: DailyState) => number;
}

// 12-quest rich daily pool organized into 3 balanced slots (64 unique daily combinations!)
const DAILY_POOL_SLOT_1: DailyQuestTemplate[] = [
  {
    id: 'run_1',
    title: '每日热身',
    desc: '完成 1 局节奏闯关',
    target: 1,
    rewardXp: 200,
    getCurrent: (d) => d.runsCompleted,
  },
  {
    id: 'run_2',
    title: '双倍元气',
    desc: '今日累计完成 2 局节奏闯关',
    target: 2,
    rewardXp: 260,
    getCurrent: (d) => d.runsCompleted,
  },
  {
    id: 'strikes_30',
    title: '节奏达人',
    desc: '今日累计命中 30 组字根',
    target: 30,
    rewardXp: 220,
    getCurrent: (d) => d.strikesToday,
  },
  {
    id: 'strikes_60',
    title: '指尖飞舞',
    desc: '今日累计命中 60 组字根',
    target: 60,
    rewardXp: 320,
    getCurrent: (d) => d.strikesToday,
  },
];

const DAILY_POOL_SLOT_2: DailyQuestTemplate[] = [
  {
    id: 'boss_1',
    title: '挑战关主',
    desc: '战胜 1 位明星关主',
    target: 1,
    rewardXp: 300,
    getCurrent: (d) => d.bossesDefeated,
  },
  {
    id: 'boss_2',
    title: '连克双关',
    desc: '今日累计战胜 2 位明星关主',
    target: 2,
    rewardXp: 420,
    getCurrent: (d) => d.bossesDefeated,
  },
  {
    id: 'combo_15',
    title: '顺风连击',
    desc: '单局达成 15 连击不断',
    target: 15,
    rewardXp: 260,
    getCurrent: (d) => d.bestComboToday ?? 0,
  },
  {
    id: 'combo_25',
    title: '阳光狂热',
    desc: '单局达成 25 连击不断',
    target: 25,
    rewardXp: 360,
    getCurrent: (d) => d.bestComboToday ?? 0,
  },
];

const DAILY_POOL_SLOT_3: DailyQuestTemplate[] = [
  {
    id: 'breakthrough_3',
    title: '星星突破',
    desc: '累计 3 次字根升级或破纪录',
    target: 3,
    rewardXp: 300,
    getCurrent: (d) => d.progressEventsToday,
  },
  {
    id: 'perfect_15',
    title: '精准手感',
    desc: '今日累计打出 15 次完美命中',
    target: 15,
    rewardXp: 280,
    getCurrent: (d) => d.perfectsToday ?? 0,
  },
  {
    id: 'flawless_1',
    title: '满心通关',
    desc: '以满 3 颗红心零失误战胜关主',
    target: 1,
    rewardXp: 380,
    getCurrent: (d) => d.flawlessBossesToday ?? 0,
  },
  {
    id: 'forge_8',
    title: '工坊小试',
    desc: '在拼字工坊成功拼出 8 个常用汉字',
    target: 8,
    rewardXp: 260,
    getCurrent: (d) => d.forgedToday ?? 0,
  },
];

/** Deterministic daily hash from YYYY-MM-DD so every day draws a fresh, stable 3-quest set */
function hashDateSeed(dateKey: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function getDailyTemplatesForDate(dateKey: string): DailyQuestTemplate[] {
  const i1 = hashDateSeed(dateKey, 101) % DAILY_POOL_SLOT_1.length;
  const i2 = hashDateSeed(dateKey, 211) % DAILY_POOL_SLOT_2.length;
  const i3 = hashDateSeed(dateKey, 307) % DAILY_POOL_SLOT_3.length;
  return [
    DAILY_POOL_SLOT_1[i1],
    DAILY_POOL_SLOT_2[i2],
    DAILY_POOL_SLOT_3[i3],
  ];
}

export function getDailyQuests(state: PersistedState): DailyQuestStatus[] {
  const today = getLocalDateKey();
  const d =
    state.daily.dateKey === today ? state.daily : createEmptyDaily(today);
  const templates = getDailyTemplatesForDate(today);

  return templates.map((tpl) => {
    const raw = tpl.getCurrent(d);
    return {
      id: tpl.id,
      title: tpl.title,
      desc: tpl.desc,
      current: Math.min(tpl.target, raw),
      target: tpl.target,
      rewardXp: tpl.rewardXp,
      completed: raw >= tpl.target,
    };
  });
}

function claimCompletedDailyQuests(
  daily: DailyState,
  dateKey: string
): { dailyCompletedNow: string[]; dailyBonusXp: number } {
  const templates = getDailyTemplatesForDate(dateKey);
  const dailyCompletedNow: string[] = [];
  let dailyBonusXp = 0;

  for (const tpl of templates) {
    if (
      tpl.getCurrent(daily) >= tpl.target &&
      !daily.claimedQuests.includes(tpl.id)
    ) {
      daily.claimedQuests.push(tpl.id);
      dailyCompletedNow.push(`${tpl.title} (+${tpl.rewardXp} 经验)`);
      dailyBonusXp += tpl.rewardXp;
    }
  }
  return { dailyCompletedNow, dailyBonusXp };
}

export function recordDailyForgeChar(state: PersistedState): {
  nextState: PersistedState;
  dailyBonusXp: number;
} {
  const today = getLocalDateKey();
  const prevDaily: DailyState =
    state.daily.dateKey === today ? state.daily : createEmptyDaily(today);

  const nextDaily: DailyState = {
    ...prevDaily,
    forgedToday: (prevDaily.forgedToday ?? 0) + 1,
    claimedQuests: [...prevDaily.claimedQuests],
  };

  const { dailyBonusXp } = claimCompletedDailyQuests(nextDaily, today);

  return {
    nextState: {
      ...state,
      daily: nextDaily,
      stats: {
        ...state.stats,
        totalXp: state.stats.totalXp + dailyBonusXp,
      },
    },
    dailyBonusXp,
  };
}

function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const [fy, fm, fd] = fromDateKey.split('-').map(Number);
  const [ty, tm, td] = toDateKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function settleRunCompletion(
  state: PersistedState,
  opts: {
    bossDefeated: boolean;
    flawlessBoss: boolean;
    pbCount: number;
    baseBonusXp: number;
    bestCombo?: number;
    perfects?: number;
  }
): {
  nextState: PersistedState;
  dailyCompletedNow: string[];
  dailyBonusXp: number;
} {
  const today = getLocalDateKey();
  const prevDaily: DailyState =
    state.daily.dateKey === today ? state.daily : createEmptyDaily(today);

  const nextDaily: DailyState = {
    ...prevDaily,
    runsCompleted: prevDaily.runsCompleted + 1,
    bossesDefeated: prevDaily.bossesDefeated + (opts.bossDefeated ? 1 : 0),
    flawlessBossesToday:
      (prevDaily.flawlessBossesToday ?? 0) + (opts.flawlessBoss ? 1 : 0),
    bestComboToday: Math.max(
      prevDaily.bestComboToday ?? 0,
      opts.bestCombo ?? 0
    ),
    perfectsToday: (prevDaily.perfectsToday ?? 0) + (opts.perfects ?? 0),
    progressEventsToday: prevDaily.progressEventsToday + opts.pbCount,
    claimedQuests: [...prevDaily.claimedQuests],
  };

  const { dailyCompletedNow, dailyBonusXp } = claimCompletedDailyQuests(
    nextDaily,
    today
  );

  // Update Daily Streak & Streak Freeze talisman
  let streakDays = state.stats.streakDays;
  let streakFreezes = state.stats.streakFreezes;
  const lastActive = state.stats.lastActiveDate;

  if (!lastActive) {
    streakDays = 1;
  } else if (lastActive !== today) {
    const gap = diffCalendarDays(lastActive, today);
    if (gap === 1) {
      streakDays += 1;
      if (streakDays % 3 === 0) {
        streakFreezes = Math.min(3, streakFreezes + 1);
      }
    } else if (gap === 2 && streakFreezes > 0) {
      // Auto-consume 1 Streak Freeze to protect streak!
      streakFreezes -= 1;
      streakDays += 1;
    } else if (gap > 1) {
      streakDays = 1;
    }
  }

  const nextState: PersistedState = {
    ...state,
    daily: nextDaily,
    stats: {
      ...state.stats,
      runsCompleted: state.stats.runsCompleted + 1,
      bossesDefeated: state.stats.bossesDefeated + (opts.bossDefeated ? 1 : 0),
      flawlessBosses: state.stats.flawlessBosses + (opts.flawlessBoss ? 1 : 0),
      totalXp: state.stats.totalXp + opts.baseBonusXp + dailyBonusXp,
      streakDays,
      lastActiveDate: today,
      streakFreezes,
    },
  };

  return { nextState, dailyCompletedNow, dailyBonusXp };
}
