import React, { useMemo, useState } from 'react';
import {
  Crown,
  Flame,
  Search,
  Sparkles,
  Swords,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  buildKeyTerritoryRun,
  buildRevengeDrillRun,
  countConqueredKeys,
  findRadicalByCode,
  getKeyTerritoryTier,
} from '../engine/progression';
import {
  RADICALS,
  evaluateMastery,
  getDecayingRadicalIds,
  getKeyHeatmapStats,
  getWeakRadicalIds,
} from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import type { MasteryTier, PersistedState, RunConfig } from '../engine/types';
import { RadicalGlyph } from './RadicalGlyph';
import { VirtualKeyboard } from './VirtualKeyboard';

interface CodexViewProps {
  state: PersistedState;
  isMobile?: boolean;
  onLaunchRun: (config: RunConfig) => void;
}

const TIER_META: Record<MasteryTier, { label: string; cls: string }> = {
  locked: {
    label: '未解锁',
    cls: 'border-slate-200 bg-slate-100 text-slate-500',
  },
  new: {
    label: '初识',
    cls: 'border-sky-300 bg-sky-50 text-sky-700',
  },
  learning: {
    label: '巩固中',
    cls: 'border-indigo-300 bg-indigo-50 text-indigo-700',
  },
  consolidating: {
    label: '已熟悉',
    cls: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  mastered: {
    label: '熟练',
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  },
  reflex: {
    label: '星光满星',
    cls: 'border-violet-300 bg-violet-50 text-violet-700',
  },
};

const MOBILE_KEYS = 'qwertyuiopasdfghjklzxcvbnm'.split('');

export const CodexView: React.FC<CodexViewProps> = ({
  state,
  isMobile = false,
  onLaunchRun,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<'all' | 'unlocked' | 'weak' | 'decaying'>('all');
  const [query, setQuery] = useState('');

  const heatmap = useMemo(() => getKeyHeatmapStats(state), [state]);
  const weakIds = useMemo(() => getWeakRadicalIds(state), [state]);
  const decayingIds = useMemo(() => getDecayingRadicalIds(state), [state]);
  const conqueredKeys = useMemo(() => countConqueredKeys(state), [state]);

  const tierCounts = useMemo(() => {
    const counts: Record<MasteryTier, number> = {
      locked: 0,
      new: 0,
      learning: 0,
      consolidating: 0,
      mastered: 0,
      reflex: 0,
    };
    for (const r of RADICALS) {
      counts[state.progress[r.id].tier] += 1;
    }
    return counts;
  }, [state.progress]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RADICALS.filter((r) => {
      const p = state.progress[r.id];
      if (selectedKey && r.bigCode !== selectedKey) return false;
      if (tierFilter === 'unlocked' && !p.unlocked) return false;
      if (tierFilter === 'weak' && !weakIds.includes(r.id)) return false;
      if (tierFilter === 'decaying' && !decayingIds.includes(r.id)) return false;
      if (q) {
        const hit =
          r.code.includes(q) ||
          r.main.includes(q) ||
          r.variants.some((v) => v.includes(q)) ||
          String(r.rank) === q;
        if (!hit) return false;
      }
      return true;
    });
  }, [decayingIds, query, selectedKey, state.progress, tierFilter, weakIds]);

  const selectedKeyStat = selectedKey ? heatmap[selectedKey] : null;
  const selectedTerritory = selectedKeyStat
    ? getKeyTerritoryTier(selectedKeyStat)
    : null;

  return (
    <div className="flex flex-col gap-5 max-w-[1680px] w-full mx-auto pb-6">
      {/* Mastery & 26-Key Map Overview Strip */}
      <div className="nintendo-card p-5 xl:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base xl:text-lg font-black text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                26 键冒险岛地图 &amp; 收集进度
              </h2>
              <span className="inline-flex items-center gap-1 rounded-xl border-2 border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-700 mono-font">
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                已满星 {conqueredKeys} / 26 键
              </span>
            </div>
            <p className="text-xs xl:text-sm font-medium text-slate-500 mt-0.5">
              点击任意键位可查看岛屿徽章并开启专属挑战；数字代表「已熟练 / 该键总组数」
            </p>
          </div>

          {!isMobile && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  onLaunchRun(buildRevengeDrillRun(weakIds));
                }}
                disabled={weakIds.length === 0}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-rose-300 bg-rose-50 px-3.5 py-2 text-xs xl:text-sm font-extrabold text-rose-600 shadow-[0_3px_0_#FDA4AF] hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                易混特训营 ({weakIds.length})
              </button>
            </div>
          )}
        </div>

        {/* Stacked Progress Bar */}
        <div className="h-3.5 w-full rounded-full bg-amber-100 border border-amber-200 overflow-hidden flex">
          {(
            [
              ['reflex', 'bg-violet-400'],
              ['mastered', 'bg-emerald-400'],
              ['consolidating', 'bg-amber-400'],
              ['learning', 'bg-indigo-400'],
              ['new', 'bg-sky-400'],
            ] as const
          ).map(([t, color]) => {
            const pct = (tierCounts[t] / RADICALS.length) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={t}
                className={color}
                style={{ width: `${pct}%` }}
                title={`${TIER_META[t].label}: ${tierCounts[t]}`}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3 text-xs xl:text-sm">
          {(
            [
              'reflex',
              'mastered',
              'consolidating',
              'learning',
              'new',
              'locked',
            ] as MasteryTier[]
          ).map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1.5 text-slate-600"
            >
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold border ${TIER_META[t].cls}`}
              >
                {t === 'reflex' && <Zap className="w-3 h-3" />}
                {TIER_META[t].label}
              </span>
              <span className="mono-font font-black text-slate-800">{tierCounts[t]}</span>
            </span>
          ))}
        </div>

        {/* 26-Key Interactive Territory Heatmap (Thumb-friendly Grid on Mobile, Full Keyboard on Desktop) */}
        {isMobile ? (
          <div className="grid grid-cols-7 gap-1.5">
            {MOBILE_KEYS.map((k) => {
              const active = selectedKey === k;
              const stat = heatmap[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setSelectedKey((cur) => (cur === k ? null : k));
                  }}
                  className={`rounded-xl border-2 py-2 flex flex-col items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'border-amber-500 bg-amber-400 text-amber-950 shadow-[0_2px_0_#D97706]'
                      : 'border-[#EFE2C8] bg-[#FFFDF8] text-slate-700 hover:border-amber-300'
                  }`}
                >
                  <span className="mono-font text-sm font-black uppercase leading-none">
                    {k}
                  </span>
                  {stat && (
                    <span className="mono-font text-[9px] font-bold opacity-70 mt-0.5 leading-none">
                      {stat.total}组
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <VirtualKeyboard
            heatmap={heatmap}
            selectedFilterKey={selectedKey}
            onKeyClick={(k) => {
              soundEngine.playUiTick();
              setSelectedKey((cur) => (cur === k ? null : k));
            }}
            compact
          />
        )}

        {/* Selected Key Island Banner */}
        {selectedKey && selectedKeyStat && selectedTerritory && (
          <div className="rounded-2xl border-2 border-amber-300 bg-[#FFF9EE] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 anim-tier-pop">
            <div className="flex items-center gap-3">
              <div className="mono-font w-11 h-11 rounded-2xl border-2 border-amber-400 bg-[#FFD43B] flex items-center justify-center text-xl font-black text-amber-950 uppercase shadow-[0_3px_0_#D97706]">
                {selectedKey}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-800">
                    {selectedKey.toUpperCase()} 键冒险岛
                  </span>
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${selectedTerritory.badgeCls}`}
                  >
                    {selectedTerritory.label}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-500 mt-0.5 mono-font">
                  熟练 {selectedKeyStat.mastered}/{selectedKeyStat.total} 组 · 满星{' '}
                  {selectedKeyStat.reflex} 组 · 已解锁 {selectedKeyStat.unlocked} 组
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onLaunchRun(buildKeyTerritoryRun(state, selectedKey));
                  }}
                  className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs xl:text-sm font-black cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  出发挑战 {selectedKey.toUpperCase()} 键冒险岛
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="rounded-xl border-2 border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="取消键位筛选"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(
            [
              ['all', '全部 241 组'],
              ['unlocked', '已解锁'],
              ['weak', `易错 / 薄弱 (${weakIds.length})`],
              ...(decayingIds.length > 0
                ? ([['decaying', `待复习 (${decayingIds.length})`]] as const)
                : []),
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTierFilter(k)}
              className={`rounded-2xl border-2 px-3.5 py-2 text-xs xl:text-sm font-extrabold cursor-pointer transition-all ${
                tierFilter === k
                  ? 'border-amber-400 bg-amber-50 text-amber-800 shadow-[0_3px_0_#F59E0B]'
                  : 'border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300'
              }`}
            >
              {label}
            </button>
          ))}

          {selectedKey && (
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="inline-flex items-center gap-1 rounded-2xl border-2 border-sky-300 bg-sky-50 px-3.5 py-2 text-xs xl:text-sm font-extrabold text-sky-700 cursor-pointer"
            >
              大码: {selectedKey.toUpperCase()}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜字根、编码(dk)或序号..."
              className="rounded-2xl border-2 border-[#EFE2C8] bg-white pl-9 pr-3.5 py-2 text-xs xl:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => {
              if (filtered.length === 0) return;
              soundEngine.playUiTick();
              onLaunchRun(
                buildRevengeDrillRun(
                  filtered.map((r) => r.id),
                  selectedKey
                    ? `${selectedKey.toUpperCase()} 键筛选特训`
                    : filtered.length === RADICALS.length
                      ? `全字根 ${filtered.length} 组随机特训`
                      : `自选 ${filtered.length} 组字根特训`,
                  `共 ${filtered.length} 组筛选字根 · 12 题 + 关主挑战`
                )
              );
            }}
            className={`inline-flex items-center justify-center gap-1.5 w-[132px] xl:w-[144px] shrink-0 whitespace-nowrap tabular-nums rounded-2xl px-3 py-2 text-xs xl:text-sm font-black ${
              filtered.length > 0
                ? 'nintendo-btn-gold cursor-pointer'
                : 'border-2 border-[#E5DAC5] bg-[#F5EFE2] text-slate-400 shadow-[0_4px_0_#DDD0B8] cursor-not-allowed'
            }`}
          >
            <Target className="w-4 h-4 shrink-0" />
            <span>练这 {filtered.length} 组</span>
          </button>
        </div>
      </div>

      {/* High-Res Radical Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3">
        {filtered.map((r) => {
          const p = state.progress[r.id];
          const ev = evaluateMastery(p);
          const meta = TIER_META[ev.tier];
          const topConfusion = Object.entries(p.confusedWith).sort(
            (a, b) => b[1] - a[1]
          )[0];
          const confusedRad = topConfusion
            ? findRadicalByCode(topConfusion[0])
            : null;

          return (
            <div
              key={r.id}
              className={`rounded-2xl border-2 p-3.5 flex flex-col gap-2.5 transition-all ${
                p.unlocked
                  ? 'border-[#EFE2C8] bg-white shadow-[0_3px_0_#E8D7BA] hover:border-amber-300'
                  : 'border-slate-200 bg-[#FAF6EE] opacity-65'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="mono-font font-bold text-slate-400">#{r.rank}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 font-bold ${meta.cls}`}
                >
                  {p.tier === 'reflex' && <Zap className="w-2.5 h-2.5" />}
                  {meta.label}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 py-1">
                <div className="text-4xl xl:text-5xl text-slate-800 leading-none">
                  <RadicalGlyph text={r.main} />
                </div>
                <div className="mono-font rounded-xl border-2 border-amber-200 bg-amber-50 px-2.5 py-1 text-base xl:text-lg font-black uppercase text-amber-700">
                  {r.code}
                </div>
              </div>

              {r.variants.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {r.variants.map((v, idx) => (
                    <span
                      key={`${v}-${idx}`}
                      className="inline-flex items-center justify-center rounded-lg border border-[#EFE2C8] bg-[#FFF9EE] px-1.5 py-0.5 text-sm xl:text-base text-slate-700"
                    >
                      <RadicalGlyph text={v} />
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-1.5 border-t border-[#F5EBDA] flex items-center justify-between text-[11px] text-slate-500 mono-font gap-1">
                <span>{p.avgRtMs > 0 ? `${p.avgRtMs}ms` : '--'}</span>
                <span className={ev.isDecaying ? 'text-amber-600 font-bold' : 'text-slate-600 font-bold'}>
                  {p.seenCount > 0 ? `${ev.proficiency}%` : '未练'}
                  {ev.isDecaying ? ' ↓' : ''}
                </span>
                {topConfusion && (
                  <span
                    className="text-rose-500 font-bold uppercase truncate"
                    title={
                      confusedRad
                        ? `最常误按为 ${topConfusion[0].toUpperCase()}（${confusedRad.main}）`
                        : `最常误按 ${topConfusion[0].toUpperCase()}`
                    }
                  >
                    误:{topConfusion[0]}
                    {confusedRad ? `(${confusedRad.main})` : ''}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
