import React from 'react';

const ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const KEY_POS: Record<string, { row: number; col: number }> = {};
ROWS.forEach((r, rowIdx) => {
  r.forEach((k, colIdx) => {
    KEY_POS[k] = { row: rowIdx, col: colIdx + rowIdx * 0.35 };
  });
});

const FINGER_ACCENT: Record<string, string> = {
  q: 'border-t-rose-400', a: 'border-t-rose-400', z: 'border-t-rose-400',
  w: 'border-t-orange-400', s: 'border-t-orange-400', x: 'border-t-orange-400',
  e: 'border-t-amber-400', d: 'border-t-amber-400', c: 'border-t-amber-400',
  r: 'border-t-emerald-500', f: 'border-t-emerald-500', v: 'border-t-emerald-500',
  t: 'border-t-emerald-500', g: 'border-t-emerald-500', b: 'border-t-emerald-500',
  y: 'border-t-cyan-500', h: 'border-t-cyan-500', n: 'border-t-cyan-500',
  u: 'border-t-cyan-500', j: 'border-t-cyan-500', m: 'border-t-cyan-500',
  i: 'border-t-sky-500', k: 'border-t-sky-500',
  o: 'border-t-indigo-400', l: 'border-t-indigo-400',
  p: 'border-t-violet-400',
};

const FINGER_LABEL: Record<string, string> = {
  q: '左小', a: '左小', z: '左小',
  w: '左无', s: '左无', x: '左无',
  e: '左中', d: '左中', c: '左中',
  r: '左食', f: '左食', v: '左食', t: '左食', g: '左食', b: '左食',
  y: '右食', h: '右食', n: '右食', u: '右食', j: '右食', m: '右食',
  i: '右中', k: '右中',
  o: '右无', l: '右无',
  p: '右小',
};

export interface KeyWaveOrigin {
  key: string;
  seq: number;
  color: 'amber' | 'cyan' | 'rose';
}

