import radicalsData from '../data/radicals.json';
import type {
  BossArchetype,
  DailyState,
  CodeMode,
  VariantMode,
  MasteryTier,
  PersistedState,
  PracticeCard,
  RadicalGroup,
  RadicalProgress,
  Rating,
  RouteType,
  ScaffoldingStage,
  Settings,
  TypingProgressState,
  UserStats,
} from './types';

export const RADICALS: RadicalGroup[] = radicalsData as RadicalGroup[];
export const RADICAL_BY_ID: Record<string, RadicalGroup> = Object.fromEntries(
  RADICALS.map((r) => [r.id, r])
);

const STORAGE_KEY = 'tiger_strike_v1';

// Home row -> Top row -> Bottom row curriculum ordering for Keyboard Route
export const KEYBOARD_ZONE_ORDER = [
  'f', 'j', 'd', 'k', 's', 'l', 'a', 'g', 'h',
  'r', 'u', 'e', 'i', 'w', 'o', 'q', 'p', 't', 'y',
  'v', 'n', 'c', 'm', 'x', 'z', 'b',
];

const KEY_ZONE_RANK: Record<string, number> = Object.fromEntries(
  KEYBOARD_ZONE_ORDER.map((k, idx) => [k, idx])
);

export const TIER_ORDER: Record<MasteryTier, number> = {
  locked: 0,
  new: 1,
  learning: 2,
  consolidating: 3,
  mastered: 4,
  reflex: 5,
};

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyDaily(dateKey = getLocalDateKey()): DailyState {
  return {
    dateKey,
    runsCompleted: 0,
    bossesDefeated: 0,
    strikesToday: 0,
    progressEventsToday: 0,
    flawlessBossesToday: 0,
    bestComboToday: 0,
    perfectsToday: 0,
    forgedToday: 0,
    claimedQuests: [],
  };
}

export const DEFAULT_SETTINGS: Settings = {
  route: 'frequency',
  codeMode: 'dual',
  variantMode: 'autoMix',
  workingSetSize: 6,
  volume: 0.78,
  muted: false,
  bgmEnabled: true,
  screenShake: true,
  particles: true,
  alwaysShowKeyboard: true,
};

export const DEFAULT_STATS: UserStats = {
  totalHits: 0,
  totalMisses: 0,
  bestCombo: 0,
  defenseHighScore: 0,
  totalXp: 0,
  runsCompleted: 0,
  bossesDefeated: 0,
  flawlessBosses: 0,
  streakDays: 0,
  lastActiveDate: null,
  streakFreezes: 1,
  furyTriggers: 0,
  forgedChars: 0,
  godspeedHits: 0,
  unlockedAchievements: [],
};

export const DEFAULT_TYPING_STATE: TypingProgressState = {
  bestCpm: 0,
  bestSprintChars: 0,
  bestCombo: 0,
  totalSessions: 0,
  totalPassages: 0,
  shortCommits: 0,
  charMastery: {},
};

function createEmptyProgress(id: string): RadicalProgress {
  return {
    id,
    unlocked: false,
    tier: 'locked',
    stability: 1,
    dueStep: 0,
    seenCount: 0,
    correctCount: 0,
    missCount: 0,
    streak: 0,
    avgRtMs: 0,
    lastRtMs: null,
    lastPracticedAt: null,
    halfLifeDays: 0.6,
    proficiency: 0,
    confusedWith: {},
  };
}

const MS_PER_DAY = 86_400_000;

/**
 * Smooth piecewise motor-speed fluency curve (0.12 .. 1.00) based on avgRtMs:
 * - <= 600ms : 1.00 (godlike reflex)
 * - 600..900ms : 1.00 -> 0.86 (reflex zone)
 * - 900..1500ms : 0.86 -> 0.64 (mastered zone)
 * - 1500..2500ms : 0.64 -> 0.34 (consolidating zone)
 * - > 2500ms : 0.34 -> 0.12 (hesitant lookup)
 */
export function computeSpeedFluency(avgRtMs: number): number {
  if (avgRtMs <= 0) return 0.5;
  if (avgRtMs <= 600) return 1.0;
  if (avgRtMs <= 900) {
    return 1.0 - ((avgRtMs - 600) / 300) * 0.14;
  }
  if (avgRtMs <= 1500) {
    return 0.86 - ((avgRtMs - 900) / 600) * 0.22;
  }
  if (avgRtMs <= 2500) {
    return 0.64 - ((avgRtMs - 1500) / 1000) * 0.3;
  }
  const extra = Math.min(2000, avgRtMs - 2500);
  return Math.max(0.12, 0.34 - (extra / 2000) * 0.22);
}

