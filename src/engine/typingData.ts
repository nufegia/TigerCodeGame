import {
  FORGE_CHARACTERS,
  type ForgeCharacter,
  type ForgeScope,
} from './forgeData';
import {
  PASSAGE_CATEGORY_META,
  type PassageCategory,
  TYPING_PASSAGES,
  type TypingPassage,
} from '../data/typingPassages';
import type { PersistedState } from './types';

export { PASSAGE_CATEGORY_META, TYPING_PASSAGES };
export type { PassageCategory, TypingPassage };

export type TypingArenaMode = 'shortcode' | 'char_drill' | 'passage' | 'sprint';
export type ShortcodeTier =
  | 'short1'
  | 'short2_100'
  | 'short2_300'
  | 'short2_all'
  | 'short_mix';
export type CharDrillScope = ForgeScope | 'unlocked' | 'weak';
export type HintLevel = 'full' | 'partsOnly' | 'blind';

export interface PoolMasteryStats {
  mastered: number;
  practiced: number;
  total: number;
  pct: number;
}

export interface MissedShortcodeHint {
  entry: ForgeCharacter;
  shortestCode: string;
  usedCode: string;
}

export const SHORTCODE_TIER_META: Array<{
  id: ShortcodeTier;
  label: string;
  nextTier?: ShortcodeTier;
}> = [
  { id: 'short1', label: '一简全集', nextTier: 'short2_100' },
  { id: 'short2_100', label: '二简前100', nextTier: 'short2_300' },
  { id: 'short2_300', label: '二简前300', nextTier: 'short2_all' },
  { id: 'short2_all', label: '二简全集', nextTier: 'short_mix' },
  { id: 'short_mix', label: '一二简混练' },
];

export const CHAR_SCOPE_NEXT: Partial<Record<CharDrillScope, CharDrillScope>> = {
  unlocked: 'top100',
  curated: 'top100',
  top100: 'top300',
  top300: 'top1000',
  top1000: 'all',
};

