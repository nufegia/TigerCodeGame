import officialGlyphCodesJson from '../data/officialGlyphCodes.json';
import type { ForgeCharacter, ForgePart, ForgeRuleType } from './forgeData';
import { RADICALS } from './scheduler';
import { FORGE_BY_CHAR } from './typingData';
import type { RadicalGroup } from './types';

const OFFICIAL_GLYPH_TO_CODE = officialGlyphCodesJson as Record<string, string>;

// Compact tuple from public/data/tigerFullDict.json:
// [char, fullCode, shortCodesSpaceSeparated, partsGlyphString]
type RawFullTuple = [string, string, string, string];

export interface FullTigerDictIndex {
  totalCount: number;
  byChar: Map<string, number>; // char -> 0-based index in rows (zero wrapper object allocation!)
  byExactCode: Map<string, number[]> | null; // lazily built only when searching by ASCII code
  byPrefix2: Map<string, number[]> | null; // 2-letter prefix bucket -> avoids 103k linear scans!
  rows: RawFullTuple[];
}

// Build fast radical lookup maps once
const RAD_BY_CODE: Record<string, RadicalGroup> = {};
const GLYPH_TO_RAD: Record<string, RadicalGroup> = {};

for (const r of RADICALS) {
  if (!RAD_BY_CODE[r.code]) RAD_BY_CODE[r.code] = r;
  if (!GLYPH_TO_RAD[r.main]) GLYPH_TO_RAD[r.main] = r;
  for (const v of r.variants) {
    if (!GLYPH_TO_RAD[v]) GLYPH_TO_RAD[v] = r;
  }
}

function resolveRadicalForGlyph(
  glyph: string,
  expectedBig: string | null,
  expectedSmall: string | null
): RadicalGroup | null {
  const direct = GLYPH_TO_RAD[glyph];
  if (
    direct &&
    (!expectedBig || direct.bigCode === expectedBig) &&
    (!expectedSmall || direct.smallCode === expectedSmall)
  ) {
    return direct;
  }
  const officialCode = OFFICIAL_GLYPH_TO_CODE[glyph];
  if (officialCode) {
    const exact = RAD_BY_CODE[officialCode];
    if (
      exact &&
      (!expectedBig || exact.bigCode === expectedBig) &&
      (!expectedSmall || exact.smallCode === expectedSmall)
    ) {
      return exact;
    }
  }
  if (expectedBig && expectedSmall) {
    const exact = RAD_BY_CODE[expectedBig + expectedSmall];
    if (exact) return exact;
  }
  return null;
}

const hydratedCache = new Map<string, ForgeCharacter>();

export function hydrateFullTuple(
  row: RawFullTuple,
  rank: number
): ForgeCharacter {
  const [ch, fullCode, shortStr, partsStr] = row;
  // Prefer rich pre-built entry if in Top 3519 (has pinyin & curated metadata)
  const existing = FORGE_BY_CHAR[ch];
  if (existing) return existing;

  const cached = hydratedCache.get(ch);
  if (cached) return cached;

  const shortCodes = shortStr ? shortStr.split(' ') : [];
  const rawGlyphs = partsStr ? Array.from(partsStr) : [];
  const n = rawGlyphs.length;
  const parts: ForgePart[] = [];

  if (n === 1) {
    const eb = fullCode[0] ?? null;
    const es = fullCode[1] ?? null;
    const r = resolveRadicalForGlyph(rawGlyphs[0], eb, es);
    parts.push({
      id: r?.id ?? null,
      display: rawGlyphs[0],
      bigCode: r?.bigCode ?? eb ?? '',
      smallCode: r?.smallCode ?? es ?? '',
      takeBig: true,
      takeSmall: true,
    });
  } else if (n === 2) {
    const r0 = resolveRadicalForGlyph(rawGlyphs[0], fullCode[0] ?? null, null);
    const r1 = resolveRadicalForGlyph(
      rawGlyphs[1],
      fullCode[1] ?? null,
      fullCode[2] ?? null
    );
    parts.push({
      id: r0?.id ?? null,
      display: rawGlyphs[0],
      bigCode: r0?.bigCode ?? fullCode[0] ?? '',
      smallCode: r0?.smallCode ?? '',
      takeBig: true,
      takeSmall: false,
    });
    parts.push({
      id: r1?.id ?? null,
      display: rawGlyphs[1],
      bigCode: r1?.bigCode ?? fullCode[1] ?? '',
      smallCode: r1?.smallCode ?? fullCode[2] ?? '',
      takeBig: true,
      takeSmall: fullCode.length >= 3,
    });
  } else if (n === 3) {
    for (let i = 0; i < 3; i++) {
      const eb = fullCode[i] ?? null;
      const es = i === 2 && fullCode.length >= 4 ? fullCode[3] : null;
      const r = resolveRadicalForGlyph(rawGlyphs[i], eb, es);
      parts.push({
        id: r?.id ?? null,
        display: rawGlyphs[i],
        bigCode: r?.bigCode ?? eb ?? '',
        smallCode: r?.smallCode ?? es ?? '',
        takeBig: true,
        takeSmall: i === 2 && fullCode.length >= 4,
      });
    }
  } else if (n >= 4) {
    for (let i = 0; i < n; i++) {
      let eb: string | null = null;
      let takeBig = false;
      if (i < 3) {
        eb = fullCode[i] ?? null;
        takeBig = true;
      } else if (i === n - 1) {
        eb = fullCode[3] ?? null;
        takeBig = true;
      }
      const r = resolveRadicalForGlyph(rawGlyphs[i], eb, null);
      parts.push({
        id: r?.id ?? null,
        display: rawGlyphs[i],
        bigCode: r?.bigCode ?? eb ?? '',
        smallCode: r?.smallCode ?? '',
        takeBig,
        takeSmall: false,
      });
    }
  }

  const rule: ForgeRuleType =
    n === 1 || fullCode.length <= 2
      ? 'single'
      : n === 2 || fullCode.length === 3
        ? 'two'
        : n === 3
          ? 'three'
          : 'four';

  const result: ForgeCharacter = {
    rank,
    char: ch,
    rule,
    parts,
    code: fullCode,
    shortCodes,
    curated: false,
  };
  if (hydratedCache.size < 4000) {
    hydratedCache.set(ch, result);
  }
  return result;
}

