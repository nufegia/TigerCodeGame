import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Clock,
  Flame,
  Keyboard,
  Languages,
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
import {
  type PinyinDictIndex,
  type PinyinSearchResult,
  formatTonedPinyin,
  getCachedPinyinDict,
  getCharPinyins,
  loadPinyinDict,
  lookupPinyinInDict,
  parsePinyinToken,
} from '../engine/pinyinDict';
import { soundEngine } from '../engine/sound';
import {
  SHORT1_CHARS,
  getWeakTypingChars,
} from '../engine/typingData';
import type { CharTypingMastery, PersistedState } from '../engine/types';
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

type SearchMode = 'auto' | 'code' | 'pinyin';

interface CharResultCardProps {
  item: ForgeCharacter;
  pinyins: string[];
  highlightPinyinBase?: string | null;
  matchSource?: 'code' | 'pinyin' | 'hanzi';
  codeQuery?: string;
  rec?: CharTypingMastery;
  isMobile: boolean;
  onPractice: (item: ForgeCharacter) => void;
}

const CharResultCard: React.FC<CharResultCardProps> = ({
  item,
  pinyins,
  highlightPinyinBase,
  matchSource,
  codeQuery,
  rec,
  isMobile,
  onPractice,
}) => {
  const rule =
    item.rule === 'single' && item.code.length === 3
      ? {
          label: '单根让简 · 3码',
          formula: '大码 + 小码 + 重小',
          cls: 'border-sky-300 bg-sky-50 text-sky-700',
        }
      : RULE_BADGE[item.rule];
  const shortest = item.shortCodes[0] ?? null;

  // Order pinyins so the matched reading (if any) appears first
  const orderedPinyins = useMemo(() => {
    if (!highlightPinyinBase || pinyins.length <= 1) return pinyins;
    const matched: string[] = [];
    const rest: string[] = [];
    for (const py of pinyins) {
      const parsed = parsePinyinToken(py);
      if (parsed && parsed.base === highlightPinyinBase) matched.push(py);
      else rest.push(py);
    }
    return matched.length > 0 ? [...matched, ...rest] : pinyins;
  }, [pinyins, highlightPinyinBase]);

  const codeMatchType = useMemo(() => {
    if (matchSource !== 'code' || !codeQuery) return null;
    if (item.shortCodes.includes(codeQuery)) return '简码';
    if (item.code === codeQuery) return '全码';
    if (item.code.startsWith(codeQuery)) return '前缀';
    return null;
  }, [matchSource, codeQuery, item.code, item.shortCodes]);

  return (
    <div className="nintendo-card p-4 flex flex-col gap-3 hover:-translate-y-0.5 transition-transform">
      {/* Header: Giant Char + Codes */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-14 h-14 rounded-2xl border-2 border-amber-200 bg-[#FFF9EE] flex items-center justify-center text-4xl font-normal text-slate-800 shadow-[0_3px_0_#E5D4B3] shrink-0">
            {item.char}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {orderedPinyins.length > 0 && (
                <span className="text-sm font-extrabold text-slate-700 truncate max-w-[160px]">
                  <span
                    className={
                      matchSource === 'pinyin' ? 'text-sky-700' : 'text-slate-700'
                    }
                  >
                    {orderedPinyins[0]}
                  </span>
                  {orderedPinyins.length > 1 && (
                    <span className="text-xs font-bold text-slate-400">
                      {' / '}
                      {orderedPinyins.slice(1, 3).join(' / ')}
                    </span>
                  )}
                </span>
              )}
              <span className="text-[11px] font-bold text-slate-400">
                #{item.rank}
              </span>
              {codeMatchType && (
                <span className="rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-700 leading-none">
                  {codeMatchType}
                </span>
              )}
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
            onClick={() => onPractice(item)}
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
                <span className="text-amber-400 font-black text-xs">+</span>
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
                    <span className="text-amber-600">{part.bigCode}</span>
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

      {/* Footer: Rule + Mastery Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        <span
          className={`rounded-full border px-2 py-0.5 font-extrabold ${rule.cls}`}
        >
          {item.parts.length ? rule.label : '仅编码'}
        </span>

        {rec && rec.hits > 0 ? (
          <span
            className={`inline-flex items-center gap-1 ${
              rec.misses > 0 ? 'text-rose-600' : 'text-emerald-600'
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
};

export const CharLookupView: React.FC<CharLookupViewProps> = ({
  state,
  isMobile = false,
  onPracticeChars,
}) => {
  const [query, setQuery] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('auto');
  const [activeTone, setActiveTone] = useState<number | null>(null);
  const [pinyinLimit, setPinyinLimit] = useState(48);
  const [codeLimit, setCodeLimit] = useState(48);
  const isComposingRef = useRef(false);
  const deferredQuery = useDeferredValue(committedQuery);

  const [fullDict, setFullDict] = useState<FullTigerDictIndex | null>(() =>
    getCachedFullDict()
  );
  const [dictLoading, setDictLoading] = useState<boolean>(
    () => !getCachedFullDict()
  );
  const [pinyinDict, setPinyinDict] = useState<PinyinDictIndex | null>(() =>
    getCachedPinyinDict()
  );
  const [pinyinLoading, setPinyinLoading] = useState<boolean>(
    () => !getCachedPinyinDict()
  );

  useEffect(() => {
    let cancelled = false;
    if (!fullDict) {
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
    }
    if (!pinyinDict) {
      setPinyinLoading(true);
      loadPinyinDict()
        .then((idx) => {
          if (!cancelled) {
            setPinyinDict(idx);
            setPinyinLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) setPinyinLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [fullDict, pinyinDict]);

  // Reset tone filter & pagination when query changes
  useEffect(() => {
    setActiveTone(null);
    setPinyinLimit(48);
    setCodeLimit(48);
  }, [committedQuery]);

  const weakChars = useMemo(() => getWeakTypingChars(state, 16), [state]);
  const masteryMap = state.typing?.charMastery ?? {};

  const searchResult = useMemo<{
    kind: 'empty' | 'hanzi' | 'code' | 'pinyin' | 'both' | 'none';
    hanziItems: ForgeCharacter[];
    missingChars: string[];
    codeQuery: string;
    codeItems: ForgeCharacter[];
    hasExactCode: boolean;
    pinyinResult: PinyinSearchResult;
    codeFirstInDual: boolean;
  }>(() => {
    const emptyPinyin: PinyinSearchResult = {
      kind: 'none',
      tokens: [],
      items: [],
      totalCount: 0,
      allTonesCount: 0,
      toneBuckets: [],
      suggestedSyllables: [],
      groups: [],
      effectiveTone: null,
    };

    const trimmed = deferredQuery.trim();
    if (!trimmed) {
      return {
        kind: 'empty',
        hanziItems: [],
        missingChars: [],
        codeQuery: '',
        codeItems: [],
        hasExactCode: false,
        pinyinResult: emptyPinyin,
        codeFirstInDual: true,
      };
    }

    // 1. Contains any CJK ideograph -> always lookup by Hanzi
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
      const hanziItems: ForgeCharacter[] = [];
      const missingChars: string[] = [];
      for (const ch of nonAsciiChars) {
        if (seen.has(ch)) continue;
        seen.add(ch);
        const found = lookupCharInFullDict(fullDict, ch);
        if (found) hanziItems.push(found);
        else missingChars.push(ch);
        if (hanziItems.length >= 60) break;
      }
      return {
        kind: 'hanzi',
        hanziItems,
        missingChars,
        codeQuery: '',
        codeItems: [],
        hasExactCode: false,
        pinyinResult: emptyPinyin,
        codeFirstInDual: true,
      };
    }

    // 2. Non-CJK query: compute Tiger Code matches and/or Pinyin matches according to searchMode
    const lower = trimmed.toLowerCase();
    const isValidCodeInput = /^[a-z]{1,4}$/.test(lower);

    const runCodeLookup = (limit: number): ForgeCharacter[] => {
      if (!isValidCodeInput) return [];
      return fullDict
        ? lookupCodeInFullDict(fullDict, lower, limit)
        : FORGE_CHARACTERS.filter(
            (c) =>
              c.code === lower ||
              c.shortCodes.includes(lower) ||
              (lower.length >= 2 && c.code.startsWith(lower))
          ).slice(0, limit);
    };

    if (searchMode === 'code') {
      const codeItems = runCodeLookup(codeLimit);
      const hasExactCode = codeItems.some(
        (c) => c.code === lower || c.shortCodes.includes(lower)
      );
      return {
        kind: codeItems.length > 0 ? 'code' : 'none',
        hanziItems: [],
        missingChars: [],
        codeQuery: lower,
        codeItems,
        hasExactCode,
        pinyinResult: emptyPinyin,
        codeFirstInDual: true,
      };
    }

    if (searchMode === 'pinyin') {
      const pinyinResult = lookupPinyinInDict(pinyinDict, fullDict, trimmed, {
        activeTone,
        limit: pinyinLimit,
      });
      return {
        kind: pinyinResult.items.length > 0 ? 'pinyin' : 'none',
        hanziItems: [],
        missingChars: [],
        codeQuery: '',
        codeItems: [],
        hasExactCode: false,
        pinyinResult,
        codeFirstInDual: false,
      };
    }

    // searchMode === 'auto': run both cleanly and NEVER merge them silently
    const codeItems = runCodeLookup(codeLimit);
    const hasExactCode = codeItems.some(
      (c) => c.code === lower || c.shortCodes.includes(lower)
    );
    const pinyinResult = lookupPinyinInDict(pinyinDict, fullDict, trimmed, {
      activeTone,
      limit: pinyinLimit,
    });

    const hasCode = codeItems.length > 0;
    const hasPinyin = pinyinResult.items.length > 0;

    if (hasCode && hasPinyin) {
      // If user typed a multi-syllable or tone-specified pinyin, isValidCodeInput is false so hasCode is false.
      // When both match (1-4 plain letters): if exact code exists, put code first; if only prefix code & exact pinyin, put pinyin first.
      const codeFirstInDual = hasExactCode || pinyinResult.kind !== 'exact';
      return {
        kind: 'both',
        hanziItems: [],
        missingChars: [],
        codeQuery: lower,
        codeItems,
        hasExactCode,
        pinyinResult,
        codeFirstInDual,
      };
    }

    if (hasCode) {
      return {
        kind: 'code',
        hanziItems: [],
        missingChars: [],
        codeQuery: lower,
        codeItems,
        hasExactCode,
        pinyinResult: emptyPinyin,
        codeFirstInDual: true,
      };
    }

    if (hasPinyin) {
      return {
        kind: 'pinyin',
        hanziItems: [],
        missingChars: [],
        codeQuery: '',
        codeItems: [],
        hasExactCode: false,
        pinyinResult,
        codeFirstInDual: false,
      };
    }

    return {
      kind: 'none',
      hanziItems: [],
      missingChars: [],
      codeQuery: lower,
      codeItems: [],
      hasExactCode: false,
      pinyinResult: emptyPinyin,
      codeFirstInDual: true,
    };
  }, [deferredQuery, fullDict, pinyinDict, searchMode, activeTone, pinyinLimit, codeLimit]);

  const practicePool = useMemo(() => {
    if (searchResult.kind === 'hanzi') return searchResult.hanziItems;
    if (searchResult.kind === 'code') return searchResult.codeItems;
    if (searchResult.kind === 'pinyin') return searchResult.pinyinResult.items;
    if (searchResult.kind === 'both') {
      return searchResult.codeFirstInDual
        ? searchResult.codeItems
        : searchResult.pinyinResult.items;
    }
    return [];
  }, [searchResult]);

  const applyQuickQuery = (q: string, nextMode?: SearchMode) => {
    soundEngine.playUiTick();
    if (nextMode) setSearchMode(nextMode);
    setQuery(q);
    setCommittedQuery(q);
  };

  const handleModeChange = (mode: SearchMode) => {
    if (mode === searchMode) return;
    soundEngine.playUiTick();
    setSearchMode(mode);
    setActiveTone(null);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommittedQuery(query);
  };

  const handlePracticeOne = (item: ForgeCharacter) => {
    soundEngine.playUiTick();
    onPracticeChars([item]);
  };

  const searchPlaceholder = useMemo(() => {
    if (searchMode === 'code') {
      return isMobile
        ? '输入 1~4 位虎码编码（如 unid、je）…'
        : '输入 1~4 位虎码全码或简码反查汉字（如「unid」「je」「u」），也可直接贴汉字…';
    }
    if (searchMode === 'pinyin') {
      return isMobile
        ? '输入拼音（如 hu、ma3、lv、hu ma）…'
        : '输入拼音查虎码（支持声调如「ma3」「hǔ」、v/ü 如「lv」、多音字、多音节如「hu ma」）…';
    }
    return isMobile
      ? '输入汉字、虎码编码或拼音…'
      : '输入汉字/整句（如「行云流水」）、虎码编码（如「unid」「je」）或拼音（如「hu」「ma3」「hu ma」）…';
  }, [searchMode, isMobile]);

  const renderCodeSection = (isDual: boolean) => {
    const displayed = isDual
      ? searchResult.codeItems.slice(0, 12)
      : searchResult.codeItems;

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-700">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-black text-amber-800">
              <Keyboard className="w-3.5 h-3.5" />
              按虎码编码
            </span>
            <span>
              编码「{searchResult.codeQuery.toUpperCase()}」
              {searchResult.hasExactCode ? '匹配到 ' : '前缀匹配到 '}
              {searchResult.codeItems.length}
              {searchResult.codeItems.length >= codeLimit ? '+' : ''} 个汉字
            </span>
          </div>

          {isDual && (
            <button
              type="button"
              onClick={() => handleModeChange('code')}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              仅看虎码编码 →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {displayed.map((item) => (
            <CharResultCard
              key={`code-${item.char}`}
              item={item}
              pinyins={getCharPinyins(pinyinDict, item.char, item.pinyin)}
              matchSource="code"
              codeQuery={searchResult.codeQuery}
              rec={masteryMap[item.char]}
              isMobile={isMobile}
              onPractice={handlePracticeOne}
            />
          ))}
        </div>

        {!isDual && searchResult.codeItems.length >= codeLimit && codeLimit < 192 && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setCodeLimit((prev) => prev + 48);
              }}
              className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-2 text-xs sm:text-sm font-black text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              显示更多虎码编码匹配…
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderPinyinSection = (isDual: boolean) => {
    const py = searchResult.pinyinResult;
    const singleTok = py.tokens.length === 1 ? py.tokens[0] : null;
    const highlightBase = singleTok?.base ?? null;
    const displayedItems = isDual ? py.items.slice(0, 16) : py.items;
    const remaining = Math.max(0, py.totalCount - displayedItems.length);

    return (
      <div className="flex flex-col gap-3">
        {/* Pinyin Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-700">
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-100 px-2.5 py-0.5 text-xs font-black text-sky-800">
              <Languages className="w-3.5 h-3.5" />
              按拼音查字
            </span>
            {py.kind === 'multi' ? (
              <span>
                多音节拼音「{py.tokens.map((t) => formatTonedPinyin(t.base, t.tone)).join(' ')}」匹配到 {py.groups.length} 组
              </span>
            ) : py.kind === 'prefix' && singleTok ? (
              <span>
                拼音前缀「{singleTok.base}」联想匹配到 {py.totalCount} 个汉字
              </span>
            ) : singleTok ? (
              <span>
                拼音「{formatTonedPinyin(singleTok.base, py.effectiveTone)}」匹配到 {py.totalCount} 个汉字
              </span>
            ) : null}
          </div>

          {isDual && (
            <button
              type="button"
              onClick={() => handleModeChange('pinyin')}
              className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
            >
              仅看拼音（全部 {py.totalCount} 字 / 筛声调）→
            </button>
          )}
        </div>

        {/* Tone Filter Pills (for exact single-syllable pinyin) */}
        {py.kind === 'exact' && py.toneBuckets.length > 1 && singleTok?.tone === null && (
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                setActiveTone(null);
              }}
              className={`rounded-xl border px-2.5 py-1 text-xs font-black transition-colors cursor-pointer ${
                activeTone === null
                  ? 'border-sky-500 bg-sky-500 text-white shadow-sm'
                  : 'border-sky-200 bg-sky-50/70 text-sky-800 hover:bg-sky-100'
              }`}
            >
              全部声调 ({py.allTonesCount})
            </button>
            {py.toneBuckets.map((b) => (
              <button
                key={b.tone}
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setActiveTone((prev) => (prev === b.tone ? null : b.tone));
                }}
                className={`rounded-xl border px-2.5 py-1 text-xs font-black transition-colors cursor-pointer ${
                  activeTone === b.tone
                    ? 'border-sky-500 bg-sky-500 text-white shadow-sm'
                    : 'border-sky-200 bg-white text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                {b.toneName} {b.label} ({b.count})
              </button>
            ))}
          </div>
        )}

        {/* Prefix Completion / ü Alternative Syllable Chips */}
        {py.suggestedSyllables.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs font-bold text-slate-500">
            <span>
              {py.kind === 'prefix' ? '补全音节：' : '也可以查：'}
            </span>
            {py.suggestedSyllables.map((syl) => (
              <button
                key={syl}
                type="button"
                onClick={() => applyQuickQuery(syl, 'pinyin')}
                className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                {formatTonedPinyin(syl, null)}
              </button>
            ))}
          </div>
        )}

        {/* Multi-syllable grouped cards OR single-syllable grid */}
        {py.kind === 'multi' ? (
          <div className="flex flex-col gap-4">
            {py.groups.map((grp, idx) => (
              <div key={`${grp.base}-${idx}`} className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-sky-100 border border-sky-200 px-2 py-0.5 text-xs font-black text-sky-800">
                      {grp.displaySyllable}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      共 {grp.totalCount} 字（展示高频前 {grp.items.length} 字）
                    </span>
                  </div>
                  {grp.totalCount > grp.items.length && (
                    <button
                      type="button"
                      onClick={() =>
                        applyQuickQuery(
                          grp.tone ? `${grp.base}${grp.tone}` : grp.base,
                          'pinyin'
                        )
                      }
                      className="text-xs font-black text-sky-700 hover:underline cursor-pointer"
                    >
                      查看「{grp.displaySyllable}」全部 {grp.totalCount} 字 →
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {grp.items.map((item) => (
                    <CharResultCard
                      key={`multi-${idx}-${item.char}`}
                      item={item}
                      pinyins={getCharPinyins(pinyinDict, item.char, item.pinyin)}
                      highlightPinyinBase={grp.base}
                      matchSource="pinyin"
                      rec={masteryMap[item.char]}
                      isMobile={isMobile}
                      onPractice={handlePracticeOne}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {displayedItems.map((item) => (
                <CharResultCard
                  key={`py-${item.char}`}
                  item={item}
                  pinyins={getCharPinyins(pinyinDict, item.char, item.pinyin)}
                  highlightPinyinBase={highlightBase}
                  matchSource="pinyin"
                  rec={masteryMap[item.char]}
                  isMobile={isMobile}
                  onPractice={handlePracticeOne}
                />
              ))}
            </div>

            {remaining > 0 && (
              <div className="flex justify-center pt-1">
                {isDual ? (
                  <button
                    type="button"
                    onClick={() => handleModeChange('pinyin')}
                    className="rounded-2xl border-2 border-sky-300 bg-sky-50 px-5 py-2 text-xs sm:text-sm font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    切到「按拼音查字」查看其余 {remaining} 字 →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      setPinyinLimit((prev) => prev + 48);
                    }}
                    className="rounded-2xl border-2 border-sky-300 bg-sky-50 px-5 py-2 text-xs sm:text-sm font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    显示更多（还有 {remaining} 字）
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col justify-start gap-3 sm:gap-4 max-w-[1440px] w-full mx-auto pb-8">
      {/* 1. Top Search Hero Card */}
      <section className="nintendo-card p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div>
            <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-black text-amber-700">
              <BookMarked className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
              {dictLoading || pinyinLoading ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  正在加载虎码与全量拼音字库…
                </span>
              ) : (
                <span>
                  虎码字库 ·{' '}
                  {(fullDict?.totalCount ?? FORGE_CHARACTERS.length).toLocaleString()}{' '}
                  字 · 拼音覆盖{' '}
                  {(pinyinDict?.totalChars ?? FORGE_CHARACTERS.length).toLocaleString()}{' '}
                  字（含多音字）
                </span>
              )}
            </div>
            <h1 className="text-base sm:text-2xl font-black text-slate-800 mt-0.5 leading-snug">
              {isMobile
                ? '查汉字、虎码编码或拼音，模式分明'
                : '查单字、贴整句、按虎码编码反查或按拼音查字，查完一键专项练习'}
            </h1>
          </div>

          {!isMobile && practicePool.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onPracticeChars(practicePool.slice(0, 24));
              }}
              className="nintendo-btn-red inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-black cursor-pointer"
            >
              <Target className="w-4 h-4" />
              立即专项练习这 {Math.min(24, practicePool.length)} 字 →
            </button>
          )}
        </div>

        {/* Explicit Search Mode Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="查字方式"
            className="inline-flex items-center rounded-2xl border-2 border-[#E8D5B0] bg-[#FFF8EB] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={searchMode === 'auto'}
              onClick={() => handleModeChange('auto')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                searchMode === 'auto'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-amber-100/70'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              智能识别
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={searchMode === 'code'}
              onClick={() => handleModeChange('code')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                searchMode === 'code'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-amber-800 hover:bg-amber-100/80'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              按虎码编码
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={searchMode === 'pinyin'}
              onClick={() => handleModeChange('pinyin')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                searchMode === 'pinyin'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-sky-700 hover:bg-sky-100/80'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              按拼音查字
            </button>
          </div>

          <span className="text-[11px] sm:text-xs font-bold text-slate-500">
            {searchMode === 'auto'
              ? '输入汉字直查拆分；字母同时命中编码与拼音时将分组展示'
              : searchMode === 'code'
                ? '仅按 1~4 位虎码全码/简码反查，不受拼音干扰'
                : '支持无声调、数字声调（hu3）、声调符号（hǔ）、v/ü（lv）与多音节（hu ma）'}
          </span>
        </div>

        {/* Search Input Bar (16px font prevents iOS Safari focus zoom) */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search
            className={`pointer-events-none absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${
              searchMode === 'pinyin' ? 'text-sky-500' : 'text-amber-500'
            }`}
          />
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
            placeholder={searchPlaceholder}
            className={`w-full rounded-2xl border-2 bg-[#FFFDF8] pl-11 sm:pl-12 pr-12 py-3 sm:py-3.5 text-[16px] font-bold text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none shadow-inner ${
              searchMode === 'pinyin'
                ? 'border-sky-300 focus:border-sky-500'
                : 'border-[#E8D5B0] focus:border-[#FF5A5F]'
            }`}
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

      {/* 2. Search Results */}
      {searchResult.kind !== 'empty' ? (
        <section className="flex flex-col gap-5">
          {/* 2A. Hanzi lookup results */}
          {searchResult.kind === 'hanzi' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs sm:text-sm font-extrabold text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                    按汉字查码
                  </span>
                  查到 {searchResult.hanziItems.length} 个汉字的虎码编码
                </span>
                {searchResult.missingChars.length > 0 && (
                  <span className="text-amber-700">
                    未收录生僻字：{searchResult.missingChars.join('、')}
                  </span>
                )}
              </div>

              {searchResult.hanziItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {searchResult.hanziItems.map((item) => (
                    <CharResultCard
                      key={`hz-${item.char}`}
                      item={item}
                      pinyins={getCharPinyins(pinyinDict, item.char, item.pinyin)}
                      matchSource="hanzi"
                      rec={masteryMap[item.char]}
                      isMobile={isMobile}
                      onPractice={handlePracticeOne}
                    />
                  ))}
                </div>
              ) : (
                <div className="nintendo-card p-10 text-center text-slate-500 font-bold">
                  未收录所输入的生僻字。
                </div>
              )}
            </div>
          )}

          {/* 2B. Tiger Code ONLY results */}
          {searchResult.kind === 'code' && renderCodeSection(false)}

          {/* 2C. Pinyin ONLY results */}
          {searchResult.kind === 'pinyin' && renderPinyinSection(false)}

          {/* 2D. Dual results (auto mode when BOTH Tiger Code and Pinyin matched) */}
          {searchResult.kind === 'both' && (
            <>
              <div className="rounded-2xl border-2 border-[#E8D5B0] bg-[#FFFDF8] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
                <span>
                  「{deferredQuery.trim()}」同时命中了
                  <strong className="text-amber-700 mx-1">虎码编码</strong>与
                  <strong className="text-sky-700 mx-1">拼音</strong>
                  ，已为你分开展示：
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleModeChange('code')}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    只看虎码编码 ({searchResult.codeItems.length}
                    {searchResult.codeItems.length >= codeLimit ? '+' : ''})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('pinyin')}
                    className="rounded-xl border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    只看拼音 ({searchResult.pinyinResult.totalCount})
                  </button>
                </div>
              </div>

              {searchResult.codeFirstInDual ? (
                <>
                  {renderCodeSection(true)}
                  <hr className="border-[#EFE2C8]" />
                  {renderPinyinSection(true)}
                </>
              ) : (
                <>
                  {renderPinyinSection(true)}
                  <hr className="border-[#EFE2C8]" />
                  {renderCodeSection(true)}
                </>
              )}
            </>
          )}

          {/* 2E. No matches */}
          {searchResult.kind === 'none' && (
            <div className="nintendo-card p-8 sm:p-10 text-center flex flex-col items-center gap-3 text-slate-500 font-bold">
              <div>
                {searchMode === 'code'
                  ? `按虎码编码没有找到匹配「${deferredQuery.trim()}」的汉字。`
                  : searchMode === 'pinyin'
                    ? `按拼音没有找到匹配「${deferredQuery.trim()}」的汉字。`
                    : `没有找到匹配「${deferredQuery.trim()}」的汉字。`}
              </div>
              {searchMode === 'code' && (
                <button
                  type="button"
                  onClick={() => handleModeChange('pinyin')}
                  className="rounded-xl border-2 border-sky-300 bg-sky-50 px-4 py-2 text-xs sm:text-sm font-black text-sky-700 hover:bg-sky-100 cursor-pointer"
                >
                  切换到「按拼音查字」试试「{deferredQuery.trim()}」→
                </button>
              )}
              {searchMode === 'pinyin' && /^[a-z]{1,4}$/i.test(deferredQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => handleModeChange('code')}
                  className="rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-2 text-xs sm:text-sm font-black text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  切换到「按虎码编码」试试「{deferredQuery.trim().toUpperCase()}」→
                </button>
              )}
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
