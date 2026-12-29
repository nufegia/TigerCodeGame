import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  Flame,
  Gem,
  Hammer,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Medal,
  Play,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  type AchievementDef,
  type AchievementIconKind,
} from '../engine/achievements';
import {
  FORGE_CHARACTERS,
  getChapterNewUnlockChars,
  getUnlockedForgeChars,
} from '../engine/forgeData';
import {
  BOSS_ARCHETYPE_META,
  DOJO_RANKS,
  HERO_WEAPONS,
  buildChapterRun,
  buildDecayReviewRun,
  buildEndlessRun,
  buildRevengeDrillRun,
  countConqueredKeys,
  countMasteredRadicals,
  getChapters,
  getDailyQuests,
  getDojoRankInfo,
  getHeroPowerInfo,
  getRecommendedChapter,
} from '../engine/progression';
import { getReviewQueueIds, getWeakRadicalIds } from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import type { PersistedState, RouteType, RunConfig } from '../engine/types';
import {
  BG_DOJO_WAVE_PATH,
  getBossSpritePath,
  getHeroSpritePath,
  getWeaponIconPath,
} from './BattleStage';
import { RadicalGlyph } from './RadicalGlyph';

interface DojoHallProps {
  state: PersistedState;
  onStartRun: (config: RunConfig) => void;
  onRouteChange: (route: RouteType) => void;
  onEquipWeapon: (weaponIndex: number) => void;
  onOpenCodex: () => void;
  onOpenForge: () => void;
}

const MEDAL_ICON_MAP: Record<
  AchievementIconKind,
  React.FC<{ className?: string }>
> = {
  sword: Swords,
  flame: Flame,
  zap: Zap,
  shield: Shield,
  crown: Crown,
  anvil: Hammer,
  trophy: Trophy,
  star: Star,
  heart: Heart,
  sparkles: Sparkles,
  compass: Compass,
  rocket: Rocket,
  gem: Gem,
  award: Award,
  medal: Medal,
  target: Target,
  sun: Sun,
};

type MedalCategory = '全部' | AchievementDef['category'];
const MEDAL_CATEGORIES: MedalCategory[] = [
  '全部',
  '冒险',
  '连击',
  '神速',
  '关主',
  '收藏',
  '工坊',
];

