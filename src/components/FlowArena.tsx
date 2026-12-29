import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Home,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  BattleStage,
  type CombatEvent,
} from './BattleStage';
import {
  type AchievementDef,
  checkAndUnlockAchievements,
} from '../engine/achievements';
import {
  RADICAL_MNEMONICS,
  getUnlockedForgeChars,
} from '../engine/forgeData';
import {
  BOSS_ARCHETYPE_META,
  type ConfusionDiffInfo,
  buildRevengeDrillRun,
  findConfusionHint,
  findRadicalByCode,
  getDojoRankInfo,
  getHeroPowerInfo,
  settleRunCompletion,
} from '../engine/progression';
import {
  ensureSubsetUnlocked,
  evaluateMastery,
  getAdaptiveFuseMs,
  recordOutcome,
  selectBossCard,
  selectNextCard,
} from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import type {
  MasteryTier,
  PersistedState,
  PracticeCard,
  RadicalGroup,
  RunConfig,
  RunSummary,
} from '../engine/types';
import type { FeverTier, ParticleCanvasHandle } from './ParticleCanvas';
import { RadicalGlyph } from './RadicalGlyph';
import { RunDebriefModal } from './RunDebriefModal';
import { type KeyWaveOrigin, VirtualKeyboard } from './VirtualKeyboard';

interface FlowArenaProps {
  state: PersistedState;
  onStateChange: (next: PersistedState) => void;
  particleRef: React.RefObject<ParticleCanvasHandle | null>;
  runConfig: RunConfig;
  onFeverTierChange: (tier: FeverTier) => void;
  modalOpen: boolean;
  onReturnHome: () => void;
  onLaunchRun: (config: RunConfig) => void;
  onNextChapter?: () => void;
  onRecommendedNext: () => void;
  recommendedLabel: string;
  onOpenForge: () => void;
  onAchievementsUnlocked: (defs: AchievementDef[]) => void;
}

const getWaveMaxHp = (stage: number): number => 1600 + (stage - 1) * 300;
const getBossMaxHp = (stage: number): number => 900 + (stage - 1) * 200;

const REASON_META: Record<
  PracticeCard['reason'],
  { label: string; cls: string; Icon: React.FC<{ className?: string }> }
> = {
  new: {
    label: '新字根初见',
    cls: 'bg-sky-50 text-sky-700 border-sky-300',
    Icon: Sparkles,
  },
  requeue: {
    label: '错题温习',
    cls: 'bg-rose-50 text-rose-600 border-rose-300',
    Icon: RotateCcw,
  },
  confusion: {
    label: '易混巩固',
    cls: 'bg-amber-50 text-amber-800 border-amber-300',
    Icon: AlertTriangle,
  },
  due: {
    label: '间隔复习',
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-300',
    Icon: Target,
  },
  drill: {
    label: '专项特训',
    cls: 'bg-orange-50 text-orange-700 border-orange-300',
    Icon: Flame,
  },
  boss: {
    label: '关主挑战',
    cls: 'bg-rose-50 text-rose-600 border-rose-400',
    Icon: ShieldAlert,
  },
  arsenal: {
    label: '熟根助阵',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-300',
    Icon: Shield,
  },
};

const TIER_LABELS: Record<MasteryTier, string> = {
  locked: '未解锁',
  new: '初识',
  learning: '巩固中',
  consolidating: '已熟悉',
  mastered: '熟练',
  reflex: '星光满星',
};

const TIER_PIPS: Record<MasteryTier, number> = {
  locked: 0,
  new: 1,
  learning: 2,
  consolidating: 3,
  mastered: 4,
  reflex: 5,
};

const MILESTONE_TITLES: Record<
  number,
  { title: string; sub: string; cls: string }
> = {
  5: {
    title: '5 连击 · 节奏起飞',
    sub: '手感升温',
    cls: 'border-amber-400 bg-white/95 text-amber-700 shadow-[0_4px_0_#F59E0B]',
  },
  10: {
    title: '10 连击 · 顺风加速 ×2',
    sub: '元气满满',
    cls: 'border-amber-400 bg-amber-50/95 text-amber-800 shadow-[0_4px_0_#D97706]',
  },
  20: {
    title: '20 连击 · 势不可挡',
    sub: '快乐连击',
    cls: 'border-orange-400 bg-orange-50/95 text-orange-700 shadow-[0_4px_0_#F97316]',
  },
  25: {
    title: '25 连击 · 阳光狂热 ×3',
    sub: '气势如虹',
    cls: 'border-rose-400 bg-rose-50/95 text-rose-700 shadow-[0_4px_0_#F43F5E]',
  },
  35: {
    title: '35 连击 · 星光旋风',
    sub: '超级连击',
    cls: 'border-sky-400 bg-sky-50/95 text-sky-700 shadow-[0_4px_0_#0EA5E9]',
  },
  50: {
    title: '50 连击 · 彩虹无敌星 ×5',
    sub: '彩虹星光 · 关主双倍推进',
    cls: 'border-violet-400 bg-violet-50/95 text-violet-700 shadow-[0_4px_0_#8B5CF6]',
  },
  75: {
    title: '75 连击 · 乐园大师',
    sub: '行云流水',
    cls: 'border-sky-400 bg-white/98 text-sky-700 shadow-[0_4px_0_#0284C7]',
  },
  100: {
    title: '100 连击 · 传说大明星！',
    sub: '星光闪耀',
    cls: 'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#EAB308]',
  },
};

function computeSessionRank(
  hits: number,
  accuracy: number,
  avgRt: number,
  bestCombo: number
): { grade: string; cls: string } {
  if (hits === 0) return { grade: '--', cls: 'text-slate-500 border-slate-700' };
  let pts = 0;
  if (accuracy >= 96) pts += 3;
  else if (accuracy >= 90) pts += 2;
  else if (accuracy >= 80) pts += 1;

  if (avgRt > 0 && avgRt <= 850) pts += 3;
  else if (avgRt > 0 && avgRt <= 1250) pts += 2;
  else if (avgRt > 0 && avgRt <= 1800) pts += 1;

  if (bestCombo >= 18) pts += 2;
  else if (bestCombo >= 10) pts += 1;

  if (pts >= 8)
    return { grade: 'SSS', cls: 'text-cyan-200 border-cyan-400 bg-cyan-500/20' };
  if (pts >= 7)
    return { grade: 'SS', cls: 'text-amber-200 border-amber-400 bg-amber-500/20' };
  if (pts >= 5)
    return {
      grade: 'S',
      cls: 'text-amber-300 border-amber-400/70 bg-amber-500/15',
    };
  if (pts >= 4)
    return {
      grade: 'A',
      cls: 'text-emerald-300 border-emerald-400/60 bg-emerald-500/15',
    };
  if (pts >= 2)
    return { grade: 'B', cls: 'text-sky-300 border-sky-400/60 bg-sky-500/15' };
  return { grade: 'C', cls: 'text-slate-300 border-slate-600 bg-slate-800/70' };
}

function buildQueue(
  state: PersistedState,
  subsetIds: string[] | null | undefined,
  arsenalIds?: string[] | null
): [PracticeCard, PracticeCard, PracticeCard] {
  const c0 = selectNextCard(state, undefined, subsetIds, [], arsenalIds);
  const c1 = selectNextCard(state, c0.id, subsetIds, [c0.id], arsenalIds);
  const c2 = selectNextCard(state, c1.id, subsetIds, [c0.id, c1.id], arsenalIds);
  return [c0, c1, c2];
}

function buildBossQueue(
  state: PersistedState,
  config: RunConfig
): [PracticeCard, PracticeCard, PracticeCard] {
  const c0 = selectBossCard(state, config.bossArchetype, config.subsetIds);
  const c1 = selectBossCard(
    state,
    config.bossArchetype,
    config.subsetIds,
    c0.id,
    [c0.id]
  );
  const c2 = selectBossCard(
    state,
    config.bossArchetype,
    config.subsetIds,
    c1.id,
    [c0.id, c1.id]
  );
  return [c0, c1, c2];
}