export function pickRandomPassage(
  category: PassageCategory | 'random',
  excludeIds: string[] = []
): TypingPassage {
  const base =
    category === 'random'
      ? TYPING_PASSAGES
      : TYPING_PASSAGES.filter((p) => p.category === category);
  const pool = base.length > 0 ? base : TYPING_PASSAGES;
  const excludeSet = new Set(excludeIds);
  const fresh = pool.filter((p) => !excludeSet.has(p.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export interface PassageToken {
  raw: string;
  entry: ForgeCharacter | null; // null = punctuation or non-dictionary char (auto-skipped)
  typableIndex: number; // -1 if skipped, else 0..N-1
}

export interface RimeCandidate {
  entry: ForgeCharacter;
  matchedCode: string;
  isShort: boolean;
  exact: boolean;
}

export interface TypingSpeedTier {
  label: string;
  minCpm: number;
  cls: string;
}

export interface TypingDebriefData {
  mode: TypingArenaMode;
  modeTitle: string;
  durationMs: number;
  charsCompleted: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  shortCommits: number;
  fullCommits: number;
  misses: number;
  bestCombo: number;
  cpm: number;
  accuracy: number;
  avgCodeLen: number;
  shortRatio: number;
  xpEarned: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  gradeCls: string;
  isNewBestCpm: boolean;
  isNewBestSprint: boolean;
  speedTier: TypingSpeedTier;
  weakChars: Array<{
    entry: ForgeCharacter;
    misses: number;
    avgRtMs: number;
  }>;
  newlyMasteredCount: number;
  poolProgress?: {
    label: string;
    mastered: number;
    total: number;
    pct: number;
  };
  missedShortcodeHints: MissedShortcodeHint[];
  nextStepSuggestion?: {
    label: string;
    reason: string;
    kind: 'advance_tier' | 'next_passage' | 'replay';
  };
}

export const FORGE_BY_CHAR: Record<string, ForgeCharacter> = Object.fromEntries(
  FORGE_CHARACTERS.map((c) => [c.char, c])
);

// All 26 authentic Tiger Code Level-1 short-code characters (一码 26 字全量)
export const SHORT1_CHARS: ForgeCharacter[] = FORGE_CHARACTERS.filter((c) =>
  c.shortCodes.some((s) => s.length === 1)
).sort((a, b) => a.rank - b.rank);

// Complete Level-2 characters: covers all non-Level-1 two-letter primary codes
// (excludes Level-1 short-code chars whose 2-letter full code is yielded, and
// secondary radical duplicates like 艹 behind 齿 on `lc`)
const CLAIMED_SHORT2_CODES = new Set<string>();
for (const c of FORGE_CHARACTERS) {
  for (const s of c.shortCodes) {
    if (s.length === 2) CLAIMED_SHORT2_CODES.add(s);
  }
}

const SECONDARY_2LETTER_RADICALS = new Set<string>(['艹']);

export const SHORT2_CHARS: ForgeCharacter[] = FORGE_CHARACTERS.filter((c) => {
  // Exclude Level-1 short-code characters (already practiced in SHORT1_CHARS)
  if (c.shortCodes.some((s) => s.length === 1)) return false;
  if (c.shortCodes.some((s) => s.length === 2)) return true;
  return (
    c.code.length === 2 &&
    !CLAIMED_SHORT2_CODES.has(c.code) &&
    !SECONDARY_2LETTER_RADICALS.has(c.char)
  );
}).sort((a, b) => a.rank - b.rank);

// Build exact code -> candidates map matching Rime tiger.dict.yaml priority:
// tier 0: active shortCode (top-1 in Rime)
// tier 1: primary full code (no shorter code, not a secondary radical)
// tier 2: yielded full code (出简让全, e.g. 不@cb behind 层@cb) or secondary radical (艹@lc behind 齿@lc)
const EXACT_CODE_MAP = new Map<
  string,
  Array<{ entry: ForgeCharacter; isShort: boolean; tier: number }>
>();

for (const entry of FORGE_CHARACTERS) {
  const seen = new Set<string>();
  const hasShort = entry.shortCodes.length > 0;
  for (const sc of entry.shortCodes) {
    if (seen.has(sc)) continue;
    seen.add(sc);
    const list = EXACT_CODE_MAP.get(sc);
    if (list) list.push({ entry, isShort: true, tier: 0 });
    else EXACT_CODE_MAP.set(sc, [{ entry, isShort: true, tier: 0 }]);
  }
  if (!seen.has(entry.code)) {
    const tier =
      hasShort || SECONDARY_2LETTER_RADICALS.has(entry.char) ? 2 : 1;
    const list = EXACT_CODE_MAP.get(entry.code);
    if (list) list.push({ entry, isShort: false, tier });
    else EXACT_CODE_MAP.set(entry.code, [{ entry, isShort: false, tier }]);
  }
}

for (const list of EXACT_CODE_MAP.values()) {
  if (list.length > 1) {
    list.sort((a, b) => a.tier - b.tier || a.entry.rank - b.entry.rank);
  }
}

/**
 * Simulates candidate window for the currently typed buffer.
 */
export function lookupRimeCandidates(
  typed: string,
  targetChar?: string,
  limit = 5
): RimeCandidate[] {
  if (!typed) return [];
  const exactHits = EXACT_CODE_MAP.get(typed) ?? [];
  const results: RimeCandidate[] = [];
  const seenChars = new Set<string>();

  for (const hit of exactHits) {
    if (seenChars.has(hit.entry.char)) continue;
    seenChars.add(hit.entry.char);
    results.push({
      entry: hit.entry,
      matchedCode: typed,
      isShort: hit.isShort,
      exact: true,
    });
    if (results.length >= limit) return results;
  }

  if (targetChar && !seenChars.has(targetChar)) {
    const targetEntry = FORGE_BY_CHAR[targetChar];
    if (
      targetEntry &&
      (targetEntry.code === typed || targetEntry.shortCodes.includes(typed))
    ) {
      results.push({
        entry: targetEntry,
        matchedCode: typed,
        isShort: targetEntry.code !== typed,
        exact: true,
      });
    }
  }

  return results.slice(0, limit);
}

export const SHORT_MIX_CHARS: ForgeCharacter[] = (() => {
  const seen = new Set<string>();
  const mix: ForgeCharacter[] = [];
  for (const c of [...SHORT1_CHARS, ...SHORT2_CHARS]) {
    if (seen.has(c.char)) continue;
    seen.add(c.char);
    mix.push(c);
  }
  return mix.sort((a, b) => a.rank - b.rank);
})();

export function getShortcodePool(tier: ShortcodeTier): ForgeCharacter[] {
  if (tier === 'short1') return SHORT1_CHARS;
  if (tier === 'short2_100') return SHORT2_CHARS.slice(0, 100);
  if (tier === 'short2_300') return SHORT2_CHARS.slice(0, 300);
  if (tier === 'short2_all') return SHORT2_CHARS;
  // short_mix: all 1-char + all 2-char shortcodes
  return SHORT_MIX_CHARS;
}

/**
 * Returns characters the user has previously missed or typed slowly in typing practice.
 */
export function getWeakTypingChars(
  state: PersistedState,
  limit = 40
): ForgeCharacter[] {
  const mastery = state.typing?.charMastery ?? {};
  const scored: Array<{ entry: ForgeCharacter; score: number }> = [];
  for (const [ch, rec] of Object.entries(mastery)) {
    const entry = FORGE_BY_CHAR[ch];
    if (!entry) continue;
    const total = rec.hits + rec.misses;
    if (total === 0) continue;
    const missRate = rec.misses / total;
    const slowPenalty = rec.avgRtMs > 2400 ? (rec.avgRtMs - 2400) / 1000 : 0;
    const score = rec.misses * 2.4 + missRate * 5 + slowPenalty;
    if (rec.misses >= 1 || rec.avgRtMs >= 2800) {
      scored.push({ entry, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * Adaptive weighted picker: favors unseen, missed, or slow characters in the pool
 * so practice feels smart and responsive rather than purely random.
 */
export function pickAdaptiveChar(
  pool: ForgeCharacter[],
  state: PersistedState,
  excludeChars: string[] = []
): ForgeCharacter {
  const excludeSet = new Set(excludeChars);
  const candidates =
    pool.length > excludeSet.size
      ? pool.filter((c) => !excludeSet.has(c.char))
      : pool;
  if (candidates.length === 0) return FORGE_CHARACTERS[0];

  const mastery = state.typing?.charMastery ?? {};
  let totalWeight = 0;
  const weights = candidates.map((c) => {
    const rec = mastery[c.char];
    let w = 1.0;
    if (!rec || rec.hits === 0) {
      w = 3.2;
    } else {
      if (rec.misses > 0) w += Math.min(4, rec.misses * 1.3);
      if (rec.avgRtMs > 2200) w += 1.6;
      else if (rec.hits >= 4 && rec.misses === 0 && rec.avgRtMs < 1400) {
        w = 0.45;
      }
    }
    totalWeight += w;
    return w;
  });

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function extractPassageTokens(text: string): {
  tokens: PassageToken[];
  typableChars: ForgeCharacter[];
  skippedHanziCount: number;
} {
  const tokens: PassageToken[] = [];
  const typableChars: ForgeCharacter[] = [];
  let skippedHanziCount = 0;

  for (const ch of Array.from(text)) {
    const entry = FORGE_BY_CHAR[ch] ?? null;
    if (entry) {
      const idx = typableChars.length;
      typableChars.push(entry);
      tokens.push({ raw: ch, entry, typableIndex: idx });
    } else {
      if (ch >= '\u4e00' && ch <= '\u9fff') {
        skippedHanziCount += 1;
      }
      tokens.push({ raw: ch, entry: null, typableIndex: -1 });
    }
  }

  return { tokens, typableChars, skippedHanziCount };
}

/** Builds a long flowing text stream for 60s Sprint mode */
export function buildSprintStream(): {
  tokens: PassageToken[];
  typableChars: ForgeCharacter[];
} {
  const shuffled = [...TYPING_PASSAGES].sort(() => Math.random() - 0.5);
  const combined = shuffled.map((p) => p.text).join(' ');
  const { tokens, typableChars } = extractPassageTokens(combined);
  return { tokens, typableChars };
}

export const TYPING_SPEED_TIERS: TypingSpeedTier[] = [
  {
    label: '初试锋芒',
    minCpm: 0,
    cls: 'border-slate-300 bg-slate-100 text-slate-700',
  },
  {
    label: '指尖生风',
    minCpm: 20,
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  },
  {
    label: '行云流水',
    minCpm: 35,
    cls: 'border-sky-300 bg-sky-50 text-sky-700',
  },
  {
    label: '疾风快手',
    minCpm: 50,
    cls: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  {
    label: '虎啸龙吟',
    minCpm: 70,
    cls: 'border-rose-300 bg-rose-50 text-rose-700',
  },
  {
    label: '无影宗师',
    minCpm: 90,
    cls: 'border-violet-300 bg-violet-50 text-violet-700',
  },
];

export function getTypingSpeedTier(cpm: number): TypingSpeedTier {
  let tier = TYPING_SPEED_TIERS[0];
  for (const t of TYPING_SPEED_TIERS) {
    if (cpm >= t.minCpm) tier = t;
  }
  return tier;
}

export function evaluateTypingGrade(
  cpm: number,
  accuracy: number
): { grade: 'S+' | 'S' | 'A' | 'B' | 'C'; gradeCls: string } {
  if (cpm >= 55 && accuracy >= 96) {
    return {
      grade: 'S+',
      gradeCls:
        'bg-gradient-to-br from-amber-300 via-yellow-400 to-rose-400 text-amber-950 border-amber-500 shadow-[0_6px_0_#D97706]',
    };
  }
  if ((cpm >= 38 && accuracy >= 93) || (cpm >= 30 && accuracy >= 97)) {
    return {
      grade: 'S',
      gradeCls:
        'bg-gradient-to-br from-emerald-300 to-teal-400 text-emerald-950 border-emerald-500 shadow-[0_6px_0_#059669]',
    };
  }
  if (cpm >= 24 && accuracy >= 88) {
    return {
      grade: 'A',
      gradeCls:
        'bg-gradient-to-br from-sky-300 to-blue-400 text-sky-950 border-sky-500 shadow-[0_6px_0_#0284C7]',
    };
  }
  if (accuracy >= 80) {
    return {
      grade: 'B',
      gradeCls:
        'bg-gradient-to-br from-amber-200 to-orange-300 text-amber-950 border-amber-400 shadow-[0_6px_0_#D97706]',
    };
  }
  return {
    grade: 'C',
    gradeCls:
      'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-700 border-slate-400 shadow-[0_6px_0_#94A3B8]',
  };
}

export function countMasteredTypingChars(state: PersistedState): number {
  const mastery = state.typing?.charMastery ?? {};
  let count = 0;
  for (const rec of Object.values(mastery)) {
    if (rec.hits >= 2) count += 1;
  }
  return count;
}

export function getPoolMasteryStats(
  pool: ForgeCharacter[],
  state: PersistedState
): PoolMasteryStats {
  const mastery = state.typing?.charMastery ?? {};
  const total = pool.length;
  if (total === 0) {
    return { mastered: 0, practiced: 0, total: 0, pct: 0 };
  }
  let mastered = 0;
  let practiced = 0;
  for (const c of pool) {
    const rec = mastery[c.char];
    if (!rec) continue;
    if (rec.hits >= 1) practiced += 1;
    if (rec.hits >= 2) mastered += 1;
  }
  return {
    mastered,
    practiced,
    total,
    pct: Math.round((mastered / total) * 100),
  };
}
