import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpenText,
  Eye,
  EyeOff,
  Keyboard,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../../engine/sound';
import type { HintLevel, TypingArenaMode } from '../../engine/typingData';
import type { FeverTier } from '../ParticleCanvas';

export const TYPING_MODE_META: Array<{
  id: TypingArenaMode;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'shortcode',
    label: '简码快闪',
    sub: '一简/二简肌肉记忆',
    icon: Zap,
  },
  {
    id: 'char_drill',
    label: '单字精炼',
    sub: '已学字根 + 高频拆字 + 易错回炉',
    icon: Target,
  },
  {
    id: 'passage',
    label: '句段连打',
    sub: '真实语境 + 自选文章 + 自定义',
    icon: BookOpenText,
  },
  {
    id: 'sprint',
    label: '60秒极速',
    sub: '计时冲刺刷新 PB',
    icon: Timer,
  },
];

interface TypingTopBarProps {
  arenaMode: TypingArenaMode;
  onSelectMode: (mode: TypingArenaMode) => void;
  // Live telemetry
  liveCpm: number;
  liveAccuracy: number;
  combo: number;
  feverTier: FeverTier;
  sprintTimeLeft: number;
  comboBadgeRef: React.RefObject<HTMLDivElement | null>;
  // Session controls
  sessionActive: boolean;
  paused: boolean;
  onTogglePause: () => void;
  onRestart: () => void;
  // Unified preferences
  hintLevel: HintLevel;
  onChangeHintLevel: (next: HintLevel) => void;
  forgeMode: 'hybrid' | 'fullOnly';
  onChangeForgeMode: (next: 'hybrid' | 'fullOnly') => void;
  showKeyboard: boolean;
  onToggleKeyboard: () => void;
}

