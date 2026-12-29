import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileEdit,
  Flame,
  Gauge,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import {
  FORGE_CHARACTERS,
  type ForgeCharacter,
  getForgePoolByScope,
} from '../../engine/forgeData';
import { soundEngine } from '../../engine/sound';
import {
  type CharDrillScope,
  PASSAGE_CATEGORY_META,
  type PassageCategory,
  SHORTCODE_TIER_META,
  type ShortcodeTier,
  TYPING_PASSAGES,
  type TypingArenaMode,
  type TypingPassage,
  getPoolMasteryStats,
  getShortcodePool,
} from '../../engine/typingData';
import type { PersistedState } from '../../engine/types';

interface TypingDeckSelectorProps {
  state: PersistedState;
  arenaMode: TypingArenaMode;
  // Shortcode mode
  shortcodeTier: ShortcodeTier;
  onSelectShortcodeTier: (tier: ShortcodeTier) => void;
  // Char drill mode
  charScope: CharDrillScope;
  onSelectCharScope: (scope: CharDrillScope) => void;
  customDrillPool: ForgeCharacter[] | null;
  onExitCustomDrill?: () => void;
  unlockedCharCount: number;
  weakCharCount: number;
  // Passage mode
  passageCategory: PassageCategory | 'random' | 'custom';
  activePassage: TypingPassage;
  onSelectPassageCategory: (cat: PassageCategory | 'random' | 'custom') => void;
  onSelectPassageById: (id: string) => void;
  onShufflePassage: () => void;
  editingCustom: boolean;
  onToggleEditingCustom: () => void;
  // Sprint mode
  bestSprint: number;
  charsDoneInRound: number;
  sprintStarted: boolean;
  sprintTimeLeft: number;
  // Progress label & flow focus fade (zero layout shift!)
  progressLabel: string;
  isTypingFlow: boolean;
}

const PASSAGE_THEME_KEYS: PassageCategory[] = [
  'intro',
  'daily',
  'work',
  'poetry',
  'essay',
  'story',
  'science',
  'quotes',
];