interface VirtualKeyboardProps {
  activePressedKey?: string | null;
  highlightBigKey?: string | null;
  highlightSmallKey?: string | null;
  errorKey?: string | null;
  waveOrigin?: KeyWaveOrigin | null;
  sweepSeq?: number;
  heatmap?: Record<
    string,
    { avgScore: number; unlocked: number; mastered: number; total: number }
  >;
  selectedFilterKey?: string | null;
  onKeyClick?: (key: string) => void;
  showSpaceBar?: boolean;
  highlightSpace?: boolean;
  activeSpacePressed?: boolean;
  spaceLabel?: string;
  onSpaceClick?: () => void;
  compact?: boolean;
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = React.memo(({
  activePressedKey,
  highlightBigKey,
  highlightSmallKey,
  errorKey,
  waveOrigin,
  sweepSeq = 0,
  heatmap,
  selectedFilterKey,
  onKeyClick,
  showSpaceBar = false,
  highlightSpace = false,
  activeSpacePressed = false,
  spaceLabel,
  onSpaceClick,
  compact = false,
}) => {
  const originPos = waveOrigin ? KEY_POS[waveOrigin.key] : null;

  return (
    <div
      className={`keyboard-deck select-none w-full mx-auto flex flex-col ${
        compact
          ? 'max-w-4xl xl:max-w-5xl gap-1 sm:gap-1.5 p-2 sm:p-3'
          : 'max-w-5xl 2xl:max-w-[1160px] gap-1.5 sm:gap-2 p-3 sm:p-4'
      }`}
      aria-label="26键虎码键盘"
    >
      {ROWS.map((row, rowIdx) => (
        <div
          key={rowIdx}
          className="flex justify-center gap-1.5 sm:gap-2 xl:gap-2.5"
          style={{
            paddingLeft: rowIdx === 1 ? '1.35rem' : rowIdx === 2 ? '2.7rem' : '0',
          }}
        >
          {row.map((k) => {
            const isPressed = activePressedKey === k;
            const isBig = highlightBigKey === k;
            const isSmall = highlightSmallKey === k;
            const isErr = errorKey === k;
            const isSelected = selectedFilterKey === k;
            const heat = heatmap?.[k];

            let bgStyle =
              'bg-gradient-to-b from-white to-[#FFFBF2] border-[#D6C19E] border-b-[#B5996D] text-slate-800 shadow-[inset_0_2px_0_rgba(255,255,255,0.9)]';
            if (isErr) {
              bgStyle =
                'bg-[#FF5A5F] border-rose-600 border-b-rose-800 text-white shadow-[0_4px_14px_rgba(244,63,94,0.35)]';
            } else if (isBig && isSmall) {
              bgStyle =
                'bg-gradient-to-br from-amber-300 to-sky-300 border-amber-600 border-b-sky-700 text-slate-900 shadow-[0_4px_14px_rgba(245,158,11,0.35)] anim-key-pulse';
            } else if (isBig) {
              bgStyle =
                'bg-[#FFD43B] border-amber-500 border-b-amber-700 text-amber-950 shadow-[0_4px_14px_rgba(245,158,11,0.38)] anim-key-pulse';
            } else if (isSmall) {
              bgStyle =
                'bg-[#38BDF8] border-sky-600 border-b-sky-800 text-white shadow-[0_4px_14px_rgba(14,165,233,0.35)] anim-key-pulse';
            } else if (isSelected) {
              bgStyle =
                'bg-amber-100 border-amber-500 border-b-amber-700 text-amber-950 shadow-[0_3px_10px_rgba(245,158,11,0.28)]';
            } else if (heat) {
              if (heat.avgScore >= 0.75) {
                bgStyle =
                  'bg-emerald-50 border-emerald-500 border-b-emerald-600 text-emerald-900';
              } else if (heat.avgScore >= 0.45) {
                bgStyle =
                  'bg-amber-50 border-amber-500 border-b-amber-600 text-amber-900';
              } else if (heat.unlocked > 0) {
                bgStyle =
                  'bg-sky-50 border-sky-500 border-b-sky-600 text-sky-900';
              } else {
                bgStyle =
                  'bg-[#FAF4E8] border-[#D5C3A5] border-b-[#BCA582] text-slate-500';
              }
            }

            // Compute radial wavefront & left-to-right milestone sweep independently
            const pos = KEY_POS[k];
            let radialClass = '';
            let radialDelayMs = 0;
            if (originPos && waveOrigin) {
              const dist = Math.hypot(pos.row - originPos.row, pos.col - originPos.col);
              if (dist <= 4.5) {
                radialClass =
                  waveOrigin.color === 'cyan'
                    ? 'anim-key-wave-cyan'
                    : waveOrigin.color === 'rose'
                      ? 'anim-key-wave-rose'
                      : 'anim-key-wave-amber';
                radialDelayMs = Math.round(dist * 26);
              }
            }
            const sweepDelayMs = Math.round(pos.col * 22);

            const isHome = k === 'f' || k === 'j';

            return (
              <button
                key={k}
                data-key={k}
                type="button"
                onClick={() => onKeyClick?.(k)}
                className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-t-[3px] transition-all duration-75 cursor-pointer ${
                  FINGER_ACCENT[k]
                } ${bgStyle} ${
                  compact
                    ? 'h-9 sm:h-10 xl:h-11 flex-1 max-w-[3.8rem] xl:max-w-[4.4rem]'
                    : 'h-10 sm:h-11 xl:h-12 2xl:h-[3.35rem] flex-1 max-w-[4.6rem] xl:max-w-[5.4rem] 2xl:max-w-[6rem]'
                } ${
                  isPressed
                    ? 'translate-y-[3px] border-b-2 scale-[0.96] brightness-95 shadow-[0_2px_10px_rgba(245,158,11,0.3)]'
                    : 'border-b-[4px] hover:brightness-[0.98]'
                }`}
              >
                {radialClass && waveOrigin && (
                  <span
                    key={`radial-${waveOrigin.seq}`}
                    aria-hidden="true"
                    style={{ '--wave-delay': `${radialDelayMs}ms` } as React.CSSProperties}
                    className={`pointer-events-none absolute inset-0 rounded-xl ${radialClass}`}
                  />
                )}
                {sweepSeq > 0 && (
                  <span
                    key={`sweep-${sweepSeq}`}
                    aria-hidden="true"
                    style={{ '--wave-delay': `${sweepDelayMs}ms` } as React.CSSProperties}
                    className="pointer-events-none absolute inset-0 rounded-xl anim-key-wave-cyan"
                  />
                )}

                <span
                  className={`mono-font font-bold uppercase leading-none ${
                    compact
                      ? 'text-base xl:text-lg'
                      : 'text-lg sm:text-xl xl:text-xl 2xl:text-2xl'
                  }`}
                >
                  {k}
                </span>

                {(isBig || isSmall) && (
                  <span className="mt-1 text-[10px] xl:text-[11px] font-semibold tracking-tight leading-none opacity-95">
                    {isBig && isSmall
                      ? '大/小'
                      : isBig
                        ? `大·${FINGER_LABEL[k]}`
                        : `小·${FINGER_LABEL[k]}`}
                  </span>
                )}

                {!isBig && !isSmall && heat && (
                  <span className="mt-1 text-[10px] xl:text-[11px] mono-font opacity-75 leading-none">
                    {heat.mastered}/{heat.total}
                  </span>
                )}

                {isHome && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 w-3 h-0.5 rounded-full bg-slate-400/70"
                  />
                )}
              </button>
            );
          })}
        </div>
      ))}
      {showSpaceBar && (
        <div className="flex justify-center pt-0.5">
          <button
            data-key="space"
            type="button"
            onClick={() => onSpaceClick?.()}
            className={`relative flex items-center justify-center gap-2 rounded-xl border-2 border-t-[3px] border-t-emerald-400 transition-all duration-75 cursor-pointer w-64 sm:w-80 xl:w-96 ${
              compact
                ? 'h-9 sm:h-10 xl:h-11'
                : 'h-10 sm:h-11 xl:h-12'
            } ${
              highlightSpace
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-500 border-emerald-600 border-b-emerald-800 text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.4),0_4px_14px_rgba(16,185,129,0.4)] anim-key-pulse'
                : 'bg-gradient-to-b from-white to-[#FFFBF2] border-[#D6C19E] border-b-[#B5996D] text-slate-600 shadow-[inset_0_2px_0_rgba(255,255,255,0.9)]'
            } ${
              activeSpacePressed
                ? 'translate-y-[3px] border-b-2 scale-[0.98] brightness-95'
                : 'border-b-[4px] hover:brightness-[0.98]'
            }`}
          >
            <span className="mono-font text-xs sm:text-sm font-black tracking-wider">
              {spaceLabel ?? 'SPACE ␣'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
});

VirtualKeyboard.displayName = 'VirtualKeyboard';
