import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Flame,
  Hammer,
  Heart,
  Home,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  BOSS_ARCHETYPE_META,
  DOJO_RANKS,
  getDojoRankInfo,
  getHeroPowerInfo,
} from '../engine/progression';
import { RADICAL_BY_ID } from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import type { MasteryTier, PersistedState, RunSummary } from '../engine/types';
import { getBossSpritePath, getHeroSpritePath } from './BattleStage';
import { RadicalGlyph } from './RadicalGlyph';

interface RunDebriefModalProps {
  summary: RunSummary;
  state: PersistedState;
  onReplay: () => void;
  onNextChapter?: () => void;
  onRecommendedNext: () => void;
  recommendedLabel: string;
  onOpenForge: () => void;
  onRevengeNemesis?: (ids: string[]) => void;
  onReturnHome: () => void;
}

type DebriefMood = 'legendary' | 'victory' | 'close_defeat' | 'gentle_encourage';

const TIER_LABELS: Record<MasteryTier, string> = {
  locked: '未解锁',
  new: '初识',
  learning: '巩固中',
  consolidating: '已熟悉',
  mastered: '熟练',
  reflex: '秒杀反射',
};

const MOOD_META: Record<
  DebriefMood,
  {
    badgeText: string;
    badgeCls: string;
    cardGlowCls: string;
    backdropCls: string;
    quote: string;
    quoteBubbleCls: string;
    cheers: string[];
    cheerCls: string;
    stampText: string;
    stampCls: string;
    gradeCls: string;
    heroAnimCls: string;
  }