/**
 * Ebbinghaus / FSRS-inspired real-time memory retention R(t) = 2^(-dtDays / halfLifeDays).
 */
export function computeRetention(
  p: RadicalProgress,
  nowMs = Date.now()
): number {
  if (!p.lastPracticedAt || p.seenCount === 0) return 1.0;
  const elapsedMs = Math.max(0, nowMs - p.lastPracticedAt);
  const dtDays = elapsedMs / MS_PER_DAY;
  const halfLife = Math.max(0.5, p.halfLifeDays || 1.2);
  // Gentle muscle-memory retention floor (0.42) so a weekend break never wipes progress
  return Math.max(0.42, Math.pow(2, -dtDays / halfLife));
}

export interface MasteryEvaluation {
  proficiency: number; // 0..100
  retention: number; // 0.25..1.0
  speedScore: number; // 0.12..1.0
  tier: MasteryTier;
  isDecaying: boolean;
}

export function evaluateMastery(
  p: RadicalProgress,
  nowMs = Date.now()
): MasteryEvaluation {
  if (!p.unlocked) {
    return {
      proficiency: 0,
      retention: 1,
      speedScore: 0,
      tier: 'locked',
      isDecaying: false,
    };
  }
  if (p.seenCount === 0) {
    return {
      proficiency: 0,
      retention: 1,
      speedScore: 0.5,
      tier: 'new',
      isDecaying: false,
    };
  }

  const retention = computeRetention(p, nowMs);
  const speedScore = computeSpeedFluency(p.avgRtMs);

  // Bayesian-smoothed accuracy + stability/streak consolidation base
  const accuracy = (p.correctCount + 1) / (p.correctCount + p.missCount + 2);
  const stabFactor = Math.min(1, Math.log2(1 + Math.max(0, p.stability)) / Math.log2(12));
  const streakFactor = Math.min(1, p.streak / 4);
  const baseScore = 0.45 * accuracy + 0.35 * stabFactor + 0.2 * streakFactor;

  const rawScore = 100 * retention * (0.55 * baseScore + 0.45 * speedScore);
  const proficiency = Math.max(5, Math.min(100, Math.round(rawScore)));
  const isDecaying = p.seenCount >= 2 && retention < 0.8;

  let tier: MasteryTier = 'learning';
  if (
    proficiency >= 82 &&
    p.streak >= 3 &&
    p.avgRtMs > 0 &&
    p.avgRtMs <= 920 &&
    retention >= 0.78
  ) {
    tier = 'reflex';
  } else if (
    proficiency >= 64 &&
    p.streak >= 2 &&
    (p.avgRtMs === 0 || p.avgRtMs <= 1650) &&
    retention >= 0.65
  ) {
    tier = 'mastered';
  } else if (proficiency >= 42 && p.correctCount >= 2) {
    tier = 'consolidating';
  }

  return { proficiency, retention, speedScore, tier, isDecaying };
}

export function reconcileTimeDecay(
  state: PersistedState,
  nowMs = Date.now()
): PersistedState {
  let changed = false;
  const nextProgress: Record<string, RadicalProgress> = { ...state.progress };

  for (const r of RADICALS) {
    const p = nextProgress[r.id];
    if (!p || !p.unlocked || p.seenCount === 0) continue;
    const evalRes = evaluateMastery(p, nowMs);
    if (evalRes.tier !== p.tier || evalRes.proficiency !== p.proficiency) {
      changed = true;
      nextProgress[r.id] = {
        ...p,
        tier: evalRes.tier,
        proficiency: evalRes.proficiency,
      };
    }
  }

  return changed ? { ...state, progress: nextProgress } : state;
}

export function getOrderedRadicals(route: RouteType): RadicalGroup[] {
  if (route === 'frequency') {
    return [...RADICALS].sort((a, b) => a.rank - b.rank);
  }
  return [...RADICALS].sort((a, b) => {
    const za = KEY_ZONE_RANK[a.bigCode] ?? 99;
    const zb = KEY_ZONE_RANK[b.bigCode] ?? 99;
    if (za !== zb) return za - zb;
    return a.rank - b.rank;
  });
}

export function createInitialState(
  settings: Settings = DEFAULT_SETTINGS
): PersistedState {
  const progress: Record<string, RadicalProgress> = {};
  for (const r of RADICALS) {
    progress[r.id] = createEmptyProgress(r.id);
  }

  const ordered = getOrderedRadicals(settings.route);
  for (let i = 0; i < Math.min(settings.workingSetSize, ordered.length); i++) {
    const id = ordered[i].id;
    progress[id].unlocked = true;
    progress[id].tier = 'new';
    progress[id].dueStep = i;
  }

  return {
    version: 1,
    stepCounter: 0,
    settings: { ...settings },
    stats: { ...DEFAULT_STATS },
    daily: createEmptyDaily(),
    progress,
    typing: { ...DEFAULT_TYPING_STATE, charMastery: {} },
    requeueOffsets: [],
  };
}