function ensureCodeIndices(index: FullTigerDictIndex): void {
  if (index.byExactCode && index.byPrefix2) return;
  const byExactCode = new Map<string, number[]>();
  const yieldedExactCode = new Map<string, number[]>();
  const byPrefix2 = new Map<string, number[]>();
  const rows = index.rows;

  const pushMap = (map: Map<string, number[]>, key: string, idx: number) => {
    const list = map.get(key);
    if (list) list.push(idx);
    else map.set(key, [idx]);
  };

  // Pass 1: active shortCodes (top-1 in Rime) first
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const fullCode = row[1];
    const shortStr = row[2];

    if (shortStr) {
      const shorts = shortStr.split(' ');
      for (let s = 0; s < shorts.length; s++) {
        const sc = shorts[s];
        if (!sc || sc === fullCode) continue;
        pushMap(byExactCode, sc, i);
      }
    }
  }

  // Pass 2: primary fullCodes (no shorter code) next; defer yielded fullCodes (出简让全)
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const fullCode = row[1];
    const shortStr = row[2];

    if (fullCode) {
      if (shortStr) {
        pushMap(yieldedExactCode, fullCode, i);
      } else {
        pushMap(byExactCode, fullCode, i);
      }

      if (fullCode.length >= 2) {
        const p2 = fullCode.slice(0, 2);
        const p2List = byPrefix2.get(p2);
        if (p2List) {
          // Cap each 2-letter prefix bucket to top 120 frequency entries for ultra-fast lookup
          if (p2List.length < 120) p2List.push(i);
        } else {
          byPrefix2.set(p2, [i]);
        }
      }
    }
  }

  // Pass 3: append yielded fullCodes after active candidates
  for (const [code, indices] of yieldedExactCode) {
    const existing = byExactCode.get(code);
    if (existing) existing.push(...indices);
    else byExactCode.set(code, indices);
  }

  index.byExactCode = byExactCode;
  index.byPrefix2 = byPrefix2;
}

let cachedIndex: FullTigerDictIndex | null = null;
let loadingPromise: Promise<FullTigerDictIndex> | null = null;

export function getCachedFullDict(): FullTigerDictIndex | null {
  return cachedIndex;
}

export function loadFullTigerDict(): Promise<FullTigerDictIndex> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (loadingPromise) return loadingPromise;

  loadingPromise = fetch(`${import.meta.env.BASE_URL}data/tigerFullDict.json`)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load tigerFullDict.json: ${res.status}`);
      }
      return res.json() as Promise<RawFullTuple[]>;
    })
    .then((rows) => {
      // Only build lightweight char -> rowIndex map on load (zero wrapper object churn!)
      const byChar = new Map<string, number>();
      for (let i = 0; i < rows.length; i++) {
        byChar.set(rows[i][0], i);
      }

      cachedIndex = {
        totalCount: rows.length,
        byChar,
        byExactCode: null,
        byPrefix2: null,
        rows,
      };
      return cachedIndex;
    })
    .catch((err) => {
      loadingPromise = null;
      throw err;
    });

  return loadingPromise;
}

export function lookupCharInFullDict(
  index: FullTigerDictIndex | null,
  ch: string
): ForgeCharacter | null {
  const top = FORGE_BY_CHAR[ch];
  if (top) return top;
  if (!index) return null;
  const idx = index.byChar.get(ch);
  if (idx === undefined) return null;
  return hydrateFullTuple(index.rows[idx], idx + 1);
}

export function lookupCodeInFullDict(
  index: FullTigerDictIndex | null,
  code: string,
  limit = 48
): ForgeCharacter[] {
  // Tiger Code full codes are 2..4 letters; longer ASCII strings are Pinyin or invalid -> O(1) bailout!
  if (!index || !code || code.length > 4) return [];

  ensureCodeIndices(index);
  const exact = index.byExactCode!.get(code);
  const out: ForgeCharacter[] = [];
  const seen = new Set<string>();

  if (exact) {
    for (let k = 0; k < exact.length; k++) {
      const rowIdx = exact[k];
      const row = index.rows[rowIdx];
      if (seen.has(row[0])) continue;
      seen.add(row[0]);
      out.push(hydrateFullTuple(row, rowIdx + 1));
      if (out.length >= limit) return out;
    }
  }

  // Prefix matches via O(1) 2-letter bucket (NEVER scans 103k rows!)
  if (out.length < limit && code.length >= 2) {
    const bucket = index.byPrefix2!.get(code.slice(0, 2));
    if (bucket) {
      for (let k = 0; k < bucket.length; k++) {
        const rowIdx = bucket[k];
        const row = index.rows[rowIdx];
        if (seen.has(row[0])) continue;
        if (row[1].startsWith(code)) {
          seen.add(row[0]);
          out.push(hydrateFullTuple(row, rowIdx + 1));
          if (out.length >= limit) break;
        }
      }
    }
  }

  return out;
}