> = {
  legendary: {
    badgeText: '大获全胜 · 全场欢呼！',
    badgeCls: 'border-amber-300 bg-amber-50 text-amber-700',
    cardGlowCls:
      'ring-4 ring-amber-300/60 shadow-[0_8px_0_#E8C67D,0_22px_50px_rgba(245,158,11,0.22)]',
    backdropCls:
      'bg-[radial-gradient(circle_at_50%_20%,rgba(255,220,90,0.42),rgba(255,249,238,0.82)_55%,rgba(255,241,208,0.92)_100%)]',
    quote: '哇——！行云流水，关主完全跟不上你的指尖啦！',
    quoteBubbleCls: 'border-amber-300 bg-amber-50/95 text-amber-900',
    cheers: ['太棒啦！', '神速通关', '全场欢呼'],
    cheerCls: 'border-amber-300 bg-white/95 text-amber-700 shadow-sm',
    stampText: '完胜！',
    stampCls: 'text-[#E62E3D]',
    gradeCls:
      'border-amber-400 bg-gradient-to-br from-amber-100 via-yellow-50 to-orange-100 text-amber-700 shadow-[0_5px_0_#F59E0B,0_0_24px_rgba(245,158,11,0.35)]',
    heroAnimCls: 'anim-debrief-hero-cheer',
  },
  victory: {
    badgeText: '冒险通关 · 关主服气啦！',
    badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    cardGlowCls:
      'ring-4 ring-emerald-200/60 shadow-[0_8px_0_#D8C8A8,0_20px_44px_rgba(16,185,129,0.16)]',
    backdropCls:
      'bg-[radial-gradient(circle_at_50%_20%,rgba(125,211,252,0.32),rgba(255,249,238,0.85)_58%,rgba(236,253,245,0.9)_100%)]',
    quote: '太好啦！稳稳拿下这一关，手感越来越顺了！',
    quoteBubbleCls: 'border-emerald-300 bg-emerald-50/95 text-emerald-900',
    cheers: ['干得漂亮！', '稳稳拿下', '继续冲！'],
    cheerCls: 'border-emerald-300 bg-white/95 text-emerald-700 shadow-sm',
    stampText: '通关！',
    stampCls: 'text-[#E62E3D]',
    gradeCls:
      'border-amber-400 bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 shadow-[0_4px_0_#F59E0B]',
    heroAnimCls: 'anim-debrief-hero-cheer',
  },
  close_defeat: {
    badgeText: '惜败一筹 · 差点翻盘！',
    badgeCls: 'border-orange-300 bg-orange-50 text-orange-700',
    cardGlowCls:
      'ring-4 ring-orange-200/70 shadow-[0_8px_0_#E2C3A8,0_20px_44px_rgba(249,115,22,0.16)]',
    backdropCls:
      'bg-[radial-gradient(circle_at_50%_20%,rgba(251,146,60,0.28),rgba(255,247,237,0.86)_58%,rgba(254,226,226,0.88)_100%)]',
    quote: '就差一点点！刚才的手感已经起来了，再来一局一定能翻盘！',
    quoteBubbleCls: 'border-orange-300 bg-orange-50/95 text-orange-900',
    cheers: ['差一点点！', '手感已热', '下把必胜'],
    cheerCls: 'border-orange-300 bg-white/95 text-orange-700 shadow-sm',
    stampText: '再战！',
    stampCls: 'text-orange-600',
    gradeCls:
      'border-orange-400 bg-gradient-to-br from-orange-50 to-rose-100 text-orange-700 shadow-[0_4px_0_#EA580C]',
    heroAnimCls: 'anim-debrief-hero-rally',
  },
  gentle_encourage: {
    badgeText: '暖心小结 · 热身完成',
    badgeCls: 'border-sky-300 bg-sky-50 text-sky-700',
    cardGlowCls:
      'ring-4 ring-sky-200/70 shadow-[0_8px_0_#C9D6E8,0_20px_44px_rgba(56,189,248,0.16)]',
    backdropCls:
      'bg-[radial-gradient(circle_at_50%_18%,rgba(147,197,253,0.34),rgba(248,250,252,0.88)_58%,rgba(255,249,238,0.92)_100%)]',
    quote: '没关系呀～新字根本来就要多见几面，小虎陪你慢慢练！',
    quoteBubbleCls: 'border-sky-300 bg-sky-50/95 text-sky-900',
    cheers: ['没关系～', '热身完成', '慢慢来'],
    cheerCls: 'border-sky-300 bg-white/95 text-sky-700 shadow-sm',
    stampText: '加油！',
    stampCls: 'text-sky-600',
    gradeCls:
      'border-sky-400 bg-gradient-to-br from-sky-50 to-indigo-100 text-sky-700 shadow-[0_4px_0_#0284C7]',
    heroAnimCls: 'anim-debrief-hero-rally',
  },
};

const CONFETTI_COLORS = [
  '#F59E0B',
  '#FF5A5F',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FBBF24',
];

function getDebriefMood(summary: RunSummary): DebriefMood {
  if (summary.victory) {
    if (
      summary.flawlessBoss ||
      summary.grade === 'SSS' ||
      summary.grade === 'SS' ||
      summary.grade === 'S+' ||
      summary.grade === 'S'
    ) {
      return 'legendary';
    }
    return 'victory';
  }
  if (summary.accuracy >= 75 || summary.hits >= 12) {
    return 'close_defeat';
  }
  return 'gentle_encourage';
}