export function loadState(): PersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (parsed.version !== 1 || !parsed.progress) {
      return createInitialState();
    }
    const rawSettings = (parsed.settings ?? {}) as Partial<Settings> & {
      depth?: 'adaptive' | 'bigOnly' | 'full' | 'variants';
    };
    // Graceful backward-compatible migration from legacy 4-way `depth` setting
    const legacyDepth = rawSettings.depth;
    const migratedCodeMode: CodeMode =
      rawSettings.codeMode ??
      (legacyDepth === 'bigOnly' ? 'bigOnly' : DEFAULT_SETTINGS.codeMode);
    const migratedVariantMode: VariantMode =
      rawSettings.variantMode ??
      (legacyDepth === 'bigOnly' || legacyDepth === 'full'
        ? 'mainOnly'
        : legacyDepth === 'variants'
          ? 'allScatter'
          : DEFAULT_SETTINGS.variantMode);
    const cleanSettings: Settings = {
      route: rawSettings.route ?? DEFAULT_SETTINGS.route,
      codeMode: migratedCodeMode,
      variantMode: migratedVariantMode,
      workingSetSize:
        rawSettings.workingSetSize ?? DEFAULT_SETTINGS.workingSetSize,
      volume: rawSettings.volume ?? DEFAULT_SETTINGS.volume,
      muted: rawSettings.muted ?? DEFAULT_SETTINGS.muted,
      bgmEnabled: rawSettings.bgmEnabled ?? DEFAULT_SETTINGS.bgmEnabled,
      screenShake: rawSettings.screenShake ?? DEFAULT_SETTINGS.screenShake,
      particles: rawSettings.particles ?? DEFAULT_SETTINGS.particles,
      alwaysShowKeyboard:
        rawSettings.alwaysShowKeyboard ?? DEFAULT_SETTINGS.alwaysShowKeyboard,
    };
    const base = createInitialState(cleanSettings);
    const now = Date.now();
    for (const r of RADICALS) {
      if (parsed.progress[r.id]) {
        const merged: RadicalProgress = {
          ...createEmptyProgress(r.id),
          ...parsed.progress[r.id],
        };
        // Graceful migration for pre-timestamp saves: seed halfLifeDays from stability
        if (merged.seenCount > 0 && !merged.lastPracticedAt) {
          merged.lastPracticedAt = now;
          merged.halfLifeDays = Math.min(
            30,
            Math.max(0.6, merged.stability * 0.85)
          );
        }
        const evalRes = evaluateMastery(merged, now);
        merged.tier = evalRes.tier;
        merged.proficiency = evalRes.proficiency;
        base.progress[r.id] = merged;
      }
    }
    base.stepCounter = parsed.stepCounter ?? 0;
    base.equippedWeaponIndex =
      typeof parsed.equippedWeaponIndex === 'number'
        ? parsed.equippedWeaponIndex
        : undefined;
    base.stats = { ...DEFAULT_STATS, ...(parsed.stats ?? {}) };
    base.typing = {
      ...DEFAULT_TYPING_STATE,
      ...(parsed.typing ?? {}),
      charMastery: { ...(parsed.typing?.charMastery ?? {}) },
    };
    const today = getLocalDateKey();
    if (parsed.daily && parsed.daily.dateKey === today) {
      base.daily = { ...createEmptyDaily(today), ...parsed.daily };
    } else {
      base.daily = createEmptyDaily(today);
    }
    base.requeueOffsets = Array.isArray(parsed.requeueOffsets)
      ? parsed.requeueOffsets
      : [];
    return base;
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function classifyRating(
  hadMiss: boolean,
  usedHint: boolean,
  rtMs: number,
  codeMode: CodeMode
): Rating {
  if (hadMiss) return 'miss';
  if (usedHint) return 'hard';
  const perfectThreshold = codeMode === 'bigOnly' ? 680 : 900;
  if (rtMs <= perfectThreshold) return 'perfect';
  if (rtMs <= 2500) return 'good';
  return 'hard';
}

export function getAdaptiveFuseMs(
  tier: MasteryTier,
  stage: ScaffoldingStage
): number | null {
  if (stage === 'anchor' || stage === 'echo') return null; // Paused during initial learning & echo recall
  if (tier === 'new' || tier === 'learning') return 8000;
  if (tier === 'consolidating') return 5600;
  return 4200; // mastered / reflex: crisp arcade pace
}

