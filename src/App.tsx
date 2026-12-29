import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Crown,
  Flame,
  Home,
  Keyboard,
  Monitor,
  Music,
  Search,
  Settings as SettingsIcon,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CharLookupView } from './components/CharLookupView';
import { CodexView } from './components/CodexView';
import { DojoHall } from './components/DojoHall';
import { FlowArena } from './components/FlowArena';
import { ForgeArena } from './components/ForgeArena';
import {
  type FeverTier,
  ParticleCanvas,
  type ParticleCanvasHandle,
} from './components/ParticleCanvas';
import { SettingsDialog } from './components/SettingsDialog';
import type { AchievementDef } from './engine/achievements';
import type { ForgeCharacter } from './engine/forgeData';
import {
  buildChapterRun,
  getChapters,
  getDojoRankInfo,
  getRecommendedNextRun,
} from './engine/progression';
import { loadState, reconcileTimeDecay, saveState } from './engine/scheduler';
import { soundEngine } from './engine/sound';
import type {
  GameMode,
  PersistedState,
  RouteType,
  RunConfig,
} from './engine/types';

function detectMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(max-width: 767px)').matches;
}

export function App() {
  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileViewport());
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [mode, setMode] = useState<GameMode>(() =>
    detectMobileViewport() ? 'lookup' : 'home'
  );
  const [feverTier, setFeverTier] = useState<FeverTier>(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [achToast, setAchToast] = useState<AchievementDef | null>(null);
  const [pendingForgeDrill, setPendingForgeDrill] = useState<
    ForgeCharacter[] | null
  >(null);
  const [runConfig, setRunConfig] = useState<RunConfig>(() => {
    const initial = loadState();
    return getRecommendedNextRun(initial).config;
  });
  const particleRef = useRef<ParticleCanvasHandle | null>(null);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    soundEngine.configure(
      state.settings.volume,
      state.settings.muted,
      state.settings.bgmEnabled
    );
  }, [state.settings.volume, state.settings.muted, state.settings.bgmEnabled]);

  useEffect(() => {
    const id = window.setTimeout(() => saveState(state), 600);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const flush = () => saveState(stateRef.current);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setState((prev) => reconcileTimeDecay(prev));
      }
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const rankInfo = useMemo(() => getDojoRankInfo(state), [state]);

  const toggleMute = () => {
    const muted = !state.settings.muted;
    soundEngine.configure(state.settings.volume, muted, state.settings.bgmEnabled);
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted },
    }));
  };

  const toggleBgm = () => {
    const bgmEnabled = !state.settings.bgmEnabled;
    soundEngine.configure(state.settings.volume, state.settings.muted, bgmEnabled);
    soundEngine.playUiTick();
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, bgmEnabled },
    }));
  };

  const handleAchievementsUnlocked = useCallback((defs: AchievementDef[]) => {
    if (defs.length === 0) return;
    soundEngine.playComboMilestone();
    setAchToast(defs[0]);
    window.setTimeout(() => setAchToast(null), 3600);
  }, []);

  const handleModeChange = (nextMode: GameMode) => {
    soundEngine.playUiTick();
    setFeverTier(0);
    setMode(nextMode);
  };

  const handleRouteChange = (route: RouteType) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, route },
    }));
  };

  const handleEquipWeapon = useCallback((weaponIndex: number) => {
    soundEngine.playUnlock();
    setState((prev) => ({
      ...prev,
      equippedWeaponIndex: weaponIndex,
    }));
  }, []);

  const handleLaunchRun = useCallback((config: RunConfig) => {
    setRunConfig(config);
    setFeverTier(0);
    setMode('arena');
  }, []);

  const recommendedNext = useMemo(
    () => getRecommendedNextRun(state, { currentRunConfig: runConfig }),
    [state, runConfig]
  );

  const handleRecommendedNext = useCallback(() => {
    const next = getRecommendedNextRun(stateRef.current, {
      currentRunConfig: runConfig,
    });
    handleLaunchRun(next.config);
  }, [handleLaunchRun, runConfig]);

  const handleNextChapter = useCallback(() => {
    const chapters = getChapters(stateRef.current);
    const currentIdx = runConfig.chapterIndex;
    const nextCh =
      (currentIdx
        ? chapters.find((c) => c.index === currentIdx + 1)
        : chapters.find((c) => c.status === 'active')) ?? chapters[0];
    if (nextCh) {
      soundEngine.playUiTick();
      handleLaunchRun(buildChapterRun(nextCh, stateRef.current));
    }
  }, [handleLaunchRun, runConfig.chapterIndex]);

  const auraClass = `aura-tier-${feverTier}`;

  return (
    <div className={`min-h-dvh tiger-grid-bg ${auraClass} flex flex-col`}>
      <ParticleCanvas
        ref={particleRef}
        enabled={state.settings.particles}
        feverTier={feverTier}
      />

      {/* Global Achievement Unlock Toast */}
      {achToast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3.5 rounded-3xl border-2 border-amber-300 bg-white/98 px-5 py-3.5 shadow-[0_6px_0_#EAB308,0_14px_30px_rgba(234,179,8,0.28)] anim-tier-pop"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 border-2 border-amber-200 flex items-center justify-center shrink-0 shadow-sm">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-[11px] font-extrabold text-amber-600 tracking-wider">
              勋章解锁 · +{achToast.rewardXp} 经验
            </div>
            <div className="text-sm font-black text-slate-800">
              {achToast.title}
            </div>
            <div className="text-xs text-slate-500">{achToast.desc}</div>
          </div>
        </div>
      )}

      {/* Top Navigation Bar — Tactile Nintendo Switch Arcade Console Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#E7D4B1] bg-gradient-to-b from-white/96 via-[#FFFDF7]/95 to-[#FFF7E8]/94 backdrop-blur-md shadow-[0_4px_0_rgba(228,207,175,0.6),0_10px_24px_rgba(146,108,56,0.09)]">
        <div className="max-w-[1720px] mx-auto px-3.5 sm:px-8 xl:px-12 h-14 md:h-16 flex items-center justify-between gap-2.5 md:gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleModeChange(isMobile ? 'lookup' : 'home')}
            className="flex items-center gap-2.5 md:gap-3 text-left cursor-pointer group shrink-0"
          >
            <div className="relative w-9 h-9 md:w-10 md:h-10 rounded-2xl bg-gradient-to-b from-[#FF6B70] via-[#F03644] to-[#D61F2F] border-2 border-[#B91C26] flex items-center justify-center font-black text-white text-lg md:text-xl shadow-[inset_0_2px_0_rgba(255,255,255,0.4),0_3px_0_#9F1620,0_6px_14px_rgba(230,46,61,0.28)] group-hover:-translate-y-0.5 group-hover:scale-105 transition-all">
              虎
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-amber-300 border-2 border-white shadow-sm"
              />
            </div>
            <div className="leading-tight">
              <div className="font-black text-sm sm:text-base md:text-lg text-slate-900 tracking-tight flex items-center gap-1.5">
                <span>虎码乐园</span>
                <span className="hidden sm:inline-block rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-black text-amber-700 leading-none">
                  DOJO
                </span>
              </div>
              <div className="text-[10px] md:text-[11px] font-extrabold text-[#E62E3D] tracking-wider md:tracking-widest">
                {isMobile ? '随身查字 · 字根速查' : '节奏字根 · 快乐大冒险'}
              </div>
            </div>
          </button>

          {/* Mobile 2-Tab Navigation (查字 + 26键地图) */}
          <nav
            aria-label="移动端主导航"
            className="flex md:hidden items-center rounded-2xl border-2 border-[#E6D1AE] bg-[#F7EBD5]/90 p-1 gap-1 shadow-[inset_0_2px_4px_rgba(161,120,62,0.16)]"
          >
            {(
              [
                ['lookup', '查字', Search],
                ['codex', '26键图', BookOpen],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleModeChange(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-[#FF6B70] to-[#E62E3D] text-white border border-[#B91C26] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_2px_0_#A61823]'
                      : 'text-slate-600 border border-transparent hover:text-slate-900 hover:bg-white/85'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop 4-Tab Console Deck Navigation */}
          <nav
            aria-label="主导航"
            className="hidden md:flex items-center rounded-2xl border-2 border-[#E6D1AE] bg-[#F7EBD5]/90 p-1 gap-1 shadow-[inset_0_2px_4px_rgba(161,120,62,0.16)]"
          >
            {(
              [
                ['home', '冒险广场', Home],
                ['forge', '打字道场', Keyboard],
                ['lookup', '查字', Search],
                ['codex', '26键地图', BookOpen],
              ] as const
            ).map(([key, label, Icon]) => {
              const active =
                key === 'home'
                  ? mode === 'home' || mode === 'arena'
                  : mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleModeChange(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 sm:px-5 py-1.5 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-[#FF6B70] to-[#E62E3D] text-white border border-[#B91C26] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_3px_0_#A61823]'
                      : 'text-slate-600 border border-transparent hover:text-slate-900 hover:bg-white/85'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Desktop Profile + Audio + Settings (hidden on mobile for clean lookup chrome) */}
          <div className="hidden md:flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-2.5 rounded-2xl border-2 border-[#E9D4B0] bg-gradient-to-b from-white to-[#FFF8EA] px-3.5 py-1.5 text-xs shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_3px_0_#E3CCA5]">
              <Crown
                className="w-4 h-4 shrink-0"
                style={{ color: rankInfo.current.accentColor }}
              />
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-black text-slate-800">
                    {rankInfo.current.danLabel}
                  </span>
                  <span className="mono-font text-[10px] font-extrabold text-amber-600">
                    {state.stats.totalXp} XP
                  </span>
                </div>
                <div className="w-20 h-1.5 rounded-full bg-amber-100 overflow-hidden border border-amber-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(8, Math.round(rankInfo.progressPct)))}%` }}
                  />
                </div>
              </div>
              <span className="h-5 w-px bg-[#EFE2C8]" />
              <div className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span className="mono-font font-black text-orange-600">
                  {state.stats.streakDays}天
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleBgm}
              aria-label={state.settings.bgmEnabled ? '关闭背景音乐' : '开启背景音乐'}
              title={state.settings.bgmEnabled ? '乐园背景音乐：开' : '乐园背景音乐：关'}
              className={`rounded-2xl border-2 p-2.5 cursor-pointer transition-all ${
                state.settings.bgmEnabled && !state.settings.muted
                  ? 'border-amber-300 bg-amber-50 text-amber-600 shadow-[0_2px_0_#FCD34D] hover:bg-amber-100'
                  : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={state.settings.muted ? '开启音效' : '静音'}
              className="rounded-2xl border-2 border-slate-200 bg-white p-2.5 text-slate-600 shadow-[0_2px_0_#E2E8F0] hover:border-sky-300 hover:text-sky-600 cursor-pointer transition-all"
            >
              {state.settings.muted ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-sky-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setSettingsOpen(true);
              }}
              aria-label="打开设置"
              className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-[0_2px_0_#E2E8F0] hover:border-amber-300 hover:text-slate-900 cursor-pointer transition-all"
            >
              <SettingsIcon className="w-4 h-4" />
              <span className="hidden sm:inline">设置</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto px-3 sm:px-6 xl:px-10 pt-2.5 pb-4 flex flex-col">
        {isMobile && (mode === 'home' || mode === 'arena' || mode === 'forge') ? (
          <div className="nintendo-card max-w-md w-full mx-auto my-6 p-6 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-center justify-center text-amber-600 shadow-[0_3px_0_#FCD34D]">
              <Monitor className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">
                键盘训练请在电脑端体验
              </h2>
              <p className="text-xs font-medium text-slate-500 mt-1.5 leading-relaxed">
                冒险广场与打字道场需要实体键盘练肌肉记忆；在手机上可以随时使用「虎码查字」与「26 键字根图」。
              </p>
            </div>
            <div className="flex flex-col w-full gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleModeChange('lookup')}
                className="nintendo-btn-red w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black cursor-pointer"
              >
                <Search className="w-4 h-4" />
                前往虎码查字
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('codex')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] py-2.5 text-sm font-black text-slate-700 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-amber-600" />
                浏览 26 键字根图
              </button>
            </div>
          </div>
        ) : null}

        {!isMobile && mode === 'home' && (
          <DojoHall
            state={state}
            onStartRun={handleLaunchRun}
            onRouteChange={handleRouteChange}
            onEquipWeapon={handleEquipWeapon}
            onOpenCodex={() => handleModeChange('codex')}
            onOpenForge={() => handleModeChange('forge')}
          />
        )}

        {!isMobile && mode === 'arena' && (
          <FlowArena
            state={state}
            onStateChange={setState}
            particleRef={particleRef}
            runConfig={runConfig}
            onFeverTierChange={setFeverTier}
            modalOpen={settingsOpen}
            onReturnHome={() => handleModeChange('home')}
            onLaunchRun={handleLaunchRun}
            onNextChapter={
              runConfig.mode === 'trial' ? handleNextChapter : undefined
            }
            onRecommendedNext={handleRecommendedNext}
            recommendedLabel={recommendedNext.label}
            onOpenForge={() => handleModeChange('forge')}
            onAchievementsUnlocked={handleAchievementsUnlocked}
          />
        )}

        {!isMobile && mode === 'forge' && (
          <ForgeArena
            state={state}
            onStateChange={setState}
            particleRef={particleRef}
            onFeverTierChange={setFeverTier}
            modalOpen={settingsOpen}
            initialDrillChars={pendingForgeDrill}
            onConsumeInitialDrill={() => setPendingForgeDrill(null)}
            onOpenLookup={() => handleModeChange('lookup')}
            onAchievementsUnlocked={handleAchievementsUnlocked}
          />
        )}

        {mode === 'lookup' && (
          <CharLookupView
            state={state}
            isMobile={isMobile}
            onPracticeChars={(chars) => {
              if (isMobile) return;
              setPendingForgeDrill(chars);
              setFeverTier(0);
              setMode('forge');
            }}
          />
        )}

        {mode === 'codex' && (
          <CodexView
            state={state}
            isMobile={isMobile}
            onLaunchRun={handleLaunchRun}
          />
        )}
      </main>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onStateChange={setState}
      />
    </div>
  );
}

export default App;