export const TypingDeckSelector: React.FC<TypingDeckSelectorProps> = ({
  state,
  arenaMode,
  shortcodeTier,
  onSelectShortcodeTier,
  charScope,
  onSelectCharScope,
  customDrillPool,
  onExitCustomDrill,
  unlockedCharCount,
  weakCharCount,
  passageCategory,
  activePassage,
  onSelectPassageCategory,
  onSelectPassageById,
  onShufflePassage,
  editingCustom,
  onToggleEditingCustom,
  bestSprint,
  charsDoneInRound,
  sprintStarted,
  sprintTimeLeft,
  progressLabel,
  isTypingFlow,
}) => {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [passageListOpen, setPassageListOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!passageListOpen && !themeMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        passageListOpen &&
        pickerRef.current &&
        !pickerRef.current.contains(e.target as Node)
      ) {
        setPassageListOpen(false);
      }
      if (
        themeMenuOpen &&
        themeRef.current &&
        !themeRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [passageListOpen, themeMenuOpen]);

  const passageCountsByCat = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of TYPING_PASSAGES) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  // Precompute mastery stats for Shortcode tiers
  const shortcodeStats = useMemo(() => {
    if (arenaMode !== 'shortcode') return null;
    return SHORTCODE_TIER_META.map((meta) => {
      const pool = getShortcodePool(meta.id);
      const stats = getPoolMasteryStats(pool, state);
      return { ...meta, stats };
    });
  }, [arenaMode, state]);

  // Precompute mastery stats for Char Drill scopes (clean, non-redundant set)
  const charScopeItems = useMemo(() => {
    if (arenaMode !== 'char_drill') return null;
    const top100 = getPoolMasteryStats(getForgePoolByScope('top100'), state);
    const top300 = getPoolMasteryStats(getForgePoolByScope('top300'), state);
    const top1000 = getPoolMasteryStats(getForgePoolByScope('top1000'), state);
    const all = getPoolMasteryStats(FORGE_CHARACTERS, state);

    const items: Array<{
      id: CharDrillScope;
      label: string;
      meta: string;
      tooltip: string;
      disabled?: boolean;
      accent: 'emerald' | 'amber' | 'rose';
    }> = [];

    // Only show "已学字根可打" while the learner is still unlocking radicals
    if (unlockedCharCount > 0 && unlockedCharCount < FORGE_CHARACTERS.length) {
      items.push({
        id: 'unlocked',
        label: '已学字根可打',
        meta: `${unlockedCharCount}字`,
        tooltip: '只练你在「冒险广场」已学字根能拼出的真实汉字',
        accent: 'emerald',
      });
    }

    items.push(
      {
        id: 'top100',
        label: '前100字',
        meta: `熟 ${top100.mastered}/100`,
        tooltip: `最常用前 100 汉字：已练熟 ${top100.mastered}/100（累计打对 ≥2 次即算练熟）`,
        accent: 'amber',
      },
      {
        id: 'top300',
        label: '前300字',
        meta: `熟 ${top300.mastered}/300`,
        tooltip: `最常用前 300 汉字：已练熟 ${top300.mastered}/300（累计打对 ≥2 次即算练熟）`,
        accent: 'amber',
      },
      {
        id: 'top1000',
        label: '前1000字',
        meta: `熟 ${top1000.mastered}/1000`,
        tooltip: `常用前 1000 汉字：已练熟 ${top1000.mastered}/1000（累计打对 ≥2 次即算练熟）`,
        accent: 'amber',
      },
      {
        id: 'all',
        label: '全部词库',
        meta: `熟 ${all.mastered}/${all.total}`,
        tooltip: `全部 ${all.total} 个常用汉字：已练熟 ${all.mastered} 字（累计打对 ≥2 次即算练熟）`,
        accent: 'amber',
      },
      {
        id: 'weak',
        label: '易错回炉',
        meta: weakCharCount > 0 ? `${weakCharCount}待练` : '暂无',
        tooltip:
          weakCharCount > 0
            ? `系统自动收集的 ${weakCharCount} 个错字或反应偏慢的字，专攻薄弱点`
            : '目前没有易错字，继续练习后会自动收集',
        disabled: weakCharCount === 0,
        accent: 'rose',
      }
    );

    return items;
  }, [arenaMode, state, unlockedCharCount, weakCharCount]);

  const filteredPassages = useMemo(() => {
    if (passageCategory === 'random' || passageCategory === 'custom') {
      return TYPING_PASSAGES;
    }
    return TYPING_PASSAGES.filter((p) => p.category === passageCategory);
  }, [passageCategory]);

  const anyDropdownOpen = passageListOpen || themeMenuOpen;

  return (
    <div
      className={`nintendo-card px-3.5 sm:px-4 py-2 max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 transition-opacity duration-300 ${
        isTypingFlow && !anyDropdownOpen
          ? 'opacity-55 hover:opacity-100 focus-within:opacity-100'
          : 'opacity-100'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        {/* 1. Shortcode Progression Tiers with Mastery Bars */}
        {arenaMode === 'shortcode' &&
          shortcodeStats?.map((tier) => {
            const active = shortcodeTier === tier.id;
            const completed = tier.stats.pct >= 100;
            return (
              <button
                key={tier.id}
                type="button"
                title={`${tier.label}：已练熟 ${tier.stats.mastered}/${tier.stats.total} 字（累计打对 ≥2 次即算练熟）`}
                onClick={() => {
                  soundEngine.playUiTick();
                  onSelectShortcodeTier(tier.id);
                }}
                className={`group inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-all ${
                  active
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm'
                    : 'border-[#EFE2C8] bg-white text-slate-700 hover:border-emerald-300'
                }`}
              >
                {completed && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-white' : 'text-emerald-500'
                    }`}
                  />
                )}
                <span>{tier.label}</span>
                <span
                  className={`mono-font text-[11px] rounded-md px-1.5 py-0.5 leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#FFF7E8] text-slate-500'
                  }`}
                >
                  熟 {tier.stats.mastered}/{tier.stats.total}
                </span>
              </button>
            );
          })}

        {/* 2. Char Drill Scopes with Learned-Radical Bridge & Mastery Counts */}
        {arenaMode === 'char_drill' && (
          <>
            {charScopeItems?.map((item) => {
              const active = !customDrillPool && charScope === item.id;
              const activeCls =
                item.accent === 'rose'
                  ? 'border-rose-500 bg-rose-500 text-white shadow-sm'
                  : item.accent === 'emerald'
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm'
                    : 'border-amber-500 bg-amber-500 text-white shadow-sm';

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  title={item.tooltip}
                  onClick={() => {
                    soundEngine.playUiTick();
                    onSelectCharScope(item.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition-all ${
                    active
                      ? activeCls
                      : item.disabled
                        ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                        : 'border-[#EFE2C8] bg-white text-slate-700 hover:border-amber-300 cursor-pointer'
                  }`}
                >
                  {item.id === 'unlocked' && (
                    <Sparkles
                      className={`w-3 h-3 ${active ? 'text-white' : 'text-emerald-500'}`}
                    />
                  )}
                  <span>{item.label}</span>
                  <span
                    className={`mono-font text-[11px] rounded-md px-1.5 py-0.5 leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.disabled
                          ? 'bg-slate-100 text-slate-300'
                          : 'bg-[#FFF7E8] text-slate-500'
                    }`}
                  >
                    {item.meta}
                  </span>
                </button>
              );
            })}

            {customDrillPool && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-500 pl-2.5 pr-1.5 py-1 text-xs font-extrabold text-white shadow-sm">
                <Target className="w-3.5 h-3.5" />
                <span>定向特训 ({customDrillPool.length}字)</span>
                {onExitCustomDrill && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      onExitCustomDrill();
                    }}
                    title="退出定向特训，返回常规训练"
                    className="rounded-md p-0.5 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}
          </>
        )}

        {/* 3. Passage Mode: Clean Single-Row Theme Dropdown + Article Picker + Shuffle + Custom */}
        {arenaMode === 'passage' && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Theme Selector Dropdown */}
            <div ref={themeRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setPassageListOpen(false);
                  setThemeMenuOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-all ${
                  passageCategory !== 'custom'
                    ? 'border-sky-400 bg-sky-500 text-white shadow-sm'
                    : 'border-[#EFE2C8] bg-white text-slate-700 hover:border-sky-300'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  主题：
                  {passageCategory === 'random'
                    ? '全部'
                    : passageCategory === 'custom'
                      ? '选择内置主题'
                      : PASSAGE_CATEGORY_META[passageCategory].label}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-85" />
              </button>

              {themeMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-40 w-72 rounded-2xl border-2 border-[#E7D4B1] bg-white p-2 shadow-[0_8px_0_rgba(228,207,175,0.6),0_18px_36px_rgba(69,26,3,0.16)] flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      onSelectPassageCategory('random');
                      setThemeMenuOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                      passageCategory === 'random'
                        ? 'bg-emerald-500 text-white'
                        : 'hover:bg-[#FFF9EE] text-slate-700'
                    }`}
                  >
                    <span>全部主题（随机出题）</span>
                    <span className="mono-font text-[11px] opacity-80">
                      {TYPING_PASSAGES.length}篇
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#F5EBDA]">
                    {PASSAGE_THEME_KEYS.map((cat) => {
                      const active = passageCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick();
                            onSelectPassageCategory(cat);
                            setThemeMenuOpen(false);
                          }}
                          className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                            active
                              ? 'bg-sky-500 text-white'
                              : 'hover:bg-[#FFF9EE] text-slate-700'
                          }`}
                        >
                          <span>{PASSAGE_CATEGORY_META[cat].label}</span>
                          <span className="mono-font text-[10px] opacity-75">
                            {passageCountsByCat[cat] ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Article Picker + Shuffle (when in built-in theme) */}
            {passageCategory !== 'custom' && (
              <div ref={pickerRef} className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setThemeMenuOpen(false);
                    setPassageListOpen((v) => !v);
                  }}
                  title="点击切换本主题下的其他文章"
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  <span>《{activePassage.title}》</span>
                  <ChevronDown className="w-3.5 h-3.5 text-amber-600" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onShufflePassage();
                  }}
                  title="随机换一篇新句段"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>换一篇</span>
                </button>

                {passageListOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-80 max-h-72 overflow-y-auto rounded-2xl border-2 border-[#E7D4B1] bg-white p-2 shadow-[0_8px_0_rgba(228,207,175,0.6),0_18px_36px_rgba(69,26,3,0.16)] flex flex-col gap-1">
                    <div className="px-2 py-1 text-[11px] font-black text-slate-400">
                      共 {filteredPassages.length} 篇可选（点击即练）
                    </div>
                    {filteredPassages.map((p) => {
                      const isCur = p.id === activePassage.id;
                      const catLabel = PASSAGE_CATEGORY_META[p.category].label;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick();
                            onSelectPassageById(p.id);
                            setPassageListOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors ${
                            isCur
                              ? 'bg-amber-100 text-amber-950 font-black'
                              : 'hover:bg-[#FFF9EE] text-slate-700 font-bold'
                          }`}
                        >
                          <span className="truncate">《{p.title}》</span>
                          <span className="shrink-0 text-[10px] font-extrabold text-slate-400">
                            {catLabel} · {p.text.length}字
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Custom Text Mode Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                if (passageCategory === 'custom') {
                  onToggleEditingCustom();
                } else {
                  onSelectPassageCategory('custom');
                }
              }}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-all ${
                passageCategory === 'custom'
                  ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                  : 'border-[#EFE2C8] bg-white text-slate-600 hover:border-amber-300 hover:text-amber-800'
              }`}
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>
                {passageCategory === 'custom'
                  ? editingCustom
                    ? '收起编辑'
                    : '编辑自定义文本'
                  : '自定义文本'}
              </span>
            </button>
          </div>
        )}

        {/* 4. 60s Sprint Mode: Dynamic Ready / Live Pace & PB Target Strip */}
        {arenaMode === 'sprint' && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-slate-700">
            {!sprintStarted ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-amber-800">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>准备就绪：敲下第一个键开始 60 秒冲刺</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-rose-700">
                <Flame className="w-3.5 h-3.5 text-rose-500" />
                <span>
                  冲刺进行中 · 剩余{' '}
                  <strong className="mono-font">{sprintTimeLeft}s</strong>
                </span>
              </span>
            )}

            {bestSprint > 0 ? (
              charsDoneInRound > bestSprint ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-100 px-2.5 py-1 text-amber-900">
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    已超越历史最佳 +{charsDoneInRound - bestSprint} 字！
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>
                    历史最佳：{bestSprint} 字（还差{' '}
                    <strong className="mono-font">
                      {Math.max(0, bestSprint - charsDoneInRound)}
                    </strong>{' '}
                    字破纪录）
                  </span>
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-[#EFE2C8] bg-[#FFF9EE] px-2.5 py-1 text-slate-500">
                首次冲刺 · 完成后将建立你的 60 秒 PB 纪录
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right Round Progress Counter with Clear Tooltip */}
      <span
        title={
          arenaMode === 'sprint'
            ? '60 秒倒计时内累计上屏字数'
            : arenaMode === 'passage'
              ? '当前文章的打字进度'
              : '本局回合进度：每打满一轮结算一次战报，优先出你还不熟的字'
        }
        className="mono-font text-xs font-black text-slate-500 shrink-0 cursor-help"
      >
        {progressLabel}
      </span>
    </div>
  );
};
