"""Build public/data/pinyinIndex.json from mozillazg/pinyin-data (MIT) intersected with tigerFullDict.json."""
import json
import re
import sys
import unicodedata
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
PINYIN_DATA_URL = "https://raw.githubusercontent.com/mozillazg/pinyin-data/master/pinyin.txt"

TONE_CHAR_MAP = {
    "ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4),
    "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3), "è": ("e", 4),
    "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4),
    "ō": ("o", 1), "ó": ("o", 2), "ǒ": ("o", 3), "ò": ("o", 4),
    "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4),
    "ǖ": ("v", 1), "ǘ": ("v", 2), "ǚ": ("v", 3), "ǜ": ("v", 4),
    "ü": ("v", 5),
    "ń": ("n", 2), "ň": ("n", 3), "ǹ": ("n", 4),
    "ḿ": ("m", 2),
    "ê": ("e", 5),
}


def parse_toned_pinyin(raw: str) -> tuple[str, int] | None:
    """Convert tone-marked pinyin (e.g. 'zhǎng', 'lǜ', 'de') to ('zhang', 3), ('lv', 4), ('de', 5)."""
    s = unicodedata.normalize("NFC", raw.strip().lower())
    if not s:
        return None

    # Handle combining marks on m/n/e (e.g. m̄, ê̄, ế, ê̌, ề)
    nfd = unicodedata.normalize("NFD", s)
    tone = 5
    out_chars: list[str] = []
    i = 0
    while i < len(nfd):
        ch = nfd[i]
        # Check if next char(s) are combining diacritics
        if ch in ("a", "e", "i", "o", "u", "n", "m"):
            base = ch
            j = i + 1
            has_diaeresis = False
            while j < len(nfd) and unicodedata.combining(nfd[j]):
                comb = nfd[j]
                if comb == "\u0308":  # combining diaeresis (ü)
                    has_diaeresis = True
                elif comb == "\u0304":  # macron (1st tone)
                    tone = 1
                elif comb == "\u0301":  # acute (2nd tone)
                    tone = 2
                elif comb == "\u030c":  # caron (3rd tone)
                    tone = 3
                elif comb == "\u0300":  # grave (4th tone)
                    tone = 4
                j += 1
            if base == "u" and has_diaeresis:
                out_chars.append("v")
            else:
                out_chars.append(base)
            i = j
            continue
        elif "a" <= ch <= "z":
            out_chars.append(ch)
        elif ch in TONE_CHAR_MAP:
            b, t = TONE_CHAR_MAP[ch]
            out_chars.append(b)
            if t != 5:
                tone = t
        i += 1

    base_str = "".join(out_chars)
    if not re.fullmatch(r"[a-z]+", base_str):
        return None
    return base_str, tone


def main() -> None:
    if len(sys.argv) > 1:
        raw_text = Path(sys.argv[1]).read_text(encoding="utf-8")
    else:
        raw_text = urlopen(PINYIN_DATA_URL, timeout=60).read().decode("utf-8")

    full_dict = json.loads(
        (ROOT / "public/data/tigerFullDict.json").read_text(encoding="utf-8")
    )
    rank_by_char: dict[str, int] = {row[0]: idx + 1 for idx, row in enumerate(full_dict)}

    # Also ensure forgeChars.json order is respected for top 3519
    forge_chars = json.loads(
        (ROOT / "src/data/forgeChars.json").read_text(encoding="utf-8")
    )
    for entry in forge_chars:
        ch = entry["char"]
        if ch in rank_by_char:
            rank_by_char[ch] = min(rank_by_char[ch], entry["rank"])

    # key ("zhang3") -> list of (score, rank, char)
    buckets: dict[str, list[tuple[int, int, str]]] = {}
    covered_chars: set[str] = set()

    for line in raw_text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        m = re.match(r"^U\+([0-9A-F]+):\s*([^\s#]+)", line)
        if not m:
            continue
        ch = chr(int(m.group(1), 16))
        rank = rank_by_char.get(ch)
        if rank is None:
            continue

        readings = [r.strip() for r in m.group(2).split(",") if r.strip()]
        seen_keys: set[str] = set()
        for r_idx, r in enumerate(readings):
            parsed = parse_toned_pinyin(r)
            if not parsed:
                continue
            base, tone = parsed
            key = f"{base}{tone}"
            if key in seen_keys:
                continue
            seen_keys.add(key)
            # Primary reading gets exact rank; secondary readings get an offset
            # so primary-reading common chars (e.g. 虎 for hu3) lead, while common
            # polyphonic readings (e.g. 行 for hang2, 长 for chang2) still rank high.
            score = rank if r_idx == 0 else rank + 800 + (r_idx - 1) * 1200
            buckets.setdefault(key, []).append((score, rank, ch))
            covered_chars.add(ch)

    output: dict[str, str] = {}
    total_mappings = 0
    for key in sorted(buckets.keys()):
        entries = buckets[key]
        entries.sort(key=lambda item: (item[0], item[1]))
        chars_str = "".join(item[2] for item in entries)
        output[key] = chars_str
        total_mappings += len(entries)

    dest = ROOT / "public/data/pinyinIndex.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(output, ensure_ascii=False, separators=(",", ":"))
    dest.write_text(payload + "\n", encoding="utf-8")

    print(
        f"Wrote {dest.relative_to(ROOT)}: "
        f"{len(output)} toned syllables, "
        f"{len(covered_chars)} unique chars, "
        f"{total_mappings} char-syllable mappings, "
        f"{len(payload.encode('utf-8')) / 1024:.1f} KB"
    )


if __name__ == "__main__":
    main()