export const FlowArena: React.FC<FlowArenaProps> = ({
  state,
  onStateChange,
  particleRef,
  runConfig,
  onFeverTierChange,
  modalOpen,
  onReturnHome,
  onLaunchRun,
  onNextChapter,
  onRecommendedNext,
  recommendedLabel,
  onOpenForge,
  onAchievementsUnlocked,
}) => {
  const isBoundedRun = runConfig.mode !== 'endless';
  const bossMeta = BOSS_ARCHETYPE_META[runConfig.bossArchetype];

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [debrief, setDebrief] = useState<RunSummary | null>(null);
  const [queue, setQueue] = useState<[PracticeCard, PracticeCard, PracticeCard]>(
    () => buildQueue(state, runConfig.subsetIds, runConfig.arsenalIds)
  );
  const card = queue[0];

  const [typed, setTyped] = useState<string>('');
  const [hadMiss, setHadMiss] = useState(false);
  const [missDiff, setMissDiff] = useState<ConfusionDiffInfo | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [manualHint, setManualHint] = useState(false);

  const [guardSlamActive, setGuardSlamActive] = useState(false);
  const [chromaticRimActive, setChromaticRimActive] = useState(false);
  const [cameraSlam, setCameraSlam] = useState<'none' | 'light' | 'heavy'>('none');
  const [borderSurgeColor, setBorderSurgeColor] = useState<string | null>(null);
  const [wingPulseColor, setWingPulseColor] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [waveOrigin, setWaveOrigin] = useState<KeyWaveOrigin | null>(null);
  const [sweepSeq, setSweepSeq] = useState(0);

  // Bounded Trial progress, Boss Shields & Tiger Fury Ultimate
  const [waveDone, setWaveDone] = useState(0);
  const [bossDone, setBossDone] = useState(0);
  const [bossShields, setBossShields] = useState(3);
  const [bossCleanStreak, setBossCleanStreak] = useState(0);
  const [furyPct, setFuryPct] = useState(0);

  // Endless Stage & Boss HP state
  const [stage, setStage] = useState(1);
  const [phase, setPhase] = useState<'wave' | 'boss'>('wave');
  const [hp, setHp] = useState(() => getWaveMaxHp(1));
  const [trailHp, setTrailHp] = useState(() => getWaveMaxHp(1));
  const [bossClearCount, setBossClearCount] = useState(0);

  // Adaptive Combo Momentum Fuse
  const [combo, setCombo] = useState(0);
  const [fuseMaxMs, setFuseMaxMs] = useState(5600);
  const [fuseRemainMs, setFuseRemainMs] = useState(5600);
  const [sessionBestCombo, setSessionBestCombo] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [sessionHits, setSessionHits] = useState(0);
  const [sessionMisses, setSessionMisses] = useState(0);
  const [sessionPerfects, setSessionPerfects] = useState(0);
  const [sessionRtSum, setSessionRtSum] = useState(0);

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
    kind?: 'milestone' | 'boss-warn' | 'boss-ko';
  } | null>(null);

  const [unlockToast, setUnlockToast] = useState<RadicalGroup | null>(null);
  const [tierToast, setTierToast] = useState<{
    radical: RadicalGroup;
    tier: MasteryTier;
  } | null>(null);
  const [combatEvent, setCombatEvent] = useState<CombatEvent | null>(null);
  const combatSeqRef = useRef(1);
  const heroPower = useMemo(() => getHeroPowerInfo(state), [state]);

  // Per-run debrief accumulators
  const runStartTimeRef = useRef<number>(performance.now());
  const runStartRankIdxRef = useRef<number>(getDojoRankInfo(state).current.index);
  const runStartUnlockedCharsRef = useRef<Set<string>>(
    new Set(getUnlockedForgeChars(state, true).map((c) => c.char))
  );
  const runXpEarnedRef = useRef<number>(0);
  const runPbCountRef = useRef<number>(0);
  const runFastestPbRef = useRef<{
    id: string;
    rtMs: number;
    improvedMs: number;
  } | null>(null);
  const runLeveledUpRef = useRef<
    Array<{ id: string; from: MasteryTier; to: MasteryTier }>
  >([]);
  const runMissMapRef = useRef<
    Record<string, { count: number; lastWrongCode: string }>
  >({});

  const cardStartRef = useRef<number>(performance.now());
  const cardBoxRef = useRef<HTMLDivElement | null>(null);
  const leftWingRef = useRef<HTMLElement | null>(null);
  const rightWingRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const guardTimerRef = useRef<number | null>(null);
  const trailTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const completingRef = useRef(false);
  const waveSeqRef = useRef(1);
  const wingAnchorsRef = useRef<{
    left: { x: number; y: number } | null;
    right: { x: number; y: number } | null;
  }>({ left: null, right: null });
  const [elapsedMs, setElapsedMs] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;

  const isBigOnly = state.settings.codeMode === 'bigOnly';
  const expectedCode = isBigOnly ? card.group.bigCode : card.group.code;
  const isActivePlay = started && !paused && !debrief;
  const isBossBlindSealed =
    isBoundedRun &&
    phase === 'boss' &&
    runConfig.bossArchetype === 'blind_mirror';

  const feverTier: FeverTier =
    combo >= 50 ? 3 : combo >= 25 ? 2 : combo >= 10 ? 1 : 0;

  useEffect(() => {
    onFeverTierChange(isActivePlay ? feverTier : 0);
  }, [feverTier, isActivePlay, onFeverTierChange]);

  // Sync dynamic Dojo BGM rhythm to live combat intensity
  useEffect(() => {
    const intensity =
      phase === 'boss' ? 'boss' : feverTier >= 3 ? 'fever' : 'calm';
    soundEngine.setBgmState(isActivePlay, intensity);
    return () => {
      soundEngine.setBgmState(false, 'calm');
    };
  }, [feverTier, isActivePlay, phase]);

  // Reset entire arena cleanly whenever runConfig changes
  const resetRunState = useCallback(
    (autoStart = false) => {
      let preparedState = stateRef.current;
      if (runConfig.subsetIds && runConfig.subsetIds.length > 0) {
        preparedState = ensureSubsetUnlocked(preparedState, runConfig.subsetIds);
        if (preparedState !== stateRef.current) {
          onStateChange(preparedState);
        }
      }

      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      completingRef.current = false;
      setQueue(buildQueue(preparedState, runConfig.subsetIds, runConfig.arsenalIds));
      setStarted(autoStart);
      setPaused(false);
      setDebrief(null);
      setTyped('');
      setHadMiss(false);
      setMissDiff(null);
      setUsedHint(false);
      setManualHint(false);
      setErrorKey(null);
      setWaveDone(0);
      setBossDone(0);
      setBossShields(3);
      setBossCleanStreak(0);
      setFuryPct(0);
      setStage(1);
      setPhase('wave');
      setHp(getWaveMaxHp(1));
      setTrailHp(getWaveMaxHp(1));
      setBossClearCount(0);
      setCombo(0);
      setFuseMaxMs(5600);
      setFuseRemainMs(5600);
      setSessionBestCombo(0);
      setSessionScore(0);
      setSessionHits(0);
      setSessionMisses(0);
      setSessionPerfects(0);
      setSessionRtSum(0);
      setLastCallout(null);
      setMilestoneRibbon(null);
      setCombatEvent(null);
      cardStartRef.current = performance.now();
      runStartTimeRef.current = performance.now();
      runStartRankIdxRef.current = getDojoRankInfo(preparedState).current.index;
      runStartUnlockedCharsRef.current = new Set(
        getUnlockedForgeChars(preparedState, true).map((c) => c.char)
      );
      runXpEarnedRef.current = 0;
      runPbCountRef.current = 0;
      runFastestPbRef.current = null;
      runLeveledUpRef.current = [];
      runMissMapRef.current = {};
      setElapsedMs(0);
    },
    [onStateChange, runConfig]
  );

  useEffect(() => {
    resetRunState(true);
  }, [resetRunState]);

  // Snapshot resting wing anchors on layout/resize (strictly outside center radical card!)
  useEffect(() => {
    const measureAnchors = () => {
      if (leftWingRef.current) {
        const lr = leftWingRef.current.getBoundingClientRect();
        wingAnchorsRef.current.left =
          lr.width > 40
            ? {
                x: Math.round(lr.right - 24),
                y: Math.round(lr.bottom - 108),
              }
            : null;
      }
      if (rightWingRef.current) {
        const rr = rightWingRef.current.getBoundingClientRect();
        wingAnchorsRef.current.right =
          rr.width > 40
            ? {
                x: Math.round(rr.left + rr.width / 2),
                y: Math.round(rr.bottom - 108),
              }
            : null;
      }
    };
    const raf = window.requestAnimationFrame(measureAnchors);
    window.addEventListener('resize', measureAnchors);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureAnchors);
    };
  }, [started, state.settings.alwaysShowKeyboard, debrief]);

  const currentProgress = state.progress[card.id];
  const currentMastery = useMemo(
    () => evaluateMastery(currentProgress),
    [currentProgress]
  );
  const cardFuseLimit = useMemo(
    () => getAdaptiveFuseMs(currentMastery.tier, card.scaffoldingStage),
    [card.scaffoldingStage, currentMastery.tier]
  );

  // Sync fuse ceiling whenever a new card enters
  useEffect(() => {
    if (cardFuseLimit !== null) {
      setFuseMaxMs(cardFuseLimit);
      setFuseRemainMs((prev) => Math.min(cardFuseLimit, Math.max(prev, cardFuseLimit)));
    }
  }, [card.id, card.displayChar, cardFuseLimit]);

  const isFuseRunning = isActivePlay && combo > 0 && cardFuseLimit !== null;

  useEffect(() => {
    if (!isActivePlay) {
      setElapsedMs(0);
      return;
    }
    let lastTick = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;
      setElapsedMs(now - cardStartRef.current);
      if (isFuseRunning) {
        setFuseRemainMs((prev) => Math.max(0, prev - dt));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [card.id, card.displayChar, isActivePlay, isFuseRunning]);

  useEffect(() => {
    if (isFuseRunning && fuseRemainMs <= 0 && combo > 0) {
      soundEngine.playComboBreak();
      setCombo(0);
      setFuseRemainMs(fuseMaxMs);
      setLastCallout({
        id: Date.now(),
        title: '✕ 节奏超时',
        detail: '连击归零，重新起飞！',
        cls: 'text-white border-rose-600 bg-[#E62E3D] shadow-[0_3px_0_#991B1B]',
      });
    }
  }, [combo, fuseMaxMs, fuseRemainMs, isFuseRunning]);

  const overdriveMultiplier =
    combo >= 50 ? 5 : combo >= 25 ? 3 : combo >= 10 ? 2 : 1;

  // Echo stage gently reveals a hint after 2.2s if the learner is stuck
  const echoAutoHint =
    !isBossBlindSealed &&
    card.scaffoldingStage === 'echo' &&
    elapsedMs >= 2200;

  // ALWAYS reveal hint after hadMiss so even on Blind Mirror Boss the player can learn and never gets stuck!
  const showHint =
    hadMiss ||
    (!isBossBlindSealed &&
      (card.showScaffolding || echoAutoHint || usedHint || manualHint));

  const showTopRibbon = useCallback(
    (
      title: string,
      sub: string,
      cls: string,
      kind: 'milestone' | 'boss-warn' | 'boss-ko',
      durationMs = 2000
    ) => {
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
      }
      setMilestoneRibbon({ id: Date.now(), title, sub, cls, kind });
      ribbonTimerRef.current = window.setTimeout(
        () => setMilestoneRibbon(null),
        durationMs
      );
    },
    []
  );

  const triggerWingPulse = useCallback((color: string) => {
    setWingPulseColor(color);
    window.setTimeout(() => setWingPulseColor(null), 220);
  }, []);

  const fireKeyToBottomRim = useCallback(
    (letter: string, color: string) => {
      const keyEl = stageRef.current?.querySelector<HTMLElement>(
        `[data-key="${letter}"]`
      );
      const altarEl = cardBoxRef.current;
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

  const finalizeRun = useCallback(
    (
      latestState: PersistedState,
      opts: {
        victory: boolean;
        bossDefeated: boolean;
        flawlessBoss: boolean;
        finalHits: number;
        finalMisses: number;
        finalPerfects: number;
        finalRtSum: number;
        finalBestCombo: number;
        finalScore: number;
      }
    ) => {
      const baseBonusXp = opts.victory
        ? opts.flawlessBoss
          ? 240
          : 150
        : 40;

      const { nextState: settledState, dailyCompletedNow, dailyBonusXp } =
        settleRunCompletion(latestState, {
          bossDefeated: opts.bossDefeated,
          flawlessBoss: opts.flawlessBoss,
          pbCount: runPbCountRef.current,
          baseBonusXp,
          bestCombo: opts.finalBestCombo,
          perfects: opts.finalPerfects,
        });

      const achRes = checkAndUnlockAchievements(settledState);
      const nextState = achRes.nextState;
      if (achRes.newlyUnlocked.length > 0) {
        onAchievementsUnlocked(achRes.newlyUnlocked);
      }

      onStateChange(nextState);

      const accurateHits = Math.max(0, opts.finalHits - opts.finalMisses);
      const avgRtMs =
        accurateHits > 0 ? Math.round(opts.finalRtSum / accurateHits) : 0;
      const accuracy =
        opts.finalHits + opts.finalMisses > 0
          ? Math.round(
              (opts.finalHits / (opts.finalHits + opts.finalMisses)) * 100
            )
          : 100;
      const rankObj = computeSessionRank(
        opts.finalHits,
        accuracy,
        avgRtMs,
        opts.finalBestCombo
      );

      // Find Top Nemesis from this run
      const topEntry = Object.entries(runMissMapRef.current).sort(
        (a, b) => b[1].count - a[1].count
      )[0];
      let topNemesis: RunSummary['topNemesis'] = null;
      if (topEntry) {
        const [id, info] = topEntry;
        const conflict = findRadicalByCode(info.lastWrongCode);
        topNemesis = {
          id,
          wrongCode: info.lastWrongCode,
          confusedTargetId: conflict && conflict.id !== id ? conflict.id : null,
          missCount: info.count,
        };
      }

      const nextRankIdx = getDojoRankInfo(nextState).current.index;
      const newlyUnlockedChars = getUnlockedForgeChars(nextState, true)
        .filter((c) => !runStartUnlockedCharsRef.current.has(c.char))
        .slice(0, 12)
        .map((c) => ({ char: c.char, code: c.code }));

      setDebrief({
        config: runConfig,
        victory: opts.victory,
        flawlessBoss: opts.flawlessBoss,
        bossDefeated: opts.bossDefeated,
        bossArchetype: runConfig.bossArchetype,
        bossName: runConfig.bossName,
        bossSpriteId: runConfig.bossSpriteId,
        durationMs: Math.max(1000, performance.now() - runStartTimeRef.current),
        hits: opts.finalHits,
        misses: opts.finalMisses,
        perfects: opts.finalPerfects,
        avgRtMs,
        accuracy,
        bestCombo: opts.finalBestCombo,
        score: opts.finalScore,
        xpEarned: runXpEarnedRef.current,
        bonusXp: baseBonusXp + dailyBonusXp,
        grade: rankObj.grade,
        gradeCls: rankObj.cls,
        leveledUpRadicals: [...runLeveledUpRef.current],
        fastestPb: runFastestPbRef.current,
        topNemesis,
        dailyCompletedNow,
        prevRankIndex: runStartRankIdxRef.current,
        nextRankIndex: nextRankIdx,
        newlyUnlockedChars,
      });
    },
    [onStateChange, runConfig]
  );

  const handleStart = useCallback(() => {
    soundEngine.playGameStart();
    setStarted(true);
    setPaused(false);
    setTyped('');
    setHadMiss(false);
    setMissDiff(null);
    setSweepSeq((s) => s + 1);
    setFuseRemainMs(fuseMaxMs);
    cardStartRef.current = performance.now();
    runStartTimeRef.current = performance.now();
    setElapsedMs(0);

    if (cardBoxRef.current) {
      const r = cardBoxRef.current.getBoundingClientRect();
      particleRef.current?.perimeterImpact(r, '#FFB020', 'counter');
      particleRef.current?.horizontalRailBurst(
        (r.top + r.bottom) / 2,
        r,
        '#FFB020'
      );
      particleRef.current?.screenCornerFlares('#FFB020');
      particleRef.current?.vignettePulse('#FFB020', 0.44);
    }
  }, [fuseMaxMs, particleRef]);

  const handleTogglePause = useCallback(() => {
    if (!started || debrief) return;
    if (!paused) {
      soundEngine.playUiTick();
      setPaused(true);
    } else {
      soundEngine.playUiTick();
      setPaused(false);
      cardStartRef.current = performance.now();
      setElapsedMs(0);
    }
  }, [debrief, paused, started]);

  const advanceQueue = useCallback(
    (nextState: PersistedState, prevId: string, nextIsBoss: boolean) => {
      setQueue(([, n1, n2]) => {
        const n3 = nextIsBoss
          ? selectBossCard(
              nextState,
              runConfig.bossArchetype,
              runConfig.subsetIds,
              n2.id,
              [prevId, n1.id, n2.id]
            )
          : selectNextCard(
              nextState,
              n2.id,
              runConfig.subsetIds,
              [prevId, n1.id, n2.id],
              runConfig.arsenalIds
            );
        return [n1, n2, n3];
      });
      setTyped('');
      setHadMiss(false);
      setMissDiff(null);
      setUsedHint(false);
      setManualHint(false);
      setErrorKey(null);
      cardStartRef.current = performance.now();
      setElapsedMs(0);
    },
    [runConfig.arsenalIds, runConfig.bossArchetype, runConfig.subsetIds]
  );

  const handleLetterInput = useCallback(
    (letter: string) => {
      if (!isActivePlay || completingRef.current) return;

      setPressedKey(letter);
      window.setTimeout(
        () => setPressedKey((cur) => (cur === letter ? null : cur)),
        105
      );

      const currentState = stateRef.current;
      const targetIdx = typed.length;
      const expectedChar = expectedCode[targetIdx];
      if (!expectedChar) return;

      if (letter === expectedChar) {
        const nextTyped = typed + letter;

        if (nextTyped.length < expectedCode.length) {
          soundEngine.playKey1(combo);
          setTyped(nextTyped);
          setErrorKey(null);
          setMissDiff(null);
          setFuseRemainMs(fuseMaxMs);
          fireKeyToBottomRim(letter, '#FFB020');
          triggerWingPulse('#FFB020');
          setWaveOrigin({
            key: letter,
            seq: waveSeqRef.current++,
            color: 'amber',
          });
          if (cardBoxRef.current) {
            particleRef.current?.perimeterImpact(
              cardBoxRef.current.getBoundingClientRect(),
              '#FFB020',
              'jab'
            );
          }
          return;
        }

        // Complete radical strike! Show the 2nd keycap illuminated for a crisp 145ms hit-confirm beat
        completingRef.current = true;
        setTyped(nextTyped);
        setErrorKey(null);
        setMissDiff(null);
        const rtMs = Math.max(70, performance.now() - cardStartRef.current);
        const prevProg = currentState.progress[card.id];
        const prevAvgRt = prevProg?.avgRtMs ?? 0;
        const prevSeen = prevProg?.seenCount ?? 0;
        const res = recordOutcome(
          currentState,
          card.id,
          hadMiss,
          usedHint || echoAutoHint,
          rtMs
        );
        runXpEarnedRef.current += res.xpEarned;

        const nextCombo = hadMiss ? 0 : combo + 1;
        // Fire completion audio immediately before heavy combat/DOM layout work!
        soundEngine.playKey2Complete(nextCombo, res.rating, rtMs);
        const nextFever: FeverTier =
          nextCombo >= 50 ? 3 : nextCombo >= 25 ? 2 : nextCombo >= 10 ? 1 : 0;
        const mult =
          nextCombo >= 50 ? 5 : nextCombo >= 25 ? 3 : nextCombo >= 10 ? 2 : 1;

        // 5-Tier Speed Judgment Ladder
        let calloutTitle = '命中';
        let fxColor = '#94A3B8';
        let impactIntensity: 'heavy' | 'counter' = 'heavy';
        let orbCount = 1;
        let isGodspeed = false;
        let isCritical = false;

        if (hadMiss) {
          calloutTitle = '纠错命中';
          fxColor = '#94A3B8';
          orbCount = 1;
        } else if (rtMs <= 480 && !usedHint && !echoAutoHint) {
          calloutTitle = '神速斩！';
          fxColor = '#00F5D4';
          impactIntensity = 'counter';
          orbCount = 6;
          isGodspeed = true;
          isCritical = true;
        } else if (rtMs <= 700 && !usedHint && !echoAutoHint) {
          calloutTitle = '暴击瞬斩！';
          fxColor = '#00F5D4';
          impactIntensity = 'counter';
          orbCount = 4;
          isCritical = true;
        } else if (res.rating === 'perfect') {
          calloutTitle = '瞬斩！';
          fxColor = '#00F5D4';
          impactIntensity = 'counter';
          orbCount = 3;
        } else if (rtMs <= 1600 && !usedHint) {
          calloutTitle = '疾击';
          fxColor = '#FFB020';
          impactIntensity = 'heavy';
          orbCount = 2;
        } else {
          calloutTitle = '命中';
          fxColor = '#FFB020';
          impactIntensity = 'heavy';
          orbCount = 1;
        }

        // Permanent Hero Weapon Power Scaling (highest unlocked weapon applies even when using custom look!)
        const heroPower = getHeroPowerInfo(currentState);
        // Check & update Tiger Fury Ultimate Gauge!
        const unleashFury = !hadMiss && furyPct >= 100;
        const baseFuryGain = hadMiss
          ? 0
          : isGodspeed || isCritical || res.rating === 'perfect'
            ? 20
            : 14;
        const furyGain = Math.round(
          baseFuryGain * heroPower.highestWeapon.furyMult
        );
        setFuryPct(unleashFury ? 0 : Math.min(100, furyPct + furyGain));

        const basePoints = isGodspeed
          ? 180
          : isCritical
            ? 140
            : res.rating === 'perfect'
              ? 120
              : res.rating === 'good'
                ? 80
                : 40;
        const strikePoints = Math.round(
          basePoints *
            mult *
            heroPower.highestWeapon.damageMult *
            (unleashFury ? 2 : 1)
        );
        const stageDamage = nextFever === 3 ? strikePoints * 2 : strikePoints;
        const progressStep = unleashFury ? 2 : 1;

        const bestCombo = Math.max(res.nextState.stats.bestCombo, nextCombo);
        const preAchState: PersistedState = {
          ...res.nextState,
          stats: {
            ...res.nextState.stats,
            bestCombo,
            furyTriggers:
              (res.nextState.stats.furyTriggers ?? 0) + (unleashFury ? 1 : 0),
            godspeedHits:
              (res.nextState.stats.godspeedHits ?? 0) + (isGodspeed ? 1 : 0),
          },
        };
        const achRes = checkAndUnlockAchievements(preAchState);
        const finalState = achRes.nextState;
        if (achRes.newlyUnlocked.length > 0) {
          onAchievementsUnlocked(achRes.newlyUnlocked);
        }

        const nextSessionHits = sessionHits + 1;
        const nextSessionBestCombo = Math.max(sessionBestCombo, nextCombo);
        const nextSessionRtSum = hadMiss ? sessionRtSum : sessionRtSum + rtMs;
        const nextSessionPerfects =
          !hadMiss && res.rating === 'perfect'
            ? sessionPerfects + 1
            : sessionPerfects;

        onStateChange(finalState);
        setCombo(nextCombo);
        setFuseRemainMs(fuseMaxMs);
        setSessionBestCombo(nextSessionBestCombo);
        setSessionHits(nextSessionHits);
        if (!hadMiss) {
          setSessionRtSum(nextSessionRtSum);
          if (res.rating === 'perfect') setSessionPerfects(nextSessionPerfects);
        }

        const altarRect = cardBoxRef.current?.getBoundingClientRect() ?? null;
        let bonusKoScore = 0;
        let bossTriggerBanner = false;
        let bossKoBanner = false;
        let shouldEnterBossQueue = false;
        let trialFinishedVictory = false;
        let trialFinishedDefeat = false;

        let puppetDefeated = false;
        let shieldRepaired = false;

        if (isBoundedRun) {
          if (phase === 'wave') {
            const nextWaveDone = Math.min(
              runConfig.waveTargetCount,
              waveDone + progressStep
            );
            setWaveDone(nextWaveDone);
            if (nextWaveDone >= runConfig.waveTargetCount) {
              setPhase('boss');
              setBossDone(0);
              setBossShields(3);
              setBossCleanStreak(0);
              bossTriggerBanner = true;
              shouldEnterBossQueue = true;
              window.setTimeout(() => soundEngine.playBossWarning(), 60);
              particleRef.current?.screenCornerFlares('#FF4D2E');
              particleRef.current?.vignettePulse('#FF4D2E', 0.48);
              showTopRibbon(
                `明星关主 · ${bossMeta.name}`,
                `${bossMeta.tag} · 答对 ${runConfig.bossTargetCount} 题即通关`,
                'border-rose-400 bg-white/96 text-rose-600 shadow-[0_4px_0_#F43F5E]',
                'boss-warn',
                2500
              );
              const bossShoutMap = {
                blind_mirror: '咕咕！收起提示卡，考考你的记忆力！',
                phantom_variants: '变身魔术开演！认得出我的变体吗？',
                nemesis_confusion: '嘻嘻，你最爱按错的字根我全带来啦！',
              };
              window.setTimeout(() => {
                setCombatEvent({
                  id: combatSeqRef.current++,
                  kind: 'boss_enter',
                  enemyShout: bossShoutMap[runConfig.bossArchetype],
                });
              }, 340);
            } else if (Math.floor(nextWaveDone / 4) > Math.floor(waveDone / 4)) {
              puppetDefeated = true;
            }
          } else if (bossShields === 0) {
            // Player just finished correcting the final missed boss radical!
            trialFinishedDefeat = true;
            showTopRibbon(
              '纠错完成 · 正在整理冒险战报…',
              '记住刚才的手感，下次一定稳稳拿下！',
              'border-amber-300 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
              'milestone',
              1800
            );
          } else {
            // Clutch Shield Repair: 3 clean hits in Boss Phase restores +1 cracked shield!
            if (!hadMiss) {
              const nextClean = bossCleanStreak + 1;
              if (bossShields < 3 && nextClean >= 3) {
                setBossShields((s) => Math.min(3, s + 1));
                setBossCleanStreak(0);
                shieldRepaired = true;
                window.setTimeout(() => soundEngine.playShieldRepair(), 90);
              } else {
                setBossCleanStreak(nextClean);
              }
            }

            const nextBossDone = Math.min(
              runConfig.bossTargetCount,
              bossDone + progressStep
            );
            setBossDone(nextBossDone);
            if (nextBossDone >= runConfig.bossTargetCount) {
              bonusKoScore = bossShields === 3 ? 800 : 500;
              bossKoBanner = true;
              trialFinishedVictory = true;
              window.setTimeout(() => soundEngine.playBossKo(), 40);
              setSweepSeq((s) => s + 1);
              if (altarRect) {
                particleRef.current?.bossKoExplosion(altarRect);
              }
              showTopRibbon(
                `通关成功！${runConfig.bossName ?? bossMeta.name} 佩服啦`,
                bossShields === 3
                  ? '满心完美通关 · 正在整理冒险战报…'
                  : '冒险通关 · 正在整理冒险战报…',
                'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
                'boss-ko',
                2200
              );
            }
          }
        } else {
          // Endless mode classic Stage HP & Boss HP loop
          const remainingHp = hp - stageDamage;
          if (trailTimerRef.current !== null) {
            window.clearTimeout(trailTimerRef.current);
            trailTimerRef.current = null;
          }
          if (remainingHp > 0) {
            setHp(remainingHp);
            trailTimerRef.current = window.setTimeout(() => {
              setTrailHp(remainingHp);
            }, 180);
          } else if (phase === 'wave') {
            const bossHp = getBossMaxHp(stage);
            setPhase('boss');
            setHp(bossHp);
            setTrailHp(bossHp);
            bossTriggerBanner = true;
            const stLabel = String(stage).padStart(2, '0');
            window.setTimeout(() => soundEngine.playBossWarning(), 60);
            particleRef.current?.screenCornerFlares('#FF4D2E');
            particleRef.current?.vignettePulse('#FF4D2E', 0.45);
            showTopRibbon(
              `第 ${stLabel} 关关主登场！`,
              nextFever === 3 ? '彩虹无敌星 2 倍推进中' : '连击赢得金星！',
              'border-rose-400 bg-white/96 text-rose-600 shadow-[0_4px_0_#F43F5E]',
              'boss-warn',
              2200
            );
          } else {
            bonusKoScore = 500 * stage;
            const clearedStageLabel = String(stage).padStart(2, '0');
            const nextStage = stage + 1;
            const nextWaveHp = getWaveMaxHp(nextStage);
            setStage(nextStage);
            setPhase('wave');
            setHp(nextWaveHp);
            setTrailHp(nextWaveHp);
            setBossClearCount((c) => c + 1);
            bossKoBanner = true;

            window.setTimeout(() => soundEngine.playBossKo(), 40);
            setSweepSeq((s) => s + 1);
            if (altarRect) {
              particleRef.current?.bossKoExplosion(altarRect);
            }
            const ra = wingAnchorsRef.current.right;
            if (ra) {
              particleRef.current?.scorePop(
                ra.x,
                ra.y + 38,
                `+${bonusKoScore} 破阵`,
                '#00F5D4'
              );
            }
            showTopRibbon(
              `第 ${clearedStageLabel} 关完美通关！`,
              `通关奖励 +${bonusKoScore} · 第 ${String(nextStage).padStart(2, '0')} 关开启`,
              'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
              'boss-ko',
              2400
            );
          }
        }

        const nextSessionScore = sessionScore + strikePoints + bonusKoScore;
        setSessionScore(nextSessionScore);

        if (unleashFury) {
          soundEngine.playTigerFury();
          if (!bossTriggerBanner && !bossKoBanner) {
            showTopRibbon(
              '大招 · 彩虹星光冲击!',
              '双倍推进 + 星光满场绽放',
              'border-amber-400 bg-amber-50/98 text-amber-800 shadow-[0_4px_0_#F59E0B]',
              'milestone',
              1900
            );
          }
        }

        const heroShout = unleashFury
          ? '彩虹星光·发射！'
          : shieldRepaired
            ? '红心恢复 +1！'
            : nextCombo === 10
              ? '好耶！起飞啦！'
              : nextCombo === 25
                ? '超级顺手！'
                : nextCombo === 50
                  ? '无敌星光时刻！'
                  : undefined;

        setCombatEvent({
          id: combatSeqRef.current++,
          kind: bossKoBanner
            ? 'boss_ko'
            : unleashFury
              ? 'fury'
              : puppetDefeated
                ? 'puppet_ko'
                : isGodspeed
                  ? 'godspeed'
                  : isCritical || res.rating === 'perfect'
                    ? 'crit'
                    : 'strike',
          damage: stageDamage,
          label: bossKoBanner
            ? '通关!'
            : unleashFury
              ? '彩虹冲击!'
              : puppetDefeated
                ? '木偶击飞!'
                : isGodspeed
                  ? '闪电!'
                  : isCritical
                    ? '漂亮!'
                    : undefined,
          heroShout,
        });

        const deltaStr =
          !hadMiss && prevAvgRt > 0 && rtMs < prevAvgRt
            ? `${Math.round(rtMs)}ms (-${Math.round(prevAvgRt - rtMs)}ms)`
            : `${Math.round(rtMs)}ms`;

        setLastCallout({
          id: Date.now(),
          title: `✓ ${calloutTitle}`,
          detail: deltaStr,
          cls:
            fxColor === '#00F5D4'
              ? 'text-white border-emerald-600 bg-emerald-500 shadow-[0_3px_0_#047857]'
              : fxColor === '#FFB020'
                ? 'text-amber-950 border-amber-600 bg-[#FFD43B] shadow-[0_3px_0_#B45309]'
                : 'text-white border-sky-600 bg-sky-500 shadow-[0_3px_0_#0369A1]',
        });

        setBorderSurgeColor(fxColor);
        window.setTimeout(() => setBorderSurgeColor(null), 320);
        triggerWingPulse(fxColor);

        if (isCritical || bossKoBanner) {
          setChromaticRimActive(false);
          requestAnimationFrame(() => {
            setChromaticRimActive(true);
            window.setTimeout(() => setChromaticRimActive(false), 230);
          });
        }

        const isMilestone = !hadMiss && Boolean(MILESTONE_TITLES[nextCombo]);
        if (!bossKoBanner) {
          if (isMilestone) {
            setSweepSeq((s) => s + 1);
            soundEngine.playKeyWave();
            if (!bossTriggerBanner) {
              const mInfo = MILESTONE_TITLES[nextCombo];
              showTopRibbon(
                mInfo.title,
                mInfo.sub,
                mInfo.cls,
                'milestone',
                1900
              );
            }
          } else {
            setWaveOrigin({
              key: letter,
              seq: waveSeqRef.current++,
              color: fxColor === '#00F5D4' ? 'cyan' : 'amber',
            });
          }
        }

        if (!hadMiss && nextFever > feverTier && nextFever > 0) {
          window.setTimeout(
            () => soundEngine.playOverdriveEnter(nextFever as 1 | 2 | 3),
            65
          );
          particleRef.current?.screenCornerFlares(
            nextFever === 3 ? '#00F5D4' : nextFever === 2 ? '#FF4D2E' : '#FFB020'
          );
        } else if (
          !hadMiss &&
          (nextCombo === 10 ||
            nextCombo === 25 ||
            nextCombo === 50 ||
            nextCombo === 100)
        ) {
          window.setTimeout(() => soundEngine.playComboMilestone(), 90);
        }

        // Personal Best Speed Record Detector
        const beatPersonalBest =
          !hadMiss && prevAvgRt > 0 && prevSeen >= 2 && rtMs <= prevAvgRt - 150;
        if (beatPersonalBest) {
          const improvedMs = Math.round(prevAvgRt - rtMs);
          runPbCountRef.current += 1;
          if (
            !runFastestPbRef.current ||
            improvedMs > runFastestPbRef.current.improvedMs
          ) {
            runFastestPbRef.current = {
              id: card.id,
              rtMs: Math.round(rtMs),
              improvedMs,
            };
          }
          window.setTimeout(() => soundEngine.playRecordBreak(), 80);
          particleRef.current?.screenCornerFlares('#FFB020');
        }

        if (res.leveledUp) {
          if (!runLeveledUpRef.current.some((u) => u.id === card.id)) {
            runLeveledUpRef.current.push({
              id: card.id,
              from: res.previousTier,
              to: res.nextTier,
            });
          }
          setTierToast({ radical: card.group, tier: res.nextTier });
          window.setTimeout(() => soundEngine.playTierUp(), 125);
          window.setTimeout(() => setTierToast(null), 2800);
        }

        if (res.newlyUnlocked && !isBoundedRun) {
          setUnlockToast(res.newlyUnlocked);
          window.setTimeout(() => soundEngine.playUnlock(), 165);
          window.setTimeout(() => setUnlockToast(null), 3200);
        }

        fireKeyToBottomRim(letter, fxColor);

        if (altarRect) {
          if (!bossKoBanner) {
            particleRef.current?.perimeterImpact(
              altarRect,
              fxColor,
              impactIntensity
            );
            particleRef.current?.vignettePulse(
              fxColor,
              isGodspeed ? 0.54 : res.rating === 'perfect' ? 0.48 : 0.28
            );
          }
          if (isCritical && !bossKoBanner) {
            particleRef.current?.horizontalRailBurst(
              (altarRect.top + altarRect.bottom) / 2,
              altarRect,
              fxColor
            );
          }
          if (isGodspeed) {
            particleRef.current?.screenCornerFlares('#00F5D4');
          }

          if (leftWingRef.current) {
            const lr = leftWingRef.current.getBoundingClientRect();
            particleRef.current?.soulOrbs(
              altarRect.left + 36,
              altarRect.bottom - 18,
              lr.left + lr.width * 0.5,
              lr.top + 115,
              fxColor,
              orbCount
            );
          }
        }

        const ra = wingAnchorsRef.current.right;
        if (ra) {
          particleRef.current?.scorePop(
            ra.x,
            ra.y,
            `+${strikePoints}`,
            '#FFB020'
          );
        }

        if (currentState.settings.screenShake) {
          setCameraSlam(
            bossKoBanner || isCritical || res.rating === 'perfect'
              ? 'heavy'
              : 'light'
          );
          window.setTimeout(() => setCameraSlam('none'), 195);
        }

        if (trialFinishedVictory || trialFinishedDefeat) {
          window.setTimeout(() => {
            completingRef.current = false;
            finalizeRun(finalState, {
              victory: trialFinishedVictory,
              bossDefeated: trialFinishedVictory,
              flawlessBoss: trialFinishedVictory && bossShields === 3,
              finalHits: nextSessionHits,
              finalMisses: sessionMisses,
              finalPerfects: nextSessionPerfects,
              finalRtSum: nextSessionRtSum,
              finalBestCombo: nextSessionBestCombo,
              finalScore: nextSessionScore,
            });
          }, trialFinishedVictory ? 580 : 420);
          return;
        }

        if (advanceTimerRef.current !== null) {
          window.clearTimeout(advanceTimerRef.current);
        }
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          completingRef.current = false;
          if (shouldEnterBossQueue) {
            setQueue(buildBossQueue(finalState, runConfig));
            setTyped('');
            setHadMiss(false);
            setMissDiff(null);
            setUsedHint(false);
            setManualHint(false);
            setErrorKey(null);
            cardStartRef.current = performance.now();
            setElapsedMs(0);
          } else {
            advanceQueue(finalState, card.id, isBoundedRun && phase === 'boss');
          }
        }, 145);
      } else {
        // Miss -> Heavy Iron Guard-Clang + Real-time Confusion Diff + Boss Shield check
        soundEngine.playMiss();
        setCombatEvent({
          id: combatSeqRef.current++,
          kind: 'miss',
        });
        if (combo >= 5) {
          window.setTimeout(() => soundEngine.playComboBreak(), 55);
        }

        const diffInfo = findConfusionHint(
          card.group,
          typed,
          letter,
          isBigOnly
        );

        setWaveOrigin({
          key: letter,
          seq: waveSeqRef.current++,
          color: 'rose',
        });

        if (cardBoxRef.current) {
          particleRef.current?.perimeterGuardBreak(
            cardBoxRef.current.getBoundingClientRect()
          );
        }
        particleRef.current?.vignettePulse('#F43F5E', 0.5);
        particleRef.current?.screenCornerFlares('#F43F5E');
        triggerWingPulse('#F43F5E');

        setLastCallout({
          id: Date.now(),
          title: combo >= 5 ? '✕ 连击中断' : '✕ 误按提醒',
          detail: `${letter.toUpperCase()} → 应按 ${expectedChar.toUpperCase()}`,
          cls: 'text-white border-rose-600 bg-[#E62E3D] shadow-[0_3px_0_#991B1B]',
        });

        const nextSessionMisses = sessionMisses + 1;
        setHadMiss(true);
        setMissDiff(diffInfo);
        setCombo(0);
        setBossCleanStreak(0);
        setFuryPct((f) => Math.max(0, f - 15));
        setFuseRemainMs(fuseMaxMs);
        setSessionMisses(nextSessionMisses);
        setErrorKey(letter);

        if (guardTimerRef.current !== null) {
          window.clearTimeout(guardTimerRef.current);
        }
        setGuardSlamActive(false);
        requestAnimationFrame(() => {
          setGuardSlamActive(true);
          guardTimerRef.current = window.setTimeout(
            () => setGuardSlamActive(false),
            290
          );
        });

        window.setTimeout(
          () => setErrorKey((cur) => (cur === letter ? null : cur)),
          340
        );

        // Record confusion for both persistence and RunDebrief Top Nemesis
        const mistaken = targetIdx === 0 ? letter : typed + letter;
        const prevMissEntry = runMissMapRef.current[card.id];
        runMissMapRef.current[card.id] = {
          count: (prevMissEntry?.count ?? 0) + 1,
          lastWrongCode: mistaken,
        };

        let nextPersisted = currentState;
        if (!hadMiss) {
          const prevP = currentState.progress[card.id];
          nextPersisted = {
            ...currentState,
            progress: {
              ...currentState.progress,
              [card.id]: {
                ...prevP,
                confusedWith: {
                  ...prevP.confusedWith,
                  [mistaken]: (prevP.confusedWith[mistaken] ?? 0) + 1,
                },
              },
            },
          };
          onStateChange(nextPersisted);
        }

        // Boss Guard Shield damage in Bounded Trial mode!
        // When the last heart breaks (nextShields === 0), keep the card on screen so the player
        // can see the hint and type the correct code to build muscle memory before debrief!
        if (isBoundedRun && phase === 'boss' && !hadMiss) {
          const nextShields = Math.max(0, bossShields - 1);
          setBossShields(nextShields);
          if (nextShields === 0) {
            showTopRibbon(
              '红心归零 · 请先纠正这最后一个字根',
              '按出正确编码加深记忆，纠错后自动进入结算战报！',
              'border-rose-400 bg-white/96 text-rose-600 shadow-[0_4px_0_#F43F5E]',
              'boss-warn',
              2800
            );
          }
        }
      }
    },
    [
      advanceQueue,
      bossCleanStreak,
      bossDone,
      bossMeta.name,
      bossMeta.tag,
      bossShields,
      card.group,
      card.id,
      combo,
      echoAutoHint,
      expectedCode,
      feverTier,
      finalizeRun,
      fireKeyToBottomRim,
      furyPct,
      fuseMaxMs,
      hadMiss,
      hp,
      isActivePlay,
      isBigOnly,
      isBoundedRun,
      onStateChange,
      particleRef,
      phase,
      runConfig,
      sessionBestCombo,
      sessionHits,
      sessionMisses,
      sessionPerfects,
      sessionRtSum,
      sessionScore,
      showTopRibbon,
      stage,
      triggerWingPulse,
      typed,
      usedHint,
      waveDone,
    ]
  );

  // Global physical keyboard listener using e.code (works even with Chinese IME active)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen || debrief) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (!isActivePlay) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (!started) handleStart();
          else handleTogglePause();
        }
        return;
      }

      if (e.code === 'Backspace' || e.code === 'Escape') {
        if (typed.length > 0) {
          e.preventDefault();
          setTyped('');
          setMissDiff(null);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (isBossBlindSealed) return;
        if (!usedHint) soundEngine.playHint();
        setUsedHint(true);
        setManualHint(true);
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        if (isBossBlindSealed) return;
        setManualHint((v) => !v);
        return;
      }

      if (e.code.startsWith('Key') && e.code.length === 4) {
        e.preventDefault();
        handleLetterInput(e.code.slice(3).toLowerCase());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    debrief,
    handleLetterInput,
    handleStart,
    handleTogglePause,
    isActivePlay,
    isBossBlindSealed,
    modalOpen,
    started,
    typed.length,
    usedHint,
  ]);

  const accurateHits = Math.max(0, sessionHits - sessionMisses);
  const avgSessionRt =
    accurateHits > 0 ? Math.round(sessionRtSum / accurateHits) : 0;
  const accuracy =
    sessionHits + sessionMisses > 0
      ? Math.round((sessionHits / (sessionHits + sessionMisses)) * 100)
      : 100;
  const perfectRate =
    sessionHits > 0 ? Math.round((sessionPerfects / sessionHits) * 100) : 0;
  const sessionRank = computeSessionRank(
    sessionHits,
    accuracy,
    avgSessionRt,
    sessionBestCombo
  );

  const reasonMeta = REASON_META[card.reason];
  const ReasonIcon = reasonMeta.Icon;

  const pacePct = Math.min(100, (elapsedMs / 2500) * 100);
  const paceColor =
    elapsedMs <= (isBigOnly ? 680 : 900)
      ? 'bg-cyan-400 shadow-[0_0_12px_#00F5D4]'
      : elapsedMs <= 2500
        ? 'bg-amber-400 shadow-[0_0_10px_#FFB020]'
        : 'bg-slate-600';

  const highlightBig =
    isActivePlay && showHint && typed.length === 0 ? card.group.bigCode : null;
  const highlightSmall =
    isActivePlay && showHint && !isBigOnly && typed.length === 1
      ? card.group.smallCode
      : null;
  const showBothHint =
    isActivePlay && showHint && !isBigOnly && typed.length === 0;

  const filledPips = TIER_PIPS[currentProgress.tier];

  const overdriveLabel =
    feverTier === 3
      ? '超频狂热'
      : feverTier === 2
        ? '烈焰'
        : feverTier === 1
          ? '起势'
          : '蓄势';

  const maxHp = phase === 'boss' ? getBossMaxHp(stage) : getWaveMaxHp(stage);
  const hpPct = isBoundedRun
    ? phase === 'boss'
      ? Math.max(
          0,
          Math.min(
            100,
            ((runConfig.bossTargetCount - bossDone) /
              Math.max(1, runConfig.bossTargetCount)) *
              100
          )
        )
      : Math.max(
          0,
          Math.min(
            100,
            (waveDone / Math.max(1, runConfig.waveTargetCount)) * 100
          )
        )
    : Math.max(0, Math.min(100, (hp / maxHp) * 100));

  const trailHpPct = isBoundedRun
    ? hpPct
    : Math.max(hpPct, Math.min(100, (trailHp / maxHp) * 100));

  const fusePct =
    combo > 0 && cardFuseLimit !== null
      ? Math.max(0, Math.min(100, (fuseRemainMs / Math.max(1, fuseMaxMs)) * 100))
      : combo > 0
        ? 100
        : 0;

  const arenaGlow = guardSlamActive
    ? 'border-[#E62E3D] !bg-rose-50/95 ring-4 ring-rose-400/70 shadow-[0_6px_0_#E11D48,0_16px_32px_rgba(225,29,72,0.28)]'
    : borderSurgeColor
      ? borderSurgeColor === '#00F5D4'
        ? 'border-emerald-500 !bg-emerald-50/75 ring-4 ring-emerald-400/65 shadow-[0_6px_0_#10B981,0_16px_32px_rgba(16,185,129,0.28)]'
        : 'border-amber-500 !bg-amber-50/80 ring-4 ring-amber-400/65 shadow-[0_6px_0_#F59E0B,0_16px_32px_rgba(245,158,11,0.28)]'
      : phase === 'boss'
        ? 'border-rose-400 shadow-[0_6px_0_#FDA4AF,0_14px_28px_rgba(244,63,94,0.16)]'
        : feverTier === 3
          ? 'border-sky-400 shadow-[0_6px_0_#7DD3FC,0_14px_28px_rgba(14,165,233,0.18)]'
          : feverTier === 2
            ? 'border-orange-400 shadow-[0_6px_0_#FDBA74,0_12px_24px_rgba(249,115,22,0.14)]'
            : feverTier === 1
              ? 'border-amber-300 shadow-[0_6px_0_#FDE68A,0_10px_22px_rgba(245,158,11,0.12)]'
              : 'border-[#EFE2C8] shadow-[0_6px_0_#E5D4B3,0_12px_24px_rgba(146,108,56,0.1)]';

  const wingBorderCls =
    wingPulseColor === '#00F5D4'
      ? 'border-emerald-500 ring-2 ring-emerald-300/60 shadow-[0_5px_0_#34D399]'
      : wingPulseColor === '#FFB020'
        ? 'border-amber-500 ring-2 ring-amber-300/60 shadow-[0_5px_0_#FBBF24]'
        : wingPulseColor === '#F43F5E'
          ? 'border-rose-500 ring-2 ring-rose-300/70 shadow-[0_5px_0_#FB7185]'
          : phase === 'boss'
            ? 'border-rose-200 shadow-[0_5px_0_#FECDD3]'
            : 'border-[#EFE2C8] shadow-[0_5px_0_#E8D7BA]';

  if (debrief) {
    return (
      <div className="flex-1 flex items-center justify-center py-4">
        <RunDebriefModal
          summary={debrief}
          state={state}
          onReplay={() => {
            soundEngine.playUiTick();
            resetRunState(true);
          }}
          onNextChapter={onNextChapter}
          onRecommendedNext={() => {
            soundEngine.playUiTick();
            onRecommendedNext();
          }}
          recommendedLabel={recommendedLabel}
          onOpenForge={() => {
            soundEngine.playUiTick();
            onOpenForge();
          }}
          onRevengeNemesis={(ids) => {
            soundEngine.playUiTick();
            onLaunchRun(buildRevengeDrillRun(ids));
          }}
          onReturnHome={() => {
            soundEngine.playUiTick();
            onReturnHome();
          }}
        />
      </div>
    );
  }

  return (
    <>
      {/* Right-Corner Floating Non-Blocking Toasts */}
      <div className="fixed top-20 right-5 z-50 flex flex-col gap-2.5 pointer-events-none">
        {tierToast && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border-2 border-emerald-300 bg-white/96 px-4 py-3 shadow-[0_5px_0_#6EE7B7] anim-tier-pop"
          >
            <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
            <div className="flex items-center gap-2 text-sm text-slate-800">
              <RadicalGlyph text={tierToast.radical.main} className="text-xl" />
              <span className="text-xs text-emerald-700 font-extrabold">
                升级至 {TIER_LABELS[tierToast.tier]}
              </span>
            </div>
          </div>
        )}

        {unlockToast && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border-2 border-sky-300 bg-white/96 px-4 py-3 shadow-[0_5px_0_#7DD3FC] anim-tier-pop"
          >
            <Sparkles className="w-5 h-5 text-sky-500 shrink-0" />
            <div>
              <div className="text-xs font-extrabold text-sky-600">
                新字根加入冒险池！
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-sm text-slate-800">
                <RadicalGlyph text={unlockToast.main} className="text-xl" />
                <span className="mono-font rounded-lg bg-amber-100 px-1.5 py-0.5 text-amber-800 uppercase font-black">
                  {unlockToast.code}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  高频 #{unlockToast.rank}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Non-Blocking Announcer Broadcast Banner (ZERO empty gap above stage!) */}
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

      {/* Main Cleanly Aligned Arcade Cockpit Wrapper */}
      <div className="flex-1 flex flex-col justify-start gap-2.5 xl:gap-3">
        <div
          ref={stageRef}
          className={`flex flex-col gap-2.5 xl:gap-3 ${
            cameraSlam === 'heavy'
              ? 'anim-camera-slam-heavy'
              : cameraSlam === 'light'
                ? 'anim-camera-slam-light'
                : ''
          }`}
        >
          {/* Live 2D Animated Cyber-Wuxia Battle Stage */}
          <BattleStage
            title={runConfig.title}
            isBoundedRun={isBoundedRun}
            phase={phase}
            bossArchetype={runConfig.bossArchetype}
            bossName={runConfig.bossName}
            bossSpriteId={runConfig.bossSpriteId}
            stage={stage}
            waveDone={waveDone}
            waveTarget={runConfig.waveTargetCount}
            bossDone={bossDone}
            bossTarget={runConfig.bossTargetCount}
            bossShields={bossShields}
            bossClearCount={bossClearCount}
            hp={hp}
            hpPct={hpPct}
            trailHpPct={trailHpPct}
            feverTier={feverTier}
            furyPct={furyPct}
            isCharging={isActivePlay && typed.length === 1 && !isBigOnly}
            combatEvent={combatEvent}
            started={started}
            paused={paused}
            sessionHits={sessionHits}
            weaponIndex={heroPower.weapon.index}
            onReturnHome={() => {
              soundEngine.playUiTick();
              onReturnHome();
            }}
            onTogglePause={handleTogglePause}
            onEndEndlessRun={() =>
              finalizeRun(stateRef.current, {
                victory: bossClearCount > 0,
                bossDefeated: bossClearCount > 0,
                flawlessBoss: false,
                finalHits: sessionHits,
                finalMisses: sessionMisses,
                finalPerfects: sessionPerfects,
                finalRtSum: sessionRtSum,
                finalBestCombo: sessionBestCombo,
                finalScore: sessionScore,
              })
            }
          />

          {/* 3-Column Symmetric Minimalist Cockpit */}
          <div className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)_224px] xl:grid-cols-[252px_minmax(0,1fr)_252px] 2xl:grid-cols-[276px_minmax(0,1fr)_276px] gap-4 xl:gap-6 max-w-[1440px] w-full mx-auto items-stretch">
            {/* Left Wing: Clean Combo, Fuse & Strike Feedback */}
            <aside
              ref={leftWingRef}
              className={`hidden lg:flex flex-col justify-between rounded-3xl border-2 bg-white p-5 transition-all duration-100 ${wingBorderCls}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black tracking-widest text-slate-400">
                    当前连击
                  </span>
                  {overdriveMultiplier > 1 && (
                    <span
                      className={`mono-font rounded-xl border-2 px-2 py-0.5 text-[11px] font-black ${
                        feverTier === 3
                          ? 'border-sky-300 bg-sky-50 text-sky-700'
                          : feverTier === 2
                            ? 'border-orange-300 bg-orange-50 text-orange-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {overdriveLabel} ×{overdriveMultiplier}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-2">
                  <span
                    key={combo}
                    style={{ transform: 'skewX(-6deg)' }}
                    className={`mono-font text-5xl xl:text-6xl font-black leading-none tracking-tight ${
                      feverTier === 3
                        ? 'text-sky-500'
                        : feverTier === 2
                          ? 'text-[#FF5A5F]'
                          : feverTier === 1
                            ? 'text-amber-500'
                            : 'text-slate-800'
                    } ${combo > 0 ? 'anim-combo-pop' : ''}`}
                  >
                    {combo}
                  </span>
                  <span className="text-xs font-black text-amber-600 tracking-wider">
                    连击
                  </span>
                </div>

                {/* Slim Adaptive Fuse */}
                <div className="mt-3.5">
                  <div className="h-2 w-full rounded-full bg-amber-100 border border-amber-200/70 overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ease-linear ${
                        cardFuseLimit === null
                          ? 'bg-emerald-400'
                          : fusePct > 35
                            ? feverTier === 3
                              ? 'bg-sky-400'
                              : 'bg-amber-400'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${fusePct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-slate-400">
                    <span>节奏槽</span>
                    <span className="mono-font">
                      {combo === 0
                        ? '--'
                        : cardFuseLimit === null
                          ? '新手保护'
                          : `${(fuseRemainMs / 1000).toFixed(1)}s`}
                    </span>
                  </div>
                </div>

                <div className="mt-5 min-h-[72px] flex items-center">
                  {lastCallout ? (
                    <div
                      key={lastCallout.id}
                      className={`w-full rounded-2xl border-2 px-3.5 py-2.5 anim-callout-slam ${lastCallout.cls}`}
                    >
                      <div className="mono-font text-sm xl:text-base font-black tracking-wide truncate">
                        {lastCallout.title}
                      </div>
                      <div className="mono-font text-xs opacity-90 font-bold mt-0.5 truncate">
                        {lastCallout.detail}
                      </div>
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl border-2 border-[#F5EBDA] bg-[#FFF9EE] px-3.5 py-3 text-xs font-bold text-slate-400">
                      直接敲击键盘出招！
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t-2 border-[#F5EBDA] pt-3.5 flex items-baseline justify-between text-xs">
                <span className="font-bold text-slate-400">本局积分</span>
                <span className="mono-font text-lg font-black text-slate-800">
                  {sessionScore.toLocaleString()}
                </span>
              </div>
            </aside>

            {/* Center: Bright, Tactile Nintendo Card Stage */}
            <div
              ref={cardBoxRef}
              className={`relative h-[330px] xl:h-[352px] 2xl:h-[380px] rounded-3xl border-2 bg-white px-7 py-4 xl:px-9 xl:py-5 flex flex-col justify-between overflow-hidden transition-all duration-100 ${arenaGlow} ${
                guardSlamActive ? 'anim-guard-slam' : ''
              } ${chromaticRimActive ? 'anim-chromatic-rim' : ''}`}
            >
              {/* Playful Corner Brackets */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-3.5 transition-opacity duration-100 ${
                  typed.length === 1 && !isBigOnly ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span
                  className={`absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl-lg ${
                    typed.length === 1
                      ? 'border-amber-400'
                      : phase === 'boss'
                        ? 'border-rose-400'
                        : 'border-amber-200'
                  }`}
                />
                <span
                  className={`absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr-lg ${
                    typed.length === 1
                      ? 'border-amber-400'
                      : phase === 'boss'
                        ? 'border-rose-400'
                        : 'border-amber-200'
                  }`}
                />
                <span
                  className={`absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 rounded-bl-lg ${
                    typed.length === 1
                      ? 'border-amber-400'
                      : phase === 'boss'
                        ? 'border-rose-400'
                        : 'border-amber-200'
                  }`}
                />
                <span
                  className={`absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 rounded-br-lg ${
                    typed.length === 1
                      ? 'border-amber-400'
                      : phase === 'boss'
                        ? 'border-rose-400'
                        : 'border-amber-200'
                  }`}
                />
              </div>

              {!started ? (
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-5">
                  <div className="w-16 h-16 xl:w-18 xl:h-18 rounded-3xl bg-gradient-to-br from-[#FF5A5F] to-[#E62E3D] border-2 border-[#C81E2B] flex items-center justify-center font-black text-white text-4xl shadow-[0_5px_0_#B91C26]">
                    虎
                  </div>
                  <div>
                    <h2 className="text-2xl xl:text-3xl font-black text-slate-800 tracking-tight">
                      {runConfig.title}
                    </h2>
                    <p className="mt-2 text-sm font-medium text-slate-500 max-w-md mx-auto">
                      {runConfig.subtitle}
                    </p>
                  </div>

                  {isBoundedRun && (
                    <div className="rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-4 py-2.5 flex items-center gap-3 text-xs">
                      <span
                        className={`rounded-xl border px-2.5 py-0.5 font-extrabold ${bossMeta.badgeCls}`}
                      >
                        关主：{bossMeta.name}
                      </span>
                      <span className="font-bold text-slate-600">{bossMeta.desc}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleStart}
                    className="nintendo-btn-red inline-flex items-center gap-2.5 rounded-2xl px-8 py-3.5 text-base xl:text-lg font-black cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    出发闯关！（回车）
                  </button>
                </div>
              ) : paused ? (
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-6">
                  <div className="mono-font rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-1.5 text-sm font-black text-amber-800">
                    {runConfig.title} · 暂停中 · 评级 {sessionRank.grade}
                  </div>
                  <div className="grid grid-cols-4 gap-5 sm:gap-7 mono-font">
                    <div>
                      <div className="text-xs font-bold text-slate-400">总命中</div>
                      <div className="text-2xl xl:text-3xl font-black text-slate-800">
                        {sessionHits}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400">闪电率</div>
                      <div className="text-2xl xl:text-3xl font-black text-sky-600">
                        {perfectRate}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400">均速</div>
                      <div className="text-2xl xl:text-3xl font-black text-amber-600">
                        {avgSessionRt > 0 ? `${avgSessionRt}ms` : '--'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400">最高连击</div>
                      <div className="text-2xl xl:text-3xl font-black text-emerald-600">
                        {sessionBestCombo}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="nintendo-btn-sky inline-flex items-center gap-2 rounded-2xl px-7 py-3 text-base font-black cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      继续冒险（回车）
                    </button>
                    <button
                      type="button"
                      onClick={onReturnHome}
                      className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-700 hover:border-amber-300 cursor-pointer"
                    >
                      <Home className="w-4 h-4" />
                      返回广场
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Zone 1: Fixed h-8 symmetric top bar */}
                  <div className="relative z-10 h-9 flex items-center justify-between text-xs sm:text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-0.5 font-extrabold ${reasonMeta.cls}`}
                      >
                        <ReasonIcon className="w-3.5 h-3.5" />
                        {card.scaffoldingStage === 'anchor'
                          ? '初识锚定 · 记形'
                          : card.scaffoldingStage === 'echo'
                            ? '即时回声 · 盲测'
                            : currentMastery.isDecaying
                              ? '待复习字根'
                              : reasonMeta.label}
                      </span>
                      {card.isVariant && (
                        <span className="rounded-full border-2 border-violet-300 bg-violet-50 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-700">
                          变体字形
                        </span>
                      )}
                      {combo > 0 && (
                        <span className="lg:hidden mono-font rounded-full border-2 border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-black text-amber-800">
                          {combo} 连击
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center gap-1"
                        title={`掌握度：${TIER_LABELS[currentProgress.tier]}`}
                      >
                        {[1, 2, 3, 4, 5].map((pip) => (
                          <span
                            key={pip}
                            className={`w-2.5 h-2 rounded-full transition-colors ${
                              pip <= filledPips
                                ? currentProgress.tier === 'reflex'
                                  ? 'bg-violet-400'
                                  : 'bg-amber-400'
                                : 'bg-amber-100'
                            }`}
                          />
                        ))}
                        <span className="ml-1.5 text-xs font-bold text-slate-500">
                          {TIER_LABELS[currentMastery.tier]}
                          {currentProgress.seenCount > 0 && (
                            <span className="mono-font ml-1 text-slate-700 font-black">
                              {currentMastery.proficiency}%
                            </span>
                          )}
                        </span>
                        {((currentProgress.tier === 'consolidating' &&
                          currentProgress.streak >= 1 &&
                          currentProgress.stability >= 3.2) ||
                          (currentProgress.tier === 'mastered' &&
                            currentProgress.streak >= 2 &&
                            currentProgress.stability >= 6)) && (
                          <span className="ml-1 rounded-lg bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                            即将升级
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Zone 2: Centered spacious radical display */}
                  <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center pt-1 pb-5 xl:pb-6">
                    <div
                      key={`${card.id}-${card.displayChar}`}
                      className={`relative flex items-center justify-center anim-card-enter ${
                        typed.length === 1 && !isBigOnly
                          ? 'anim-charge-lift text-amber-600 drop-shadow-[0_4px_0_rgba(245,158,11,0.2)]'
                          : 'text-slate-800'
                      }`}
                    >
                      <div className="text-[clamp(4.8rem,6.2vw,7.2rem)] leading-none font-normal">
                        <RadicalGlyph text={card.displayChar} />
                      </div>
                      {card.group.label && (
                        <span className="absolute -right-10 bottom-2 rounded-xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-2 py-0.5 text-xs font-bold text-slate-600">
                          {card.group.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Zone 3: Uniform square variant chips */}
                  <div className="relative z-10 mt-2.5 xl:mt-3 h-13 xl:h-14 flex items-center justify-center flex-nowrap overflow-hidden">
                    {card.isVariant ? (
                      <div className="flex items-center gap-2.5 text-xs xl:text-sm font-bold text-slate-500">
                        <span>归并主根</span>
                        <span className="inline-flex items-center justify-center w-11 h-11 xl:w-12 xl:h-12 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] text-2xl text-slate-800 leading-none">
                          <RadicalGlyph text={card.group.main} />
                        </span>
                      </div>
                    ) : card.group.variants.length > 0 ? (
                      <div className="flex items-center justify-center flex-nowrap gap-2.5 max-w-full overflow-hidden">
                        {card.group.variants.map((v, i) => (
                          <span
                            key={`${v}-${i}`}
                            className={`inline-flex items-center justify-center rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] leading-none text-slate-700 shrink-0 ${
                              card.group.variants.length > 7
                                ? 'w-9 h-9 xl:w-10 xl:h-10 text-lg xl:text-xl'
                                : 'w-11 h-11 xl:w-12 xl:h-12 text-xl xl:text-2xl'
                            }`}
                          >
                            <RadicalGlyph text={v} />
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="rounded-full border border-[#EFE2C8] bg-[#FFF9EE] px-3.5 py-1 text-xs font-bold text-slate-400">
                        独立主根 · 无其他变体
                      </span>
                    )}
                  </div>

                  {/* Zone 4: Tactile keycaps + pace bar + Bold Confusion Diff feedback (ZERO overlays on radical!) */}
                  <div className="relative z-10 pt-3 flex flex-col items-center w-full">
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-[4.5rem] h-[4.5rem] xl:w-20 xl:h-20 rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-100 ${
                          typed[0]
                            ? 'border-amber-600 bg-[#FFD43B] text-amber-950 scale-105 shadow-[0_4px_0_#B45309]'
                            : hadMiss && typed.length === 0
                              ? 'border-rose-600 bg-[#FF5A5F] text-white scale-105 shadow-[0_4px_0_#9F1239]'
                              : 'border-[#D6C19E] bg-[#FFF9EE] text-slate-600 shadow-[0_3px_0_#C7AF87]'
                        }`}
                      >
                        <span className="mono-font text-2xl xl:text-3xl font-black uppercase leading-none">
                          {typed[0] ?? (showHint ? card.group.bigCode : '')}
                        </span>
                        {!typed[0] && (
                          <span className="text-[10px] font-bold opacity-80 mt-1">
                            {showHint ? '大码' : '•'}
                          </span>
                        )}
                      </div>

                      {!isBigOnly && (
                        <div
                          className={`w-[4.5rem] h-[4.5rem] xl:w-20 xl:h-20 rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-100 ${
                            typed[1]
                              ? 'border-emerald-600 bg-emerald-500 text-white scale-110 shadow-[0_4px_0_#047857]'
                              : typed.length === 1
                                ? 'border-sky-500 bg-sky-100 text-sky-800 shadow-[0_4px_0_#0284C7]'
                                : 'border-[#D6C19E] bg-[#FFF9EE] text-slate-500 shadow-[0_3px_0_#C7AF87]'
                          }`}
                        >
                          <span className="mono-font text-2xl xl:text-3xl font-black uppercase leading-none">
                            {typed[1] ?? (showHint ? card.group.smallCode : '')}
                          </span>
                          {!typed[1] && (
                            <span className="text-[10px] font-bold opacity-80 mt-1">
                              {showHint ? '小码' : '•'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 w-full max-w-md">
                      <div className="h-2.5 w-full rounded-full bg-amber-100 border border-amber-200/70 overflow-hidden">
                        <div
                          className={`h-full transition-[width] duration-100 ease-linear ${paceColor}`}
                          style={{ width: `${Math.max(4, 100 - pacePct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 h-9 w-full flex items-center justify-between text-xs sm:text-sm gap-2">
                      {missDiff ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#E62E3D] text-white px-3 py-1 font-black shadow-[0_2px_0_#991B1B] truncate">
                          ✕ {missDiff.headline}
                        </span>
                      ) : isBossBlindSealed ? (
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-600 truncate">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          猫头鹰馆长考验中 · 提示卡已收起，凭直觉盲打！
                        </span>
                      ) : showHint ? (
                        <span className="mono-font font-extrabold text-amber-700 truncate">
                          {echoAutoHint ? '回声渐显 · ' : ''}大码{' '}
                          {card.group.bigCode.toUpperCase()} 键
                          {!isBigOnly &&
                            (RADICAL_MNEMONICS[card.group.id]
                              ? ` · ${RADICAL_MNEMONICS[card.group.id]}`
                              : ` · 小码 ${card.group.smallCode.toUpperCase()} 音托`)}
                        </span>
                      ) : (
                        <span className="font-medium text-slate-500 truncate">
                          {card.scaffoldingStage === 'echo'
                            ? '尝试凭记忆盲敲（2.6秒后自动渐显提示）'
                            : '直接盲敲字母（兼容中文输入法）'}
                        </span>
                      )}

                      {!isBossBlindSealed ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!usedHint) soundEngine.playHint();
                            setUsedHint(true);
                            setManualHint((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 font-extrabold text-amber-600 hover:text-amber-800 cursor-pointer shrink-0 ml-2"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          {showHint ? '隐藏' : '提示(空格)'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-extrabold text-rose-500 shrink-0 ml-2">
                          <Shield className="w-3.5 h-3.5" />
                          盲打考验
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Right Wing: Clean Lookahead Queue & Essential Pace */}
            <aside
              ref={rightWingRef}
              className={`hidden lg:flex flex-col justify-between rounded-3xl border-2 bg-white p-5 transition-all duration-100 ${wingBorderCls}`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black tracking-wider text-slate-600">
                    预告队列
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">即将登场</span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {[queue[1], queue[2]].map((upcoming, idx) => (
                    <div
                      key={`${upcoming.id}-${idx}`}
                      className={`h-[64px] rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-4 flex items-center justify-between transition-opacity ${
                        !isActivePlay
                          ? 'opacity-40'
                          : idx === 0
                            ? 'opacity-100'
                            : 'opacity-60'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold text-slate-400">
                        {idx === 0 ? '下一题' : '随后'}
                      </span>
                      <div className="text-3xl text-slate-800 leading-none">
                        <RadicalGlyph text={upcoming.displayChar} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t-2 border-[#F5EBDA] pt-3.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-400">均速</div>
                  <div className="mono-font text-base font-black text-slate-800 mt-0.5">
                    {avgSessionRt > 0 ? `${avgSessionRt}ms` : '--'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-400">准确率</div>
                  <div className="mono-font text-base font-black text-sky-600 mt-0.5">
                    {accuracy}%
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* Virtual Keyboard (clean combat mode: only active hint/pressed/error keys light up!) */}
          {state.settings.alwaysShowKeyboard && (
            <VirtualKeyboard
              activePressedKey={pressedKey}
              highlightBigKey={
                showBothHint || highlightBig ? card.group.bigCode : null
              }
              highlightSmallKey={
                showBothHint || highlightSmall ? card.group.smallCode : null
              }
              errorKey={errorKey}
              waveOrigin={waveOrigin}
              sweepSeq={sweepSeq}
              onKeyClick={handleLetterInput}
            />
          )}
        </div>
      </div>
    </>
  );
};
