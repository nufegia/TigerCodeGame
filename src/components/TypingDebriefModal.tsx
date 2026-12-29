import React, { useEffect } from 'react';
import {
  ArrowUpRight,
  Flame,
  Gauge,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../engine/sound';
import type { ForgeCharacter } from '../engine/forgeData';
import type { TypingDebriefData } from '../engine/typingData';

interface TypingDebriefModalProps {
  debrief: TypingDebriefData | null;
  onClose: () => void;
  onReplay: () => void;
  onNext?: () => void;
  nextLabel?: string;
  onDrillWeakChars?: (chars: ForgeCharacter[]) => void;
}

export const TypingDebriefModal: React.FC<TypingDebriefModalProps> = ({
  debrief,
  onClose,
  onReplay,
  onNext,
  nextLabel,
  onDrillWeakChars,
}) => {
  useEffect(() => {
    if (!debrief) return;
    const isHigh = debrief.grade === 'S+' || debrief.grade === 'S';
    soundEngine.playDebriefIntro(
      debrief.grade === 'S+' || debrief.isNewBestCpm || debrief.isNewBestSprint
        ? 'legendary'
        : isHigh || debrief.grade === 'A'
          ? 'victory'
          : 'gentle_encourage'
    );
    const t1 = window.setTimeout(() => {
      soundEngine.playDebriefGradeStamp(
        isHigh ? 'high' : debrief.grade === 'A' ? 'mid' : 'low'
      );
    }, 220);
    const t2 =
      debrief.isNewBestCpm || debrief.isNewBestSprint
        ? window.setTimeout(() => {
            soundEngine.playRecordBreak();
          }, 420)
        : null;
    return () => {
      window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
    };
  }, [debrief]);

  useEffect(() => {
    if (!debrief) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        soundEngine.playUiTick();
        onClose();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        soundEngine.playUiTick();
        if (onNext) onNext();
        else onReplay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [debrief, onClose, onNext, onReplay]);

  if (!debrief) return null;

  const durationSec = Math.max(1, Math.round(debrief.durationMs / 1000));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl border-2 border-[#EFE2C8] bg-white shadow-[0_10px_0_#E5D4B3,0_24px_48px_rgba(69,26,3,0.24)] overflow-hidden anim-tier-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative flex items-center justify-between border-b-2 border-[#F5EBDA] bg-gradient-to-r from-[#FFF9EE] via-amber-50/80 to-[#FFF9EE] px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-black tracking-tight shrink-0 ${debrief.gradeCls}`}
            >
              {debrief.grade}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-slate-800">
                  {debrief.modeTitle} · 结算战报
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${debrief.speedTier.cls}`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  {debrief.speedTier.label}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                <span>
                  完成 {debrief.charsCompleted} 字 · 用时 {durationSec} 秒
                </span>
                <span>·</span>
                <span className="text-amber-600 font-extrabold">
                  +{debrief.xpEarned} 经验
                </span>
                {debrief.newlyMasteredCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-600 font-extrabold">
                      新征服 +{debrief.newlyMasteredCount} 字
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              onClose();
            }}
            aria-label="关闭结算弹窗"
            className="rounded-xl border-2 border-[#EFE2C8] bg-white p-2 text-slate-500 hover:border-amber-300 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-5 max-h-[75vh] overflow-y-auto">
          {/* PB Celebration Banner */}
          {(debrief.isNewBestCpm || debrief.isNewBestSprint) && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-white flex items-center justify-center shadow-sm">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-black text-amber-700 tracking-wider">
                    NEW PERSONAL BEST!
                  </div>
                  <div className="text-sm font-black text-slate-800">
                    {debrief.isNewBestCpm
                      ? `刷新历史最快打字速度：${debrief.cpm} 字/分！`
                      : `刷新 60 秒冲刺纪录：${debrief.charsCompleted} 字！`}
                  </div>
                </div>
              </div>
              <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
            </div>
          )}

          {/* 4 Core Telemetry Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-3.5 text-center">
              <div className="text-xs font-bold text-amber-700">打字速度</div>
              <div className="mono-font text-2xl font-black text-amber-900 mt-0.5">
                {debrief.cpm}
                <span className="text-xs font-bold text-amber-700 ml-1">
                  字/分
                </span>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3.5 text-center">
              <div className="text-xs font-bold text-emerald-700">击键准确</div>
              <div className="mono-font text-2xl font-black text-emerald-800 mt-0.5">
                {debrief.accuracy}%
              </div>
            </div>

            <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/70 p-3.5 text-center">
              <div className="text-xs font-bold text-sky-700">简码直出</div>
              <div className="mono-font text-2xl font-black text-sky-800 mt-0.5">
                {debrief.shortRatio}%
              </div>
            </div>

            <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-3.5 text-center">
              <div className="text-xs font-bold text-violet-700">平均码长</div>
              <div className="mono-font text-2xl font-black text-violet-800 mt-0.5">
                {debrief.avgCodeLen.toFixed(2)}
                <span className="text-xs font-bold text-violet-600 ml-0.5">
                  键
                </span>
              </div>
            </div>
          </div>

          {/* Secondary Highlights Strip */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-600 rounded-2xl border border-[#EFE2C8] bg-[#FFFDF8] px-4 py-2.5">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              最高连击{' '}
              <strong className="mono-font text-slate-800">
                {debrief.bestCombo}
              </strong>
            </span>
            <span className="text-amber-300">·</span>
            <span className="inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
              简码 {debrief.shortCommits} 字 / 全码 {debrief.fullCommits} 字
            </span>
            <span className="text-amber-300">·</span>
            <span>误击 {debrief.misses} 次</span>
          </div>

          {/* Pool Mastery Progress & Smart Advance Banner */}
          {debrief.poolProgress && debrief.poolProgress.total > 0 && (
            <div className="rounded-2xl border-2 border-[#EFE2C8] bg-[#FFFDF8] p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  题库进度 · {debrief.poolProgress.label}
                </span>
                <span className="mono-font text-emerald-700 font-black">
                  已掌握 {debrief.poolProgress.mastered}/
                  {debrief.poolProgress.total} ({debrief.poolProgress.pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-amber-100/80 overflow-hidden border border-amber-200/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(4, debrief.poolProgress.pct))}%`,
                  }}
                />
              </div>
              {debrief.nextStepSuggestion?.kind === 'advance_tier' && (
                <div className="flex items-center justify-between gap-2 pt-1 text-xs font-bold text-emerald-700">
                  <span>✨ {debrief.nextStepSuggestion.reason}</span>
                  {onNext && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTick();
                        onNext();
                      }}
                      className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-white hover:bg-emerald-600 cursor-pointer shrink-0"
                    >
                      {debrief.nextStepSuggestion.label}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Shortcode Opportunity Speed-Up Coaching */}
          {debrief.missedShortcodeHints.length > 0 && (
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/55 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs font-black text-emerald-800">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-emerald-600" />
                  提速小贴士：本局有 {debrief.missedShortcodeHints.length}{' '}
                  个字可直接简码上屏
                </span>
                <span className="text-[11px] font-bold text-emerald-600">
                  少敲 1~2 键更流畅
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {debrief.missedShortcodeHints.map((h) => (
                  <div
                    key={h.entry.char}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-2.5 py-1 text-xs"
                  >
                    <span className="text-lg font-normal text-slate-800 leading-none">
                      {h.entry.char}
                    </span>
                    <span className="mono-font text-[11px] font-bold text-slate-400 line-through uppercase">
                      {h.usedCode}
                    </span>
                    <span className="text-emerald-400 font-black">→</span>
                    <span className="mono-font text-xs font-black text-emerald-700 uppercase">
                      {h.shortestCode}␣
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Weak / Slow Characters Review */}
          {debrief.weakChars.length > 0 ? (
            <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/50 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 text-sm font-black text-rose-700">
                  <Target className="w-4 h-4" />
                  本局卡壳 / 易错字复盘（点击右侧可立即特训）
                </div>
                {onDrillWeakChars && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      onDrillWeakChars(debrief.weakChars.map((w) => w.entry));
                    }}
                    className="rounded-xl border-2 border-rose-300 bg-white px-3 py-1 text-xs font-black text-rose-600 shadow-[0_2px_0_#FDA4AF] hover:bg-rose-50 cursor-pointer"
                  >
                    专攻这 {debrief.weakChars.length} 字 →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {debrief.weakChars.map((w) => {
                  const sc = w.entry.shortCodes[0];
                  return (
                    <div
                      key={w.entry.char}
                      className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-normal text-slate-800 leading-none">
                          {w.entry.char}
                        </span>
                        <div className="leading-tight">
                          <div className="mono-font text-xs font-black uppercase text-amber-600">
                            {w.entry.code}
                          </div>
                          {sc && (
                            <div className="mono-font text-[11px] font-extrabold uppercase text-emerald-600">
                              简: {sc}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-bold text-slate-500">
                        {w.misses > 0 ? (
                          <div className="text-rose-500 font-extrabold">
                            错 {w.misses} 次
                          </div>
                        ) : (
                          <div>{(w.avgRtMs / 1000).toFixed(1)}s</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 px-4 py-3 text-center text-sm font-extrabold text-emerald-700">
              ✨ 本局零失误、行云流水！你的虎码肌肉记忆正在快速成形！
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onReplay();
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#EFE2C8] bg-[#FFF9EE] px-4 py-2.5 text-sm font-black text-slate-700 shadow-[0_3px_0_#E5D4B3] hover:bg-amber-50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              再打一局
            </button>

            {onNext && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  onNext();
                }}
                className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-sm font-black cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {nextLabel ?? '下一关挑战'} (Enter)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