export interface RecordResult {
  nextState: PersistedState;
  rating: Rating;
  xpEarned: number;
  newlyUnlocked: RadicalGroup | null;
  previousTier: MasteryTier;
  nextTier: MasteryTier;
  leveledUp: boolean;
}

export function recordOutcome(
  state: PersistedState,
  radicalId: string,
  hadMiss: boolean,
  usedHint: boolean,
  rtMs: number,
  mistakenCode?: string
): RecordResult {
  const step = state.stepCounter + 1;
  const rating = classifyRating(
    hadMiss,
    usedHint,
    rtMs,
    state.settings.codeMode
  );
  const prev = state.progress[radicalId];
  const previousTier = prev.tier;
  const wasBrandNewAnchor = prev.seenCount === 0;

  const p: RadicalProgress = {
    ...prev,
    confusedWith: { ...prev.confusedWith },
  };

  const nowMs = Date.now();
  p.unlocked = true;
  p.seenCount += 1;
  p.lastRtMs = Math.round(rtMs);
  p.lastPracticedAt = nowMs;

  if (!hadMiss) {
    p.avgRtMs =
      p.avgRtMs === 0
        ? Math.round(rtMs)
        : Math.round(p.avgRtMs * 0.62 + rtMs * 0.38);
  }

  let xpEarned = 0;
  const nextRequeue = state.requeueOffsets.filter(
    (q) => !(q.id === radicalId && q.dueStep <= step)
  );
  const prevHalfLife = Math.max(0.6, p.halfLifeDays || 1.2);
  const prevRetention = computeRetention(prev, nowMs);
  const elapsedHours = prev.lastPracticedAt
    ? (nowMs - prev.lastPracticedAt) / 3_600_000
    : 0;
  // Spacing effect bonus: successfully recalling a radical after a real gap (>6h)
  // consolidates long-term memory much more strongly than massed repetition.
  const spacingBonus =
    elapsedHours >= 6 && prevRetention < 0.92
      ? Math.min(1.45, 1 + (1 - prevRetention) * 1.1)
      : 1.0;
  const speedBonus = rtMs <= 650 ? 1.25 : rtMs <= 950 ? 1.1 : 1.0;

  if (wasBrandNewAnchor && !hadMiss) {
    // Anchor completed! Schedule immediate Echo Active Recall in 2 steps
    p.correctCount += 1;
    p.streak += 1;
    p.stability = 1.6;
    p.halfLifeDays = 1.2;
    p.dueStep = step + 2;
    if (!nextRequeue.some((q) => q.id === radicalId && q.dueStep === step + 2)) {
      nextRequeue.push({ id: radicalId, dueStep: step + 2, reason: 'requeue' });
    }
    xpEarned = 18;
  } else if (rating === 'perfect') {
    p.correctCount += 1;
    p.streak += 1;
    p.stability = Math.min(80, Math.max(1.8, p.stability * 2.2));
    p.halfLifeDays = Math.min(
      120,
      Math.max(2.4, prevHalfLife * 2.1 * speedBonus * spacingBonus)
    );
    p.dueStep = step + Math.round(p.stability);
    xpEarned = 25;
  } else if (rating === 'good') {
    p.correctCount += 1;
    p.streak += 1;
    p.stability = Math.min(60, Math.max(1.4, p.stability * 1.45));
    p.halfLifeDays = Math.min(
      90,
      Math.max(1.6, prevHalfLife * 1.55 * spacingBonus)
    );
    p.dueStep = step + Math.round(p.stability);
    xpEarned = 15;
  } else if (rating === 'hard') {
    p.correctCount += 1;
    p.streak = Math.max(0, p.streak);
    p.stability = Math.max(1.2, p.stability * 0.85);
    p.halfLifeDays = Math.max(0.8, prevHalfLife * 0.85);
    p.dueStep = step + 4;
    xpEarned = 8;
  } else {
    p.missCount += 1;
    p.streak = 0;
    p.stability = Math.max(1, p.stability * 0.45);
    // Gentle lapse decay for well-practiced radicals so an occasional typo doesn't wipe weeks of retention
    const lapseMult = p.correctCount >= 6 ? 0.68 : 0.55;
    p.halfLifeDays = Math.max(0.5, prevHalfLife * lapseMult);
    p.dueStep = step + 2;
    if (mistakenCode) {
      p.confusedWith[mistakenCode] = (p.confusedWith[mistakenCode] ?? 0) + 1;
    }
    for (const offset of [2, 5, 12]) {
      const targetDue = step + offset;
      if (!nextRequeue.some((q) => q.id === radicalId && q.dueStep === targetDue)) {
        nextRequeue.push({ id: radicalId, dueStep: targetDue, reason: 'requeue' });
      }
    }
    xpEarned = 4;
  }

  const evalRes = evaluateMastery(p, nowMs);
  p.tier = evalRes.tier;
  p.proficiency = evalRes.proficiency;
  const nextTier = p.tier;
  const leveledUp = TIER_ORDER[nextTier] > TIER_ORDER[previousTier];

  const nextProgress: Record<string, RadicalProgress> = {
    ...state.progress,
    [radicalId]: p,
  };

  const activeLearningCount = Object.values(nextProgress).filter(
    (item) => item.unlocked && (item.tier === 'new' || item.tier === 'learning')
  ).length;

  let newlyUnlocked: RadicalGroup | null = null;
  if (activeLearningCount < state.settings.workingSetSize) {
    const ordered = getOrderedRadicals(state.settings.route);
    const nextLocked = ordered.find((r) => !nextProgress[r.id].unlocked);
    if (nextLocked) {
      nextProgress[nextLocked.id] = {
        ...nextProgress[nextLocked.id],
        unlocked: true,
        tier: 'new',
        dueStep: step + 1,
      };
      newlyUnlocked = nextLocked;
    }
  }

  const today = getLocalDateKey();
  const baseDaily =
    state.daily.dateKey === today ? state.daily : createEmptyDaily(today);

  const nextDaily: DailyState = {
    ...baseDaily,
    strikesToday: baseDaily.strikesToday + (hadMiss ? 0 : 1),
    progressEventsToday: baseDaily.progressEventsToday + (leveledUp ? 1 : 0),
  };

  const nextStats: UserStats = {
    ...state.stats,
    totalHits: state.stats.totalHits + (hadMiss ? 0 : 1),
    totalMisses: state.stats.totalMisses + (hadMiss ? 1 : 0),
    totalXp: state.stats.totalXp + xpEarned,
  };

  const nextState: PersistedState = {
    ...state,
    stepCounter: step,
    progress: nextProgress,
    stats: nextStats,
    daily: nextDaily,
    requeueOffsets: nextRequeue,
  };

  return {
    nextState,
    rating,
    xpEarned,
    newlyUnlocked,
    previousTier,
    nextTier,
    leveledUp,
  };
}

