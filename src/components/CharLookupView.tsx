import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Clock,
  Flame,
  Loader2,
  Search,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  FORGE_CHARACTERS,
  type ForgeCharacter,
  type ForgeRuleType,
} from '../engine/forgeData';
import {
  type FullTigerDictIndex,
  getCachedFullDict,
  loadFullTigerDict,
  lookupCharInFullDict,
  lookupCodeInFullDict,
} from '../engine/fullDict';
import { soundEngine } from '../engine/sound';
import {
  SHORT1_CHARS,
  getWeakTypingChars,
} from '../engine/typingData';
import type { PersistedState } from '../engine/types';
import { RadicalGlyph } from './RadicalGlyph';

interface CharLookupViewProps {
  state: PersistedState;
  isMobile?: boolean;
  onPracticeChars: (chars: ForgeCharacter[]) => void;
}

const RULE_BADGE: Record<
  ForgeRuleType,
  { label: string; formula: string; cls: string }
> = {
  single: {
    label: '单根 · 2码',
    formula: '大码 + 小码',
    cls: 'border-sky-300 bg-sky-50 text-sky-700',
  },
  two: {
    label: '二根 · 3码',
    formula: '首大 + 末大 + 末小',
    cls: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  three: {
    label: '三根 · 4码',
    formula: '1大 + 2大 + 3大 + 3小',
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  },
  four: {
    label: '四码 · 4码',
    formula: '前三末主',
    cls: 'border-violet-300 bg-violet-50 text-violet-700',
  },
};

type LookupMode = 'hanzi' | 'code' | 'pinyin' | 'empty';

// Pre-build O(1) tone-stripped Pinyin index once at module load
function stripPinyinTones(py: string): string {
  return py
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v');
}

const PINYIN_INDEX = new Map<string, ForgeCharacter[]>();
for (const c of FORGE_CHARACTERS) {
  if (!c.pinyin) continue;
  const keys = new Set([c.pinyin.toLowerCase(), stripPinyinTones(c.pinyin)]);
  for (const k of keys) {
    const list = PINYIN_INDEX.get(k);
    if (list) list.push(c);
    else PINYIN_INDEX.set(k, [c]);
  }
}

export const CharLookupView: React.FC<CharLookupViewProps> = ({
  state,
  isMobile = false,
  onPracticeChars,
}) => {
  const [query, setQuery] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const isComposingRef = useRef(false);
  const deferredQuery = useDeferredValue(committedQuery);

  const [fullDict, setFullDict] = useState<FullTigerDictIndex | null>(() =>
    getCachedFullDict()
  );
  const [dictLoading, setDictLoading] = useState<boolean>(
    () => !getCachedFullDict()
  );

  useEffect(() => {
    if (fullDict) return;
    let cancelled = false;
    setDictLoading(true);
    loadFullTigerDict()
      .then((idx) => {
        if (!cancelled) {
          setFullDict(idx);
          setDictLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setDictLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fullDict]);

  const weakChars = useMemo(() => getWeakTypingChars(state, 16), [state]);
  const masteryMap = state.typing?.charMastery ?? {};

  const searchResult = useMemo<{
    mode: LookupMode;
    items: ForgeCharacter[];
    missingChars: string[];
  }>(() => {
    const trimmed = deferredQuery.trim();
    if (!trimmed) {
      return { mode: 'empty', items: [], missingChars: [] };
    }

    // 1. Contains any CJK ideograph (including CJK Unified + Ext A-H + Compatibility)
    const nonAsciiChars = Array.from(trimmed).filter((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      return (
        (cp >= 0x3400 && cp <= 0x4dbf) ||
        (cp >= 0x4e00 && cp <= 0x9fff) ||
        (cp >= 0xf900 && cp <= 0xfaff) ||
        (cp >= 0x20000 && cp <= 0x3ffff)
      );
    });
    if (nonAsciiChars.length > 0) {
      const seen = new Set<string>();
      const items: ForgeCharacter[] = [];
      const missingChars: string[] = [];
      for (const ch of nonAsciiChars) {
        if (seen.has(ch)) continue;
        seen.add(ch);
        const found = lookupCharInFullDict(fullDict, ch);
        if (found) items.push(found);
        else missingChars.push(ch);
        if (items.length >= 60) break;
      }
      return { mode: 'hanzi', items, missingChars };
    }

    // 2. Pure ASCII letters -> O(1) Tiger Code lookup (only for 1..4 chars) + O(1) Pinyin index
    const lower = trimmed.toLowerCase();
    if (/^[a-z]+$/.test(lower)) {
      const codeMatches =
        lower.length <= 4
          ? fullDict
            ? lookupCodeInFullDict(fullDict, lower, 48)
            : FORGE_CHARACTERS.filter(
                (c) => c.code === lower || c.shortCodes.includes(lower)
              ).slice(0, 48)
          : [];

      const hasExactCode = codeMatches.some(
        (c) => c.code === lower || c.shortCodes.includes(lower)
      );

      const pinyinMatches = PINYIN_INDEX.get(lower) ?? [];

      if (!hasExactCode && pinyinMatches.length > 0) {
        return {
          mode: 'pinyin',
          items: pinyinMatches.slice(0, 48),
          missingChars: [],
        };
      }

      const seenCode = new Set(codeMatches.map((c) => c.char));
      const combined = [
        ...codeMatches,
        ...pinyinMatches.filter((p) => !seenCode.has(p.char)).slice(0, 24),
      ].slice(0, 48);

      return {
        mode: hasExactCode ? 'code' : 'pinyin',
        items: combined,
        missingChars: [],
      };
    }

    return { mode: 'empty', items: [], missingChars: [] };
  }, [deferredQuery, fullDict]);

  const applyQuickQuery = (q: string) => {
    soundEngine.playUiTick();
    setQuery(q);
    setCommittedQuery(q);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommittedQuery(query);
  };

  return (
    <div className="flex-1 flex flex-col justify-start gap-3 sm:gap-4 max-w-[1440px] w-full mx-auto pb-8">
      {/* 1. Top Search Hero Card */}
      <section className="nintendo-card p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-amber-700">
              <BookMarked className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
              {dictLoading ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  正在加载虎码字库…
                </span>
              ) : (
                <span>
                  虎码字库 ·{' '}
                  {(fullDict?.totalCount ?? FORGE_CHARACTERS.length).toLocaleString()}{' '}
                  字
                </span>
              )}
            </div>
            <h1 className="text-base sm:text-2xl font-black text-slate-800 mt-0.5 leading-snug">
              {isMobile
                ? '输入汉字、编码或拼音，即查虎码'
                : '查单字、贴整句、反查编码或搜拼音，查完一键专项练习'}
            </h1>
          </div>

          {!isMobile && searchResult.items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onPracticeChars(searchResult.items.slice(0, 24));
              }}
              className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-black cursor-pointer"
            >
              <Target className="w-4 h-4" />
              立即专项练习这 {Math.min(24, searchResult.items.length)} 字 →
            </button>
          )}
        </div>

        {/* Search Input Bar (16px font prevents iOS Safari focus zoom) */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-500" />
          <input
            type="text"
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={query}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              const val = e.currentTarget.value;
              setQuery(val);
              setCommittedQuery(val);
            }}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (!isComposingRef.current) {
                setCommittedQuery(val);
              }
            }}
            placeholder={
              isMobile
                ? '输入汉字、整句、编码或拼音…'
                : '输入汉字或整句话（如「行云流水」）、编码（如「unid」「je」）、或拼音（如「shuo」）...'
            }
            className="w-full rounded-2xl border-2 border-[#E8D5B0] bg-[#FFFDF8] pl-11 sm:pl-12 pr-12 py-3 sm:py-3.5 text-[16px] font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#FF5A5F] focus:bg-white focus:outline-none shadow-inner"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setQuery('');
                setCommittedQuery('');
              }}
              aria-label="清空搜索"
              className="absolute right-2 sm:right-3.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>
      </section>

      {/* 2. Search Results Grid */}
      {searchResult.mode !== 'empty' ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs sm:text-sm font-extrabold text-slate-600">
            <span>
              {searchResult.mode === 'hanzi'
                ? `查到 ${searchResult.items.length} 个汉字的编码`
                : searchResult.mode === 'code'
                  ? `编码「${deferredQuery.trim().toUpperCase()}」匹配到 ${searchResult.items.length} 个汉字`
                  : `拼音「${deferredQuery.trim().toLowerCase()}」匹配到 ${searchResult.items.length} 个汉字`}
            </span>
            {searchResult.missingChars.length > 0 && (
              <span className="text-amber-700">
                未收录生僻字：{searchResult.missingChars.join('、')}
              </span>
            )}
          </div>

          {searchResult.items.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {searchResult.items.map((item) => {
                const rule =
                  item.rule === 'single' && item.code.length === 3
                    ? {
                        label: '单根让简 · 3码',
                        formula: '大码 + 小码 + 重小',
                        cls: 'border-sky-300 bg-sky-50 text-sky-700',
                      }
                    : RULE_BADGE[item.rule];
                const rec = masteryMap[item.char];
                const shortest = item.shortCodes[0] ?? null;

                return (
                  <div
                    key={item.char}
                    className="nintendo-card p-4 flex flex-col gap-3 hover:-translate-y-0.5 transition-transform"
                  >
                    {/* Header: Giant Char + Codes */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl border-2 border-amber-200 bg-[#FFF9EE] flex items-center justify-center text-4xl font-normal text-slate-800 shadow-[0_3px_0_#E5D4B3] shrink-0">
                          {item.char}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            {item.pinyin && (
                              <span className="text-sm font-extrabold text-slate-700">
                                {item.pinyin}
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-slate-400">
                              #{item.rank}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="mono-font rounded-lg bg-amber-100 border border-amber-300 px-2 py-0.5 text-sm font-black uppercase text-amber-900">
                              全 {item.code}
                            </span>
                            {shortest && (
                              <span className="mono-font rounded-lg bg-emerald-500 px-2 py-0.5 text-xs font-black uppercase text-white">
                                {shortest.length}简 {shortest}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {!isMobile && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick();
                            onPracticeChars([item]);
                          }}
                          title={`专项练习「${item.char}」`}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-800 hover:bg-amber-100 cursor-pointer shrink-0"
                        >
                          练此字
                        </button>
                      )}
                    </div>

                    {/* Visual Decomposition Strip */}
                    <div className="rounded-xl border border-[#EFE2C8] bg-[#FFFDF8] px-3 py-2 flex flex-wrap items-center gap-2 min-h-[44px]">
                      {item.parts.length > 0 ? (
                        item.parts.map((part, idx) => (
                          <React.Fragment key={`${part.display}-${idx}`}>
                            {idx > 0 && (
                              <span className="text-amber-400 font-black text-xs">
                                +
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 ${
                                !part.takeBig ? 'opacity-45' : ''
                              }`}
                            >
                              <span className="text-xl text-slate-800 leading-none">
                                <RadicalGlyph text={part.display} />
                              </span>
                              <span className="mono-font text-xs font-black uppercase">
                                {part.takeBig ? (
                                  <span className="text-amber-600">
                                    {part.bigCode}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 line-through">
                                    {part.bigCode || '略'}
                                  </span>
                                )}
                                {part.takeSmall ? (
                                  <span className="text-sky-600">
                                    {item.rule === 'single' &&
                                    item.code.length === 3 &&
                                    item.parts.length === 1
                                      ? `${part.smallCode}${part.smallCode}`
                                      : part.smallCode}
                                  </span>
                                ) : (
                                  part.smallCode && (
                                    <span className="text-slate-400 line-through ml-0.5">
                                      {part.smallCode}
                                    </span>
                                  )
                                )}
                              </span>
                            </span>
                          </React.Fragment>
                        ))
                      ) : (
                        <span className="text-xs font-bold text-slate-400">
                          全码：{item.code.toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Footer: Rule + All Shortcodes + Mastery Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-extrabold ${rule.cls}`}
                      >
                        {item.parts.length ? rule.label : '仅编码'}
                      </span>

                      {rec && rec.hits > 0 ? (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            rec.misses > 0
                              ? 'text-rose-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {rec.hits >= 2 ? '已征服' : '已练'} ·{' '}
                          {(rec.avgRtMs / 1000).toFixed(1)}s
                          {rec.misses > 0 ? ` · 错${rec.misses}` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400">尚未练习</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="nintendo-card p-10 text-center text-slate-500 font-bold">
              没有找到匹配「{query}」的汉字，试试输入其他汉字、虎码编码或拼音。
            </div>
          )}
        </section>
      ) : (
        /* 3. Empty State: Level-1 Shortcode Atlas + Personal Weak Chars */
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3 sm:gap-4">
          {/* 26 Level-1 Shortcodes Cheat Sheet */}
          <section className="nintendo-card p-4 sm:p-5 flex flex-col gap-3 sm:gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-emerald-500 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-black text-slate-800">
                    26 个一级简码速查墙
                  </h2>
                  <p className="text-[11px] sm:text-xs font-medium text-slate-500">
                    {isMobile
                      ? '点击任意字即可查看完整拆解'
                      : '点击任意字查看拆解，或一键开启全套一简快闪'}
                  </p>
                </div>
              </div>
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onPracticeChars(SHORT1_CHARS);
                  }}
                  className="rounded-xl border-2 border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 hover:bg-emerald-100 cursor-pointer shrink-0"
                >
                  全套快闪 →
                </button>
              )}
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 gap-1.5 sm:gap-2">
              {SHORT1_CHARS.map((c) => {
                const s1 = c.shortCodes.find((s) => s.length === 1) ?? c.code[0];
                return (
                  <button
                    key={c.char}
                    type="button"
                    onClick={() => applyQuickQuery(c.char)}
                    className="rounded-2xl border-2 border-[#EFE2C8] bg-[#FFFDF8] py-2 px-1 sm:p-2 flex flex-col items-center justify-center hover:border-emerald-400 hover:bg-emerald-50/70 active:scale-95 transition-all cursor-pointer"
                  >
                    <span className="text-xl sm:text-2xl font-normal text-slate-800 leading-none">
                      {c.char}
                    </span>
                    <span className="mono-font mt-1 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black uppercase text-white leading-none">
                      {s1}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Personal Weak / Slow Characters Bank (hidden on mobile when empty) */}
          {(!isMobile || weakChars.length > 0) && (
            <section className="nintendo-card p-4 sm:p-5 flex flex-col gap-3 sm:gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-rose-500 shrink-0" />
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-slate-800">
                      我的易错 / 卡壳字本
                    </h2>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500">
                      打字道场中按错或卡壳的字会自动收录在此
                    </p>
                  </div>
                </div>
                {!isMobile && weakChars.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      onPracticeChars(weakChars);
                    }}
                    className="rounded-xl border-2 border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-600 hover:bg-rose-100 cursor-pointer shrink-0"
                  >
                    全部回炉 →
                  </button>
                )}
              </div>

            {weakChars.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {weakChars.map((c) => {
                  const rec = masteryMap[c.char];
                  return (
                    <button
                      key={c.char}
                      type="button"
                      onClick={() => applyQuickQuery(c.char)}
                      className="rounded-2xl border border-rose-200 bg-rose-50/40 px-3 py-2 flex items-center justify-between gap-2 hover:border-rose-400 hover:bg-rose-50 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-normal text-slate-800 leading-none">
                          {c.char}
                        </span>
                        <div className="leading-tight">
                          <div className="mono-font text-xs font-black uppercase text-amber-700">
                            {c.code}
                          </div>
                          {c.shortCodes[0] && (
                            <div className="mono-font text-[10px] font-extrabold uppercase text-emerald-600">
                              简 {c.shortCodes[0]}
                            </div>
                          )}
                        </div>
                      </div>
                      {rec && rec.misses > 0 && (
                        <span className="text-[11px] font-extrabold text-rose-500">
                          错{rec.misses}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 rounded-2xl border-2 border-dashed border-[#EFE2C8] bg-[#FFFDF8] p-6 flex flex-col items-center justify-center text-center gap-2 text-slate-500">
                <Sparkles className="w-6 h-6 text-amber-400" />
                <div className="text-sm font-bold">
                  目前还没有易错字记录！
                </div>
                <div className="text-xs">
                  去「打字道场」练习几轮后，任何卡壳或按错的字都会自动出现在这里。
                </div>
              </div>
            )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
