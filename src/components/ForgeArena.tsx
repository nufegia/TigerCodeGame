import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  type AchievementDef,
  checkAndUnlockAchievements,
} from '../engine/achievements';
import {
  FORGE_CHARACTERS,
  type ForgeCharacter,
  type ForgeRuleType,
  getForgePoolByScope,
  getUnlockedForgeChars,
} from '../engine/forgeData';
import { getHeroPowerInfo, recordDailyForgeChar } from '../engine/progression';
import { DEFAULT_TYPING_STATE } from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import {
  CHAR_SCOPE_NEXT,
  type CharDrillScope,
  type HintLevel,
  type MissedShortcodeHint,
  type PassageCategory,
  type PassageToken,
  SHORT1_CHARS,
  SHORTCODE_TIER_META,
  type ShortcodeTier,
  TYPING_PASSAGES,
  type TypingArenaMode,
  type TypingDebriefData,
  buildSprintStream,
  evaluateTypingGrade,
  extractPassageTokens,
  getPoolMasteryStats,
  getShortcodePool,
  getTypingSpeedTier,
  getWeakTypingChars,
  lookupRimeCandidates,
  pickAdaptiveChar,
  pickRandomPassage,
} from '../engine/typingData';
import type { CharTypingMastery, PersistedState } from '../engine/types';
import type { FeverTier, ParticleCanvasHandle } from './ParticleCanvas';
import { RadicalGlyph } from './RadicalGlyph';
import { TypingDebriefModal } from './TypingDebriefModal';
import { TypingDeckSelector } from './typing/TypingDeckSelector';
import { TYPING_MODE_META, TypingTopBar } from './typing/TypingTopBar';
import { type KeyWaveOrigin, VirtualKeyboard } from './VirtualKeyboard';

interface ForgeArenaProps {
  state: PersistedState;
  onStateChange: (next: PersistedState) => void;
  particleRef: React.RefObject<ParticleCanvasHandle | null>;
  onFeverTierChange: (tier: FeverTier) => void;
  modalOpen: boolean;
  initialDrillChars?: ForgeCharacter[] | null;
  onConsumeInitialDrill?: () => void;
  onOpenLookup?: () => void;
  onAchievementsUnlocked: (defs: AchievementDef[]) => void;
}

const RULE_META: Record<
  ForgeRuleType,
  { badge: string; formula: string; cls: string }