function getScaffoldingStage(p: RadicalProgress): ScaffoldingStage {
  if (p.seenCount === 0) return 'anchor';
  if (p.seenCount === 1) return 'echo';
  return 'normal';
}

function buildCardDisplay(
  group: RadicalGroup,
  progress: RadicalProgress,
  variantMode: VariantMode,
  reason: PracticeCard['reason'],
  forceVariant = false,
  forceBlind = false
): PracticeCard {
  const stage: ScaffoldingStage = forceBlind
    ? 'normal'
    : getScaffoldingStage(progress);
  const showScaffolding = !forceBlind && stage === 'anchor';

  const shouldPickVariant =
    group.variants.length > 0 &&
    (forceVariant ||
      variantMode === 'allScatter' ||
      (variantMode === 'autoMix' &&
        (progress.tier === 'mastered' || progress.tier === 'reflex') &&
        Math.random() < 0.45));

  if (shouldPickVariant) {
    const pool = forceVariant ? group.variants : [group.main, ...group.variants];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return {
      id: group.id,
      group,
      displayChar: picked,
      isVariant: picked !== group.main,
      reason,
      showScaffolding,
      scaffoldingStage: stage,
    };
  }

  return {
    id: group.id,
    group,
    displayChar: group.main,
    isVariant: false,
    reason,
    showScaffolding,
    scaffoldingStage: stage,
  };
}