export const DojoHall: React.FC<DojoHallProps> = ({
  state,
  onStartRun,
  onRouteChange,
  onEquipWeapon,
  onOpenForge,
}) => {
  const rankInfo = useMemo(() => getDojoRankInfo(state), [state]);
  const heroPower = useMemo(() => getHeroPowerInfo(state), [state]);
  const unlockedHanzi = useMemo(
    () => getUnlockedForgeChars(state, true),
    [state]
  );
  const counts = useMemo(() => countMasteredRadicals(state), [state]);
  const conqueredKeys = useMemo(() => countConqueredKeys(state), [state]);
  const chapters = useMemo(() => getChapters(state), [state]);
  const dailyQuests = useMemo(() => getDailyQuests(state), [state]);
  const weakIds = useMemo(() => getWeakRadicalIds(state), [state]);
  const reviewQueueIds = useMemo(() => getReviewQueueIds(state, 18), [state]);

  const allConquered = useMemo(
    () => chapters.length > 0 && chapters.every((c) => c.status === 'conquered'),
    [chapters]
  );

  const activeChapter = useMemo(
    () => getRecommendedChapter(state, chapters),
    [chapters, state]
  );

  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    null
  );

  const previewChapter = useMemo(
    () =>
      chapters.find((c) => c.id === selectedChapterId) ?? activeChapter,
    [activeChapter, chapters, selectedChapterId]
  );

  const previewChapterNewChars = useMemo(
    () => getChapterNewUnlockChars(state, previewChapter.radicalIds),
    [previewChapter.radicalIds, state]
  );

  const mapScrollRef = useRef<HTMLDivElement | null>(null);
  const [showRankModal, setShowRankModal] = useState(false);
  const [showMedalModal, setShowMedalModal] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [medalCategory, setMedalCategory] = useState<MedalCategory>('全部');

  // Auto-scroll active chapter smoothly into view on mount or route switch
  useEffect(() => {
    const container = mapScrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-chapter-id="${activeChapter.id}"]`
    );
    if (target) {
      const left =
        target.offsetLeft - container.clientWidth / 2 + target.clientWidth / 2;
      container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  }, [activeChapter.id, state.settings.route]);

  const scrollMapBy = (delta: number) => {
    soundEngine.playUiTick();
    mapScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const jumpToActiveChapter = () => {
    soundEngine.playUiTick();
    setSelectedChapterId(activeChapter.id);
    const container = mapScrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-chapter-id="${activeChapter.id}"]`
    );
    if (target) {
      const left =
        target.offsetLeft - container.clientWidth / 2 + target.clientWidth / 2;
      container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  };

  // Escape key closes any open hub modal cleanly
  useEffect(() => {
    if (!showRankModal && !showMedalModal && !showDailyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        soundEngine.playUiTick();
        setShowRankModal(false);
        setShowMedalModal(false);
        setShowDailyModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDailyModal, showMedalModal, showRankModal]);

  const dailyDoneCount = dailyQuests.filter((q) => q.completed).length;
  const allDailyDone = dailyDoneCount >= dailyQuests.length;
  const unlockedAchSet = useMemo(
    () => new Set(state.stats.unlockedAchievements ?? []),
    [state.stats.unlockedAchievements]
  );
  const unlockedAchCount = unlockedAchSet.size;

  const filteredMedals = useMemo(
    () =>
      medalCategory === '全部'
        ? ACHIEVEMENTS
        : ACHIEVEMENTS.filter((a) => a.category === medalCategory),
    [medalCategory]
  );

  const previewBossMeta = BOSS_ARCHETYPE_META[previewChapter.bossArchetype];

  const handleLaunchChapter = (chapterIndex: number) => {
    const ch = chapters.find((c) => c.index === chapterIndex);
    if (!ch) return;
    soundEngine.playUiTick();
    onStartRun(buildChapterRun(ch, state));
  };

  const handleSelectChapter = (chapterId: string) => {
    soundEngine.playUiTick();
    setSelectedChapterId(chapterId);
  };

  return (
    <div className="flex flex-col gap-5 max-w-[1520px] w-full mx-auto pb-8">
      {/* 1. INTEGRATED NINTENDO GAME HUB STAGE (No SaaS dashboard clutter!) */}
      <section className="relative rounded-3xl border-2 border-[#E8D5B0] bg-sky-200 overflow-hidden shadow-[0_8px_0_#DFC89E,0_16px_36px_rgba(146,108,56,0.14)]">
        <img
          src={BG_DOJO_WAVE_PATH}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-[50%_62%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sky-900/18 via-transparent to-amber-950/38"
        />

        <div className="relative z-10 p-5 sm:p-7 xl:p-8 flex flex-col gap-5">
          {/* Top Game HUD Overlay Row: Rank Ladder + Daily Quests + Medal Museum */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Clickable Adventurer Rank & Growth Path Entry */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setShowRankModal(true);
              }}
              className="group inline-flex items-center gap-3 rounded-2xl border-2 border-white/95 bg-white/94 px-4 py-2 text-left shadow-[0_4px_0_rgba(180,83,9,0.22)] hover:scale-[1.01] transition-transform cursor-pointer"
              title="点击查看完整称号晋升路线与道具进化"
            >
              <div
                className="w-11 h-11 rounded-xl border-2 flex flex-col items-center justify-center shrink-0"
                style={{
                  borderColor: rankInfo.current.accentColor,
                  background: 'linear-gradient(145deg, #FFFBEB, #FEF3C7)',
                }}
              >
                <Crown
                  className="w-4 h-4"
                  style={{ color: rankInfo.current.accentColor }}
                />
                <span className="mono-font text-[11px] font-black text-slate-800 leading-none mt-0.5">
                  {rankInfo.current.danLabel}
                </span>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">
                    称号
                  </span>
                  <span className="text-sm sm:text-base font-black text-slate-800">
                    {rankInfo.current.title}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-700 group-hover:bg-amber-200 transition-colors">
                    成长路线
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="w-28 sm:w-36 h-2 rounded-full bg-amber-100 border border-amber-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-[#FF5A5F]"
                      style={{ width: `${Math.max(5, rankInfo.progressPct)}%` }}
                    />
                  </div>
                  <span className="mono-font text-xs font-bold text-slate-600">
                    第 {rankInfo.current.index + 1}/{DOJO_RANKS.length} 阶 · 熟练{' '}
                    {counts.mastered}/241
                  </span>
                </div>
              </div>
            </button>

            {/* Right Game HUD Pills: Streak, Daily Quests Modal, Star Medal Museum Modal */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-white/95 bg-white/94 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-800 shadow-[0_3px_0_rgba(146,108,56,0.18)]">
                <Flame className="w-4 h-4 text-orange-500" />
                <span>连签 {state.stats.streakDays} 天</span>
                {state.stats.streakFreezes > 0 && (
                  <span
                    className="inline-flex items-center gap-0.5 text-xs text-sky-600 ml-1"
                    title="守护星：断签一天自动保护连签"
                  >
                    <Shield className="w-3.5 h-3.5" />×
                    {state.stats.streakFreezes}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setShowDailyModal(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-xs sm:text-sm font-extrabold shadow-[0_3px_0_rgba(146,108,56,0.18)] cursor-pointer transition-transform hover:scale-[1.02] ${
                  allDailyDone
                    ? 'border-emerald-300 bg-emerald-50/96 text-emerald-800'
                    : 'border-white/95 bg-white/94 text-slate-800 hover:bg-amber-50'
                }`}
                title="点击查看每日星星任务（每日 0:00 自动刷新）"
              >
                {allDailyDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Award className="w-4 h-4 text-amber-500" />
                )}
                <span>
                  每日任务 {dailyDoneCount}/{dailyQuests.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setShowMedalModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-white/95 bg-white/94 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-amber-800 shadow-[0_3px_0_rgba(146,108,56,0.18)] hover:bg-amber-50 hover:scale-[1.02] transition-transform cursor-pointer"
                title="点击打开乐园星光勋章馆"
              >
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>
                  勋章 {unlockedAchCount}/{ACHIEVEMENTS.length}
                </span>
              </button>
            </div>
          </div>

          {/* Center Stage Showcase: Hero vs Boss on the Cobblestone Plaza */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-5 py-2">
            {/* Left: Animated Hero */}
            <div className="flex items-center justify-center lg:justify-start gap-4">
              <img
                src={getHeroSpritePath(heroPower.weapon.index)}
                alt="元气小虎"
                className="h-36 sm:h-40 xl:h-44 w-auto object-contain drop-shadow-[0_10px_14px_rgba(69,26,3,0.34)]"
              />
              <div className="rounded-2xl border-2 border-white/95 bg-white/92 px-4 py-2.5 shadow-md">
                <div className="text-xs font-extrabold text-amber-600">
                  主角 · 活力 {heroPower.attackPower}
                </div>
                <div className="text-base sm:text-lg font-black text-slate-800">
                  元气小虎 · 阿虎
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setShowRankModal(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                  title="点击打开武器库自由装配已解锁武器"
                >
                  <img
                    src={getWeaponIconPath(heroPower.weapon.index)}
                    alt=""
                    className="w-4 h-4 object-contain"
                  />
                  <span>{heroPower.weapon.name}</span>
                  <span className="text-[10px] text-amber-600">更换 ▾</span>
                </button>
              </div>
            </div>

            {/* Center: Selected World Mission Card + Integrated Quick Modes */}
            <div className="flex flex-col items-center text-center gap-3 rounded-3xl border-2 border-white/95 bg-white/95 px-6 py-5 shadow-[0_6px_0_rgba(180,83,9,0.22)] max-w-md mx-auto w-full">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-xs font-extrabold text-amber-700">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                {previewChapter.id === activeChapter.id
                  ? allConquered
                    ? '推荐巩固关卡'
                    : '当前主线关卡'
                  : previewChapter.status === 'conquered'
                    ? '已选金星关卡'
                    : '已选冒险关卡'}{' '}
                · 进度 {previewChapter.masteredCount}/
                {previewChapter.radicalIds.length}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight leading-tight">
                {previewChapter.title}
              </h1>

              {/* Target Radicals Preview */}
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {previewChapter.previewChars.map((ch, idx) => (
                  <span
                    key={`${ch}-${idx}`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl border-2 border-amber-200 bg-[#FFF9EE] text-lg text-slate-800 shadow-[0_2px_0_#E5D4B3] leading-none"
                  >
                    <RadicalGlyph text={ch} />
                  </span>
                ))}
              </div>

              {previewChapterNewChars.length > 0 && (
                <div className="text-xs font-bold text-amber-800">
                  通关后可新拼{' '}
                  <strong className="text-[#E62E3D]">
                    +{previewChapterNewChars.length} 个常用汉字
                  </strong>
                  （{previewChapterNewChars
                    .slice(0, 4)
                    .map((c) => c.char)
                    .join('、')}
                  {previewChapterNewChars.length > 4 ? '…' : ''}）
                </div>
              )}

              <button
                type="button"
                onClick={() => handleLaunchChapter(previewChapter.index)}
                className="nintendo-btn-red w-full inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base sm:text-lg font-black cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                开始本关冒险！
              </button>

              {/* Integrated 4-Mode Quick Game Dock */}
              <div className="w-full grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={reviewQueueIds.length === 0}
                  onClick={() => {
                    soundEngine.playUiTick();
                    onStartRun(buildDecayReviewRun(reviewQueueIds));
                  }}
                  title="跨关卡集中复习即将遗忘或掉级的旧字根，一次性高效地为多关续命"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-indigo-300 bg-indigo-50 px-2.5 py-2 text-xs font-black text-indigo-700 shadow-[0_2px_0_#A5B4FC] hover:bg-indigo-100 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                  <span>
                    {reviewQueueIds.length > 0
                      ? `记忆巩固 (${reviewQueueIds.length})`
                      : '记忆稳固'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={weakIds.length === 0}
                  onClick={() => {
                    soundEngine.playUiTick();
                    onStartRun(buildRevengeDrillRun(weakIds));
                  }}
                  title="专攻你最近最容易按错的字根，1 分钟快速纠偏"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-rose-300 bg-rose-50 px-2.5 py-2 text-xs font-black text-rose-600 shadow-[0_2px_0_#FDA4AF] hover:bg-rose-100 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {weakIds.length > 0 ? `易错 (${weakIds.length})` : '无易错'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onOpenForge();
                  }}
                  title="简码快闪、单字精炼、句段连打、60秒极速冲刺"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-black text-amber-800 shadow-[0_2px_0_#F59E0B] hover:bg-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <Hammer className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  <span>
                    {(state.typing?.bestCpm ?? 0) > 0
                      ? `打字道场 · ${state.typing?.bestCpm}字/分`
                      : '打字道场'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onStartRun(buildEndlessRun());
                  }}
                  title="用已学会的字根自由畅打，冲刺 100 连击"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-300 bg-sky-50 px-2.5 py-2 text-xs font-black text-sky-700 shadow-[0_2px_0_#7DD3FC] hover:bg-sky-100 cursor-pointer whitespace-nowrap"
                >
                  <InfinityIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>无尽星光</span>
                </button>
              </div>
            </div>

            {/* Right: Animated Chapter Star Boss */}
            <div className="flex items-center justify-center lg:justify-end gap-4">
              <div className="rounded-2xl border-2 border-white/95 bg-white/92 px-4 py-2.5 shadow-md text-right">
                <div className="text-xs font-extrabold text-rose-500">
                  本关明星关主
                </div>
                <div className="text-base sm:text-lg font-black text-slate-800">
                  {previewChapter.bossName}
                </div>
                <span
                  className={`mt-1 inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-extrabold ${previewBossMeta.badgeCls}`}
                >
                  {previewBossMeta.tag}
                </span>
              </div>
              <img
                key={previewChapter.bossSpriteId}
                src={getBossSpritePath(
                  previewChapter.bossArchetype,
                  previewChapter.bossSpriteId
                )}
                alt={previewChapter.bossName}
                className="h-36 sm:h-40 xl:h-44 w-auto object-contain drop-shadow-[0_10px_16px_rgba(30,27,75,0.34)] anim-tier-pop"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE MARIO-STYLE WORLD MAP (Centerpiece right below the Game Stage) */}
      <section className="nintendo-card p-5 xl:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base sm:text-lg xl:text-xl font-black text-slate-800 flex items-center gap-2">
              <Swords className="w-5 h-5 text-[#FF5A5F]" />
              冒险世界地图（共 {chapters.length} 关）
            </h2>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
              点击下方关卡切换上方舞台与明星关主，再点「开始本关冒险」出发 · 已满星键位 {conqueredKeys}/26 · 可拼常用汉字{' '}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  onOpenForge();
                }}
                className="font-extrabold text-amber-700 underline decoration-amber-400 hover:text-amber-900 cursor-pointer"
              >
                {unlockedHanzi.length}/{FORGE_CHARACTERS.length} 字
              </button>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToActiveChapter}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100 cursor-pointer"
                title={
                  allConquered
                    ? '滑动定位到推荐巩固关卡'
                    : '滑动定位到当前主线关卡'
                }
              >
                <Compass className="w-3.5 h-3.5 text-amber-600" />
                <span>{allConquered ? '定位推荐' : '定位当前'}</span>
              </button>
              <button
                type="button"
                onClick={() => scrollMapBy(-520)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border-2 border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer"
                aria-label="向左滑动地图"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollMapBy(520)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border-2 border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer"
                aria-label="向右滑动地图"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF7E8] p-1 gap-1">
              {(
                [
                  ['frequency', '高频主线世界'],
                  ['keyboard', '26 键冒险岛'],
                ] as [RouteType, string][]
              ).map(([r, label]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setSelectedChapterId(null);
                    onRouteChange(r);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    state.settings.route === r
                      ? 'bg-[#FF5A5F] text-white shadow-[0_2px_0_#C81E2B]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Smooth Horizontal Scrollable Mario-Style Adventure Map Track (All Chapters Always Expanded) */}
        <div
          ref={mapScrollRef}
          className="flex items-stretch gap-3.5 overflow-x-auto pb-3 pt-1 px-0.5 scroll-smooth"
        >
          {chapters.map((ch) => {
            const pct =
              ch.radicalIds.length > 0
                ? Math.round((ch.masteredCount / ch.radicalIds.length) * 100)
                : 0;
            const isSelected = ch.id === previewChapter.id;

            return (
              <button
                key={ch.id}
                data-chapter-id={ch.id}
                type="button"
                onClick={() => handleSelectChapter(ch.id)}
                className={`w-[232px] sm:w-[248px] shrink-0 text-left rounded-2xl border-2 p-4 flex flex-col gap-3 transition-all hover:-translate-y-0.5 cursor-pointer ${
                  isSelected
                    ? 'border-[#FF5A5F] bg-amber-50/95 ring-2 ring-[#FF5A5F]/35 shadow-[0_4px_0_#E62E3D]'
                    : ch.status === 'active'
                      ? 'border-amber-400 bg-amber-50/80 shadow-[0_4px_0_#F59E0B]'
                      : ch.status === 'conquered'
                        ? 'border-emerald-300 bg-emerald-50/70 shadow-[0_4px_0_#6EE7B7] hover:border-emerald-400'
                        : 'border-[#EFE2C8] bg-[#FFFDF8] shadow-[0_4px_0_#E8D7BA] hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono-font text-xs font-black text-slate-500">
                    第 {String(ch.index).padStart(2, '0')} 关
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-extrabold truncate max-w-[140px] ${
                      isSelected
                        ? 'border-rose-300 bg-[#FF5A5F] text-white'
                        : ch.status === 'conquered'
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-700'
                          : ch.status === 'active'
                            ? 'border-amber-400 bg-amber-200/80 text-amber-900'
                            : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    {!isSelected && ch.status === 'conquered' && (
                      <Star className="w-3 h-3 fill-emerald-500 text-emerald-500 shrink-0" />
                    )}
                    <span className="truncate">
                      {isSelected
                        ? '已选中 · 见上方'
                        : ch.status === 'conquered'
                          ? '金星通关'
                          : ch.status === 'active'
                            ? '当前主线'
                            : ch.bossName}
                    </span>
                  </span>
                </div>

                <div>
                  <div className="text-sm sm:text-base font-black text-slate-800 truncate">
                    {ch.title}
                  </div>
                  <div className="text-[11px] font-bold text-rose-500/90 mt-0.5 truncate">
                    关主：{ch.bossName}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    {ch.previewChars.map((c, idx) => (
                      <span
                        key={`${c}-${idx}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-amber-200/80 bg-white text-base text-slate-800 leading-none"
                      >
                        <RadicalGlyph text={c} />
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-auto">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
                    <span>收集进度</span>
                    <span className="mono-font text-slate-700">
                      {ch.masteredCount}/{ch.radicalIds.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white border border-amber-200/60 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        ch.status === 'conquered'
                          ? 'bg-emerald-400'
                          : ch.status === 'active'
                            ? 'bg-amber-400'
                            : 'bg-sky-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* MODAL 1: Full Adventurer Rank Ladder & Gear Evolution Path */}
      {showRankModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          onClick={() => setShowRankModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border-2 border-[#EFE2C8] bg-white shadow-[0_10px_0_#E5D4B3,0_24px_48px_rgba(69,26,3,0.22)] overflow-hidden anim-tier-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[#F5EBDA] bg-[#FFF9EE] px-6 py-4">
              <div>
                <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500" />
                  冒险家称号晋升路线 &amp; 星光武器库
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  称号反映你的总体虎码熟练度（共 6 阶），10 把星光武器随熟练度逐步解锁并可随时自由装配！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRankModal(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-900 cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[75dvh] overflow-y-auto flex flex-col gap-6">
              <div>
                <div className="text-sm font-black text-slate-700 mb-3">
                  冒险家称号阶梯（当前：第 {rankInfo.current.index + 1} /{' '}
                  {DOJO_RANKS.length} 阶 · {rankInfo.current.title}）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DOJO_RANKS.map((rank) => {
                    const isCurrent = rank.index === rankInfo.current.index;
                    const isPassed = rank.index < rankInfo.current.index;
                    return (
                      <div
                        key={rank.index}
                        className={`rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'border-amber-400 bg-amber-50 shadow-[0_3px_0_#F59E0B]'
                            : isPassed
                              ? 'border-emerald-200 bg-emerald-50/60'
                              : 'border-slate-200 bg-slate-50/70 opacity-75'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`mono-font rounded-xl border-2 px-2.5 py-1 text-xs font-black ${rank.badgeCls}`}
                          >
                            {rank.danLabel}
                          </span>
                          <div>
                            <div className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                              {rank.title}
                              {isCurrent && (
                                <span className="rounded-full bg-[#FF5A5F] px-2 py-0.5 text-[10px] font-black text-white">
                                  当前
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              熟练 {rank.minMastered} 组 ·{' '}
                              {rank.minXp.toLocaleString()} 经验
                            </div>
                          </div>
                        </div>
                        {isPassed && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="text-sm font-black text-slate-700">
                    阿虎的星光武器库（已解锁 {heroPower.unlockedWeaponsCount}/
                    {HERO_WEAPONS.length} · 点击已解锁武器自由装配）
                  </div>
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
                    最高威力加成永久生效
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HERO_WEAPONS.map((w) => {
                    const isEquipped = w.index === heroPower.weapon.index;
                    const unlocked = counts.mastered >= w.minMastered;
                    return (
                      <button
                        key={w.index}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          if (!unlocked) return;
                          onEquipWeapon(w.index);
                        }}
                        className={`text-left rounded-2xl border-2 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all ${
                          isEquipped
                            ? 'border-[#FF5A5F] bg-amber-50/90 shadow-[0_3px_0_#E62E3D] cursor-pointer'
                            : unlocked
                              ? 'border-emerald-200 bg-white hover:border-amber-400 hover:bg-amber-50/40 cursor-pointer'
                              : 'border-slate-200 bg-slate-50/75 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center shrink-0 p-1 ${
                              isEquipped
                                ? 'border-amber-300 bg-white'
                                : unlocked
                                  ? 'border-[#EFE2C8] bg-[#FFF9EE]'
                                  : 'border-slate-200 bg-slate-100'
                            }`}
                          >
                            <img
                              src={getWeaponIconPath(w.index)}
                              alt={w.name}
                              className={`w-10 h-10 object-contain ${
                                unlocked ? '' : 'grayscale opacity-45'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold truncate ${w.badgeCls}`}
                              >
                                {w.name}
                              </span>
                            </div>
                            <div className="text-[11px] font-medium text-slate-500 mt-1 truncate">
                              {w.desc}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`mono-font text-[11px] font-black shrink-0 rounded-lg px-2 py-1 ${
                            isEquipped
                              ? 'bg-[#FF5A5F] text-white'
                              : unlocked
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'text-slate-400'
                          }`}
                        >
                          {isEquipped
                            ? '装备中'
                            : unlocked
                              ? '点击装配'
                              : `熟练 ${w.minMastered}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Daily Star Quests Popup */}
      {showDailyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          onClick={() => setShowDailyModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border-2 border-[#EFE2C8] bg-white shadow-[0_10px_0_#E5D4B3,0_24px_48px_rgba(69,26,3,0.22)] overflow-hidden anim-tier-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[#F5EBDA] bg-[#FFF9EE] px-6 py-4">
              <div>
                <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  每日星星任务（{dailyDoneCount}/{dailyQuests.length}）
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  每日从 12 项任务池中随机抽取 3 项 · 每天凌晨 0:00 自动换新
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDailyModal(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-900 cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-3">
              {allDailyDone && (
                <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center gap-3 text-emerald-800">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                  <div>
                    <div className="text-sm font-black">
                      今日 3 项星星任务已全勤达成！
                    </div>
                    <div className="text-xs font-medium text-emerald-700/80">
                      所有额外经验奖励已入账，明天 0:00 欢迎再来打卡
                    </div>
                  </div>
                </div>
              )}

              {dailyQuests.map((q) => {
                const pct = Math.min(
                  100,
                  Math.round((q.current / q.target) * 100)
                );
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border-2 px-4 py-3 ${
                      q.completed
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : 'border-[#EFE2C8] bg-[#FFF9EE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 font-black text-slate-800">
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 ${
                            q.completed ? 'text-emerald-500' : 'text-slate-300'
                          }`}
                        />
                        <span>{q.title}</span>
                      </div>
                      <span className="mono-font text-xs font-black text-amber-600">
                        +{q.rewardXp} 经验
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-500 mt-1 pl-7">
                      {q.desc}
                    </div>
                    <div className="mt-2 pl-7 flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-white border border-amber-200/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            q.completed ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="mono-font text-xs font-bold text-slate-500">
                        {q.current}/{q.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Visual Nintendo Enamel-Pin Medal Museum (30 Medals!) */}
      {showMedalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          onClick={() => setShowMedalModal(false)}
        >
          <div
            className="w-full max-w-4xl rounded-3xl border-2 border-[#EFE2C8] bg-white shadow-[0_10px_0_#E5D4B3,0_24px_48px_rgba(69,26,3,0.22)] overflow-hidden anim-tier-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#F5EBDA] bg-[#FFF9EE] px-6 py-4">
              <div>
                <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  乐园星光勋章馆（已点亮 {unlockedAchCount} /{' '}
                  {ACHIEVEMENTS.length}）
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  每解锁一枚星光徽章都会立刻获得额外经验奖励，集齐整面徽章墙吧！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMedalModal(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-900 cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="px-6 pt-4 pb-2 flex flex-wrap items-center gap-1.5">
              {MEDAL_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setMedalCategory(cat);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-all ${
                    medalCategory === cat
                      ? 'bg-[#FF5A5F] text-white shadow-[0_2px_0_#C81E2B]'
                      : 'bg-[#FFF9EE] border border-[#EFE2C8] text-slate-600 hover:border-amber-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="p-6 pt-3 max-h-[65dvh] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredMedals.map((ach) => {
                const unlocked = unlockedAchSet.has(ach.id);
                const IconComp = MEDAL_ICON_MAP[ach.icon];
                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl border-2 p-3.5 flex flex-col items-center text-center gap-2 transition-all ${
                      unlocked
                        ? 'border-amber-300 bg-gradient-to-b from-amber-50/90 to-white shadow-[0_4px_0_#FDE68A]'
                        : 'border-slate-200 bg-slate-50/80 opacity-70'
                    }`}
                  >
                    {/* Tactile Circular Enamel Pin Emblem */}
                    <div
                      className={`relative w-14 h-14 rounded-full border-[3px] flex items-center justify-center shadow-md ${
                        unlocked
                          ? `bg-gradient-to-br ${ach.pinBg} text-white`
                          : 'bg-slate-200 border-slate-300 text-slate-400'
                      }`}
                    >
                      {unlocked ? (
                        <IconComp className="w-7 h-7 drop-shadow-sm" />
                      ) : (
                        <Lock className="w-6 h-6" />
                      )}
                      {unlocked && (
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white border-2 border-amber-400 flex items-center justify-center">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        </span>
                      )}
                    </div>

                    <div className="w-full">
                      <div
                        className={`text-sm font-black truncate ${
                          unlocked ? 'text-slate-800' : 'text-slate-500'
                        }`}
                      >
                        {ach.title}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 mt-0.5 line-clamp-2 min-h-[2rem]">
                        {ach.desc}
                      </div>
                    </div>

                    <span
                      className={`mono-font mt-auto rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                        unlocked
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-200/80 text-slate-500'
                      }`}
                    >
                      +{ach.rewardXp} 经验
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
