export interface RadicalGroup {
  id: string;
  rank: number;
  code: string;
  bigCode: string;
  smallCode: string;
  main: string;
  variants: string[];
  label?: string;
}

export interface ExtraGlyphSvg {
  viewBox: string;
  paths: string[];
  name: string;
}

export type ScaffoldingStage = 'anchor' | 'echo' | 'normal';

export interface PracticeCard {
  id: string; // matches RadicalGroup.id
  group: RadicalGroup;
  displayChar: string; // main char in group mode, or specific variant in variants/adaptive mode
  isVariant: boolean;
  reason: 'new' | 'requeue' | 'confusion' | 'due' | 'drill' | 'boss' | 'arsenal';
  showScaffolding: boolean;
  scaffoldingStage: ScaffoldingStage;
}

export type MasteryTier =
  | 'locked'
  | 'new'
  | 'learning'
  | 'consolidating'
  | 'mastered'
  | 'reflex';

export type Rating = 'perfect' | 'good' | 'hard' | 'miss';

export interface RadicalProgress {
  id: string;
  unlocked: boolean;
  tier: MasteryTier;
  stability: number; // abstract step interval
  dueStep: number; // step index when next due
  seenCount: number;
  correctCount: number;
  missCount: number;
  streak: number;
  avgRtMs: number;
  lastRtMs: number | null;
  lastPracticedAt: number | null; // epoch ms for real-time memory decay
  halfLifeDays: number; // Ebbinghaus/FSRS memory half-life in days
  proficiency: number; // 0..100 effective mastery score (RT + accuracy + retention)
  confusedWith: Record<string, number>; // wrong code -> count
}

export type GameMode = 'home' | 'arena' | 'forge' | 'lookup' | 'codex';
export type ArenaMode = 'trial' | 'endless' | 'drill';
export type RouteType = 'frequency' | 'keyboard';
export type CodeMode = 'bigOnly' | 'dual';
export type VariantMode = 'mainOnly' | 'autoMix' | 'allScatter';

export type BossArchetype =
  | 'blind_mirror'
  | 'phantom_variants'
  | 'nemesis_confusion';

export type BossSpriteId =
  | 'blind_mirror'
  | 'phantom_variants'
  | 'nemesis_confusion'
  | 'slime_king'
  | 'crab_captain'
  | 'penguin_maestro'
  | 'cloud_dragon'
  | 'star_lion'
  | 'acorn_knight'
  | 'sakura_fox'
  | 'mushroom_mage'
  | 'crystal_golem';

export interface RunConfig {
  mode: ArenaMode;
  title: string;
  subtitle: string;
  chapterIndex?: number;
  focusKey?: string;
  subsetIds?: string[] | null;
  arsenalIds?: string[] | null; // previously mastered radicals mixed in (65/35 snowball!)
  waveTargetCount: number; // e.g., 18 for trial, 0 for endless
  bossTargetCount: number; // e.g., 6 for trial, 0 for endless/drill
  bossArchetype: BossArchetype;
  bossName?: string;
  bossSpriteId?: BossSpriteId;
}

export interface RunSummary {
  config: RunConfig;
  victory: boolean;
  flawlessBoss: boolean;
  bossDefeated: boolean;
  bossArchetype: BossArchetype;
  bossName?: string;
  bossSpriteId?: BossSpriteId;
  durationMs: number;
  hits: number;
  misses: number;
  perfects: number;
  avgRtMs: number;
  accuracy: number;
  bestCombo: number;
  score: number;
  xpEarned: number;
  bonusXp: number;
  grade: string;
  gradeCls: string;
  leveledUpRadicals: Array<{
    id: string;
    from: MasteryTier;
    to: MasteryTier;
  }>;
  fastestPb: {
    id: string;
    rtMs: number;
    improvedMs: number;
  } | null;
  topNemesis: {
    id: string;
    wrongCode: string;
    confusedTargetId: string | null;
    missCount: number;
  } | null;
  dailyCompletedNow: string[];
  prevRankIndex: number;
  nextRankIndex: number;
  newlyUnlockedChars: Array<{ char: string; code: string }>;
}

export interface DailyState {
  dateKey: string; // YYYY-MM-DD local date
  runsCompleted: number;
  bossesDefeated: number;
  strikesToday: number;
  progressEventsToday: number;
  flawlessBossesToday?: number;
  bestComboToday?: number;
  perfectsToday?: number;
  forgedToday?: number;
  claimedQuests: string[];
}

export interface Settings {
  route: RouteType;
  codeMode: CodeMode;
  variantMode: VariantMode;
  workingSetSize: number; // 5..12
  volume: number; // 0..1
  muted: boolean;
  bgmEnabled: boolean;
  screenShake: boolean;
  particles: boolean;
  alwaysShowKeyboard: boolean;
}

export interface UserStats {
  totalHits: number;
  totalMisses: number;
  bestCombo: number;
  defenseHighScore: number;
  totalXp: number;
  runsCompleted: number;
  bossesDefeated: number;
  flawlessBosses: number;
  streakDays: number;
  lastActiveDate: string | null;
  streakFreezes: number;
  furyTriggers: number;
  forgedChars: number;
  godspeedHits: number;
  unlockedAchievements: string[];
}

export interface CharTypingMastery {
  hits: number;
  misses: number;
  shortHits: number;
  avgRtMs: number;
  bestRtMs: number;
  lastPracticedAt: number;
}

export interface TypingProgressState {
  bestCpm: number;
  bestSprintChars: number;
  bestCombo: number;
  totalSessions: number;
  totalPassages: number;
  shortCommits: number;
  charMastery: Record<string, CharTypingMastery>;
}

export interface PersistedState {
  version: 1;
  stepCounter: number;
  equippedWeaponIndex?: number;
  settings: Settings;
  stats: UserStats;
  daily: DailyState;
  progress: Record<string, RadicalProgress>;
  typing?: TypingProgressState;
  requeueOffsets: Array<{
    id: string;
    dueStep: number;
    reason: 'requeue' | 'confusion';
  }>;
}