export function selectNextCard(
  state: PersistedState,
  lastId?: string,
  subsetIds?: string[] | null,
  excludeIds: string[] = [],
  arsenalIds?: string[] | null
): PracticeCard {
  const step = state.stepCounter;
  const variantMode = state.settings.variantMode;
  const blocked = new Set<string>(excludeIds);
  if (lastId) blocked.add(lastId);

  if (subsetIds && subsetIds.length > 0) {
    const pool = subsetIds.filter((id) => RADICAL_BY_ID[id]);
    const filtered = pool.filter((id) => !blocked.has(id));
    const candidates =
      filtered.length > 0
        ? filtered
        : pool.length > 1 && lastId
          ? pool.filter((id) => id !== lastId)
          : pool;

    // Prioritize due requeues within subset (for immediate echo recall & miss reinforcement)
    const subsetSet = new Set(candidates);
    const dueSubRequeue = state.requeueOffsets
      .filter((q) => q.dueStep <= step && subsetSet.has(q.id))
      .sort((a, b) => a.dueStep - b.dueStep);
    if (dueSubRequeue.length > 0) {
      const id = dueSubRequeue[0].id;
      const p = state.progress[id];
      return buildCardDisplay(
        RADICAL_BY_ID[id],
        p,
        variantMode,
        p.seenCount === 1 ? 'new' : dueSubRequeue[0].reason
      );
    }

    // Snowball 65/35 Arsenal Loop: weave ~38% familiar mastered radicals from previous chapters
    // so the player feels cumulative power & fast combos instead of starting from scratch!
    if (arsenalIds && arsenalIds.length > 0 && Math.random() < 0.38) {
      const aPool = arsenalIds.filter(
        (id) => RADICAL_BY_ID[id] && !blocked.has(id)
      );
      if (aPool.length > 0) {
        const nowMs = Date.now();
        const sortedArsenal = aPool
          .map((id) => state.progress[id])
          .sort(
            (a, b) =>
              computeRetention(a, nowMs) - computeRetention(b, nowMs) ||
              a.dueStep - b.dueStep
          );
        const topA = sortedArsenal.slice(0, Math.min(10, sortedArsenal.length));
        const chosen = topA[Math.floor(Math.random() * topA.length)];
        return buildCardDisplay(
          RADICAL_BY_ID[chosen.id],
          chosen,
          variantMode,
          'arsenal'
        );
      }
    }

    // Scientific 2-by-2 incremental pacing:
    // If >= 2 cards in the subset are awaiting their Echo recall (seenCount === 1),
    // drill those echoes FIRST before introducing another brand-new (seenCount === 0) card!
    const allSubsetProgress = pool.map((id) => state.progress[id]);
    const pendingEchoTotal = allSubsetProgress.filter((p) => p.seenCount === 1).length;
    const candidateEcho = candidates
      .map((id) => state.progress[id])
      .filter((p) => p.seenCount === 1)
      .sort((a, b) => a.dueStep - b.dueStep);

    if (pendingEchoTotal >= 2 && candidateEcho.length > 0) {
      const chosen = candidateEcho[0];
      return buildCardDisplay(RADICAL_BY_ID[chosen.id], chosen, variantMode, 'new');
    }

    // Introduce next brand-new radical (seenCount === 0)
    const candidateUnseen = candidates
      .map((id) => state.progress[id])
      .filter((p) => p.seenCount === 0)
      .sort((a, b) => a.dueStep - b.dueStep);
    if (candidateUnseen.length > 0) {
      const chosen = candidateUnseen[0];
      return buildCardDisplay(RADICAL_BY_ID[chosen.id], chosen, variantMode, 'new');
    }

    // Finish any remaining single echo card
    if (candidateEcho.length > 0) {
      const chosen = candidateEcho[0];
      return buildCardDisplay(RADICAL_BY_ID[chosen.id], chosen, variantMode, 'new');
    }

    // Otherwise prioritize most-decayed / soonest-due / weakest in subset
    const nowMs = Date.now();
    const sorted = candidates
      .map((id) => state.progress[id])
      .sort((a, b) => {
        const ra = computeRetention(a, nowMs);
        const rb = computeRetention(b, nowMs);
        const aDecayBucket = ra < 0.82 ? 0 : 1;
        const bDecayBucket = rb < 0.82 ? 0 : 1;
        if (aDecayBucket !== bDecayBucket) return aDecayBucket - bDecayBucket;
        if (aDecayBucket === 0 && ra !== rb) return ra - rb;
        return a.dueStep - b.dueStep || b.missCount - a.missCount;
      });
    const topSlice = sorted.slice(0, Math.min(4, sorted.length));
    const chosen = topSlice[Math.floor(Math.random() * topSlice.length)];
    const isDecayingCard = computeRetention(chosen, nowMs) < 0.82;
    const hasConfusion =
      chosen.missCount > 0 && Object.keys(chosen.confusedWith).length > 0;
    return buildCardDisplay(
      RADICAL_BY_ID[chosen.id],
      chosen,
      variantMode,
      isDecayingCard ? 'due' : hasConfusion ? 'confusion' : 'drill'
    );
  }

  // 1. Due short-term miss / echo requeues
  const dueRequeue = state.requeueOffsets
    .filter((q) => q.dueStep <= step && !blocked.has(q.id))
    .sort((a, b) => a.dueStep - b.dueStep);

  if (dueRequeue.length > 0) {
    const picked = dueRequeue[0];
    const p = state.progress[picked.id];
    return buildCardDisplay(
      RADICAL_BY_ID[picked.id],
      p,
      variantMode,
      p.seenCount === 1 ? 'new' : picked.reason
    );
  }

  const unlocked = Object.values(state.progress).filter((p) => p.unlocked);
  const nonBlocked = unlocked.filter((p) => !blocked.has(p.id));
  const pool =
    nonBlocked.length > 0
      ? nonBlocked
      : unlocked.length > 1 && lastId
        ? unlocked.filter((p) => p.id !== lastId)
        : unlocked;

  // 2. Brand-new unlocked radicals
  const brandNew = pool.filter((p) => p.seenCount < 2);
  if (brandNew.length > 0) {
    brandNew.sort((a, b) => a.seenCount - b.seenCount || a.dueStep - b.dueStep);
    const chosen = brandNew[0];
    return buildCardDisplay(RADICAL_BY_ID[chosen.id], chosen, variantMode, 'new');
  }

  // 3. Overdue or time-decayed radicals sorted by combined urgency
  const nowMs = Date.now();
  const overdue = pool
    .filter((p) => p.dueStep <= step || computeRetention(p, nowMs) < 0.78)
    .sort((a, b) => {
      const aDecay = (1 - computeRetention(a, nowMs)) * 16;
      const bDecay = (1 - computeRetention(b, nowMs)) * 16;
      const aUrgency =
        Math.max(0, step - a.dueStep) +
        aDecay +
        (a.missCount > a.correctCount ? 4 : 0);
      const bUrgency =
        Math.max(0, step - b.dueStep) +
        bDecay +
        (b.missCount > b.correctCount ? 4 : 0);
      return bUrgency - aUrgency;
    });

  if (overdue.length > 0) {
    const topSlice = overdue.slice(0, Math.min(2, overdue.length));
    const chosen = topSlice[Math.floor(Math.random() * topSlice.length)];
    const hasConfusion =
      chosen.missCount > 0 && Object.keys(chosen.confusedWith).length > 0;
    return buildCardDisplay(
      RADICAL_BY_ID[chosen.id],
      chosen,
      variantMode,
      hasConfusion ? 'confusion' : 'due'
    );
  }

  // 4. Soonest-due unlocked radical
  const soonest = [...pool].sort((a, b) => a.dueStep - b.dueStep);
  const topPool = soonest.slice(0, Math.min(3, soonest.length));
  const chosen = topPool[Math.floor(Math.random() * topPool.length)];
  return buildCardDisplay(RADICAL_BY_ID[chosen.id], chosen, variantMode, 'due');
}

