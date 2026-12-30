import { FORGE_CHARACTERS, type ForgeCharacter } from './forgeData';
import {
  type FullTigerDictIndex,
  lookupCharInFullDict,
} from './fullDict';

export interface PinyinToneGroup {
  tone: number; // 1..5 (5 = neutral)
  label: string; // e.g. "hǔ"
  chars: string[];
}

export interface PinyinDictIndex {
  totalChars: number;
  byTonedKey: Map<string, string[]>;
  byBase: Map<string, PinyinToneGroup[]>;
  allBases: string[];
  byChar: Map<string, string[]>;
}

export interface ParsedPinyinToken {
  raw: string;
  base: string; // ASCII with 'v' for 'ü', e.g. "lv", "zhang"
  tone: number | null; // 1..5 if specified, else null
}

export interface PinyinToneBucketInfo {
  tone: number;
  label: string;
  toneName: string;
  count: number;
}

export interface PinyinSyllableGroup {
  token: string;
  base: string;
  tone: number | null;
  displaySyllable: string;
  totalCount: number;
  items: ForgeCharacter[];
}

export interface PinyinSearchResult {
  kind: 'exact' | 'prefix' | 'multi' | 'none';
  tokens: ParsedPinyinToken[];
  items: ForgeCharacter[];
  totalCount: number;
  allTonesCount: number;
  toneBuckets: PinyinToneBucketInfo[];
  suggestedSyllables: string[];
  groups: PinyinSyllableGroup[];
  effectiveTone: number | null;
}

const TONE_NAMES: Record<number, string> = {
  1: '一声',
  2: '二声',
  3: '三声',
  4: '四声',
  5: '轻声',
};

const TONE_MARK_TABLE: Record<string, [string, string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à', 'a'],
  e: ['ē', 'é', 'ě', 'è', 'e'],
  i: ['ī', 'í', 'ǐ', 'ì', 'i'],
  o: ['ō', 'ó', 'ǒ', 'ò', 'o'],
  u: ['ū', 'ú', 'ǔ', 'ù', 'u'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
  n: ['n', 'ń', 'ň', 'ǹ', 'n'],
  m: ['m', 'ḿ', 'm', 'm', 'm'],
};

const UNICODE_TONE_DECODE: Record<string, [string, number]> = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4],
  ü: ['v', 5],
  ń: ['n', 2], ň: ['n', 3], ǹ: ['n', 4],
  ḿ: ['m', 2],
  ê: ['e', 5],
};

export function formatTonedPinyin(base: string, tone: number | null): string {
  const display = base.replace(/v/g, 'ü');
  if (!tone || tone === 5 || tone < 1 || tone > 4) return display;

  const chars = Array.from(display);
  let targetIdx = -1;

  // Standard Mandarin tone placement rules:
  // 1. 'a' or 'e' takes the tone mark
  targetIdx = chars.findIndex((c) => c === 'a' || c === 'e');
  // 2. In 'ou', 'o' takes the tone mark
  if (targetIdx === -1) {
    const ouIdx = display.indexOf('ou');
    if (ouIdx !== -1) targetIdx = ouIdx;
  }
  // 3. Otherwise, the last vowel takes the tone mark
  if (targetIdx === -1) {
    for (let i = chars.length - 1; i >= 0; i--) {
      if ('ioüu'.includes(chars[i])) {
        targetIdx = i;
        break;
      }
    }
  }
  // 4. Syllabic nasals (n, m, ng)
  if (targetIdx === -1) {
    targetIdx = chars.findIndex((c) => c === 'n' || c === 'm');
  }

  if (targetIdx !== -1) {
    const table = TONE_MARK_TABLE[chars[targetIdx]];
    if (table) {
      chars[targetIdx] = table[tone - 1];
    }
  }
  return chars.join('');
}

function normalizePinyinBase(rawBase: string): string {
  let base = rawBase.toLowerCase();
  // Common IME aliases
  if (/^[jqxy]v/.test(base)) {
    base = base[0] + 'u' + base.slice(2);
  }
  if (base === 'lue') base = 'lve';
  if (base === 'nue') base = 'nve';
  return base;
}