> = {
  single: {
    badge: '单根字 · 2 码',
    formula: '大码 + 小码',
    cls: 'border-sky-300 bg-sky-50 text-sky-700',
  },
  two: {
    badge: '二根字 · 3 码',
    formula: '首大 + 末大 + 末小',
    cls: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  three: {
    badge: '三根字 · 4 码',
    formula: '1大 + 2大 + 3大 + 3小',
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  },
  four: {
    badge: '四码字 · 4 码',
    formula: '前三末主，欠四末小',
    cls: 'border-violet-300 bg-violet-50 text-violet-700',
  },
};

const CHAR_SCOPE_LABELS: Record<CharDrillScope, string> = {
  unlocked: '已学字根可打',
  top100: '前100字',
  top300: '前300字',
  top1000: '前1000字',
  all: '全部词库',
  curated: '前100字',
  weak: '易错回炉',
};

const MILESTONE_TITLES: Record<
  number,
  { title: string; sub: string; cls: string }
> = {
  10: {
    title: '⚡ 10 连击 · 指尖起飞！',
    sub: '手感升温 · 星光加速',
    cls: 'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
  },
  20: {
    title: '🔥 20 连击 · 炽热连打！',
    sub: '节奏全开 · 火力倍增',
    cls: 'border-orange-400 bg-orange-50/98 text-orange-800 shadow-[0_4px_0_#F97316]',
  },
  35: {
    title: '🌈 35 连击 · 彩虹狂热！',
    sub: '进入无敌星光领域',
    cls: 'border-sky-400 bg-sky-50/98 text-sky-800 shadow-[0_4px_0_#0EA5E9]',
  },
  50: {
    title: '👑 50 连击 · 行云流水！',
    sub: '键盘已成你的延伸',
    cls: 'border-violet-400 bg-violet-50/98 text-violet-800 shadow-[0_4px_0_#8B5CF6]',
  },
  75: {
    title: '💎 75 连击 · 无影神指！',
    sub: '势不可挡的打字传说',
    cls: 'border-rose-400 bg-rose-50/98 text-rose-700 shadow-[0_4px_0_#F43F5E]',
  },
  100: {
    title: '🏆 100 连击 · 虎码宗师！',
    sub: '百连不断 · 登峰造极',
    cls: 'border-amber-400 bg-gradient-to-r from-amber-50 via-rose-50 to-sky-50 text-amber-900 shadow-[0_4px_0_#D97706]',
  },
};

const DRILL_ROUND_TARGET = 25;
const SHORTCODE_ROUND_TARGET = 24;
const SPRINT_SECONDS = 60;
const FORGE_PREFS_KEY = 'tiger_forge_prefs_v2';

interface ForgePrefs {
  arenaMode: TypingArenaMode;
  shortcodeTier: ShortcodeTier;
  charScope: CharDrillScope;
  passageCategory: PassageCategory | 'random' | 'custom';
  forgeMode: 'hybrid' | 'fullOnly';
  hintLevel: HintLevel;
}

const DEFAULT_FORGE_PREFS: ForgePrefs = {
  arenaMode: 'shortcode',
  shortcodeTier: 'short1',
  charScope: 'top100',
  passageCategory: 'random',
  forgeMode: 'hybrid',
  hintLevel: 'full',
};

function loadForgePrefs(): ForgePrefs {
  try {
    const raw =
      window.localStorage.getItem(FORGE_PREFS_KEY) ??
      window.localStorage.getItem('tiger_forge_prefs_v1');
    if (!raw) return DEFAULT_FORGE_PREFS;
    const parsed = JSON.parse(raw) as Partial<ForgePrefs>;
    return {
      arenaMode:
        parsed.arenaMode &&
        ['shortcode', 'char_drill', 'passage', 'sprint'].includes(
          parsed.arenaMode
        )
          ? parsed.arenaMode
          : DEFAULT_FORGE_PREFS.arenaMode,
      shortcodeTier:
        parsed.shortcodeTier &&
        [
          'short1',
          'short2_100',
          'short2_300',
          'short2_all',
          'short_mix',
        ].includes(parsed.shortcodeTier)
          ? parsed.shortcodeTier
          : DEFAULT_FORGE_PREFS.shortcodeTier,
      charScope:
        parsed.charScope &&
        ['unlocked', 'top100', 'top300', 'top1000', 'all', 'weak'].includes(
          parsed.charScope
        )
          ? parsed.charScope
          : DEFAULT_FORGE_PREFS.charScope,
      passageCategory:
        parsed.passageCategory &&
        [
          'random',
          'intro',
          'daily',
          'work',
          'poetry',
          'essay',
          'story',
          'science',
          'quotes',
          'custom',
        ].includes(parsed.passageCategory)
          ? parsed.passageCategory
          : DEFAULT_FORGE_PREFS.passageCategory,
      forgeMode:
        parsed.forgeMode === 'fullOnly' ? 'fullOnly' : 'hybrid',
      hintLevel:
        parsed.hintLevel &&
        ['full', 'partsOnly', 'blind'].includes(parsed.hintLevel)
          ? parsed.hintLevel
          : DEFAULT_FORGE_PREFS.hintLevel,
    };
  } catch {
    return DEFAULT_FORGE_PREFS;
  }
}

interface CharSessionMetric {
  entry: ForgeCharacter;
  misses: number;
  totalRtMs: number;
  count: number;
}

function buildSlotLabels(
  c: ForgeCharacter
): Array<{ label: string; isSmall: boolean }> {
  if (c.code.length === 2) {
    return [
      { label: '大码', isSmall: false },
      { label: '小码', isSmall: true },
    ];
  }
  if (c.rule === 'single' && c.code.length === 3) {
    return [
      { label: '大码', isSmall: false },
      { label: '小码', isSmall: true },
      { label: '重小', isSmall: true },
    ];
  }
  if (c.code.length === 3) {
    return [
      { label: '首大', isSmall: false },
      { label: '末大', isSmall: false },
      { label: '末小', isSmall: true },
    ];
  }
  if (c.rule === 'three') {
    return [
      { label: '1大', isSmall: false },
      { label: '2大', isSmall: false },
      { label: '3大', isSmall: false },
      { label: '3小', isSmall: true },
    ];
  }
  return [
    { label: '1码', isSmall: false },
    { label: '2码', isSmall: false },
    { label: '3码', isSmall: false },
    { label: '末码', isSmall: false },
  ];
}

function getFeverTierForCombo(combo: number): FeverTier {
  if (combo >= 35) return 3;
  if (combo >= 20) return 2;
  if (combo >= 10) return 1;
  return 0;
}

export const ForgeArena: React.FC<ForgeArenaProps> = ({
  state,
  onStateChange,
  particleRef,
  onFeverTierChange,
  modalOpen,
  initialDrillChars,
  onConsumeInitialDrill,
  onAchievementsUnlocked,
}) => {
  const heroPower = useMemo(() => getHeroPowerInfo(state), [state]);
  const weakTypingChars = useMemo(() => getWeakTypingChars(state, 40), [state]);
  const unlockedRadicalChars = useMemo(
    () => getUnlockedForgeChars(state, true),
    [state]
  );

  // Mode & sub-configuration state (persisted in localStorage)
  const initialPrefs = useMemo(() => loadForgePrefs(), []);
  const [arenaMode, setArenaMode] = useState<TypingArenaMode>(
    initialPrefs.arenaMode
  );
  const [shortcodeTier, setShortcodeTier] = useState<ShortcodeTier>(
    initialPrefs.shortcodeTier
  );
  const [charScope, setCharScope] = useState<CharDrillScope>(
    initialPrefs.charScope
  );
  const [customDrillPool, setCustomDrillPool] = useState<ForgeCharacter[] | null>(
    null
  );
  // Remember the mode the user was in before launching a weak-char custom drill
  const preDrillReturnRef = useRef<{
    arenaMode: TypingArenaMode;
    shortcodeTier: ShortcodeTier;
    charScope: CharDrillScope;
    passageCategory: PassageCategory | 'random' | 'custom';
  } | null>(null);
  const [passageCategory, setPassageCategory] = useState<
    PassageCategory | 'random' | 'custom'
  >(initialPrefs.passageCategory);
  const [passageId, setPassageId] = useState<string>(() =>
    pickRandomPassage(
      initialPrefs.passageCategory === 'custom'
        ? 'random'
        : initialPrefs.passageCategory
    ).id
  );
  const recentPassageIdsRef = useRef<string[]>([]);
  const [customText, setCustomText] = useState<string>(
    '虎码拆分直观，高频简码顺手。每天坚持打几段文字，很快就能实现盲打自由。'
  );
  const [editingCustom, setEditingCustom] = useState(false);

  // Input / hint / ergonomic preferences
  const [forgeMode, setForgeMode] = useState<'hybrid' | 'fullOnly'>(
    initialPrefs.forgeMode
  );
  const [hintLevel, setHintLevel] = useState<HintLevel>(initialPrefs.hintLevel);
  const [tempPeekHint, setTempPeekHint] = useState(false);
  const [paused, setPaused] = useState(false);
  const [imeWarning, setImeWarning] = useState(false);

  // Active character / lookahead / passage / sprint queues
  const [current, setCurrent] = useState<ForgeCharacter>(() => SHORT1_CHARS[0]);
  const [upcomingChar, setUpcomingChar] = useState<ForgeCharacter | null>(
    () => SHORT1_CHARS[1] ?? null
  );
  const [passageTokens, setPassageTokens] = useState<PassageToken[]>([]);
  const [passageChars, setPassageChars] = useState<ForgeCharacter[]>([]);
  const [passageCursor, setPassageCursor] = useState(0);
  const [skippedHanziCount, setSkippedHanziCount] = useState(0);

  // Live typing state
  const [typed, setTyped] = useState('');
  const [hadMissOnChar, setHadMissOnChar] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [pressedSpace, setPressedSpace] = useState(false);
  const [waveOrigin, setWaveOrigin] = useState<KeyWaveOrigin | null>(null);
  const [sweepSeq, setSweepSeq] = useState(0);
  const [forgeFlash, setForgeFlash] = useState(false);
  const [forgedHistory, setForgedHistory] = useState<
    Array<{ item: ForgeCharacter; usedCode: string; isShort: boolean }>
  >([]);

  // Visual Feedback state
  const [borderSurgeColor, setBorderSurgeColor] = useState<string | null>(null);
  const [guardSlamActive, setGuardSlamActive] = useState(false);
  const [furyPct, setFuryPct] = useState(0);
  const [lastCallout, setLastCallout] = useState<{
    id: number;
    title: string;
    detail: string;
    cls: string;
  } | null>(null);
  const [milestoneRibbon, setMilestoneRibbon] = useState<{
    id: number;
    title: string;
    sub: string;
    cls: string;
    kind: 'milestone' | 'boss-warn' | 'boss-ko';
  } | null>(null);

  // Session telemetry & sprint timer
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [sprintTimeLeft, setSprintTimeLeft] = useState(SPRINT_SECONDS);
  const [charsDoneInRound, setCharsDoneInRound] = useState(0);
  const [roundTarget, setRoundTarget] = useState(SHORTCODE_ROUND_TARGET);
  const [combo, setCombo] = useState(0);
  const [bestComboInRound, setBestComboInRound] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [shortCommitsInRound, setShortCommitsInRound] = useState(0);
  const [fullCommitsInRound, setFullCommitsInRound] = useState(0);
  const [missesInRound, setMissesInRound] = useState(0);
  const [debrief, setDebrief] = useState<TypingDebriefData | null>(null);

  // Refs for accurate timing, bolt anchoring & non-stale closures
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const comboBadgeRef = useRef<HTMLDivElement | null>(null);
  const activeTokenRef = useRef<HTMLSpanElement | null>(null);
  const completingRef = useRef(false);
  const roundFinishedRef = useRef(false);
  const waveSeqRef = useRef(1);
  const ribbonTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const pausedAccumMsRef = useRef<number>(0);
  const pausedAtRef = useRef<number | null>(null);
  const cleanKeyCountRef = useRef<number>(0);
  const charShownAtRef = useRef<number>(Date.now());
  const recentCharsRef = useRef<string[]>([]);
  const charMetricsRef = useRef<Map<string, CharSessionMetric>>(new Map());
  const missedShortcodesRef = useRef<Map<string, MissedShortcodeHint>>(
    new Map()
  );
  const newlyMasteredRef = useRef<number>(0);
  const feverTierRef = useRef<FeverTier>(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const roundStatsRef = useRef({
    charsDoneInRound: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    shortCommitsInRound: 0,
    fullCommitsInRound: 0,
    missesInRound: 0,
    bestComboInRound: 0,
  });
  roundStatsRef.current = {
    charsDoneInRound,
    totalKeystrokes,
    correctKeystrokes,
    shortCommitsInRound,
    fullCommitsInRound,
    missesInRound,
    bestComboInRound,
  };

  // Persist Forge preferences automatically
  useEffect(() => {
    try {
      const prefs: ForgePrefs = {
        arenaMode,
        shortcodeTier,
        charScope,
        passageCategory,
        forgeMode,
        hintLevel,
      };
      window.localStorage.setItem(FORGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [
    arenaMode,
    charScope,
    forgeMode,
    hintLevel,
    passageCategory,
    shortcodeTier,
  ]);

  // Shortcode mode always allows shortcodes so users never hit a contradictory state
  const effectiveForgeMode: 'hybrid' | 'fullOnly' =
    arenaMode === 'shortcode' ? 'hybrid' : forgeMode;

  // Derived pool for non-passage modes
  const activePool = useMemo(() => {
    if (arenaMode === 'shortcode') {
      return getShortcodePool(shortcodeTier);
    }
    if (arenaMode === 'char_drill') {
      if (customDrillPool && customDrillPool.length > 0) return customDrillPool;
      if (charScope === 'unlocked') {
        return unlockedRadicalChars.length > 0
          ? unlockedRadicalChars
          : getForgePoolByScope('top100', state);
      }
      if (charScope === 'weak') {
        return weakTypingChars.length > 0
          ? weakTypingChars
          : getForgePoolByScope('top100', state);
      }
      return getForgePoolByScope(charScope, state);
    }
    return FORGE_CHARACTERS.slice(0, 300);
  }, [
    arenaMode,
    charScope,
    customDrillPool,
    shortcodeTier,
    state,
    unlockedRadicalChars,
    weakTypingChars,
  ]);

  const activePassage = useMemo(
    () =>
      TYPING_PASSAGES.find((p) => p.id === passageId) ?? TYPING_PASSAGES[0],
    [passageId]
  );

  const showTopRibbon = useCallback(
    (
      title: string,
      sub: string,
      cls: string,
      kind: 'milestone' | 'boss-warn' | 'boss-ko',
      durationMs = 1900
    ) => {
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
      }
      const id = Date.now() + Math.random();
      setMilestoneRibbon({ id, title, sub, cls, kind });
      ribbonTimerRef.current = window.setTimeout(() => {
        setMilestoneRibbon((cur) => (cur?.id === id ? null : cur));
      }, durationMs);
    },
    []
  );

  /** Shoot electric bolt + ripple from the pressed virtual key to the card bottom rim */
  const fireKeyToBottomRim = useCallback(
    (letter: string, color: string) => {
      const keyEl = stageRef.current?.querySelector<HTMLElement>(
        `[data-key="${letter}"]`
      );
      const altarEl = cardRef.current;
      if (keyEl) {
        const kr = keyEl.getBoundingClientRect();
        const kx = kr.left + kr.width / 2;
        const ky = kr.top + kr.height / 2;
        particleRef.current?.keycapRipple(kx, ky, color);
        if (altarEl) {
          const ar = altarEl.getBoundingClientRect();
          particleRef.current?.keyToBorderBolt(
            kx,
            ky,
            ar.left + ar.width / 2,
            ar.bottom,
            color
          );
        }
      }
    },
    [particleRef]
  );

  const resetSession = useCallback(
    (opts?: {
      nextMode?: TypingArenaMode;
      nextShortTier?: ShortcodeTier;
      nextCharScope?: CharDrillScope;
      nextCustomDrill?: ForgeCharacter[] | null;
      nextPassageCategory?: PassageCategory | 'random' | 'custom';
      nextPassageId?: string;
      nextCustomText?: string;
    }) => {
      const targetMode = opts?.nextMode ?? arenaMode;
      const targetShortTier = opts?.nextShortTier ?? shortcodeTier;
      const targetCharScope = opts?.nextCharScope ?? charScope;
      const targetCustomDrill =
        opts && 'nextCustomDrill' in opts
          ? (opts.nextCustomDrill ?? null)
          : customDrillPool;
      const targetPassageCat = opts?.nextPassageCategory ?? passageCategory;
      const targetPassageId = opts?.nextPassageId ?? passageId;
      const targetCustomText = opts?.nextCustomText ?? customText;

      completingRef.current = false;
      roundFinishedRef.current = false;
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      setPaused(false);
      pausedAccumMsRef.current = 0;
      pausedAtRef.current = null;
      setTyped('');
      setHadMissOnChar(false);
      setTempPeekHint(false);
      setErrorKey(null);
      setForgeFlash(false);
      setGuardSlamActive(false);
      setBorderSurgeColor(null);
      setLastCallout(null);
      setMilestoneRibbon(null);
      setFuryPct(0);
      setForgedHistory([]);
      setSessionStartedAt(null);
      setElapsedMs(0);
      setSprintTimeLeft(SPRINT_SECONDS);
      setCharsDoneInRound(0);
      setCombo(0);
      setBestComboInRound(0);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setShortCommitsInRound(0);
      setFullCommitsInRound(0);
      setMissesInRound(0);
      setDebrief(null);
      charMetricsRef.current = new Map();
      missedShortcodesRef.current = new Map();
      newlyMasteredRef.current = 0;
      recentCharsRef.current = [];
      charShownAtRef.current = Date.now();
      feverTierRef.current = 0;
      onFeverTierChange(0);

      if (targetMode === 'passage') {
        let resolvedPassageId = opts?.nextPassageId ?? targetPassageId;
        if (targetPassageCat !== 'custom' && !opts?.nextPassageId) {
          const picked = pickRandomPassage(
            targetPassageCat,
            recentPassageIdsRef.current.slice(-12)
          );
          resolvedPassageId = picked.id;
          setPassageId(picked.id);
          recentPassageIdsRef.current = [
            ...recentPassageIdsRef.current.slice(-15),
            picked.id,
          ];
        }
        const text =
          targetPassageCat === 'custom'
            ? targetCustomText
            : (TYPING_PASSAGES.find((p) => p.id === resolvedPassageId)?.text ??
              TYPING_PASSAGES[0].text);
        const extracted = extractPassageTokens(text);
        setPassageTokens(extracted.tokens);
        setPassageChars(extracted.typableChars);
        setPassageCursor(0);
        setSkippedHanziCount(extracted.skippedHanziCount);
        setRoundTarget(Math.max(1, extracted.typableChars.length));
        setCurrent(extracted.typableChars[0] ?? FORGE_CHARACTERS[0]);
        setUpcomingChar(extracted.typableChars[1] ?? null);
      } else if (targetMode === 'sprint') {
        const stream = buildSprintStream();
        setPassageTokens(stream.tokens);
        setPassageChars(stream.typableChars);
        setPassageCursor(0);
        setSkippedHanziCount(0);
        setRoundTarget(0);
        setCurrent(stream.typableChars[0] ?? FORGE_CHARACTERS[0]);
        setUpcomingChar(stream.typableChars[1] ?? null);
      } else if (targetMode === 'shortcode') {
        const pool = getShortcodePool(targetShortTier);
        const first = pickAdaptiveChar(pool, stateRef.current, []);
        const second = pickAdaptiveChar(pool, stateRef.current, [first.char]);
        recentCharsRef.current = [first.char, second.char];
        setCurrent(first);
        setUpcomingChar(second);
        setRoundTarget(
          targetShortTier === 'short1' ? 26 : SHORTCODE_ROUND_TARGET
        );
      } else {
        let pool: ForgeCharacter[];
        if (targetCustomDrill && targetCustomDrill.length > 0) {
          pool = targetCustomDrill;
        } else if (targetCharScope === 'unlocked') {
          const u = getUnlockedForgeChars(stateRef.current, true);
          pool =
            u.length > 0 ? u : getForgePoolByScope('top100', stateRef.current);
        } else if (targetCharScope === 'weak') {
          const w = getWeakTypingChars(stateRef.current, 40);
          pool =
            w.length > 0 ? w : getForgePoolByScope('top100', stateRef.current);
        } else {
          pool = getForgePoolByScope(targetCharScope, stateRef.current);
        }
        const first = pickAdaptiveChar(pool, stateRef.current, []);
        const second = pickAdaptiveChar(pool, stateRef.current, [first.char]);
        recentCharsRef.current = [first.char, second.char];
        setCurrent(first);
        setUpcomingChar(second);
        setRoundTarget(
          targetCustomDrill && targetCustomDrill.length > 0
            ? Math.max(targetCustomDrill.length * 2, 12)
            : DRILL_ROUND_TARGET
        );
      }
    },
    [
      arenaMode,
      charScope,
      customDrillPool,
      customText,
      onFeverTierChange,
      passageCategory,
      passageId,
      shortcodeTier,
    ]
  );

  // Initialize first session on mount (or immediately launch custom drill passed from CharLookupView!)
  useEffect(() => {
    if (initialDrillChars && initialDrillChars.length > 0) {
      setArenaMode('char_drill');
      setCustomDrillPool(initialDrillChars);
      resetSession({
        nextMode: 'char_drill',
        nextCustomDrill: initialDrillChars,
      });
      onConsumeInitialDrill?.();
    } else {
      resetSession({
        nextMode: initialPrefs.arenaMode,
        nextShortTier: initialPrefs.shortcodeTier,
        nextCharScope: initialPrefs.charScope,
        nextPassageCategory: initialPrefs.passageCategory,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync dynamic BGM with active typing & fever/sprint intensity
  const feverTier = getFeverTierForCombo(combo);
  useEffect(() => {
    const active = Boolean(sessionStartedAt) && !paused && !debrief && !modalOpen;
    const intensity =
      feverTier >= 3 ? 'fever' : arenaMode === 'sprint' ? 'boss' : 'calm';
    soundEngine.setBgmState(active, intensity);
    return () => {
      soundEngine.setBgmState(false);
    };
  }, [arenaMode, debrief, feverTier, modalOpen, paused, sessionStartedAt]);

  // Reset fever aura when unmounting
  useEffect(() => {
    return () => {
      onFeverTierChange(0);
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, [onFeverTierChange]);

  const handleTogglePause = useCallback(() => {
    if (debrief) return;
    soundEngine.playUiTick();
    setPaused((prev) => {
      if (!prev) {
        pausedAtRef.current = Date.now();
        return true;
      }
      if (pausedAtRef.current !== null) {
        pausedAccumMsRef.current += Date.now() - pausedAtRef.current;
        pausedAtRef.current = null;
      }
      charShownAtRef.current = Date.now();
      return false;
    });
  }, [debrief]);

  // Smoothly scroll current token into view in passage/sprint mode
  useEffect(() => {
    if (arenaMode !== 'passage' && arenaMode !== 'sprint') return;
    activeTokenRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    });
  }, [arenaMode, passageCursor]);

  const finishRound = useCallback(
    (finalOverride?: {
      charsCompleted: number;
      totalKeystrokes: number;
      correctKeystrokes: number;
      shortCommits: number;
      fullCommits: number;
      misses: number;
      bestCombo: number;
      durationMs: number;
    }) => {
      if (roundFinishedRef.current) return;
      const doneChars = finalOverride?.charsCompleted ?? charsDoneInRound;
      setSessionStartedAt(null);
      if (doneChars <= 0) return;
      roundFinishedRef.current = true;

      const durMs = Math.max(
        1000,
        finalOverride?.durationMs ??
          (sessionStartedAt ? Date.now() - sessionStartedAt : 1000)
      );
      const totKeys = Math.max(
        1,
        finalOverride?.totalKeystrokes ?? totalKeystrokes
      );
      const okKeys = finalOverride?.correctKeystrokes ?? correctKeystrokes;
      const sCommits = finalOverride?.shortCommits ?? shortCommitsInRound;
      const fCommits = finalOverride?.fullCommits ?? fullCommitsInRound;
      const missCount = finalOverride?.misses ?? missesInRound;
      const roundBestCombo = finalOverride?.bestCombo ?? bestComboInRound;

      const cpm = Math.round((doneChars / durMs) * 60_000);
      const accuracy = Math.min(100, Math.round((okKeys / totKeys) * 100));
      const avgCodeLen = totKeys / Math.max(1, doneChars);
      const shortRatio = Math.round((sCommits / Math.max(1, doneChars)) * 100);
      const { grade, gradeCls } = evaluateTypingGrade(cpm, accuracy);
      const speedTier = getTypingSpeedTier(cpm);

      const cur = stateRef.current;
      const prevTyping = cur.typing ?? DEFAULT_TYPING_STATE;
      const isTinyCustomDrill =
        Boolean(customDrillPool) && (customDrillPool?.length ?? 0) < 5;
      const isNewBestCpm =
        !isTinyCustomDrill && doneChars >= 10 && cpm > prevTyping.bestCpm;
      const isNewBestSprint =
        arenaMode === 'sprint' && doneChars > prevTyping.bestSprintChars;

      const bonusXp =
        (grade === 'S+' ? 180 : grade === 'S' ? 120 : grade === 'A' ? 80 : 45) +
        (isNewBestCpm ? 100 : 0) +
        (isNewBestSprint ? 100 : 0);

      const nextState: PersistedState = {
        ...cur,
        stats: {
          ...cur.stats,
          totalXp: cur.stats.totalXp + bonusXp,
        },
        typing: {
          ...prevTyping,
          bestCpm: isNewBestCpm ? cpm : prevTyping.bestCpm,
          bestSprintChars: isNewBestSprint
            ? doneChars
            : prevTyping.bestSprintChars,
          bestCombo: Math.max(prevTyping.bestCombo, roundBestCombo),
          totalSessions: prevTyping.totalSessions + 1,
          totalPassages:
            arenaMode === 'passage'
              ? prevTyping.totalPassages + 1
              : prevTyping.totalPassages,
        },
      };

      const achRes = checkAndUnlockAchievements(nextState);
      onStateChange(achRes.nextState);
      if (achRes.newlyUnlocked.length > 0) {
        onAchievementsUnlocked(achRes.newlyUnlocked);
      }

      const weakList = Array.from(charMetricsRef.current.values())
        .map((m) => ({
          entry: m.entry,
          misses: m.misses,
          avgRtMs: Math.round(m.totalRtMs / Math.max(1, m.count)),
        }))
        .filter((m) => m.misses > 0 || m.avgRtMs >= 2600)
        .sort(
          (a, b) =>
            b.misses * 4000 + b.avgRtMs - (a.misses * 4000 + a.avgRtMs)
        )
        .slice(0, 6);

      const modeTitle =
        arenaMode === 'shortcode'
          ? (SHORTCODE_TIER_META.find((t) => t.id === shortcodeTier)?.label ??
            '简码快闪')
          : arenaMode === 'char_drill'
            ? customDrillPool
              ? '定向特训'
              : CHAR_SCOPE_LABELS[charScope]
            : arenaMode === 'passage'
              ? passageCategory === 'custom'
                ? '自定义句段'
                : activePassage.title
              : '60秒极速冲刺';

      let poolProgress: TypingDebriefData['poolProgress'] = undefined;
      let nextStepSuggestion: TypingDebriefData['nextStepSuggestion'] =
        undefined;

      if (arenaMode === 'shortcode') {
        const stats = getPoolMasteryStats(activePool, achRes.nextState);
        const curTierMeta = SHORTCODE_TIER_META.find(
          (t) => t.id === shortcodeTier
        );
        poolProgress = {
          label: curTierMeta?.label ?? '简码快闪',
          mastered: stats.mastered,
          total: stats.total,
          pct: stats.pct,
        };
        if (curTierMeta?.nextTier && stats.pct >= 80) {
          const nextMeta = SHORTCODE_TIER_META.find(
            (t) => t.id === curTierMeta.nextTier
          );
          if (nextMeta) {
            nextStepSuggestion = {
              label: `进阶「${nextMeta.label}」`,
              reason: `当前阶梯已掌握 ${stats.mastered}/${stats.total}（${stats.pct}%），手感已稳，可以升阶挑战！`,
              kind: 'advance_tier',
            };
          }
        }
      } else if (arenaMode === 'char_drill' && !customDrillPool) {
        const stats = getPoolMasteryStats(activePool, achRes.nextState);
        poolProgress = {
          label: CHAR_SCOPE_LABELS[charScope],
          mastered: stats.mastered,
          total: stats.total,
          pct: stats.pct,
        };
        const nextScope = CHAR_SCOPE_NEXT[charScope];
        if (nextScope && stats.pct >= 80) {
          nextStepSuggestion = {
            label: `进阶「${CHAR_SCOPE_LABELS[nextScope]}」`,
            reason: `当前范围已征服 ${stats.mastered}/${stats.total}（${stats.pct}%），推荐扩大字库挑战！`,
            kind: 'advance_tier',
          };
        }
      } else if (arenaMode === 'passage' && passageCategory !== 'custom') {
        nextStepSuggestion = {
          label: '挑战下一篇句段',
          reason: '保持语境连打节奏，继续拉高平均字速',
          kind: 'next_passage',
        };
      }

      const missedShortcodeHints = Array.from(
        missedShortcodesRef.current.values()
      ).slice(0, 4);

      onFeverTierChange(0);
      feverTierRef.current = 0;

      setDebrief({
        mode: arenaMode,
        modeTitle,
        durationMs: durMs,
        charsCompleted: doneChars,
        totalKeystrokes: totKeys,
        correctKeystrokes: okKeys,
        shortCommits: sCommits,
        fullCommits: fCommits,
        misses: missCount,
        bestCombo: roundBestCombo,
        cpm,
        accuracy,
        avgCodeLen,
        shortRatio,
        xpEarned: bonusXp,
        grade,
        gradeCls,
        isNewBestCpm,
        isNewBestSprint,
        speedTier,
        weakChars: weakList,
        newlyMasteredCount: newlyMasteredRef.current,
        poolProgress,
        missedShortcodeHints,
        nextStepSuggestion,
      });
    },
    [
      activePassage.title,
      activePool,
      arenaMode,
      bestComboInRound,
      charScope,
      charsDoneInRound,
      correctKeystrokes,
      customDrillPool,
      fullCommitsInRound,
      missesInRound,
      onAchievementsUnlocked,
      onFeverTierChange,
      onStateChange,
      passageCategory,
      sessionStartedAt,
      shortCommitsInRound,
      shortcodeTier,
      totalKeystrokes,
    ]
  );

  // Live timer for CPM + 60s Sprint countdown (stable interval — never reset on keystrokes!)
  useEffect(() => {
    if (!sessionStartedAt || paused || debrief) return;
    const id = window.setInterval(() => {
      const nowElapsed = Math.max(
        0,
        Date.now() - sessionStartedAt - pausedAccumMsRef.current
      );
      setElapsedMs(nowElapsed);
      if (arenaMode === 'sprint') {
        const left = Math.max(0, SPRINT_SECONDS - Math.floor(nowElapsed / 1000));
        setSprintTimeLeft(left);
        if (left <= 0) {
          window.clearInterval(id);
          soundEngine.playBossKo();
          if (cardRef.current) {
            particleRef.current?.bossKoExplosion(
              cardRef.current.getBoundingClientRect()
            );
          }
          const snap = roundStatsRef.current;
          finishRound({
            charsCompleted: snap.charsDoneInRound,
            totalKeystrokes: snap.totalKeystrokes,
            correctKeystrokes: snap.correctKeystrokes,
            shortCommits: snap.shortCommitsInRound,
            fullCommits: snap.fullCommitsInRound,
            misses: snap.missesInRound,
            bestCombo: snap.bestComboInRound,
            durationMs: SPRINT_SECONDS * 1000,
          });
        }
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [arenaMode, debrief, finishRound, paused, particleRef, sessionStartedAt]);

  // Final-stretch phase (last ~28% of bounded round enters sprint highlight)
  const isBounded = arenaMode !== 'sprint';
  const waveTarget = isBounded ? Math.max(1, Math.round(roundTarget * 0.72)) : 12;
  const battlePhase: 'wave' | 'boss' = isBounded
    ? charsDoneInRound >= waveTarget
      ? 'boss'
      : 'wave'
    : charsDoneInRound % 20 >= 12
      ? 'boss'
      : 'wave';

  const commitCharacter = useCallback(
    (
      usedCode: string,
      isShortCommit: boolean,
      opts?: { countSpaceKeystroke?: boolean; alreadyCountedDelta?: number }
    ): ForgeCharacter | null => {
      const countSpace = opts?.countSpaceKeystroke ?? true;
      const keyDelta = countSpace ? 1 : (opts?.alreadyCountedDelta ?? 0);
      const now = Date.now();
      const rtMs = Math.max(120, Math.min(12_000, now - charShownAtRef.current));
      const nextCombo = hadMissOnChar ? 0 : combo + 1;
      const nextBestCombo = Math.max(bestComboInRound, nextCombo);

      // 5-Tier Arcade Speed & Shortcode Judgment (aligned with FlowArena!)
      let calloutTitle = '命中上屏';
      let fxColor = '#FFB020';
      let impactIntensity: 'heavy' | 'counter' = 'heavy';
      let orbCount = 2;
      let isGodspeed = false;
      let isCritical = false;

      if (hadMissOnChar) {
        calloutTitle = '纠错上屏';
        fxColor = '#94A3B8';
        orbCount = 1;
      } else if (rtMs <= 620) {
        calloutTitle = isShortCommit ? '神速简码！' : '神速直出！';
        fxColor = '#00F5D4';
        impactIntensity = 'counter';
        orbCount = 6;
        isGodspeed = true;
        isCritical = true;
      } else if (isShortCommit) {
        calloutTitle = `暴击 ${usedCode.length}简！`;
        fxColor = '#00F5D4';
        impactIntensity = 'counter';
        orbCount = 4;
        isCritical = true;
      } else if (rtMs <= 1150) {
        calloutTitle = '瞬击上屏！';
        fxColor = '#00F5D4';
        impactIntensity = 'counter';
        orbCount = 3;
        isCritical = true;
      } else if (rtMs <= 1900) {
        calloutTitle = '疾击上屏';
        fxColor = '#FFB020';
        impactIntensity = 'heavy';
        orbCount = 2;
      }

      // Tiger Fury Ultimate Gauge (unleashes rainbow beam at 100%!)
      const unleashFury = !hadMissOnChar && furyPct >= 100;
      const baseFuryGain = hadMissOnChar
        ? 0
        : isGodspeed || isShortCommit
          ? 22
          : isCritical
            ? 18
            : 14;
      const furyGain = Math.round(
        baseFuryGain * heroPower.highestWeapon.furyMult
      );
      setFuryPct(unleashFury ? 0 : Math.min(100, furyPct + furyGain));

      const mult =
        nextCombo >= 35 ? 4 : nextCombo >= 20 ? 3 : nextCombo >= 10 ? 2 : 1;
      const damagePoints = Math.round(
        (isGodspeed ? 180 : isCritical ? 140 : 100) *
          mult *
          heroPower.highestWeapon.damageMult *
          (unleashFury ? 2 : 1)
      );

      setCombo(nextCombo);
      setBestComboInRound(nextBestCombo);
      setForgeFlash(true);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setForgeFlash(false);
        flashTimerRef.current = null;
      }, 140);

      // Update counters for this round
      const nextDone = charsDoneInRound + 1;
      const nextTotKeys = totalKeystrokes + keyDelta;
      const nextOkKeys = correctKeystrokes + keyDelta;
      const nextShortCommits = shortCommitsInRound + (isShortCommit ? 1 : 0);
      const nextFullCommits = fullCommitsInRound + (isShortCommit ? 0 : 1);

      const startTs = sessionStartedAt ?? now;
      const shouldFinishRound =
        (arenaMode === 'passage' && passageCursor + 1 >= passageChars.length) ||
        ((arenaMode === 'shortcode' || arenaMode === 'char_drill') &&
          roundTarget > 0 &&
          nextDone >= roundTarget);

      // Detect final sprint stretch for extra feedback
      const enteringBossNow =
        isBounded && charsDoneInRound < waveTarget && nextDone >= waveTarget;
      const sprintBossClearedNow =
        arenaMode === 'sprint' && nextDone > 0 && nextDone % 20 === 0;

      // Immediate audio punch
      soundEngine.playKey2Complete(
        nextCombo,
        hadMissOnChar ? 'good' : 'perfect',
        rtMs
      );
      if (unleashFury) {
        soundEngine.playTigerFury();
      }
      if (enteringBossNow) {
        window.setTimeout(() => soundEngine.playBossWarning(), 60);
        particleRef.current?.screenCornerFlares('#FF4D2E');
        particleRef.current?.vignettePulse('#FF4D2E', 0.48);
        showTopRibbon(
          '最后冲刺！',
          `还剩最后 ${Math.max(1, roundTarget - nextDone)} 字即可完成本轮！`,
          'border-rose-400 bg-white/96 text-rose-600 shadow-[0_4px_0_#F43F5E]',
          'boss-warn',
          2200
        );
      }
      if (shouldFinishRound || sprintBossClearedNow) {
        window.setTimeout(() => soundEngine.playBossKo(), 40);
        setSweepSeq((s) => s + 1);
      }

      // Fever tier progression
      const nextFever = getFeverTierForCombo(nextCombo);
      if (nextFever > feverTierRef.current) {
        feverTierRef.current = nextFever;
        onFeverTierChange(nextFever);
        window.setTimeout(
          () => soundEngine.playOverdriveEnter(nextFever as 1 | 2 | 3),
          60
        );
        particleRef.current?.screenCornerFlares(
          nextFever === 3 ? '#00F5D4' : nextFever === 2 ? '#FF4D2E' : '#FFB020'
        );
      } else if (nextFever < feverTierRef.current) {
        feverTierRef.current = nextFever;
        onFeverTierChange(nextFever);
      }

      // Milestone Banner + Keyboard Rainbow Sweep!
      const mInfo = !hadMissOnChar ? MILESTONE_TITLES[nextCombo] : undefined;
      if (mInfo && !enteringBossNow && !shouldFinishRound) {
        setSweepSeq((s) => s + 1);
        soundEngine.playKeyWave();
        window.setTimeout(() => soundEngine.playComboMilestone(), 80);
        showTopRibbon(mInfo.title, mInfo.sub, mInfo.cls, 'milestone', 1900);
      } else if (unleashFury && !enteringBossNow && !shouldFinishRound) {
        setSweepSeq((s) => s + 1);
        showTopRibbon(
          '大招 · 彩虹星光冲击!',
          '双倍威力 + 星光满场绽放',
          'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
          'milestone',
          1800
        );
      }

      // Floating Callout Pill on Card
      setLastCallout({
        id: now,
        title: `✓ ${calloutTitle}`,
        detail: `${usedCode.toUpperCase()}${countSpace ? '␣' : ''} · ${rtMs}ms`,
        cls:
          fxColor === '#00F5D4'
            ? 'text-white border-emerald-600 bg-emerald-500 shadow-[0_3px_0_#047857]'
            : fxColor === '#FFB020'
              ? 'text-amber-950 border-amber-600 bg-[#FFD43B] shadow-[0_3px_0_#B45309]'
              : 'text-white border-sky-600 bg-sky-500 shadow-[0_3px_0_#0369A1]',
      });

      // Card Border Surge
      setBorderSurgeColor(fxColor);
      window.setTimeout(() => setBorderSurgeColor(null), 260);

      // Full ParticleCanvas Fireworks
      if (cardRef.current) {
        const r = cardRef.current.getBoundingClientRect();
        if (shouldFinishRound || sprintBossClearedNow) {
          particleRef.current?.bossKoExplosion(r);
        } else {
          particleRef.current?.perimeterImpact(r, fxColor, impactIntensity);
          particleRef.current?.vignettePulse(
            fxColor,
            isGodspeed || unleashFury ? 0.48 : isCritical ? 0.36 : 0.22
          );
        }

        if (comboBadgeRef.current) {
          const cr = comboBadgeRef.current.getBoundingClientRect();
          particleRef.current?.soulOrbs(
            r.left + r.width * 0.5,
            r.top + 36,
            cr.left + cr.width * 0.5,
            cr.top + cr.height * 0.5,
            fxColor,
            orbCount
          );
        }

        particleRef.current?.scorePop(
          r.right - 90,
          r.top + 48,
          unleashFury
            ? `+${damagePoints} 彩虹!`
            : isShortCommit
              ? `+${damagePoints} 简码`
              : `+${damagePoints}`,
          fxColor === '#00F5D4' ? '#00F5D4' : '#FFB020'
        );
      }

      // Record per-char session metric
      const existingMetric = charMetricsRef.current.get(current.char);
      if (existingMetric) {
        existingMetric.totalRtMs += rtMs;
        existingMetric.count += 1;
      } else {
        charMetricsRef.current.set(current.char, {
          entry: current,
          misses: hadMissOnChar ? 1 : 0,
          totalRtMs: rtMs,
          count: 1,
        });
      }

      setForgedHistory((prev) => [
        { item: current, usedCode, isShort: isShortCommit },
        ...prev.slice(0, 11),
      ]);

      setCharsDoneInRound(nextDone);
      if (countSpace) {
        setTotalKeystrokes(nextTotKeys);
        setCorrectKeystrokes(nextOkKeys);
      }
      setShortCommitsInRound(nextShortCommits);
      setFullCommitsInRound(nextFullCommits);

      // Persist character mastery + stats
      const curState = stateRef.current;
      const prevTyping = curState.typing ?? DEFAULT_TYPING_STATE;
      const prevRec: CharTypingMastery | undefined =
        prevTyping.charMastery[current.char];
      const nextHits = (prevRec?.hits ?? 0) + 1;
      if ((prevRec?.hits ?? 0) < 2 && nextHits >= 2) {
        newlyMasteredRef.current += 1;
      }
      const nextAvgRt = prevRec
        ? Math.round(prevRec.avgRtMs * 0.65 + rtMs * 0.35)
        : rtMs;
      const nextBestRt = prevRec ? Math.min(prevRec.bestRtMs, rtMs) : rtMs;

      const xpGain = hadMissOnChar ? 12 : isShortCommit ? 36 : 28;
      const withForge: PersistedState = {
        ...curState,
        stats: {
          ...curState.stats,
          forgedChars: (curState.stats.forgedChars ?? 0) + 1,
          totalXp: curState.stats.totalXp + xpGain,
          furyTriggers:
            (curState.stats.furyTriggers ?? 0) + (unleashFury ? 1 : 0),
          godspeedHits:
            (curState.stats.godspeedHits ?? 0) + (isGodspeed ? 1 : 0),
        },
        typing: {
          ...prevTyping,
          bestCombo: Math.max(prevTyping.bestCombo, nextBestCombo),
          shortCommits: prevTyping.shortCommits + (isShortCommit ? 1 : 0),
          charMastery: {
            ...prevTyping.charMastery,
            [current.char]: {
              hits: nextHits,
              misses: (prevRec?.misses ?? 0) + (hadMissOnChar ? 1 : 0),
              shortHits: (prevRec?.shortHits ?? 0) + (isShortCommit ? 1 : 0),
              avgRtMs: nextAvgRt,
              bestRtMs: nextBestRt,
              lastPracticedAt: now,
            },
          },
        },
      };
      const dailyRes = recordDailyForgeChar(withForge);
      const achRes = checkAndUnlockAchievements(dailyRes.nextState);
      onStateChange(achRes.nextState);
      if (achRes.newlyUnlocked.length > 0) {
        onAchievementsUnlocked(achRes.newlyUnlocked);
      }

      // Track missed shortcode opportunities in hybrid mode for post-round coaching
      if (
        effectiveForgeMode === 'hybrid' &&
        !isShortCommit &&
        current.shortCodes.length > 0 &&
        current.shortCodes[0].length < usedCode.length &&
        !missedShortcodesRef.current.has(current.char)
      ) {
        missedShortcodesRef.current.set(current.char, {
          entry: current,
          shortestCode: current.shortCodes[0],
          usedCode,
        });
      }

      // 0ms instant transition so fast typing NEVER drops the next character's first key!
      setTyped('');
      setHadMissOnChar(false);
      setTempPeekHint(false);
      setErrorKey(null);
      charShownAtRef.current = now;

      if (shouldFinishRound) {
        completingRef.current = true;
        window.setTimeout(() => {
          completingRef.current = false;
          finishRound({
            charsCompleted: nextDone,
            totalKeystrokes: nextTotKeys,
            correctKeystrokes: nextOkKeys,
            shortCommits: nextShortCommits,
            fullCommits: nextFullCommits,
            misses: missesInRound,
            bestCombo: nextBestCombo,
            durationMs: Math.max(
              1000,
              Date.now() - startTs - pausedAccumMsRef.current
            ),
          });
        }, 320);
        return null;
      }

      let nextChar: ForgeCharacter;
      if (arenaMode === 'passage' || arenaMode === 'sprint') {
        const nextIdx = passageCursor + 1;
        if (arenaMode === 'sprint' && nextIdx >= passageChars.length) {
          const fresh = buildSprintStream();
          setPassageTokens(fresh.tokens);
          setPassageChars(fresh.typableChars);
          setPassageCursor(0);
          nextChar = fresh.typableChars[0];
          setCurrent(nextChar);
          setUpcomingChar(fresh.typableChars[1] ?? null);
        } else {
          setPassageCursor(nextIdx);
          nextChar = passageChars[nextIdx];
          setCurrent(nextChar);
          setUpcomingChar(passageChars[nextIdx + 1] ?? null);
        }
      } else {
        // Shift lookahead upcomingChar -> current, and pick a fresh lookahead!
        const promoted =
          upcomingChar ??
          pickAdaptiveChar(
            activePool,
            achRes.nextState,
            recentCharsRef.current.slice(-4)
          );
        nextChar = promoted;
        const freshLookahead = pickAdaptiveChar(
          activePool,
          achRes.nextState,
          [...recentCharsRef.current.slice(-4), promoted.char]
        );
        recentCharsRef.current = [
          ...recentCharsRef.current.slice(-5),
          freshLookahead.char,
        ];
        setCurrent(promoted);
        setUpcomingChar(freshLookahead);
      }
      return nextChar;
    },
    [
      activePool,
      arenaMode,
      bestComboInRound,
      charsDoneInRound,
      combo,
      correctKeystrokes,
      current,
      effectiveForgeMode,
      finishRound,
      fullCommitsInRound,
      furyPct,
      hadMissOnChar,
      heroPower.highestWeapon.damageMult,
      heroPower.highestWeapon.furyMult,
      isBounded,
      missesInRound,
      onAchievementsUnlocked,
      onFeverTierChange,
      onStateChange,
      particleRef,
      passageChars,
      passageCursor,
      roundTarget,
      sessionStartedAt,
      shortCommitsInRound,
      showTopRibbon,
      totalKeystrokes,
      upcomingChar,
      waveTarget,
    ]
  );

  const isFullCodeReady =
    typed.length === current.code.length && typed === current.code;

  const canSpaceCommitShort =
    effectiveForgeMode === 'hybrid' &&
    typed.length > 0 &&
    typed.length < current.code.length &&
    current.shortCodes.includes(typed);

  const canSpaceCommit = isFullCodeReady || canSpaceCommitShort;

  const handleSpace = useCallback(() => {
    if (paused || completingRef.current || debrief) return;
    setPressedSpace(true);
    window.setTimeout(() => setPressedSpace(false), 110);

    if (isFullCodeReady) {
      commitCharacter(typed, false, { countSpaceKeystroke: true });
    } else if (canSpaceCommitShort) {
      commitCharacter(typed, true, { countSpaceKeystroke: true });
    }
  }, [
    canSpaceCommitShort,
    commitCharacter,
    debrief,
    isFullCodeReady,
    paused,
    typed,
  ]);

  const handleLetter = useCallback(
    (letter: string) => {
      if (paused || completingRef.current || debrief) return;
      if (!sessionStartedAt) {
        setSessionStartedAt(Date.now());
        charShownAtRef.current = Date.now();
      }
      setPressedKey(letter);
      window.setTimeout(
        () => setPressedKey((cur) => (cur === letter ? null : cur)),
        100
      );

      const targetChar = current;
      const currentTyped = typed;

      setTotalKeystrokes((n) => n + 1);

      const expected = targetChar.code[currentTyped.length];
      if (expected && letter === expected) {
        const nextTyped = currentTyped + letter;
        setTyped(nextTyped);
        setCorrectKeystrokes((n) => n + 1);
        setErrorKey(null);
        const isLastSlot = nextTyped.length === targetChar.code.length;
        const hitColor = isLastSlot ? '#00F5D4' : '#FFB020';

        // Per-keystroke electric bolt + perimeter jab
        fireKeyToBottomRim(letter, hitColor);
        if (cardRef.current) {
          particleRef.current?.perimeterImpact(
            cardRef.current.getBoundingClientRect(),
            hitColor,
            'jab'
          );
        }
        setBorderSurgeColor(hitColor);
        window.setTimeout(() => setBorderSurgeColor(null), 180);

        setWaveOrigin({
          key: letter,
          seq: waveSeqRef.current++,
          color: isLastSlot ? 'cyan' : 'amber',
        });
        soundEngine.playKey1(combo + nextTyped.length);
      } else {
        // Gentle-but-clear miss feedback (reduced shake so flow isn't violently broken)
        soundEngine.playMiss();
        setHadMissOnChar(true);
        setTempPeekHint(true);
        setMissesInRound((m) => m + 1);

        const m = charMetricsRef.current.get(targetChar.char);
        if (m) m.misses += 1;
        else {
          charMetricsRef.current.set(targetChar.char, {
            entry: targetChar,
            misses: 1,
            totalRtMs: 0,
            count: 0,
          });
        }

        if (combo >= 5) {
          window.setTimeout(() => soundEngine.playComboBreak(), 55);
        }
        setCombo(0);
        if (feverTierRef.current !== 0) {
          feverTierRef.current = 0;
          onFeverTierChange(0);
        }

        setErrorKey(letter);
        setGuardSlamActive(true);
        setWaveOrigin({
          key: letter,
          seq: waveSeqRef.current++,
          color: 'rose',
        });
        if (cardRef.current) {
          particleRef.current?.perimeterGuardBreak(
            cardRef.current.getBoundingClientRect()
          );
        }
        particleRef.current?.vignettePulse('#F43F5E', 0.25);

        setLastCallout({
          id: Date.now(),
          title: combo >= 5 ? '✕ 连击中断' : '✕ 误按提醒',
          detail: expected
            ? `${letter.toUpperCase()} → 应按 ${expected.toUpperCase()}`
            : '已打完，请按空格上屏',
          cls: 'text-white border-rose-600 bg-[#E62E3D] shadow-[0_3px_0_#991B1B]',
        });

        window.setTimeout(() => {
          setErrorKey((cur) => (cur === letter ? null : cur));
          setGuardSlamActive(false);
        }, 280);
      }
    },
    [
      combo,
      current,
      debrief,
      fireKeyToBottomRim,
      onFeverTierChange,
      particleRef,
      paused,
      sessionStartedAt,
      typed,
    ]
  );

  // Keyboard listener (with IME detection, button focus release, Escape pause/clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen || debrief || editingCustom) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      // Release focus from toolbar buttons so Space/Enter never accidentally re-clicks them
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.tagName === 'BUTTON') {
        activeEl.blur();
      }

      if (e.code === 'Enter') {
        e.preventDefault();
        return;
      }

      // Detect Chinese IME composition and show non-blocking switch reminder
      if (e.isComposing || e.key === 'Process' || e.keyCode === 229) {
        setImeWarning(true);
        cleanKeyCountRef.current = 0;
      } else if (e.code.startsWith('Key') || e.code === 'Space') {
        cleanKeyCountRef.current += 1;
        if (cleanKeyCountRef.current >= 2) {
          setImeWarning(false);
        }
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (paused) {
          handleTogglePause();
        } else if (typed.length > 0 && !completingRef.current) {
          setTyped('');
        } else if (sessionStartedAt) {
          handleTogglePause();
        }
        return;
      }

      if (paused) return;

      if (e.code === 'Backspace') {
        if (typed.length > 0 && !completingRef.current) {
          e.preventDefault();
          setTyped((t) => t.slice(0, -1));
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleSpace();
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        soundEngine.playUiTick();
        setHintLevel((prev) =>
          prev === 'full' ? 'partsOnly' : prev === 'partsOnly' ? 'blind' : 'full'
        );
        return;
      }

      if (e.code.startsWith('Key') && e.code.length === 4) {
        e.preventDefault();
        handleLetter(e.code.slice(3).toLowerCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    debrief,
    editingCustom,
    handleLetter,
    handleSpace,
    handleTogglePause,
    modalOpen,
    paused,
    sessionStartedAt,
    typed.length,
  ]);

  const slots = useMemo(() => buildSlotLabels(current), [current]);
  const ruleMeta =
    current.rule === 'single' && current.code.length === 3
      ? {
          badge: '单根让简 · 3 码',
          formula: '大码 + 小码 + 重小码',
          cls: 'border-sky-300 bg-sky-50 text-sky-700',
        }
      : RULE_META[current.rule];
  const shortestCode = current.shortCodes[0] ?? null;
  const effectiveShowLetters = hintLevel === 'full' || tempPeekHint;
  const effectiveShowParts =
    hintLevel === 'full' || hintLevel === 'partsOnly' || tempPeekHint;

  const activeStepIdx = typed.length < current.code.length ? typed.length : -1;
  const activeHintChar =
    effectiveShowLetters && activeStepIdx >= 0
      ? current.code[activeStepIdx]
      : null;
  const activeIsSmall =
    activeStepIdx >= 0 ? (slots[activeStepIdx]?.isSmall ?? false) : false;

  const candidates = useMemo(
    () => lookupRimeCandidates(typed, current.char, 5),
    [current.char, typed]
  );

  // Live telemetry
  const liveCpm =
    sessionStartedAt && elapsedMs >= 1200 && charsDoneInRound > 0
      ? Math.round((charsDoneInRound / elapsedMs) * 60_000)
      : 0;
  const liveAccuracy =
    totalKeystrokes > 0
      ? Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100))
      : 100;

  const bestSprint = state.typing?.bestSprintChars ?? 0;

  const arenaGlow = guardSlamActive
    ? '!border-[#E62E3D] !bg-rose-50/95 ring-4 ring-rose-400/75 shadow-[0_6px_0_#E11D48,0_16px_32px_rgba(225,29,72,0.3)]'
    : borderSurgeColor
      ? borderSurgeColor === '#00F5D4'
        ? '!border-emerald-500 !bg-emerald-50/80 ring-4 ring-emerald-400/70 shadow-[0_6px_0_#10B981,0_16px_32px_rgba(16,185,129,0.28)]'
        : '!border-amber-500 !bg-amber-50/85 ring-4 ring-amber-400/70 shadow-[0_6px_0_#F59E0B,0_16px_32px_rgba(245,158,11,0.28)]'
      : battlePhase === 'boss'
        ? '!border-rose-400 shadow-[0_6px_0_#FDA4AF,0_14px_28px_rgba(244,63,94,0.16)]'
        : feverTier === 3
          ? '!border-sky-400 shadow-[0_6px_0_#7DD3FC,0_14px_28px_rgba(14,165,233,0.18)]'
          : feverTier === 2
            ? '!border-orange-400 shadow-[0_6px_0_#FDBA74,0_12px_24px_rgba(249,115,22,0.14)]'
            : feverTier === 1
              ? '!border-amber-300 shadow-[0_6px_0_#FDE68A,0_10px_22px_rgba(245,158,11,0.12)]'
              : '';

  const handleExitCustomDrill = useCallback(() => {
    const ret = preDrillReturnRef.current;
    preDrillReturnRef.current = null;
    setCustomDrillPool(null);
    if (ret) {
      setArenaMode(ret.arenaMode);
      setShortcodeTier(ret.shortcodeTier);
      setCharScope(ret.charScope);
      setPassageCategory(ret.passageCategory);
      resetSession({
        nextMode: ret.arenaMode,
        nextShortTier: ret.shortcodeTier,
        nextCharScope: ret.charScope,
        nextPassageCategory: ret.passageCategory,
        nextCustomDrill: null,
      });
    } else {
      resetSession({
        nextMode: 'char_drill',
        nextCharScope: charScope,
        nextCustomDrill: null,
      });
    }
  }, [charScope, resetSession]);

  const handleNextAfterDebrief = useCallback(() => {
    // 0. Finishing a custom weak-char / lookup drill -> exit drill & return to normal training!
    if (customDrillPool) {
      handleExitCustomDrill();
      return;
    }

    // 1. Smart tier progression if debrief recommended advancing!
    if (debrief?.nextStepSuggestion?.kind === 'advance_tier') {
      if (arenaMode === 'shortcode') {
        const curMeta = SHORTCODE_TIER_META.find((t) => t.id === shortcodeTier);
        if (curMeta?.nextTier) {
          setShortcodeTier(curMeta.nextTier);
          resetSession({
            nextMode: 'shortcode',
            nextShortTier: curMeta.nextTier,
          });
          return;
        }
      } else if (arenaMode === 'char_drill') {
        const nextScope = CHAR_SCOPE_NEXT[charScope];
        if (nextScope) {
          setCharScope(nextScope);
          resetSession({
            nextMode: 'char_drill',
            nextCharScope: nextScope,
            nextCustomDrill: null,
          });
          return;
        }
      }
    }

    // 2. Passage mode -> next fresh passage
    if (arenaMode === 'passage' && passageCategory !== 'custom') {
      const nextP = pickRandomPassage(
        passageCategory,
        [...recentPassageIdsRef.current.slice(-12), passageId]
      );
      recentPassageIdsRef.current = [
        ...recentPassageIdsRef.current.slice(-15),
        nextP.id,
      ];
      setPassageId(nextP.id);
      resetSession({ nextMode: 'passage', nextPassageId: nextP.id });
      return;
    }

    resetSession();
  }, [
    arenaMode,
    charScope,
    customDrillPool,
    debrief?.nextStepSuggestion?.kind,
    handleExitCustomDrill,
    passageCategory,
    passageId,
    resetSession,
    shortcodeTier,
  ]);

  const handleDrillWeakFromDebrief = useCallback(
    (chars: ForgeCharacter[]) => {
      if (chars.length === 0) return;
      // Only record return target if we weren't already inside a custom drill
      if (!customDrillPool) {
        preDrillReturnRef.current = {
          arenaMode,
          shortcodeTier,
          charScope,
          passageCategory,
        };
      }
      setArenaMode('char_drill');
      setCustomDrillPool(chars);
      resetSession({
        nextMode: 'char_drill',
        nextCustomDrill: chars,
      });
    },
    [arenaMode, charScope, customDrillPool, passageCategory, resetSession, shortcodeTier]
  );

  const handleToggleKeyboard = useCallback(() => {
    onStateChange({
      ...stateRef.current,
      settings: {
        ...stateRef.current.settings,
        alwaysShowKeyboard: !stateRef.current.settings.alwaysShowKeyboard,
      },
    });
  }, [onStateChange]);

  const progressLabel =
    arenaMode === 'sprint'
      ? `本局已打 ${charsDoneInRound} 字`
      : arenaMode === 'passage'
        ? `本篇 ${charsDoneInRound}/${roundTarget} 字`
        : `本局 ${charsDoneInRound}/${roundTarget} 字`;

  const isTypingFlow = Boolean(sessionStartedAt) && !paused && !debrief;

  const hintButtonLabel =
    hintLevel === 'full'
      ? '提示：全开'
      : hintLevel === 'partsOnly'
        ? '提示：仅拆解'
        : '提示：纯盲打';

  const isFlowTextMode = arenaMode === 'passage' || arenaMode === 'sprint';

  return (
    <>
      {/* Floating Non-Blocking Announcer Broadcast Banner */}
      {milestoneRibbon && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
          <div
            key={milestoneRibbon.id}
            role="status"
            className={`rounded-2xl border-2 px-6 py-2 flex items-center gap-3.5 anim-ribbon-sweep ${milestoneRibbon.cls}`}
          >
            {milestoneRibbon.kind === 'boss-warn' ? (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            ) : milestoneRibbon.kind === 'boss-ko' ? (
              <Trophy className="w-4 h-4 shrink-0" />
            ) : (
              <Zap className="w-4 h-4 shrink-0" />
            )}
            <div className="mono-font text-sm xl:text-base font-black tracking-wider whitespace-nowrap">
              {milestoneRibbon.title}
            </div>
            <div className="text-xs font-bold tracking-widest opacity-90 whitespace-nowrap">
              {milestoneRibbon.sub}
            </div>
          </div>
        </div>
      )}

      {/* Top-Aligned Modular Typing Cockpit */}
      <div className="flex-1 flex flex-col justify-start gap-2 xl:gap-2.5">
        <div ref={stageRef} className="flex flex-col gap-2 xl:gap-2.5">
          {/* Chinese IME Non-Blocking Reminder Banner */}
          {imeWarning && (
            <div
              role="status"
              className="max-w-[1440px] w-full mx-auto flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-1.5 text-xs sm:text-sm font-bold text-amber-900 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  检测到系统中文输入法正在生效，建议切换为{' '}
                  <strong className="font-black text-amber-950">
                    英文（ABC）
                  </strong>{' '}
                  输入法以获得零延迟打字手感。
                </span>
              </div>
              <button
                type="button"
                onClick={() => setImeWarning(false)}
                className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                知道了
              </button>
            </div>
          )}

          {/* Module 1: Top Mode Navigation + Live Telemetry + Unified Preferences */}
          <TypingTopBar
            arenaMode={arenaMode}
            onSelectMode={(nextMode) => {
              setArenaMode(nextMode);
              setCustomDrillPool(null);
              setEditingCustom(false);
              resetSession({ nextMode, nextCustomDrill: null });
            }}
            liveCpm={liveCpm}
            liveAccuracy={liveAccuracy}
            combo={combo}
            feverTier={feverTier}
            sprintTimeLeft={sprintTimeLeft}
            comboBadgeRef={comboBadgeRef}
            sessionActive={Boolean(sessionStartedAt) && !debrief}
            paused={paused}
            onTogglePause={handleTogglePause}
            onRestart={() => resetSession()}
            hintLevel={hintLevel}
            onChangeHintLevel={setHintLevel}
            forgeMode={forgeMode}
            onChangeForgeMode={setForgeMode}
            showKeyboard={state.settings.alwaysShowKeyboard}
            onToggleKeyboard={handleToggleKeyboard}
          />

          {/* Module 2: Context-Aware Deck & Progression Selector (always mounted for 0px layout shift; gently dims during typing flow) */}
          <TypingDeckSelector
            state={state}
            arenaMode={arenaMode}
            shortcodeTier={shortcodeTier}
            onSelectShortcodeTier={(tier) => {
              setShortcodeTier(tier);
              resetSession({ nextMode: 'shortcode', nextShortTier: tier });
            }}
            charScope={charScope}
            onSelectCharScope={(scope) => {
              setCharScope(scope);
              setCustomDrillPool(null);
              resetSession({
                nextMode: 'char_drill',
                nextCharScope: scope,
                nextCustomDrill: null,
              });
            }}
            customDrillPool={customDrillPool}
            onExitCustomDrill={handleExitCustomDrill}
            unlockedCharCount={unlockedRadicalChars.length}
            weakCharCount={weakTypingChars.length}
            passageCategory={passageCategory}
            activePassage={activePassage}
            onSelectPassageCategory={(cat) => {
              setPassageCategory(cat);
              if (cat === 'custom') {
                setEditingCustom(true);
                resetSession({
                  nextMode: 'passage',
                  nextPassageCategory: 'custom',
                });
              } else {
                setEditingCustom(false);
                const picked = pickRandomPassage(
                  cat,
                  recentPassageIdsRef.current.slice(-10)
                );
                recentPassageIdsRef.current = [
                  ...recentPassageIdsRef.current.slice(-15),
                  picked.id,
                ];
                setPassageId(picked.id);
                resetSession({
                  nextMode: 'passage',
                  nextPassageCategory: cat,
                  nextPassageId: picked.id,
                });
              }
            }}
            onSelectPassageById={(id) => {
              setEditingCustom(false);
              setPassageId(id);
              resetSession({ nextMode: 'passage', nextPassageId: id });
            }}
            onShufflePassage={() => {
              const nextP = pickRandomPassage(
                passageCategory === 'custom' ? 'random' : passageCategory,
                [...recentPassageIdsRef.current.slice(-12), passageId]
              );
              recentPassageIdsRef.current = [
                ...recentPassageIdsRef.current.slice(-15),
                nextP.id,
              ];
              setPassageId(nextP.id);
              resetSession({ nextMode: 'passage', nextPassageId: nextP.id });
            }}
            editingCustom={editingCustom}
            onToggleEditingCustom={() => setEditingCustom((v) => !v)}
            bestSprint={bestSprint}
            charsDoneInRound={charsDoneInRound}
            sprintStarted={Boolean(sessionStartedAt)}
            sprintTimeLeft={sprintTimeLeft}
            progressLabel={progressLabel}
            isTypingFlow={isTypingFlow}
          />

          {/* Optional Custom Text Editor Drawer */}
          {arenaMode === 'passage' &&
            passageCategory === 'custom' &&
            editingCustom && (
              <div className="nintendo-card p-3.5 flex flex-col gap-2 max-w-[1440px] w-full mx-auto">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                  <span>
                    粘贴任意中文段落（自动匹配虎码全码与简码，标点自动跳过）
                  </span>
                  {skippedHanziCount > 0 && (
                    <span className="text-amber-600">
                      已自动跳过 {skippedHanziCount} 个生僻字
                    </span>
                  )}
                </div>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  rows={3}
                  placeholder="在这里粘贴你想练习的中文文章、对话或代码注释..."
                  className="w-full rounded-2xl border-2 border-[#EFE2C8] bg-[#FFFDF8] p-3 text-sm font-medium text-slate-800 focus:border-amber-400 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      setEditingCustom(false);
                      resetSession({
                        nextMode: 'passage',
                        nextPassageCategory: 'custom',
                        nextCustomText: customText,
                      });
                    }}
                    className="nintendo-btn-red rounded-xl px-4 py-1.5 text-xs font-black cursor-pointer"
                  >
                    开始练习这段文本 →
                  </button>
                </div>
              </div>
            )}

          {/* Module 3: Core Immersive Typing Stage (Zero-Leak Blind Mode + Next-Char Preview) */}
          <div
            ref={cardRef}
            className={`relative nintendo-card max-w-[1440px] w-full mx-auto px-5 sm:px-8 py-3.5 flex flex-col items-center justify-between gap-3 transition-all duration-100 overflow-visible ${arenaGlow}`}
          >
            {/* Single Clean Top Progress Rail */}
            <div
              aria-hidden="true"
              className="w-full h-1.5 rounded-full bg-[#F3E6CE] overflow-hidden border border-[#E5D0AB] relative"
            >
              <div
                className={`h-full rounded-full transition-all duration-200 relative overflow-hidden ${
                  arenaMode === 'sprint'
                    ? sprintTimeLeft <= 10
                      ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                      : 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400'
                    : battlePhase === 'boss'
                      ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-300'
                      : 'bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400'
                }`}
                style={{
                  width: `${
                    arenaMode === 'sprint'
                      ? Math.max(0, Math.round((sprintTimeLeft / SPRINT_SECONDS) * 100))
                      : roundTarget > 0
                        ? Math.min(100, Math.round((charsDoneInRound / roundTarget) * 100))
                        : 0
                  }%`,
                }}
              >
                <span className="pointer-events-none absolute inset-y-0 w-16 bg-white/40 blur-[2px] anim-debrief-bar-sheen" />
              </div>
            </div>

            {/* Floating Judgment Callout Pill */}
            {lastCallout && (
              <div
                key={lastCallout.id}
                className={`pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-0.5 text-xs font-black whitespace-nowrap anim-tier-pop ${lastCallout.cls}`}
              >
                <span>{lastCallout.title}</span>
                <span className="mono-font opacity-90">{lastCallout.detail}</span>
              </div>
            )}

            {/* Minimal, Hint-Respecting Status Strip (NEVER leaks answer in Blind mode!) */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {effectiveShowLetters ? (
                  <>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-extrabold ${ruleMeta.cls}`}
                    >
                      <Flame className="w-3 h-3" />
                      {ruleMeta.badge} · {ruleMeta.formula}
                    </span>
                    {shortestCode && effectiveForgeMode === 'hybrid' ? (
                      <span className="mono-font rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-emerald-700 font-black uppercase">
                        {shortestCode.length}简直出: {shortestCode} + 空格
                      </span>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-bold text-slate-500">
                        {effectiveForgeMode === 'fullOnly'
                          ? '纯全码训练'
                          : '无简码 · 全码上屏'}
                      </span>
                    )}
                  </>
                ) : effectiveShowParts ? (
                  <>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-extrabold ${ruleMeta.cls}`}
                    >
                      <Flame className="w-3 h-3" />
                      {ruleMeta.badge}
                    </span>
                    {shortestCode && effectiveForgeMode === 'hybrid' && (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 font-extrabold text-emerald-700">
                        支持 {shortestCode.length} 简直出
                      </span>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-bold text-slate-500">
                    <EyeOff className="w-3 h-3" />
                    纯盲打模式 · 敲错自动轻提示
                  </span>
                )}
              </div>

              {/* Quiet Tab Hint Quick-Cycle Pill */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setHintLevel((prev) =>
                    prev === 'full'
                      ? 'partsOnly'
                      : prev === 'partsOnly'
                        ? 'blind'
                        : 'full'
                  );
                }}
                title="按 Tab 快速切换：全开 → 仅拆解 → 纯盲打"
                className="inline-flex items-center gap-1 rounded-full border border-[#EFE2C8] bg-[#FFF9EE] px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600 hover:border-amber-300 hover:text-amber-800 cursor-pointer transition-colors"
              >
                {hintLevel === 'blind' ? (
                  <EyeOff className="w-3 h-3 text-slate-400" />
                ) : hintLevel === 'partsOnly' ? (
                  <Eye className="w-3 h-3 text-sky-500" />
                ) : (
                  <Lightbulb className="w-3 h-3 text-amber-500" />
                )}
                <span>{hintButtonLabel}</span>
                <span className="mono-font text-[10px] text-slate-400 ml-0.5">
                  Tab
                </span>
              </button>
            </div>

            {/* Pause Overlay */}
            {paused && (
              <div className="absolute inset-0 z-30 rounded-3xl bg-white/88 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6">
                <div className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-amber-50 px-4 py-1 text-sm font-black text-amber-800">
                  <Pause className="w-4 h-4" />
                  训练已暂停（计时已冻结）
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-5 py-2 text-sm font-black cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    继续训练 (Esc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      resetSession();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#EFE2C8] bg-white px-4 py-2 text-sm font-black text-slate-700 hover:bg-amber-50 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    重新开始
                  </button>
                </div>
              </div>
            )}

            {/* Passage / Sprint Flow-Line Reading Strip (Hero in Text Modes!) */}
            {isFlowTextMode && (
              <div className="w-full rounded-2xl border-2 border-[#EFE2C8] bg-[#FFFDF8] px-5 py-3 overflow-y-auto leading-relaxed max-h-40">
                <div className="flex flex-wrap items-center gap-y-1 text-xl sm:text-2xl tracking-wide">
                  {passageTokens.map((tok, i) => {
                    if (tok.typableIndex === -1) {
                      return (
                        <span
                          key={i}
                          className="text-slate-400 font-normal px-0.5 select-none"
                        >
                          {tok.raw}
                        </span>
                      );
                    }
                    const isDone = tok.typableIndex < passageCursor;
                    const isCur = tok.typableIndex === passageCursor;
                    return (
                      <span
                        key={i}
                        ref={isCur ? activeTokenRef : undefined}
                        className={`inline-flex items-center justify-center rounded-xl border-2 px-1 mx-[1px] transition-colors duration-75 ${
                          isCur
                            ? 'bg-amber-100 border-amber-400 text-slate-900 font-bold shadow-[0_2px_0_#F59E0B]'
                            : isDone
                              ? 'border-transparent text-emerald-600/85'
                              : 'border-transparent text-slate-500'
                        }`}
                      >
                        {tok.raw}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Target Character Altar (Single/Shortcode with Next-Char Lookahead) OR Compact Inline Anchor (Passage/Sprint) */}
            <div className="flex flex-col items-center gap-2 w-full">
              {!isFlowTextMode ? (
                <div className="flex items-center justify-center gap-5 sm:gap-7">
                  {/* Left spacer to keep main altar optically centered */}
                  <div className="hidden sm:block w-16" aria-hidden="true" />

                  <div className="flex flex-col items-center gap-1.5">
                    <div className="dojo-char-altar w-26 h-26 sm:w-30 sm:h-30 rounded-3xl flex items-center justify-center">
                      <div
                        key={current.char}
                        className="text-[clamp(4rem,5vw,5.2rem)] leading-none font-normal text-slate-900 drop-shadow-[0_3px_0_rgba(245,158,11,0.22)] anim-card-enter"
                      >
                        {current.char}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE2C8] bg-[#FFF9EE] px-3 py-0.5 text-xs font-extrabold text-slate-600">
                      {current.pinyin ? `${current.pinyin} · ` : ''}
                      {current.rank <= 500
                        ? `高频第 ${current.rank} 字`
                        : '常用汉字'}
                    </span>
                  </div>

                  {/* Next-Char Lookahead Preview for Smooth Rhythmic Flow */}
                  {upcomingChar ? (
                    <div
                      className="flex flex-col items-center gap-1 opacity-75"
                      title="下一字预告"
                    >
                      <span className="text-[10px] font-black text-slate-400 tracking-wider">
                        下一字
                      </span>
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 border-dashed border-[#E5D2B2] bg-[#FFFBF2] flex items-center justify-center text-2xl sm:text-3xl font-normal text-slate-500">
                        {upcomingChar.char}
                      </div>
                    </div>
                  ) : (
                    <div className="hidden sm:block w-16" aria-hidden="true" />
                  )}
                </div>
              ) : null}

              {/* Decomposition / Hint Strip (in Passage/Sprint, sits cleanly with current char pill) */}
              <div className="min-h-[36px] flex flex-wrap items-center justify-center gap-2.5">
                {isFlowTextMode && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-sm font-black text-slate-800">
                    <span className="text-lg font-normal leading-none">
                      {current.char}
                    </span>
                    {current.pinyin && (
                      <span className="text-xs font-bold text-amber-700">
                        {current.pinyin}
                      </span>
                    )}
                  </span>
                )}

                {effectiveShowParts ? (
                  current.parts.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-3.5 py-1 text-base">
                      {current.parts.map((part, idx) => (
                        <React.Fragment key={`${part.display}-${idx}`}>
                          {idx > 0 && (
                            <span className="text-amber-400 font-black">+</span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 ${
                              !part.takeBig ? 'opacity-45' : ''
                            }`}
                          >
                            <span className="text-xl text-slate-800 leading-none">
                              <RadicalGlyph text={part.display} />
                            </span>
                            {effectiveShowLetters && (
                              <span className="mono-font text-sm font-black uppercase">
                                {part.takeBig ? (
                                  <span className="text-amber-600">
                                    {part.bigCode}
                                  </span>
                                ) : (
                                  <span
                                    className="text-slate-400 line-through"
                                    title="超出四根，中间字根省略"
                                  >
                                    {part.bigCode || '略'}
                                  </span>
                                )}
                                {part.takeSmall ? (
                                  <span className="text-sky-600">
                                    {current.rule === 'single' &&
                                    current.code.length === 3 &&
                                    current.parts.length === 1
                                      ? `${part.smallCode}${part.smallCode}`
                                      : part.smallCode}
                                  </span>
                                ) : (
                                  part.smallCode && (
                                    <span
                                      className="text-slate-400 line-through ml-0.5"
                                      title="非末根或满四根省略小码"
                                    >
                                      {part.smallCode}
                                    </span>
                                  )
                                )}
                              </span>
                            )}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  ) : effectiveShowLetters ? (
                    <div className="flex items-center gap-2 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-3.5 py-1 text-sm">
                      <span className="font-bold text-slate-500">全码</span>
                      <span className="mono-font text-base font-black uppercase text-amber-600">
                        {current.code}
                      </span>
                      {shortestCode && effectiveForgeMode === 'hybrid' && (
                        <>
                          <span className="text-amber-300">·</span>
                          <span className="text-emerald-600 font-extrabold">
                            {shortestCode.length}简 {shortestCode.toUpperCase()} +
                            空格
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-slate-400">
                      仅拆解模式 · 按 Tab 可切换提示
                    </span>
                  )
                ) : (
                  !isFlowTextMode && (
                    <span className="text-xs font-bold text-slate-400">
                      直接盲打编码，敲错自动轻提示
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Dynamic Keycap Slots + Space Commit */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {slots.map((slot, idx) => {
                const ch = typed[idx];
                const isCur = typed.length === idx;
                const isOptionalTail =
                  effectiveForgeMode === 'hybrid' &&
                  shortestCode !== null &&
                  idx >= shortestCode.length;

                return (
                  <div
                    key={idx}
                    className={`relative w-13 h-13 sm:w-15 sm:h-15 rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-100 ${
                      ch
                        ? slot.isSmall
                          ? 'border-sky-600 bg-gradient-to-b from-sky-300 to-sky-500 text-white scale-105 shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#0284C7]'
                          : 'border-amber-600 bg-gradient-to-b from-[#FFE066] to-[#F59E0B] text-amber-950 scale-105 shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_4px_0_#B45309]'
                        : isOptionalTail
                          ? 'border-dashed border-slate-300 bg-slate-50/80 text-slate-400'
                          : isCur
                            ? 'border-amber-400 bg-gradient-to-b from-white to-amber-50 text-amber-800 ring-2 ring-amber-300/60 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_0_#F5C76A]'
                            : 'border-[#E6D3B3] bg-gradient-to-b from-white to-[#FFF8EB] text-slate-500 shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#E2CBA6]'
                    }`}
                  >
                    <span className="mono-font text-2xl font-black uppercase leading-none">
                      {ch ?? (effectiveShowLetters ? current.code[idx] : '')}
                    </span>
                    {!ch && (
                      <span className="text-[10px] font-bold opacity-80 mt-0.5">
                        {isOptionalTail ? `全·${slot.label}` : slot.label}
                      </span>
                    )}
                    {effectiveForgeMode === 'hybrid' &&
                      effectiveShowParts &&
                      shortestCode !== null &&
                      idx === shortestCode.length - 1 && (
                        <span className="absolute -top-2 -right-2 rounded-lg bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black text-white leading-none shadow-sm">
                          简
                        </span>
                      )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleSpace}
                disabled={!canSpaceCommit}
                className={`rounded-2xl border-2 px-4 sm:px-5 h-13 sm:h-15 flex flex-col items-center justify-center transition-all duration-100 ${
                  forgeFlash
                    ? 'border-emerald-500 bg-emerald-500 text-white scale-110 shadow-[0_4px_0_#047857]'
                    : isFullCodeReady
                      ? 'border-emerald-500 bg-emerald-500 text-white scale-105 shadow-[0_4px_0_#047857] animate-pulse cursor-pointer'
                      : canSpaceCommitShort
                        ? 'border-emerald-500 bg-emerald-400 text-white shadow-[0_4px_0_#059669] animate-pulse cursor-pointer'
                        : 'border-[#EFE2C8] bg-[#FFF9EE] text-slate-400 cursor-default'
                }`}
              >
                <span className="text-sm font-black">
                  {canSpaceCommit || forgeFlash ? '空格 ␣' : '␣'}
                </span>
                <span className="text-[10px] font-bold mt-0.5">
                  {forgeFlash
                    ? '已上屏!'
                    : isFullCodeReady
                      ? '按空格上屏!'
                      : canSpaceCommitShort
                        ? '简码上屏!'
                        : '空格上屏'}
                </span>
              </button>
            </div>

            {/* Live Sunlit Candidate Tray + Recent Strip */}
            <div className="w-full pt-2 border-t-2 border-[#F5EBDA] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="dojo-candidate-tray flex items-center gap-2 rounded-2xl px-3 py-1 text-slate-700">
                <span className="rounded-xl bg-gradient-to-b from-[#FFE066] to-[#F59E0B] border border-amber-500 px-2 py-0.5 text-[11px] font-black text-amber-950 shadow-[0_2px_0_#C26B04] tracking-wide">
                  候选窗
                </span>
                <span className="mono-font font-black text-amber-700 min-w-[2.4rem] uppercase text-sm">
                  {typed || '…'}
                </span>
                <span className="h-4 w-px bg-[#E5CFA9]" />
                {candidates.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {candidates.map((cand, idx) => {
                      const isTarget = cand.entry.char === current.char;
                      return (
                        <span
                          key={`${cand.entry.char}-${idx}`}
                          className={`inline-flex items-center gap-1 rounded-xl px-2 py-0.5 font-bold ${
                            isTarget
                              ? 'bg-emerald-500 text-white shadow-[0_2px_0_#047857]'
                              : 'bg-white/80 border border-[#EFE2C8] text-slate-700'
                          }`}
                        >
                          <span className="mono-font text-[10px] opacity-75">
                            {idx + 1}.
                          </span>
                          <span className="text-sm leading-none">
                            {cand.entry.char}
                          </span>
                          {isTarget && canSpaceCommit && (
                            <span className="text-[10px] font-black">␣</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="text-amber-900/45 font-bold">
                    敲击编码实时预览同码字
                  </span>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-1.5 overflow-hidden">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {forgedHistory.slice(0, 5).map((entry, i) => (
                  <span
                    key={`${entry.item.char}-${i}`}
                    className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-0.5 text-xs font-extrabold shrink-0 shadow-[0_2px_0_rgba(146,108,56,0.12)] ${
                      entry.isShort
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <span>{entry.item.char}</span>
                    <span className="mono-font text-[10px] uppercase font-black opacity-80">
                      {entry.usedCode}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Compact Virtual Keyboard */}
          {state.settings.alwaysShowKeyboard && (
            <VirtualKeyboard
              compact
              activePressedKey={pressedKey}
              highlightBigKey={!activeIsSmall ? activeHintChar : null}
              highlightSmallKey={activeIsSmall ? activeHintChar : null}
              errorKey={errorKey}
              waveOrigin={waveOrigin}
              sweepSeq={sweepSeq}
              onKeyClick={handleLetter}
              showSpaceBar
              highlightSpace={canSpaceCommit}
              activeSpacePressed={pressedSpace}
              spaceLabel={
                isFullCodeReady
                  ? '空格 ␣ · 全码上屏'
                  : canSpaceCommitShort
                    ? '空格 ␣ · 简码上屏'
                    : '空格 ␣ · 上屏'
              }
              onSpaceClick={handleSpace}
            />
          )}
        </div>
      </div>

      {/* Module 4: Post-Session Debrief & Smart Next-Step Loop */}
      <TypingDebriefModal
        debrief={debrief}
        onClose={() => resetSession()}
        onReplay={() => resetSession()}
        onNext={handleNextAfterDebrief}
        nextLabel={
          customDrillPool
            ? preDrillReturnRef.current
              ? `返回「${
                  TYPING_MODE_META.find(
                    (m) => m.id === preDrillReturnRef.current?.arenaMode
                  )?.label ?? '常规训练'
                }」继续`
              : `返回「${CHAR_SCOPE_LABELS[charScope]}」继续`
            : (debrief?.nextStepSuggestion?.label ??
              (arenaMode === 'passage' && passageCategory !== 'custom'
                ? '挑战下一篇句段'
                : '开启下一轮'))
        }
        onDrillWeakChars={handleDrillWeakFromDebrief}
      />
    </>
  );
};