export function selectBossCard(
  state: PersistedState,
  archetype: BossArchetype,
  subsetIds?: string[] | null,
  lastId?: string,
  excludeIds: string[] = []
): PracticeCard {
  const variantMode = state.settings.variantMode;
  const blocked = new Set<string>(excludeIds);
  if (lastId) blocked.add(lastId);

  const baseIds =
    subsetIds && subsetIds.length > 0
      ? subsetIds.filter((id) => RADICAL_BY_ID[id])
      : Object.values(state.progress)
          .filter((p) => p.unlocked)
          .map((p) => p.id);

  const safeBase = baseIds.length > 0 ? baseIds : RADICALS.slice(0, 8).map((r) => r.id);

  let specialized = safeBase;
  if (archetype === 'phantom_variants') {
    const withVars = safeBase.filter((id) => RADICAL_BY_ID[id].variants.length > 0);
    if (withVars.length >= 2) specialized = withVars;
  } else if (archetype === 'nemesis_confusion') {
    const confused = safeBase.filter((id) => {
      const p = state.progress[id];
      return p.missCount > 0 || Object.keys(p.confusedWith).length > 0;
    });
    if (confused.length >= 2) specialized = confused;
  }

  const nonBlocked = specialized.filter((id) => !blocked.has(id));
  const candidates =
    nonBlocked.length > 0
      ? nonBlocked
      : specialized.length > 1 && lastId
        ? specialized.filter((id) => id !== lastId)
        : specialized;

  const pickedId = candidates[Math.floor(Math.random() * candidates.length)];
  const group = RADICAL_BY_ID[pickedId];
  const progress = state.progress[pickedId];

  return buildCardDisplay(
    group,
    progress,
    variantMode,
    'boss',
    archetype === 'phantom_variants' && group.variants.length > 0,
    true // Boss always tests blind recall!
  );
}

export function ensureSubsetUnlocked(
  state: PersistedState,
  ids: string[]
): PersistedState {
  let changed = false;
  const nextProgress = { ...state.progress };
  ids.forEach((id, idx) => {
    const cur = nextProgress[id];
    if (cur && !cur.unlocked) {
      changed = true;
      nextProgress[id] = {
        ...cur,
        unlocked: true,
        tier: 'new',
        dueStep: state.stepCounter + idx,
      };
    }
  });
  return changed ? { ...state, progress: nextProgress } : state;
}