export function parsePinyinToken(rawToken: string): ParsedPinyinToken | null {
  const trimmed = rawToken.trim().toLowerCase();
  if (!trimmed) return null;

  let tone: number | null = null;
  let core = trimmed;

  // Trailing tone digit (1-5, or 0 treated as neutral 5)
  const digitMatch = core.match(/^(.+?)([0-5])$/);
  if (digitMatch) {
    core = digitMatch[1];
    const d = Number(digitMatch[2]);
    tone = d === 0 ? 5 : d;
  }

  // Decode NFC/NFD tone-marked letters & ü
  const nfc = core.normalize('NFC');
  let out = '';
  for (const ch of nfc) {
    if (ch >= 'a' && ch <= 'z') {
      out += ch;
    } else if (UNICODE_TONE_DECODE[ch]) {
      const [b, t] = UNICODE_TONE_DECODE[ch];
      out += b;
      if (t !== 5 && tone === null) tone = t;
    } else {
      // Handle combining marks if any
      const nfd = ch.normalize('NFD');
      const first = nfd[0];
      if (first >= 'a' && first <= 'z') {
        let hasDiaeresis = false;
        let detectedTone: number | null = null;
        for (let i = 1; i < nfd.length; i++) {
          const c = nfd[i];
          if (c === '\u0308') hasDiaeresis = true;
          else if (c === '\u0304') detectedTone = 1;
          else if (c === '\u0301') detectedTone = 2;
          else if (c === '\u030c') detectedTone = 3;
          else if (c === '\u0300') detectedTone = 4;
        }
        out += first === 'u' && hasDiaeresis ? 'v' : first;
        if (detectedTone !== null && tone === null) tone = detectedTone;
      } else {
        return null;
      }
    }
  }

  if (!out || !/^[a-z]+$/.test(out) || out.length > 7) return null;
  return {
    raw: rawToken,
    base: normalizePinyinBase(out),
    tone,
  };
}

