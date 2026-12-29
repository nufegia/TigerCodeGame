import forgeCharsJson from '../data/forgeChars.json';
import { RADICALS, RADICAL_BY_ID } from './scheduler';
import type { PersistedState, RadicalGroup } from './types';

export type ForgeRuleType = 'single' | 'two' | 'three' | 'four';
export type ForgeScope = 'curated' | 'top100' | 'top300' | 'top1000' | 'all';

export interface ForgePart {
  id: string | null;
  display: string;
  bigCode: string;
  smallCode: string;
  takeBig: boolean; // false for middle omitted roots in 5+ root chars
  takeSmall: boolean; // whether this part contributes its smallCode
}

export interface ForgeCharacter {
  rank: number;
  char: string;
  pinyin?: string;
  rule: ForgeRuleType;
  parts: ForgePart[]; // full decomposition when available
  code: string; // exact authentic Tiger Code full code (2, 3, or 4 letters)
  shortCodes: string[]; // authentic Rime short codes sorted shortest-first
  curated: boolean;
}

interface RawForgeEntry {
  char: string;
  pinyin: string;
  rule: ForgeRuleType;
  parts: Array<{ id: string; display?: string }>;
  shortCodes?: string[];
}

// 100% verified against Rime tiger.dict.yaml (full codes + all authentic short codes)
const RAW_FORGE_LIST: RawForgeEntry[] = [
  // 二根字: 首根大码 + 末根大码 + 末根小码 (A + B + b, 3 码)
  { char: '休', pinyin: 'xiū', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r007', display: '木' }] },
  { char: '从', pinyin: 'cóng', rule: 'two', parts: [{ id: 'r002', display: '人' }, { id: 'r002', display: '人' }], shortCodes: ['jj'] },
  { char: '明', pinyin: 'míng', rule: 'two', parts: [{ id: 'r006', display: '日' }, { id: 'r028', display: '月' }], shortCodes: ['ov'] },
  { char: '林', pinyin: 'lín', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r007', display: '木' }], shortCodes: ['ee'] },
  { char: '好', pinyin: 'hǎo', rule: 'two', parts: [{ id: 'r023', display: '女' }, { id: 'r052', display: '子' }], shortCodes: ['bh'] },
  { char: '炎', pinyin: 'yán', rule: 'two', parts: [{ id: 'r024', display: '火' }, { id: 'r024', display: '火' }] },
  { char: '吕', pinyin: 'lǚ', rule: 'two', parts: [{ id: 'r001', display: '口' }, { id: 'r001', display: '口' }] },
  { char: '昌', pinyin: 'chāng', rule: 'two', parts: [{ id: 'r006', display: '日' }, { id: 'r006', display: '日' }] },
  { char: '朋', pinyin: 'péng', rule: 'two', parts: [{ id: 'r028', display: '月' }, { id: 'r028', display: '月' }] },
  { char: '双', pinyin: 'shuāng', rule: 'two', parts: [{ id: 'r015', display: '又' }, { id: 'r015', display: '又' }], shortCodes: ['rr'] },
  { char: '多', pinyin: 'duō', rule: 'two', parts: [{ id: 'r050', display: '夕' }, { id: 'r050', display: '夕' }], shortCodes: ['ll'] },
  { char: '叶', pinyin: 'yè', rule: 'two', parts: [{ id: 'r001', display: '口' }, { id: 'r010', display: '十' }] },
  { char: '吐', pinyin: 'tǔ', rule: 'two', parts: [{ id: 'r001', display: '口' }, { id: 'r013', display: '土' }], shortCodes: ['dg'] },
  { char: '只', pinyin: 'zhǐ', rule: 'two', parts: [{ id: 'r001', display: '口' }, { id: 'r005', display: '八' }], shortCodes: ['dh'] },
  { char: '杏', pinyin: 'xìng', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r001', display: '口' }] },
  { char: '呆', pinyin: 'dāi', rule: 'two', parts: [{ id: 'r001', display: '口' }, { id: 'r007', display: '木' }] },
  { char: '尖', pinyin: 'jiān', rule: 'two', parts: [{ id: 'r027', display: '小' }, { id: 'r019', display: '大' }] },
  { char: '男', pinyin: 'nán', rule: 'two', parts: [{ id: 'r035', display: '田' }, { id: 'r036', display: '力' }] },
  { char: '看', pinyin: 'kàn', rule: 'two', parts: [{ id: 'r008', display: '手' }, { id: 'r034', display: '目' }], shortCodes: ['uq'] },
  { char: '召', pinyin: 'zhào', rule: 'two', parts: [{ id: 'r017', display: '刀' }, { id: 'r001', display: '口' }] },
  { char: '困', pinyin: 'kùn', rule: 'two', parts: [{ id: 'r058', display: '囗' }, { id: 'r007', display: '木' }] },
  { char: '回', pinyin: 'huí', rule: 'two', parts: [{ id: 'r058', display: '囗' }, { id: 'r001', display: '口' }], shortCodes: ['rd'] },
  { char: '因', pinyin: 'yīn', rule: 'two', parts: [{ id: 'r058', display: '囗' }, { id: 'r019', display: '大' }], shortCodes: ['rm'] },
  { char: '问', pinyin: 'wèn', rule: 'two', parts: [{ id: 'r081', display: '门' }, { id: 'r001', display: '口' }] },
  { char: '闪', pinyin: 'shǎn', rule: 'two', parts: [{ id: 'r081', display: '门' }, { id: 'r002', display: '人' }], shortCodes: ['aj'] },
  { char: '间', pinyin: 'jiān', rule: 'two', parts: [{ id: 'r081', display: '门' }, { id: 'r006', display: '日' }], shortCodes: ['ao'] },
  { char: '闲', pinyin: 'xián', rule: 'two', parts: [{ id: 'r081', display: '门' }, { id: 'r007', display: '木' }], shortCodes: ['ae'] },
  { char: '闷', pinyin: 'mèn', rule: 'two', parts: [{ id: 'r081', display: '门' }, { id: 'r016', display: '心' }] },
  { char: '泪', pinyin: 'lèi', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r034', display: '目' }], shortCodes: ['kq'] },
  { char: '江', pinyin: 'jiāng', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r055', display: '工' }] },
  { char: '汁', pinyin: 'zhī', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r010', display: '十' }] },
  { char: '汉', pinyin: 'hàn', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r015', display: '又' }] },
  { char: '沐', pinyin: 'mù', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r007', display: '木' }] },
  { char: '泊', pinyin: 'bó', rule: 'two', parts: [{ id: 'r009', display: '氵' }, { id: 'r063', display: '白' }] },
  { char: '灶', pinyin: 'zào', rule: 'two', parts: [{ id: 'r024', display: '火' }, { id: 'r013', display: '土' }] },
  { char: '灿', pinyin: 'càn', rule: 'two', parts: [{ id: 'r024', display: '火' }, { id: 'r074', display: '山' }] },
  { char: '岩', pinyin: 'yán', rule: 'two', parts: [{ id: 'r074', display: '山' }, { id: 'r085', display: '石' }] },
  { char: '仙', pinyin: 'xiān', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r074', display: '山' }] },
  { char: '什', pinyin: 'shén', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r010', display: '十' }] },
  { char: '仁', pinyin: 'rén', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r077', display: '二' }] },
  { char: '付', pinyin: 'fù', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r032', display: '寸' }], shortCodes: ['jk'] },
  { char: '伐', pinyin: 'fá', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r079', display: '戈' }] },
  { char: '信', pinyin: 'xìn', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r020', display: '言' }], shortCodes: ['js'] },
  { char: '们', pinyin: 'men', rule: 'two', parts: [{ id: 'r002', display: '亻' }, { id: 'r081', display: '门' }], shortCodes: ['ja'] },
  { char: '计', pinyin: 'jì', rule: 'two', parts: [{ id: 'r020', display: '讠' }, { id: 'r010', display: '十' }], shortCodes: ['sn'] },
  { char: '认', pinyin: 'rèn', rule: 'two', parts: [{ id: 'r020', display: '讠' }, { id: 'r002', display: '人' }], shortCodes: ['sj'] },
  { char: '讨', pinyin: 'tǎo', rule: 'two', parts: [{ id: 'r020', display: '讠' }, { id: 'r032', display: '寸' }] },
  { char: '如', pinyin: 'rú', rule: 'two', parts: [{ id: 'r023', display: '女' }, { id: 'r001', display: '口' }], shortCodes: ['b'] },
  { char: '字', pinyin: 'zì', rule: 'two', parts: [{ id: 'r012', display: '宀' }, { id: 'r052', display: '子' }] },
  { char: '安', pinyin: 'ān', rule: 'two', parts: [{ id: 'r012', display: '宀' }, { id: 'r023', display: '女' }], shortCodes: ['wb'] },
  { char: '守', pinyin: 'shǒu', rule: 'two', parts: [{ id: 'r012', display: '宀' }, { id: 'r032', display: '寸' }] },
  { char: '思', pinyin: 'sī', rule: 'two', parts: [{ id: 'r035', display: '田' }, { id: 'r016', display: '心' }], shortCodes: ['qh'] },
  { char: '相', pinyin: 'xiāng', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r034', display: '目' }] },
  { char: '村', pinyin: 'cūn', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r032', display: '寸' }] },
  { char: '机', pinyin: 'jī', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r076', display: '几' }], shortCodes: ['eo'] },
  { char: '权', pinyin: 'quán', rule: 'two', parts: [{ id: 'r007', display: '木' }, { id: 'r015', display: '又' }], shortCodes: ['er'] },
  { char: '和', pinyin: 'hé', rule: 'two', parts: [{ id: 'r043', display: '禾' }, { id: 'r001', display: '口' }], shortCodes: ['x'] },
  { char: '秋', pinyin: 'qiū', rule: 'two', parts: [{ id: 'r043', display: '禾' }, { id: 'r024', display: '火' }] },
  { char: '利', pinyin: 'lì', rule: 'two', parts: [{ id: 'r043', display: '禾' }, { id: 'r017', display: '刂' }], shortCodes: ['xp'] },
  { char: '分', pinyin: 'fēn', rule: 'two', parts: [{ id: 'r005', display: '八' }, { id: 'r017', display: '刀' }], shortCodes: ['hp'] },
  { char: '加', pinyin: 'jiā', rule: 'two', parts: [{ id: 'r036', display: '力' }, { id: 'r001', display: '口' }], shortCodes: ['sd'] },
  { char: '动', pinyin: 'dòng', rule: 'two', parts: [{ id: 'r083', display: '云' }, { id: 'r036', display: '力' }], shortCodes: ['bs'] },
  { char: '功', pinyin: 'gōng', rule: 'two', parts: [{ id: 'r055', display: '工' }, { id: 'r036', display: '力' }] },
  { char: '红', pinyin: 'hóng', rule: 'two', parts: [{ id: 'r026', display: '纟' }, { id: 'r055', display: '工' }] },
  { char: '细', pinyin: 'xì', rule: 'two', parts: [{ id: 'r026', display: '纟' }, { id: 'r035', display: '田' }], shortCodes: ['iq'] },
  { char: '早', pinyin: 'zǎo', rule: 'two', parts: [{ id: 'r006', display: '日' }, { id: 'r010', display: '十' }], shortCodes: ['on'] },
  { char: '时', pinyin: 'shí', rule: 'two', parts: [{ id: 'r006', display: '日' }, { id: 'r032', display: '寸' }], shortCodes: ['ok'] },
  { char: '扣', pinyin: 'kòu', rule: 'two', parts: [{ id: 'r008', display: '扌' }, { id: 'r001', display: '口' }] },
  { char: '折', pinyin: 'zhé', rule: 'two', parts: [{ id: 'r008', display: '扌' }, { id: 'r067', display: '斤' }] },
  { char: '拍', pinyin: 'pāi', rule: 'two', parts: [{ id: 'r008', display: '扌' }, { id: 'r063', display: '白' }] },
  { char: '拉', pinyin: 'lā', rule: 'two', parts: [{ id: 'r008', display: '扌' }, { id: 'r046', display: '立' }], shortCodes: ['ui'] },
  { char: '过', pinyin: 'guò', rule: 'two', parts: [{ id: 'r032', display: '寸' }, { id: 'r021', display: '辶' }], shortCodes: ['ku'] },
  { char: '边', pinyin: 'biān', rule: 'two', parts: [{ id: 'r036', display: '力' }, { id: 'r021', display: '辶' }], shortCodes: ['su'] },
  { char: '达', pinyin: 'dá', rule: 'two', parts: [{ id: 'r019', display: '大' }, { id: 'r021', display: '辶' }], shortCodes: ['mu'] },
  { char: '近', pinyin: 'jìn', rule: 'two', parts: [{ id: 'r067', display: '斤' }, { id: 'r021', display: '辶' }], shortCodes: ['tu'] },
  { char: '运', pinyin: 'yùn', rule: 'two', parts: [{ id: 'r083', display: '云' }, { id: 'r021', display: '辶' }] },

  // 三根字: 1大 + 2大 + 3大 + 3小 (A + B + C + c, 4 码)
  { char: '昭', pinyin: 'zhāo', rule: 'three', parts: [{ id: 'r006', display: '日' }, { id: 'r017', display: '刀' }, { id: 'r001', display: '口' }] },
  { char: '想', pinyin: 'xiǎng', rule: 'three', parts: [{ id: 'r007', display: '木' }, { id: 'r034', display: '目' }, { id: 'r016', display: '心' }], shortCodes: ['eqh'] },
  { char: '森', pinyin: 'sēn', rule: 'three', parts: [{ id: 'r007', display: '木' }, { id: 'r007', display: '木' }, { id: 'r007', display: '木' }], shortCodes: ['eee'] },
  { char: '众', pinyin: 'zhòng', rule: 'three', parts: [{ id: 'r002', display: '人' }, { id: 'r002', display: '人' }, { id: 'r002', display: '人' }], shortCodes: ['jjj'] },
  { char: '晶', pinyin: 'jīng', rule: 'three', parts: [{ id: 'r006', display: '日' }, { id: 'r006', display: '日' }, { id: 'r006', display: '日' }], shortCodes: ['ooo'] },
  { char: '品', pinyin: 'pǐn', rule: 'three', parts: [{ id: 'r001', display: '口' }, { id: 'r001', display: '口' }, { id: 'r001', display: '口' }], shortCodes: ['ddd'] },
  { char: '树', pinyin: 'shù', rule: 'three', parts: [{ id: 'r007', display: '木' }, { id: 'r015', display: '又' }, { id: 'r032', display: '寸' }], shortCodes: ['erk'] },
  { char: '花', pinyin: 'huā', rule: 'three', parts: [{ id: 'r014', display: '艹' }, { id: 'r002', display: '亻' }, { id: 'r022', display: '匕' }], shortCodes: ['lj', 'ljv'] },
  { char: '草', pinyin: 'cǎo', rule: 'three', parts: [{ id: 'r014', display: '艹' }, { id: 'r006', display: '日' }, { id: 'r010', display: '十' }], shortCodes: ['lo'] },
  { char: '体', pinyin: 'tǐ', rule: 'three', parts: [{ id: 'r002', display: '亻' }, { id: 'r007', display: '木' }, { id: 'r004', display: '一' }], shortCodes: ['jef'] },

  // 四根字: 1大 + 2大 + 3大 + 末大 (A + B + C + Z, 4 码全大码)
  { char: '照', pinyin: 'zhào', rule: 'four', parts: [{ id: 'r006', display: '日' }, { id: 'r017', display: '刀' }, { id: 'r001', display: '口' }, { id: 'r024', display: '灬' }], shortCodes: ['opd'] },
];

const RADICAL_BY_CODE: Record<string, RadicalGroup> = Object.fromEntries(
  RADICALS.map((r) => [r.code, r])
);

const CURATED_MAP = new Map<string, ForgeCharacter>();
RAW_FORGE_LIST.forEach((item, idx) => {
  const resolved: ForgePart[] = [];
  for (let i = 0; i < item.parts.length; i++) {
    const rad = RADICAL_BY_ID[item.parts[i].id];
    if (!rad) return;
    const isLast = i === item.parts.length - 1;
    const takeSmall = isLast && item.rule !== 'four';
    resolved.push({
      id: rad.id,
      display: item.parts[i].display ?? rad.main,
      bigCode: rad.bigCode,
      smallCode: rad.smallCode,
      takeBig: true,
      takeSmall,
    });
  }

  const code = resolved
    .map((p) => (p.takeSmall ? `${p.bigCode}${p.smallCode}` : p.bigCode))
    .join('');

  CURATED_MAP.set(item.char, {
    rank: 600 + idx,
    char: item.char,
    pinyin: item.pinyin,
    rule: item.rule,
    parts: resolved,
    code,
    shortCodes: item.shortCodes ?? [],
    curated: true,
  });
});

interface RawDictChar {
  rank: number;
  char: string;
  pinyin?: string;
  code: string;
  shortCodes: string[];
  parts?: ForgePart[];
}

const dictEntries = forgeCharsJson as RawDictChar[];
const mergedList: ForgeCharacter[] = [];
const seenChars = new Set<string>();

for (const entry of dictEntries) {
  seenChars.add(entry.char);
  const curated = CURATED_MAP.get(entry.char);
  const officialParts = entry.parts ?? [];
  const partsCount = officialParts.length;

  const inferredRule: ForgeRuleType =
    partsCount === 1 || entry.code.length <= 2
      ? 'single'
      : partsCount === 2 || entry.code.length === 3
        ? 'two'
        : partsCount === 3
          ? 'three'
          : 'four';

  if (curated) {
    mergedList.push({
      ...curated,
      rank: entry.rank,
      code: entry.code,
      shortCodes: entry.shortCodes,
      parts: officialParts.length > 0 ? officialParts : curated.parts,
      rule: officialParts.length > 0 ? inferredRule : curated.rule,
    });
  } else {
    const autoParts: ForgePart[] =
      officialParts.length > 0
        ? officialParts
        : entry.code.length === 2 && RADICAL_BY_CODE[entry.code]
          ? [
              {
                id: RADICAL_BY_CODE[entry.code].id,
                display: RADICAL_BY_CODE[entry.code].main,
                bigCode: RADICAL_BY_CODE[entry.code].bigCode,
                smallCode: RADICAL_BY_CODE[entry.code].smallCode,
                takeBig: true,
                takeSmall: true,
              },
            ]
          : [];
    mergedList.push({
      rank: entry.rank,
      char: entry.char,
      pinyin: entry.pinyin,
      rule: inferredRule,
      parts: autoParts,
      code: entry.code,
      shortCodes: entry.shortCodes,
      curated: false,
    });
  }
}

// Append any curated decomposition chars outside Top 500
for (const c of CURATED_MAP.values()) {
  if (!seenChars.has(c.char)) {
    mergedList.push(c);
  }
}

export const FORGE_CHARACTERS: ForgeCharacter[] = mergedList.sort(
  (a, b) => a.rank - b.rank
);

export const CURATED_FORGE_COUNT = FORGE_CHARACTERS.filter((c) => c.curated).length;

export function getForgePoolByScope(
  scope: ForgeScope,
  state?: PersistedState
): ForgeCharacter[] {
  if (scope === 'curated') {
    const curated = FORGE_CHARACTERS.filter((c) => c.curated);
    if (state) {
      const unlocked = curated.filter(
        (c) =>
          c.parts.length > 0 &&
          c.parts.every((p) => !p.id || state.progress[p.id]?.unlocked)
      );
      if (unlocked.length >= 12) return unlocked;
    }
    return curated;
  }
  if (scope === 'top100') {
    return FORGE_CHARACTERS.filter((c) => c.rank <= 100);
  }
  if (scope === 'top300') {
    return FORGE_CHARACTERS.filter((c) => c.rank <= 300);
  }
  if (scope === 'top1000') {
    return FORGE_CHARACTERS.filter((c) => c.rank <= 1000);
  }
  return FORGE_CHARACTERS;
}

/**
 * Returns all real Chinese characters in our 530+ Forge library whose known
 * component radicals are ALL currently unlocked (seenCount >= 1 or unlocked).
 * This gives players an unmistakable, snowballing real-world accumulation metric!
 */
export function getUnlockedForgeChars(
  state: PersistedState,
  requirePracticed = true
): ForgeCharacter[] {
  return FORGE_CHARACTERS.filter((c) => {
    const knownParts = c.parts.filter((p) => p.id !== null);
    if (knownParts.length === 0) return false;
    return knownParts.every((p) => {
      const prog = p.id ? state.progress[p.id] : null;
      if (!prog || !prog.unlocked) return false;
      return requirePracticed ? prog.seenCount >= 1 : true;
    });
  });
}

/**
 * Preview how many NEW real Chinese characters mastering a chapter's radicalIds
 * will unlock (assuming previously practiced radicals + this chapter's radicals).
 */
export function getChapterNewUnlockChars(
  state: PersistedState,
  chapterRadicalIds: string[]
): ForgeCharacter[] {
  const already = new Set(
    getUnlockedForgeChars(state, true).map((c) => c.char)
  );
  const chapterSet = new Set(chapterRadicalIds);

  return FORGE_CHARACTERS.filter((c) => {
    if (already.has(c.char)) return false;
    const knownParts = c.parts.filter((p) => p.id !== null);
    if (knownParts.length === 0) return false;
    const usesChapter = knownParts.some((p) => p.id && chapterSet.has(p.id));
    if (!usesChapter) return false;
    return knownParts.every((p) => {
      if (!p.id) return true;
      if (chapterSet.has(p.id)) return true;
      const prog = state.progress[p.id];
      return Boolean(prog && prog.unlocked && prog.seenCount >= 1);
    });
  });
}

/** Concise Pinyin / shape mnemonic hooks for high-frequency radicals */
export const RADICAL_MNEMONICS: Record<string, string> = {
  r001: '「口」kǒu → 小码 K',
  r002: '「人」rén → 小码 R',
  r003: '「亼」jí（集头）→ 小码 I',
  r004: '「一」yī → 小码 I',
  r005: '「八」bā → 小码 B',
  r006: '「日」rì → 小码 R',
  r007: '「木」mù → 小码 M',
  r008: '「手」shǒu → 小码 S',
  r009: '「水」shuǐ → 小码 S',
  r010: '「十」shí → 小码 S',
  r011: '「点」diǎn → 小码 D',
  r012: '「宝盖」gài → 小码 G',
  r013: '「土」tǔ → 小码 T',
  r014: '「草」cǎo → 小码 C',
  r015: '「又」yòu → 小码 Y',
  r016: '「心」xīn → 小码 X',
  r017: '「刀」dāo → 小码 D',
  r018: '「撇」piě → 小码 P',
  r019: '「大」dà → 小码 D',
  r020: '「言」yán → 小码 Y',
  r021: '「走之」chuò → 小码 C',
  r022: '「匕」bǐ → 小码 B',
  r023: '「女」nǚ → 小码 N',
  r024: '「火」huǒ → 小码 H',
  r025: '「私」sī → 小码 S',
  r026: '「丝」sī → 小码 S',
  r027: '「小」xiǎo → 小码 X',
  r028: '「月」yuè → 小码 Y',
  r029: '「框」kuàng → 小码 K',
  r030: '「耳刀」ěr → 小码 E',
  r031: '「王」wáng → 小码 W',
  r032: '「寸」cùn → 小码 C',
  r033: '「儿」ér → 小码 E',
  r034: '「目」mù → 小码 M',
  r035: '「田」tián → 小码 T',
  r036: '「力」lì → 小码 L',
  r037: '「冰」bīng → 小码 B',
  r038: '「包框」kuàng → 小码 K',
  r039: '「贝」bèi → 小码 B',
  r040: '「竖」shù → 小码 S',
  r043: '「禾」hé → 小码 H',
  r044: '「厂」chǎng → 小码 C',
  r045: '「尸」shī → 小码 S',
  r046: '「立」lì → 小码 L',
  r048: '「金」jīn → 小码 J',
  r049: '「止」zhǐ → 小码 I',
  r050: '「夕」xī → 小码 X',
  r051: '「衣」yī → 小码 I',
  r052: '「子」zǐ → 小码 I',
  r053: '「竹」zhú → 小码 U',
  r055: '「工」gōng → 小码 G',
  r056: '「犬」quǎn → 小码 Q',
  r058: '「大框」kuàng → 小码 K',
  r060: '「巾」jīn → 小码 J',
  r062: '「广」guǎng → 小码 G',
  r063: '「白」bái → 小码 B',
  r064: '「示」shì → 小码 S',
  r065: '「车」chē → 小码 C',
  r066: '「虫」chóng → 小码 C',
  r067: '「斤」jīn → 小码 J',
  r069: '「米」mǐ → 小码 M',
  r072: '「牛」niú → 小码 N',
  r074: '「山」shān → 小码 S',
  r076: '「几」jǐ → 小码 J',
  r077: '「二」èr → 小码 E',
  r079: '「戈」gē → 小码 G',
  r081: '「门」mén → 小码 M',
  r082: '「方」fāng → 小码 F',
  r083: '「云」yún → 小码 Y',
  r084: '「士」shì → 小码 S',
  r085: '「石」shí → 小码 S',
};