export const RunDebriefModal: React.FC<RunDebriefModalProps> = ({
  summary,
  state,
  onReplay,
  onNextChapter,
  onRecommendedNext,
  recommendedLabel,
  onOpenForge,
  onRevengeNemesis,
  onReturnHome,
}) => {
  const rankInfo = getDojoRankInfo(state);
  const heroPower = getHeroPowerInfo(state);
  const rankUp = summary.nextRankIndex > summary.prevRankIndex;
  const newRank = DOJO_RANKS[summary.nextRankIndex];
  const bossMeta = BOSS_ARCHETYPE_META[summary.bossArchetype];
  const resolvedBossName = summary.bossName ?? bossMeta.name;
  const mood = getDebriefMood(summary);
  const moodMeta = MOOD_META[mood];

  const nemesisGroup = summary.topNemesis
    ? RADICAL_BY_ID[summary.topNemesis.id]
    : null;
  const confusedTarget = summary.topNemesis?.confusedTargetId
    ? RADICAL_BY_ID[summary.topNemesis.confusedTargetId]
    : null;

  const pbGroup = summary.fastestPb ? RADICAL_BY_ID[summary.fastestPb.id] : null;

  const perfectRate =
    summary.hits > 0 ? Math.round((summary.perfects / summary.hits) * 100) : 0;
  const totalXp = summary.xpEarned + summary.bonusXp;

  // Deterministic atmospheric particles (no Math.random during render)
  const particles = useMemo(() => {
    const count =
      mood === 'legendary' ? 24 : mood === 'victory' ? 16 : 16;
    return Array.from({ length: count }, (_, idx) => {
      const left = ((idx * 37 + 11) % 94) + 3;
      const delay = ((idx * 19) % 24) * 0.14;
      const dur =
        mood === 'gentle_encourage'
          ? 2.2 + (idx % 5) * 0.32
          : 3.1 + (idx % 6) * 0.42;
      const drift = (idx % 2 === 0 ? 1 : -1) * (16 + (idx % 4) * 10);
      const spin = (idx % 2 === 0 ? 1 : -1) * (280 + (idx % 4) * 90);
      const color = CONFETTI_COLORS[idx % CONFETTI_COLORS.length];
      const size = idx % 3 === 0 ? 11 : idx % 3 === 1 ? 8 : 6;
      return { idx, left, delay, dur, drift, spin, color, size };
    });
  }, [mood]);

  // Smooth count-up progress (0 -> 1) and animated progress bar surge
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const initialBarPct = useMemo(() => {
    if (prefersReducedMotion) return rankInfo.progressPct;
    if (rankUp) return 0;
    const visualDelta = Math.max(
      12,
      Math.min(32, Math.round(totalXp / 14) + summary.leveledUpRadicals.length * 4)
    );
    return Math.max(0, rankInfo.progressPct - visualDelta);
  }, [
    prefersReducedMotion,
    rankInfo.progressPct,
    rankUp,
    summary.leveledUpRadicals.length,
    totalXp,
  ]);

  const [countProgress, setCountProgress] = useState(
    prefersReducedMotion ? 1 : 0
  );
  const [barPct, setBarPct] = useState(initialBarPct);
  const [barAnimating, setBarAnimating] = useState(false);

  // Staged audio + counter roll-up + progress bar growth choreography
  useEffect(() => {
    const timers: number[] = [];
    let rafId = 0;

    // 1. Entrance mood fanfare / comforting cadence
    timers.push(
      window.setTimeout(() => {
        soundEngine.playDebriefIntro(mood);
      }, 45)
    );

    if (prefersReducedMotion) {
      setCountProgress(1);
      setBarPct(rankInfo.progressPct);
      return () => {
        timers.forEach((id) => window.clearTimeout(id));
      };
    }

    // 2. Smooth eased count-up from 220ms to 900ms with subtle rhythmic ticks
    const startDelay = 220;
    const duration = 680;
    let lastTickStep = -1;

    timers.push(
      window.setTimeout(() => {
        const t0 = performance.now();
        const step = (now: number) => {
          const raw = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - raw, 3);
          setCountProgress(eased);

          const tickStep = Math.floor(raw * 6);
          if (tickStep > lastTickStep && tickStep < 6) {
            lastTickStep = tickStep;
            soundEngine.playDebriefTick(eased);
          }

          if (raw < 1) {
            rafId = window.requestAnimationFrame(step);
          } else {
            setCountProgress(1);
          }
        };
        rafId = window.requestAnimationFrame(step);
      }, startDelay)
    );

    // 3. Grade stamp slam sound at 540ms
    const gradeTier: 'high' | 'mid' | 'low' =
      summary.grade === 'SSS' ||
      summary.grade === 'SS' ||
      summary.grade === 'S+' ||
      summary.grade === 'S'
        ? 'high'
        : summary.grade === 'A' || summary.grade === 'B'
          ? 'mid'
          : 'low';
    timers.push(
      window.setTimeout(() => {
        soundEngine.playDebriefGradeStamp(gradeTier);
      }, 540)
    );

    // 4. Rank & Gear progress bar surges forward at 820ms
    timers.push(
      window.setTimeout(() => {
        setBarAnimating(true);
        setBarPct(rankInfo.progressPct);
        soundEngine.playDebriefBarFill(rankUp);
      }, 820)
    );
    timers.push(
      window.setTimeout(() => {
        setBarAnimating(false);
      }, 1850)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [mood, prefersReducedMotion, rankInfo.progressPct, rankUp, summary.grade]);

  const displayXp = Math.round(totalXp * countProgress);
  const displayAccuracy = Math.round(summary.accuracy * countProgress);
  const displayRt =
    summary.avgRtMs > 0 ? Math.round(summary.avgRtMs * countProgress) : 0;
  const displayPerfectRate = Math.round(perfectRate * countProgress);
  const displayCombo = Math.round(summary.bestCombo * countProgress);
  const displayScore = Math.round(summary.score * countProgress);

  // Keyboard-first debrief navigation:
  // Enter -> Recommended Continue, Space -> Replay, N -> Next Chapter,
  // R -> 60s Confusion Drill, F -> Forge Workshop, Esc -> Return Home
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Enter') {
        e.preventDefault();
        onRecommendedNext();
      } else if (e.code === 'Space') {
        e.preventDefault();
        onReplay();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onReturnHome();
      } else if (e.code === 'KeyN' && summary.victory && onNextChapter) {
        e.preventDefault();
        onNextChapter();
      } else if (
        e.code === 'KeyF' &&
        summary.newlyUnlockedChars.length > 0
      ) {
        e.preventDefault();
        onOpenForge();
      } else if (e.code === 'KeyR' && nemesisGroup && onRevengeNemesis) {
        e.preventDefault();
        const ids = [nemesisGroup.id];
        if (confusedTarget && confusedTarget.id !== nemesisGroup.id) {
          ids.push(confusedTarget.id);
        }
        onRevengeNemesis(ids);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confusedTarget,
    nemesisGroup,
    onNextChapter,
    onOpenForge,
    onRecommendedNext,
    onReplay,
    onReturnHome,
    onRevengeNemesis,
    summary.newlyUnlockedChars.length,
    summary.victory,
  ]);

  return (
    <div className="relative w-full flex items-center justify-center">
      {/* Full-viewport Atmospheric Mood Background Curtain */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 pointer-events-none overflow-hidden anim-debrief-backdrop ${moodMeta.backdropCls}`}
      >
        {/* Celebratory Rotating Sunburst Rays for Victory / Legendary (Lightweight SVG for silky 60fps on Safari) */}
        {(mood === 'legendary' || mood === 'victory') && (
          <svg
            viewBox="-100 -100 200 200"
            className="absolute left-1/2 top-[34%] w-[110vmax] h-[110vmax] anim-debrief-sunburst pointer-events-none"
            style={{ opacity: mood === 'legendary' ? 0.3 : 0.17 }}
          >
            <defs>
              <radialGradient id="debriefSunFade" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFD040" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#FFD040" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FFD040" stopOpacity="0" />
              </radialGradient>
            </defs>
            {Array.from({ length: 15 }, (_, idx) => {
              const deg = idx * 24;
              return (
                <polygon
                  key={deg}
                  points="0,0 -10,-100 10,-100"
                  fill="url(#debriefSunFade)"
                  transform={`rotate(${deg})`}
                />
              );
            })}
          </svg>
        )}

        {/* Mood-specific Animated Ambient Particles */}
        {(mood === 'legendary' || mood === 'victory') &&
          particles.map((p) => (
            <span
              key={p.idx}
              className={`absolute top-0 rounded-sm ${
                p.idx % 2 === 0
                  ? 'anim-debrief-confetti-r'
                  : 'anim-debrief-confetti-l'
              }`}
              style={{
                left: `${p.left}%`,
                width: `${p.size}px`,
                height: `${Math.round(p.size * 1.65)}px`,
                backgroundColor: p.color,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.dur}s`,
              }}
            />
          ))}

        {mood === 'close_defeat' &&
          particles.map((p) => (
            <span
              key={p.idx}
              className={`absolute top-0 rounded-full ${
                p.idx % 2 === 0
                  ? 'anim-debrief-ember-r'
                  : 'anim-debrief-ember-l'
              }`}
              style={{
                left: `${p.left}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                background:
                  p.idx % 2 === 0
                    ? 'radial-gradient(circle, #FDE68A, #F97316)'
                    : 'radial-gradient(circle, #FED7AA, #FB7185)',
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.dur}s`,
              }}
            />
          ))}

        {mood === 'gentle_encourage' &&
          particles.map((p) => (
            <span
              key={p.idx}
              className="absolute top-0 rounded-full anim-debrief-rain"
              style={{
                left: `${p.left}%`,
                width: p.idx % 3 === 0 ? '3px' : '2px',
                height: p.idx % 3 === 0 ? '26px' : '18px',
                background:
                  p.idx % 4 === 0
                    ? 'linear-gradient(180deg, transparent, rgba(251,191,36,0.75))'
                    : 'linear-gradient(180deg, transparent, rgba(56,189,248,0.65))',
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.dur}s`,
              }}
            />
          ))}
      </div>

      {/* Main Staged Debrief Card */}
      <div
        className={`relative z-10 max-w-5xl w-full mx-auto nintendo-card p-6 xl:p-7 flex flex-col gap-4 anim-debrief-stage-in ${moodMeta.cardGlowCls}`}
      >
        {/* Top Ceremony Header with Animated Hero vs Star Boss Showcase */}
        <div className="flex flex-col gap-3 border-b-2 border-[#F5EBDA] pb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <div className="hidden sm:flex items-center gap-2 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-3 py-1.5 shrink-0 relative">
                <img
                  src={getHeroSpritePath(heroPower.weapon.index)}
                  alt="元气小虎"
                  className={`h-16 w-auto object-contain ${moodMeta.heroAnimCls} ${
                    summary.victory
                      ? 'drop-shadow-[0_5px_10px_rgba(245,158,11,0.4)]'
                      : 'drop-shadow-[0_4px_8px_rgba(148,163,184,0.35)]'
                  }`}
                />
                <span className="text-xs font-black text-amber-500">VS</span>
                <div className="relative">
                  <img
                    src={getBossSpritePath(
                      summary.bossArchetype,
                      summary.bossSpriteId
                    )}
                    alt={resolvedBossName}
                    className={`h-16 w-auto object-contain ${
                      summary.victory
                        ? 'grayscale opacity-45'
                        : 'drop-shadow-[0_4px_8px_rgba(244,63,94,0.3)]'
                    }`}
                  />
                  <span
                    className={`absolute inset-0 flex items-center justify-center text-sm font-black drop-shadow-[0_2px_0_#FFF] anim-debrief-stamp-slam ${moodMeta.stampCls}`}
                  >
                    {moodMeta.stampText}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold ${moodMeta.badgeCls}`}
                  >
                    {summary.victory ? (
                      <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    ) : mood === 'close_defeat' ? (
                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                    ) : (
                      <Heart className="w-3.5 h-3.5 text-sky-500" />
                    )}
                    {moodMeta.badgeText}
                  </span>

                  {summary.flawlessBoss && (
                    <span className="inline-flex items-center gap-1 rounded-full border-2 border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      满心完美
                    </span>
                  )}

                  <span className="text-xs font-bold text-slate-500 truncate">
                    关主：{resolvedBossName}
                  </span>
                </div>

                <h2 className="mt-2 text-2xl xl:text-3xl font-black text-slate-800 tracking-tight truncate">
                  {summary.config.title}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3.5 shrink-0">
              <div
                className="text-right anim-debrief-pop"
                style={{ animationDelay: '200ms' }}
              >
                <div className="text-xs font-bold text-slate-500 whitespace-nowrap">
                  本局获得经验
                </div>
                <div className="mono-font text-xl font-black text-amber-600 tabular-nums whitespace-nowrap">
                  +{displayXp} 经验
                </div>
                {summary.bonusXp > 0 && (
                  <div className="mono-font text-[11px] font-bold text-sky-600 whitespace-nowrap">
                    含通关/任务奖励 +{summary.bonusXp}
                  </div>
                )}
              </div>

              <div
                className={`mono-font w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center font-black shrink-0 anim-debrief-grade-slam ${moodMeta.gradeCls}`}
                style={{ animationDelay: '540ms' }}
              >
                <span className="text-[10px] opacity-75 leading-none">评级</span>
                <span className="text-2xl leading-tight">{summary.grade}</span>
              </div>
            </div>
          </div>

          {/* Emotional Tiger Speech Bubble + Floating Cheer Pills (Dedicated Clean Row) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold anim-debrief-pop ${moodMeta.quoteBubbleCls}`}
              style={{ animationDelay: '180ms' }}
            >
              「{moodMeta.quote}」
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {moodMeta.cheers.map((cheer, idx) => (
                <span
                  key={cheer}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold anim-debrief-cheer-pill ${moodMeta.cheerCls}`}
                  style={{ animationDelay: `${260 + idx * 80}ms` }}
                >
                  {cheer}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Rank-Up / Daily Quest Banners */}
        {(rankUp || summary.dailyCompletedNow.length > 0) && (
          <div
            className="flex flex-wrap gap-2.5 anim-debrief-pop"
            style={{ animationDelay: '560ms' }}
          >
            {rankUp && (
              <div className="flex-1 min-w-[240px] rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100 px-4 py-2.5 flex items-center gap-3 shadow-sm">
                <Crown className="w-5 h-5 text-amber-500 shrink-0" />
                <div className="text-sm font-black text-amber-800">
                  称号升级！荣获 {newRank.danLabel} · {newRank.title}
                </div>
              </div>
            )}

            {summary.dailyCompletedNow.map((label) => (
              <div
                key={label}
                className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-3.5 py-2 flex items-center gap-2 text-xs font-extrabold text-emerald-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>每日任务达成：{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Core Performance Strip (Staggered Pop + Live Count-Up) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: '准确率', val: `${displayAccuracy}%`, cls: 'text-sky-600' },
            {
              label: '平均反应',
              val: summary.avgRtMs > 0 ? `${displayRt}ms` : '--',
              cls: 'text-amber-600',
            },
            {
              label: '闪电率',
              val: `${displayPerfectRate}%`,
              cls: 'text-emerald-600',
            },
            {
              label: '最高连击',
              val: `${displayCombo}`,
              cls: 'text-orange-600',
            },
            {
              label: '本局积分',
              val: displayScore.toLocaleString(),
              cls: 'text-slate-800',
            },
          ].map((item, idx) => (
            <div
              key={item.label}
              className="rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-3.5 py-2.5 anim-debrief-pop"
              style={{ animationDelay: `${240 + idx * 55}ms` }}
            >
              <div className="text-[11px] font-bold text-slate-500">
                {item.label}
              </div>
              <div
                className={`mono-font text-lg xl:text-xl font-black mt-0.5 tabular-nums ${item.cls}`}
              >
                {item.val}
              </div>
            </div>
          ))}
        </div>

        {/* 3 Tangible Pedagogical Highlights (Cascading Reveal) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Highlight 1: Leveled-up Radicals */}
          <div
            className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 flex flex-col gap-2.5 anim-debrief-pop"
            style={{ animationDelay: '600ms' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-700">
              <TrendingUp className="w-4 h-4" />
              本局升级字根 ({summary.leveledUpRadicals.length})
            </div>
            {summary.leveledUpRadicals.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {summary.leveledUpRadicals.slice(0, 6).map((u) => {
                  const g = RADICAL_BY_ID[u.id];
                  if (!g) return null;
                  return (
                    <div
                      key={u.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-2.5 py-1 text-xs"
                    >
                      <RadicalGlyph
                        text={g.main}
                        className="text-base text-slate-800"
                      />
                      <span className="mono-font uppercase text-amber-600 font-black">
                        {g.code}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-600">
                        {TIER_LABELS[u.to]}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                保持好节奏，很快就能收获新一批升级字根！
              </div>
            )}
          </div>

          {/* Highlight 2: Fastest Personal Best */}
          <div
            className="rounded-2xl border-2 border-sky-200 bg-sky-50/50 p-4 flex flex-col gap-2.5 anim-debrief-pop"
            style={{ animationDelay: '690ms' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-sky-700">
              <Zap className="w-4 h-4" />
              最快提速纪录
            </div>
            {pbGroup && summary.fastestPb ? (
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl border-2 border-sky-300 bg-white flex items-center justify-center text-2xl text-slate-800">
                  <RadicalGlyph text={pbGroup.main} />
                </div>
                <div>
                  <div className="mono-font text-sm font-black text-slate-800 uppercase">
                    {pbGroup.code} · {summary.fastestPb.rtMs}ms
                  </div>
                  <div className="text-xs font-bold text-sky-600 mt-0.5">
                    较历史均速提速 {summary.fastestPb.improvedMs}ms
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                越练越顺手，刷新个人最快纪录会显示在这里！
              </div>
            )}
          </div>

          {/* Highlight 3: Top Nemesis & 1-Click Drill */}
          <div
            className="rounded-2xl border-2 border-rose-200 bg-rose-50/50 p-4 flex flex-col justify-between gap-2.5 anim-debrief-pop"
            style={{ animationDelay: '780ms' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-rose-600">
              <Flame className="w-4 h-4" />
              本局易混小怪
            </div>
            {nemesisGroup && summary.topNemesis ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl border-2 border-rose-300 bg-white flex items-center justify-center text-2xl text-slate-800 shrink-0">
                    <RadicalGlyph text={nemesisGroup.main} />
                  </div>
                  <div className="text-xs min-w-0">
                    <div className="text-slate-800 font-extrabold">
                      应按{' '}
                      <span className="mono-font uppercase text-amber-600">
                        {nemesisGroup.code}
                      </span>{' '}
                      <span className="text-rose-600">
                        (误按 {summary.topNemesis.wrongCode.toUpperCase()})
                      </span>
                    </div>
                    {confusedTarget && (
                      <div className="text-slate-500 mt-0.5 truncate">
                        {summary.topNemesis.wrongCode.toUpperCase()} 其实是「
                        {confusedTarget.main}」
                      </div>
                    )}
                  </div>
                </div>

                {onRevengeNemesis && (
                  <button
                    type="button"
                    onClick={() => {
                      const ids = [nemesisGroup.id];
                      if (
                        confusedTarget &&
                        confusedTarget.id !== nemesisGroup.id
                      ) {
                        ids.push(confusedTarget.id);
                      }
                      onRevengeNemesis(ids);
                    }}
                    className="mt-1 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-rose-300 bg-white py-1.5 text-xs font-extrabold text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <span>60 秒一键特训巩固</span>
                    <kbd className="mono-font rounded-md border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-black text-rose-600 leading-none">
                      R
                    </kbd>
                  </button>
                )}
              </>
            ) : (
              <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 shrink-0 text-emerald-500" />
                本局零失误，手感超棒！
              </div>
            )}
          </div>
        </div>

        {/* Newly Unlocked Real Chinese Characters Harvest Banner */}
        {summary.newlyUnlockedChars.length > 0 && (
          <div
            className="rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-[#FFF9EE] to-sky-50 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 anim-debrief-pop"
            style={{ animationDelay: '840ms' }}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-800 shrink-0">
                <Sparkles className="w-4 h-4 text-amber-500" />
                新解锁可拼真字 (+{summary.newlyUnlockedChars.length})：
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {summary.newlyUnlockedChars.slice(0, 8).map((c) => (
                  <span
                    key={c.char}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-0.5 text-sm font-bold text-slate-800"
                  >
                    <span>{c.char}</span>
                    <span className="mono-font text-[10px] uppercase text-amber-600 font-black">
                      {c.code}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenForge}
              className="nintendo-btn-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>去拼字工坊试试</span>
              <kbd className="mono-font rounded-md border border-amber-700/30 bg-amber-950/10 px-1.5 py-0.5 text-[10px] font-black leading-none">
                F
              </kbd>
            </button>
          </div>
        )}

        {/* Animated Rank & Gear Growth Bar */}
        <div
          className="rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 anim-debrief-pop"
          style={{ animationDelay: '740ms' }}
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`mono-font rounded-xl border-2 px-2.5 py-0.5 font-extrabold ${rankInfo.current.badgeCls}`}
            >
              {rankInfo.current.danLabel} · {rankInfo.current.title}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-0.5 font-extrabold ${heroPower.weapon.badgeCls}`}
            >
              <Swords className="w-3 h-3" />
              {heroPower.weapon.name} · 活力 {heroPower.attackPower}
            </span>
            <span className="text-slate-500 font-bold">
              累计熟练{' '}
              <strong className="text-slate-800">{rankInfo.masteredCount}</strong>{' '}
              / 241
            </span>
          </div>
          <div className="flex items-center gap-2.5 flex-1 max-w-sm">
            <div className="relative h-3 flex-1 rounded-full bg-white border border-amber-200 overflow-hidden shadow-inner">
              <div
                className="relative h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-[#FF5A5F] transition-[width] duration-[950ms] ease-out overflow-hidden"
                style={{ width: `${Math.max(4, barPct)}%` }}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/65 to-transparent anim-debrief-bar-sheen"
                />
              </div>
            </div>
            <span
              className={`mono-font text-xs font-black tabular-nums transition-transform duration-300 ${
                barAnimating ? 'text-[#E62E3D] scale-110' : 'text-amber-600'
              }`}
            >
              {barPct}%
            </span>
          </div>
        </div>

        {/* Bottom Action Buttons (Always Single Horizontal Row) */}
        <div
          className="flex items-center justify-between gap-2 pt-1 pb-1.5 anim-debrief-pop"
          style={{ animationDelay: '880ms' }}
        >
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-700 shadow-[0_3px_0_#E2E8F0] hover:border-amber-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>返回冒险广场</span>
            <kbd className="mono-font rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 leading-none">
              Esc
            </kbd>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-700 shadow-[0_3px_0_#E2E8F0] hover:border-amber-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>再玩一局</span>
              <kbd className="mono-font rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 leading-none">
                Space
              </kbd>
            </button>

            {summary.victory && onNextChapter && (
              <button
                type="button"
                onClick={onNextChapter}
                className="nintendo-btn-sky inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>挑战下一关</span>
                <kbd className="mono-font rounded-md border border-white/35 bg-white/20 px-1.5 py-0.5 text-[10px] font-black text-white leading-none">
                  N
                </kbd>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onRecommendedNext}
              className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-4.5 py-2 text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>继续冒险 · {recommendedLabel}</span>
              <kbd className="mono-font rounded-md border border-white/35 bg-white/20 px-1.5 py-0.5 text-[10px] font-black text-white leading-none">
                Enter ↵
              </kbd>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