export function parsePinyinQuery(input: string): ParsedPinyinToken[] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Reject if it contains any CJK characters
  if (/[\u3400-\u9fff\uf900-\ufaff]/.test(trimmed)) return null;

  const rawTokens = trimmed
    .split(/[\s'’,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (rawTokens.length === 0 || rawTokens.length > 8) return null;

  const parsed: ParsedPinyinToken[] = [];
  for (const t of rawTokens) {
    const p = parsePinyinToken(t);
    if (!p) return null;
    parsed.push(p);
  }
  return parsed;
}

// Fallback index built from FORGE_CHARACTERS (Top 3,519) before pinyinIndex.json finishes loading
let fallbackIndex: PinyinDictIndex | null = null;
function getFallbackPinyinIndex(): PinyinDictIndex {
  if (fallbackIndex) return fallbackIndex;
  const byTonedKey = new Map<string, string[]>();
  const byBase = new Map<string, PinyinToneGroup[]>();
  const byChar = new Map<string, string[]>();

  for (const c of FORGE_CHARACTERS) {
    if (!c.pinyin) continue;
    const parsed = parsePinyinToken(c.pinyin);
    if (!parsed) continue;
    const tone = parsed.tone ?? 5;
    const key = `${parsed.base}${tone}`;
    const list = byTonedKey.get(key);
    if (list) list.push(c.char);
    else byTonedKey.set(key, [c.char]);

    const label = formatTonedPinyin(parsed.base, tone);
    const charList = byChar.get(c.char);
    if (charList) {
      if (!charList.includes(label)) charList.push(label);
    } else {
      byChar.set(c.char, [label]);
    }
  }

  for (const [key, chars] of byTonedKey) {
    const tone = Number(key[key.length - 1]);
    const base = key.slice(0, -1);
    const group: PinyinToneGroup = {
      tone,
      label: formatTonedPinyin(base, tone),
      chars,
    };
    const groups = byBase.get(base);
    if (groups) groups.push(group);
    else byBase.set(base, [group]);
  }
  for (const groups of byBase.values()) {
    groups.sort((a, b) => a.tone - b.tone);
  }

  fallbackIndex = {
    totalChars: byChar.size,
    byTonedKey,
    byBase,
    allBases: Array.from(byBase.keys()).sort(),
    byChar,
  };
  return fallbackIndex;
}

let cachedPinyinIndex: PinyinDictIndex | null = null;
let loadingPinyinPromise: Promise<PinyinDictIndex> | null = null;

export function getCachedPinyinDict(): PinyinDictIndex | null {
  return cachedPinyinIndex;
}

export function loadPinyinDict(): Promise<PinyinDictIndex> {
  if (cachedPinyinIndex) return Promise.resolve(cachedPinyinIndex);
  if (loadingPinyinPromise) return loadingPinyinPromise;

  loadingPinyinPromise = fetch(`${import.meta.env.BASE_URL}data/pinyinIndex.json`)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load pinyinIndex.json: ${res.status}`);
      }
      return res.json() as Promise<Record<string, string>>;
    })
    .then((raw) => {
      const byTonedKey = new Map<string, string[]>();
      const byBase = new Map<string, PinyinToneGroup[]>();
      const byChar = new Map<string, string[]>();

      for (const [key, charsStr] of Object.entries(raw)) {
        const tone = Number(key[key.length - 1]);
        const base = key.slice(0, -1);
        const chars = Array.from(charsStr);
        byTonedKey.set(key, chars);

        const label = formatTonedPinyin(base, tone);
        const group: PinyinToneGroup = { tone, label, chars };
        const existingGroups = byBase.get(base);
        if (existingGroups) existingGroups.push(group);
        else byBase.set(base, [group]);

        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          const readings = byChar.get(ch);
          if (readings) {
            if (!readings.includes(label)) readings.push(label);
          } else {
            byChar.set(ch, [label]);
          }
        }
      }

      for (const groups of byBase.values()) {
        groups.sort((a, b) => a.tone - b.tone);
      }

      cachedPinyinIndex = {
        totalChars: byChar.size,
        byTonedKey,
        byBase,
        allBases: Array.from(byBase.keys()).sort(),
        byChar,
      };
      return cachedPinyinIndex;
    })
    .catch((err) => {
      loadingPinyinPromise = null;
      throw err;
    });

  return loadingPinyinPromise;
}

export function getCharPinyins(
  pinyinIndex: PinyinDictIndex | null,
  ch: string,
  fallbackPinyin?: string
): string[] {
  const fromFull = pinyinIndex?.byChar.get(ch);
  if (fromFull && fromFull.length > 0) return fromFull;
  if (fallbackPinyin) return [fallbackPinyin];
  return [];
}

function hydrateChars(
  chars: string[],
  fullDict: FullTigerDictIndex | null,
  limit: number
): ForgeCharacter[] {
  const out: ForgeCharacter[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (seen.has(ch)) continue;
    seen.add(ch);
    const found = lookupCharInFullDict(fullDict, ch);
    if (found) {
      out.push(found);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function collectCharsForBase(
  index: PinyinDictIndex,
  fullDict: FullTigerDictIndex | null,
  base: string,
  tone: number | null
): { chars: string[]; allTonesCount: number; toneBuckets: PinyinToneBucketInfo[] } {
  const groups = index.byBase.get(base);
  if (!groups || groups.length === 0) {
    return { chars: [], allTonesCount: 0, toneBuckets: [] };
  }

  const toneBuckets: PinyinToneBucketInfo[] = groups.map((g) => ({
    tone: g.tone,
    label: g.label,
    toneName: TONE_NAMES[g.tone] ?? '轻声',
    count: g.chars.length,
  }));

  const uniqueAcrossTones = new Set<string>();
  for (const g of groups) {
    for (let i = 0; i < g.chars.length; i++) uniqueAcrossTones.add(g.chars[i]);
  }
  const allTonesCount = uniqueAcrossTones.size;

  if (tone !== null) {
    const matched = groups.find((g) => g.tone === tone);
    return {
      chars: matched ? matched.chars : [],
      allTonesCount,
      toneBuckets,
    };
  }

  // Merge all tones of this syllable, deduplicating and sorting by dictionary frequency rank
  const seen = new Set<string>();
  const ranked: Array<{ ch: string; rank: number; pos: number }> = [];
  for (const g of groups) {
    for (let i = 0; i < g.chars.length; i++) {
      const ch = g.chars[i];
      if (seen.has(ch)) continue;
      seen.add(ch);
      const dictRank = fullDict?.byChar.get(ch);
      ranked.push({
        ch,
        rank: dictRank !== undefined ? dictRank : 100000 + i,
        pos: i,
      });
    }
  }
  ranked.sort((a, b) => a.rank - b.rank || a.pos - b.pos);
  return {
    chars: ranked.map((r) => r.ch),
    allTonesCount,
    toneBuckets,
  };
}

export function lookupPinyinInDict(
  pinyinIndex: PinyinDictIndex | null,
  fullDict: FullTigerDictIndex | null,
  query: string,
  options?: {
    activeTone?: number | null;
    limit?: number;
  }
): PinyinSearchResult {
  const empty: PinyinSearchResult = {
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

  const tokens = parsePinyinQuery(query);
  if (!tokens || tokens.length === 0) return empty;

  const idx = pinyinIndex ?? getFallbackPinyinIndex();
  const limit = options?.limit ?? 48;

  // Case A: Multi-syllable query (e.g. "hu ma", "ni hao", "xi'an")
  if (tokens.length > 1) {
    const groups: PinyinSyllableGroup[] = [];
    const flatItems: ForgeCharacter[] = [];
    const seenFlat = new Set<string>();
    const perGroupLimit = Math.max(8, Math.floor(limit / tokens.length));

    for (const tok of tokens) {
      const exact = collectCharsForBase(idx, fullDict, tok.base, tok.tone);
      let charPool = exact.chars;
      let displayBase = tok.base;

      if (charPool.length === 0 && tok.tone === null) {
        // Prefix fallback for incomplete token inside multi-syllable input
        const firstPrefix = idx.allBases.find((b) => b.startsWith(tok.base));
        if (firstPrefix) {
          displayBase = firstPrefix;
          charPool = collectCharsForBase(idx, fullDict, firstPrefix, null).chars;
        }
      }

      const items = hydrateChars(charPool, fullDict, perGroupLimit);
      groups.push({
        token: tok.raw,
        base: displayBase,
        tone: tok.tone,
        displaySyllable: formatTonedPinyin(displayBase, tok.tone),
        totalCount: charPool.length,
        items,
      });

      for (const it of items) {
        if (!seenFlat.has(it.char)) {
          seenFlat.add(it.char);
          flatItems.push(it);
        }
      }
    }

    const totalCount = groups.reduce((acc, g) => acc + g.totalCount, 0);
    if (totalCount === 0) return { ...empty, tokens };

    return {
      kind: 'multi',
      tokens,
      items: flatItems,
      totalCount,
      allTonesCount: totalCount,
      toneBuckets: [],
      suggestedSyllables: [],
      groups,
      effectiveTone: null,
    };
  }

  // Case B: Single syllable query
  const tok = tokens[0];
  const effectiveTone = tok.tone ?? options?.activeTone ?? null;
  const exact = collectCharsForBase(idx, fullDict, tok.base, effectiveTone);

  if (exact.toneBuckets.length > 0) {
    // Also check if user typed 'lu' / 'nu' without tone -> offer 'lv' / 'nv' quick hint
    const altSuggestions: string[] = [];
    if (tok.base === 'lu' && idx.byBase.has('lv')) altSuggestions.push('lv');
    if (tok.base === 'nu' && idx.byBase.has('nv')) altSuggestions.push('nv');

    const items = hydrateChars(exact.chars, fullDict, limit);
    return {
      kind: 'exact',
      tokens,
      items,
      totalCount: exact.chars.length,
      allTonesCount: exact.allTonesCount,
      toneBuckets: exact.toneBuckets,
      suggestedSyllables: altSuggestions,
      groups: [],
      effectiveTone,
    };
  }

  // Case C: Prefix syllable completion (e.g. "zhon" -> "zhong", "shua" -> "shua/shuai/shuan/shuang")
  if (tok.tone === null) {
    const matchedBases = idx.allBases.filter((b) => b.startsWith(tok.base));
    if (matchedBases.length > 0) {
      const seen = new Set<string>();
      const ranked: Array<{ ch: string; rank: number }> = [];

      // Collect top candidates from matching syllables
      for (const b of matchedBases.slice(0, 20)) {
        const gList = idx.byBase.get(b) ?? [];
        for (const g of gList) {
          for (let i = 0; i < Math.min(g.chars.length, 24); i++) {
            const ch = g.chars[i];
            if (seen.has(ch)) continue;
            seen.add(ch);
            const r = fullDict?.byChar.get(ch);
            ranked.push({ ch, rank: r !== undefined ? r : 100000 + i });
          }
        }
      }

      ranked.sort((a, b) => a.rank - b.rank);
      const allChars = ranked.map((r) => r.ch);
      const items = hydrateChars(allChars, fullDict, limit);

      return {
        kind: 'prefix',
        tokens,
        items,
        totalCount: allChars.length,
        allTonesCount: allChars.length,
        toneBuckets: [],
        suggestedSyllables: matchedBases.slice(0, 12),
        groups: [],
        effectiveTone: null,
      };
    }
  }

  return { ...empty, tokens };
}