export const TypingTopBar: React.FC<TypingTopBarProps> = ({
  arenaMode,
  onSelectMode,
  liveCpm,
  liveAccuracy,
  combo,
  feverTier,
  sprintTimeLeft,
  comboBadgeRef,
  sessionActive,
  paused,
  onTogglePause,
  onRestart,
  hintLevel,
  onChangeHintLevel,
  forgeMode,
  onChangeForgeMode,
  showKeyboard,
  onToggleKeyboard,
}) => {
  const [prefsOpen, setPrefsOpen] = useState(false);
  const prefsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!prefsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (prefsRef.current && !prefsRef.current.contains(e.target as Node)) {
        setPrefsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setPrefsOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [prefsOpen]);

  const isShortcodeMode = arenaMode === 'shortcode';

  return (
    <div className="nintendo-card px-3.5 sm:px-4 py-2 flex flex-col gap-1.5 max-w-[1440px] w-full mx-auto">
      {/* Row 1: Mode Switcher + Compact Telemetry + Unified Preferences */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* 4-Mode Switcher */}
        <div
          role="tablist"
          aria-label="打字训练模式"
          className="flex flex-wrap items-center rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] p-0.5 gap-0.5"
        >
          {TYPING_MODE_META.map((m) => {
            const Icon = m.icon;
            const active = arenaMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playUiTick();
                  onSelectMode(m.id);
                }}
                title={m.sub}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs sm:text-sm font-black cursor-pointer transition-all ${
                  active
                    ? 'bg-[#FF5A5F] text-white shadow-[0_2px_0_#C81E2B]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Telemetry + Compact Utility Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {arenaMode === 'sprint' && (
            <div
              className={`rounded-xl border-2 px-2.5 py-0.5 transition-colors ${
                sprintTimeLeft <= 10
                  ? 'border-rose-400 bg-rose-50 text-rose-600 animate-pulse'
                  : 'border-amber-300 bg-amber-50/80 text-amber-800'
              }`}
            >
              <span className="mono-font text-sm font-black">
                ⏱ {sprintTimeLeft}s
              </span>
            </div>
          )}

          <div className="rounded-xl bg-[#FFF9EE] border border-amber-200 px-2.5 py-1 text-xs font-black text-amber-700">
            <span className="mono-font text-sm">{liveCpm}</span> 字/分
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-black text-emerald-700">
            准确 <span className="mono-font text-sm">{liveAccuracy}%</span>
          </div>

          <div
            ref={comboBadgeRef}
            className={`rounded-xl border-2 px-2.5 py-0.5 text-xs font-black transition-all ${
              feverTier >= 3
                ? 'border-sky-400 bg-gradient-to-b from-sky-100 to-cyan-100 text-sky-800 shadow-[0_2px_0_#38BDF8]'
                : feverTier >= 2
                  ? 'border-rose-400 bg-gradient-to-b from-rose-100 to-orange-100 text-rose-800 shadow-[0_2px_0_#FB7185]'
                  : feverTier >= 1
                    ? 'border-amber-400 bg-gradient-to-b from-amber-100 to-yellow-100 text-amber-900 shadow-[0_2px_0_#F59E0B]'
                    : 'border-sky-200 bg-sky-50 text-sky-700'
            }`}
          >
            {feverTier >= 3
              ? '🌈 '
              : feverTier >= 2
                ? '🔥 '
                : feverTier >= 1
                  ? '⚡ '
                  : ''}
            连击{' '}
            <span
              key={combo}
              className={`mono-font text-sm inline-block ${combo > 0 ? 'anim-combo-pop' : ''}`}
            >
              {combo}
            </span>
          </div>

          <span className="hidden sm:inline-block h-4 w-px bg-[#EFE2C8]" />

          {/* Unified Training Preferences Popover */}
          <div ref={prefsRef} className="relative">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setPrefsOpen((v) => !v);
              }}
              aria-expanded={prefsOpen}
              title="训练偏好：提示级别、简全码规则、战斗舞台、虚拟键盘"
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-colors ${
                prefsOpen
                  ? 'border-amber-400 bg-amber-100 text-amber-900'
                  : 'border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">训练偏好</span>
            </button>

            {prefsOpen && (
              <div className="absolute right-0 top-full mt-2 z-40 w-80 rounded-2xl border-2 border-[#E7D4B1] bg-white p-3.5 shadow-[0_8px_0_rgba(228,207,175,0.65),0_20px_40px_rgba(69,26,3,0.18)] flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-[#F5EBDA] pb-2">
                  <span className="text-xs font-black text-slate-800">
                    打字道场 · 训练偏好
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    自动保存
                  </span>
                </div>

                {/* 1. Hint Level */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                    <span>编码提示（快捷键 Tab）</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#EFE2C8] bg-[#FFF9EE] p-1">
                    {(
                      [
                        ['full', '全开', Lightbulb],
                        ['partsOnly', '仅拆解', Eye],
                        ['blind', '纯盲打', EyeOff],
                      ] as const
                    ).map(([lvl, label, Icon]) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          soundEngine.playUiTick();
                          onChangeHintLevel(lvl);
                        }}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                          hintLevel === lvl
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Shortcode vs Full-code Rule */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                    <span>编码上屏策略</span>
                    {isShortcodeMode && (
                      <span className="text-[10px] font-bold text-emerald-600">
                        简码模式已自动开启简码
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#EFE2C8] bg-[#FFF9EE] p-1">
                    {(
                      [
                        ['hybrid', '简全双轨（推荐）'],
                        ['fullOnly', '强制纯全码'],
                      ] as const
                    ).map(([m, label]) => {
                      const effectiveMode = isShortcodeMode
                        ? 'hybrid'
                        : forgeMode;
                      const disabled = isShortcodeMode && m === 'fullOnly';
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            soundEngine.playUiTick();
                            onChangeForgeMode(m);
                          }}
                          className={`rounded-lg py-1.5 text-xs font-extrabold transition-colors ${
                            effectiveMode === m
                              ? 'bg-emerald-500 text-white shadow-sm'
                              : disabled
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-600 hover:bg-white cursor-pointer'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Toggle Switches */}
                <div className="flex flex-col gap-1.5 pt-1 border-t border-[#F5EBDA]">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      onToggleKeyboard();
                    }}
                    className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[#FFF9EE] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Keyboard className="w-4 h-4 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-xs font-black text-slate-800">
                          屏幕虚拟键盘
                        </div>
                        <div className="text-[11px] font-medium text-slate-400">
                          键位高亮引导与波纹反馈
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-black shrink-0 ${
                        showKeyboard
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {showKeyboard ? '开' : '关'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!sessionActive}
            onClick={onTogglePause}
            title={
              !sessionActive
                ? '开始打字后可暂停计时 (Esc)'
                : paused
                  ? '继续训练 (Esc)'
                  : '暂停计时 (Esc)'
            }
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition-colors ${
              !sessionActive
                ? 'border-[#EFE2C8] bg-white/60 text-slate-300 cursor-default'
                : paused
                  ? 'border-emerald-400 bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer'
                  : 'border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer'
            }`}
          >
            {paused ? (
              <Play className="w-3.5 h-3.5" />
            ) : (
              <Pause className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{paused ? '继续' : '暂停'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              onRestart();
            }}
            title="重开本局"
            className="inline-flex items-center gap-1 rounded-xl border border-[#EFE2C8] bg-white px-2.5 py-1 text-xs font-extrabold text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">重开</span>
          </button>
        </div>
      </div>
    </div>
  );
};