export function unlockNextBatch(
  state: PersistedState,
  count = 6
): {
  nextState: PersistedState;
  unlockedCount: number;
} {
  const ordered = getOrderedRadicals(state.settings.route);
  const nextProgress = { ...state.progress };
  let added = 0;
  for (const r of ordered) {
    if (!nextProgress[r.id].unlocked) {
      nextProgress[r.id] = {
        ...nextProgress[r.id],
        unlocked: true,
        tier: 'new',
        dueStep: state.stepCounter + added,
      };
      added += 1;
      if (added >= count) break;
    }
  }
  return {
    nextState: { ...state, progress: nextProgress },
    unlockedCount: added,
  };
}

export function unlockAllRadicals(state: PersistedState): PersistedState {
  const nextProgress = { ...state.progress };
  for (const r of RADICALS) {
    if (!nextProgress[r.id].unlocked) {
      nextProgress[r.id] = {
        ...nextProgress[r.id],
        unlocked: true,
        tier: 'new',
        dueStep: state.stepCounter,
      };
    }
  }
  return { ...state, progress: nextProgress };
}

export function getWeakRadicalIds(state: PersistedState): string[] {
  const nowMs = Date.now();
  return Object.values(state.progress)
    .filter((p) => {
      if (!p.unlocked) return false;
      const ev = evaluateMastery(p, nowMs);
      return (
        p.missCount > 0 ||
        ev.tier === 'learning' ||
        ev.isDecaying ||
        p.avgRtMs > 1800
      );
    })
    .sort((a, b) => {
      const ra = computeRetention(a, nowMs);
      const rb = computeRetention(b, nowMs);
      return b.missCount - a.missCount || ra - rb || b.avgRtMs - a.avgRtMs;
    })
    .slice(0, 20)
    .map((p) => p.id);
}

export function getDecayingRadicalIds(
  state: PersistedState,
  nowMs = Date.now()
): string[] {
  return Object.values(state.progress)
    .filter((p) => p.unlocked && evaluateMastery(p, nowMs).isDecaying)
    .sort((a, b) => computeRetention(a, nowMs) - computeRetention(b, nowMs))
    .map((p) => p.id);
}

/**
 * Returns unlocked radicals that genuinely need consolidation right now:
 * decaying retention (< 0.82) or slipped below mastered tier after initial learning.
 * Sorted by lowest memory retention first so one focused session refreshes many chapters at once.
 */
export function getReviewQueueIds(
  state: PersistedState,
  limit = 18,
  nowMs = Date.now()
): string[] {
  return Object.values(state.progress)
    .filter((p) => {
      if (!p.unlocked || p.seenCount < 2) return false;
      const ev = evaluateMastery(p, nowMs);
      return (
        ev.retention < 0.82 ||
        ev.tier === 'learning' ||
        ev.tier === 'consolidating'
      );
    })
    .sort((a, b) => {
      const ra = computeRetention(a, nowMs);
      const rb = computeRetention(b, nowMs);
      const aUrgent = ra < 0.72 ? 0 : ra < 0.82 ? 1 : 2;
      const bUrgent = rb < 0.72 ? 0 : rb < 0.82 ? 1 : 2;
      if (aUrgent !== bUrgent) return aUrgent - bUrgent;
      if (ra !== rb) return ra - rb;
      return a.dueStep - b.dueStep || b.missCount - a.missCount;
    })
    .slice(0, limit)
    .map((p) => p.id);
}

export function getKeyHeatmapStats(state: PersistedState): Record<
  string,
  { total: number; unlocked: number; mastered: number; reflex: number; avgScore: number }
> {
  const nowMs = Date.now();
  const map: Record<
    string,
    { total: number; unlocked: number; mastered: number; reflex: number; scoreSum: number }
  > = {};
  for (const r of RADICALS) {
    const p = state.progress[r.id];
    const ev = evaluateMastery(p, nowMs);
    const entry = (map[r.bigCode] ??= {
      total: 0,
      unlocked: 0,
      mastered: 0,
      reflex: 0,
      scoreSum: 0,
    });
    entry.total += 1;
    if (p.unlocked) entry.unlocked += 1;
    if (ev.tier === 'mastered' || ev.tier === 'reflex') entry.mastered += 1;
    if (ev.tier === 'reflex') entry.reflex += 1;
    entry.scoreSum += p.unlocked ? ev.proficiency / 100 : 0;
  }

  return Object.fromEntries(
    Object.entries(map).map(([k, v]) => [
      k,
      {
        total: v.total,
        unlocked: v.unlocked,
        mastered: v.mastered,
        reflex: v.reflex,
        avgScore: v.total > 0 ? v.scoreSum / v.total : 0,
      },
    ])
  );
}
