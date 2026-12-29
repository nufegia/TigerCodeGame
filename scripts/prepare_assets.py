#!/usr/bin/env python3
"""
One-time asset pipeline for Tiger Code Game:
1. Builds ChaiSans-Regular.woff2 & .woff from hanzi-chai/font UFO sources in a temporary directory.
2. Extracts & aligns all 241 Tiger Code radical groups (with 200+ variants) from tiger-code.com & huma.yaml.
3. Resolves the 6 extra PUA variants not in ChaiSans into clean 0..100 Heiti SVG stroke paths.
4. Verifies 100% PUA coverage (0 missing glyphs) and writes public/fonts/* + src/data/*.json.
"""

from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zlib
from collections import Counter
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

FONT_OUT_DIR = PROJECT_ROOT / "public" / "fonts"
DATA_OUT_DIR = PROJECT_ROOT / "src" / "data"

EXTRA_PUA_HEX = ["E948", "E9F0", "F000", "F001", "F002", "F004"]

STROKE_FALLBACKS = {
    "1": ("一", ["㇀"]),
    "2": ("丨", ["亅"]),
    "3": ("丿", ["㇒"]),
    "4": ("丶", ["㇏"]),
    "5": ("㇆", ["乛", "⺄", "乚", "ヿ", "㇗", "ㄋ", "ㄅ", "の"]),
    "6": ("乙", []),
}


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def unquote(s: str) -> str:
    s = s.strip()
    if s.startswith('"') and s.endswith('"'):
        return json.loads(s)
    if s.startswith("'") and s.endswith("'"):
        return s[1:-1]
    return s


def build_chaisans() -> set[int]:
    print("[1/4] Building ChaiSans-Regular.woff2 from hanzi-chai/font...")
    with tempfile.TemporaryDirectory(prefix="chaisans-") as folder:
        return compile_chaisans(Path(folder))


def compile_chaisans(build_dir: Path) -> set[int]:

    tb_bytes = fetch_bytes("https://codeload.github.com/hanzi-chai/font/tar.gz/refs/heads/main")
    with tarfile.open(fileobj=__import__("io").BytesIO(tb_bytes), mode="r:gz") as tf:
        tf.extractall(build_dir, filter="data")

    repo_dir = build_dir / "font-main"
    venv_dir = build_dir / "venv"
    subprocess.run([sys.executable, "-m", "venv", str(venv_dir)], check=True)
    pip_bin = venv_dir / "bin" / "pip"
    py_bin = venv_dir / "bin" / "python"

    subprocess.run(
        [str(pip_bin), "install", "-q", "defcon", "ufo2ft", "fonttools", "brotli"],
        check=True,
    )
    subprocess.run([str(py_bin), "build.py"], cwd=repo_dir, check=True)

    dist_dir = repo_dir / "dist"
    woff2_src = dist_dir / "ChaiSans-Regular.woff2"
    woff_src = dist_dir / "ChaiSans-Regular.woff"
    if not woff2_src.exists() or woff2_src.stat().st_size == 0:
        raise RuntimeError(f"ChaiSans-Regular.woff2 missing or empty in {dist_dir}")

    FONT_OUT_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(woff2_src, FONT_OUT_DIR / "ChaiSans-Regular.woff2")
    if woff_src.exists():
        shutil.copy2(woff_src, FONT_OUT_DIR / "ChaiSans-Regular.woff")

    # Inspect cmap codepoints from compiled woff2 using venv python + fontTools
    cmap_code = (
        "import json; from fontTools.ttLib import TTFont; "
        f"f = TTFont({str(woff2_src)!r}); "
        "cps = sorted(f.getBestCmap().keys()); "
        "print(json.dumps(cps))"
    )
    res = subprocess.run([str(py_bin), "-c", cmap_code], capture_output=True, text=True, check=True)
    cps = set(json.loads(res.stdout))
    print(
        f"  -> Built ChaiSans-Regular.woff2 ({woff2_src.stat().st_size} bytes), "
        f"cmap codepoints: {len(cps)}"
    )
    return cps


def parse_tiger_code_base() -> list[tuple[str, str]]:
    print("[2/4] Fetching tiger-code.com/practice/base...")
    html = fetch_bytes("https://www.tiger-code.com/practice/base").decode("utf-8", errors="ignore")
    pushes = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S)
    for p in pushes:
        decoded = json.loads(f'"{p}"')
        if '"wordList":' in decoded:
            m = re.search(r'\{"wordList":(\[.*?\]),"codeList":(\[.*?\])\}', decoded)
            if m:
                wl = json.loads(m.group(1))
                cl = json.loads(m.group(2))
                if len(wl) == 241 and len(cl) == 241:
                    return list(zip(wl, cl))
    raise RuntimeError("Could not extract 241 wordList/codeList pairs from tiger-code.com")


def parse_huma_yaml() -> tuple[dict[str, str], dict[str, list[str]], dict[str, dict]]:
    print("[3/4] Fetching hanzi-chai/examples/huma.yaml...")
    huma = fetch_bytes(
        "https://raw.githubusercontent.com/hanzi-chai/hanzi-chai/main/examples/huma.yaml"
    ).decode("utf-8")

    # Parse form.mapping
    m_map = re.search(r"\n  mapping:\n(.*?)\n  mapping_type:", huma, re.S)
    if not m_map:
        raise RuntimeError("Could not locate form.mapping in huma.yaml")
    lines = m_map.group(1).splitlines()

    mains: dict[str, str] = {}
    variants_by_main: dict[str, list[str]] = {}
    i = 0
    while i < len(lines):
        line = lines[i]
        m1 = re.match(r"^    (.+?):\s+(.+?)\s*$", line)
        m2 = re.match(r"^    (.+?):\s*$", line)
        if m1:
            k, v = unquote(m1.group(1)), unquote(m1.group(2))
            mains[k] = v
            variants_by_main.setdefault(k, [])
            i += 1
        elif m2:
            k = unquote(m2.group(1))
            if i + 1 < len(lines):
                me = re.match(r"^\s+element:\s*(.+?)\s*$", lines[i + 1])
                if me:
                    parent = unquote(me.group(1))
                    variants_by_main.setdefault(parent, []).append(k)
            i += 2
        else:
            i += 1

    # Also parse data.repertoire entries (for U+F000, U+F001, U+F002, U+F004 etc.)
    m_rep = re.search(r"\n  repertoire:\n(.*?)(?=\n  glyph_customization:|\Z)", huma, re.S)
    custom_rep: dict[str, dict] = {}
    if m_rep:
        # Lightweight parse of inline JSON-like glyph arrays under data.repertoire
        cur_char = None
        cur_obj: dict = {}
        for ln in m_rep.group(1).splitlines():
            mc = re.match(r"^    (.+?):\s*$", ln)
            if mc:
                if cur_char and cur_obj:
                    custom_rep[cur_char] = cur_obj
                cur_char = unquote(mc.group(1))
                cur_obj = {"unicode": ord(cur_char)}
            elif cur_char:
                mg = re.match(r"^\s+glyphs:\s*(.+)$", ln)
                mn = re.match(r"^\s+name:\s*(.+)$", ln)
                if mg:
                    # Convert JS/YAML flow object list to valid JSON
                    raw = mg.group(1).strip()
                    raw = re.sub(r"([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:", r'\1"\2":', raw)
                    raw = re.sub(r':\s*([a-zA-Z_\u4e00-\u9fff][a-zA-Z0-9_\u4e00-\u9fff]*)\s*([,}])', r': "\1"\2', raw)
                    # Quote bare single-char CJK source values like source: 乑
                    raw = re.sub(r'"source":\s*([^\s"\[\]{},]+)', r'"source": "\1"', raw)
                    try:
                        cur_obj["glyphs"] = json.loads(raw)
                    except Exception:
                        pass
                elif mn:
                    cur_obj["name"] = unquote(mn.group(1))
        if cur_char and cur_obj:
            custom_rep[cur_char] = cur_obj

    return mains, variants_by_main, custom_rep


def align_radicals(
    tc_pairs: list[tuple[str, str]],
    mains: dict[str, str],
    variants_by_main: dict[str, list[str]],
) -> list[dict]:
    # Build candidate huma groups indexed by code
    by_code: dict[str, list[dict]] = {}
    for raw_main, code in mains.items():
        if raw_main in STROKE_FALLBACKS:
            disp_main, extra_vars = STROKE_FALLBACKS[raw_main]
            vars_list = list(extra_vars)
        else:
            disp_main = raw_main
            vars_list = list(variants_by_main.get(raw_main, []))
        by_code.setdefault(code, []).append(
            {
                "raw_main": raw_main,
                "main": disp_main,
                "variants": vars_list,
                "code": code,
            }
        )

    aligned: list[dict] = []
    for idx, (tc_word, code) in enumerate(tc_pairs, start=1):
        candidates = by_code.get(code, [])
        if not candidates:
            raise RuntimeError(f"No huma.yaml candidate for rank={idx} word={tc_word} code={code}")

        chosen_i = None
        if len(candidates) == 1:
            chosen_i = 0
        else:
            # Match by checking if candidate main or any variant appears in tc_word
            best_score = -1
            for ci, cand in enumerate(candidates):
                score = 0
                if cand["main"] in tc_word:
                    score += 10
                for v in cand["variants"]:
                    if v in tc_word:
                        score += 2
                # Disambiguate special cases cleanly
                if cand["raw_main"] == "2" and "丨" in tc_word:
                    score += 20
                if score > best_score:
                    best_score = score
                    chosen_i = ci
            if best_score <= 0:
                raise RuntimeError(
                    f"Ambiguous tie for rank={idx} tc_word={tc_word} code={code}: {candidates}"
                )

        picked = candidates.pop(chosen_i)
        label = None
        if "(框)" in tc_word:
            label = "框"

        aligned.append(
            {
                "id": f"r{idx:03d}",
                "rank": idx,
                "code": code,
                "bigCode": code[0],
                "smallCode": code[1],
                "main": picked["main"],
                "variants": picked["variants"],
                **({"label": label} if label else {}),
            }
        )

    if len(aligned) != 241:
        raise RuntimeError(f"Expected 241 aligned groups, got {len(aligned)}")
    return aligned


# --- SVG Stroke Resolver for the 6 PUA chars missing in ChaiSans ---

def stroke_to_points(stroke: dict) -> list[tuple[str, list[tuple[float, float]]]]:
    """Convert a hanzi-chai vector stroke into absolute polyline/bezier segments."""
    sx, sy = map(float, stroke["start"])
    cx, cy = sx, sy
    feature = stroke.get("feature", "")
    curve_list = stroke.get("curveList", [])
    cmds: list[tuple[str, list[tuple[float, float]]]] = [("M", [(sx, sy)])]

    last_dx, last_dy = 0.0, 0.0
    for idx, c in enumerate(curve_list):
        cmd = c["command"]
        p = [float(v) for v in c["parameterList"]]
        if idx == len(curve_list) - 1 and cmd == "h" and feature.endswith("提"):
            nx, ny = cx + p[0], cy - 0.15 * p[0]
            cmds.append(("L", [(nx, ny)]))
            last_dx, last_dy = p[0], -0.15 * p[0]
            cx, cy = nx, ny
        elif cmd == "h":
            nx, ny = cx + p[0], cy
            cmds.append(("L", [(nx, ny)]))
            last_dx, last_dy = p[0], 0.0
            cx, cy = nx, ny
        elif cmd == "v":
            nx, ny = cx, cy + p[0]
            cmds.append(("L", [(nx, ny)]))
            last_dx, last_dy = 0.0, p[0]
            cx, cy = nx, ny
        elif cmd in ("c", "z"):
            x1, y1, x2, y2, x3, y3 = p
            cmds.append(
                (
                    "C",
                    [
                        (cx + x1, cy + y1),
                        (cx + x2, cy + y2),
                        (cx + x3, cy + y3),
                    ],
                )
            )
            last_dx, last_dy = x3, y3
            cx, cy = cx + x3, cy + y3
        elif cmd == "a":
            # Circle approximation via 2 cubics or bounding
            cmds.append(("L", [(cx + 50, cy + 50), (cx, cy)]))

    ref_len = math.hypot(last_dx, last_dy)
    gou_len = 5.0 + ref_len * 0.25
    if feature == "横钩":
        cmds.append(("L", [(cx, cy + 18.0)]))
    elif feature in ("竖钩", "横折钩", "竖折折钩", "横折折折钩", "弯钩", "横撇弯钩"):
        cmds.append(("L", [(cx - gou_len, cy - gou_len * 0.3)]))
    elif feature in ("斜钩", "横斜钩", "竖弯钩", "横折弯钩", "撇钩"):
        cmds.append(("L", [(cx + gou_len * 0.3, cy - gou_len)]))

    return cmds


def transform_strokes(
    strokes_cmds: list[list[tuple[str, list[tuple[float, float]]]]],
    box: tuple[float, float, float, float],
) -> list[list[tuple[str, list[tuple[float, float]]]]]:
    """Fit strokes into target bounding box (x0, y0, x1, y1) inside 0..100 space."""
    xs, ys = [], []
    for segs in strokes_cmds:
        for _, pts in segs:
            for x, y in pts:
                xs.append(x)
                ys.append(y)
    if not xs:
        return strokes_cmds
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    w = max(max_x - min_x, 12.0)
    h = max(max_y - min_y, 12.0)
    tx0, ty0, tx1, ty1 = box
    tw, th = tx1 - tx0, ty1 - ty0

    out = []
    for segs in strokes_cmds:
        new_segs = []
        for op, pts in segs:
            new_pts = [
                (
                    tx0 + ((x - min_x) / w) * tw if max_x > min_x else (tx0 + tx1) / 2,
                    ty0 + ((y - min_y) / h) * th if max_y > min_y else (ty0 + ty1) / 2,
                )
                for x, y in pts
            ]
            new_segs.append((op, new_pts))
        out.append(new_segs)
    return out


def cmds_to_path_d(segs: list[tuple[str, list[tuple[float, float]]]]) -> str:
    parts = []
    for op, pts in segs:
        coord_str = " ".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        parts.append(f"{op} {coord_str}")
    return " ".join(parts)


def resolve_char_strokes(
    ch: str, rep_by_char: dict[str, dict]
) -> list[list[tuple[str, list[tuple[float, float]]]]]:
    entry = rep_by_char.get(ch)
    if not entry or not entry.get("glyphs"):
        raise RuntimeError(f"No glyph definition in repertoire for {ch!r} (U+{ord(ch):04X})")
    glyph = entry["glyphs"][0]
    gtype = glyph["type"]

    if gtype == "basic_component":
        return [stroke_to_points(s) for s in glyph["strokes"]]

    if gtype == "derived_component":
        src_strokes = resolve_char_strokes(glyph["source"], rep_by_char)
        out = []
        for s in glyph["strokes"]:
            if s.get("feature") == "reference":
                out.append(src_strokes[s["index"]])
            else:
                out.append(stroke_to_points(s))
        return out

    if gtype in ("compound", "spliced_component"):
        op = glyph.get("operator", "⿱")
        ops = glyph["operandList"]
        if op == "⿱" and len(ops) == 2:
            top = transform_strokes(resolve_char_strokes(ops[0], rep_by_char), (12, 10, 88, 44))
            bot = transform_strokes(resolve_char_strokes(ops[1], rep_by_char), (12, 50, 88, 90))
            return top + bot
        if op == "⿰" and len(ops) == 2:
            left = transform_strokes(resolve_char_strokes(ops[0], rep_by_char), (10, 12, 46, 88))
            right = transform_strokes(resolve_char_strokes(ops[1], rep_by_char), (54, 12, 90, 88))
            return left + right
        # Fallback generic vertical stack
        res = []
        step = 80.0 / max(len(ops), 1)
        for i, sub in enumerate(ops):
            res.extend(
                transform_strokes(
                    resolve_char_strokes(sub, rep_by_char),
                    (12, 10 + i * step, 88, 10 + (i + 1) * step - 4),
                )
            )
        return res

    raise RuntimeError(f"Unsupported glyph type {gtype} for {ch!r}")


def build_extra_svgs(custom_rep: dict[str, dict]) -> dict[str, dict]:
    print("[4/4] Resolving extra PUA SVG stroke paths from repertoire.json...")
    rep_raw = fetch_bytes("https://chaifen.app/data/0.4.0/repertoire.json.deflate")
    rep_list = json.loads(zlib.decompress(rep_raw).decode("utf-8"))
    rep_by_char = {chr(item["unicode"]): item for item in rep_list}
    # Merge huma.yaml custom repertoire entries
    for ch, obj in custom_rep.items():
        if ch not in rep_by_char or not rep_by_char[ch].get("glyphs"):
            rep_by_char[ch] = obj

    extra_svgs: dict[str, dict] = {}
    for hx in EXTRA_PUA_HEX:
        ch = chr(int(hx, 16))
        cmds = resolve_char_strokes(ch, rep_by_char)
        # Normalize overall stroke box neatly into 10..90
        norm = transform_strokes(cmds, (12, 12, 88, 88))
        paths = [cmds_to_path_d(s) for s in norm]
        name = rep_by_char.get(ch, {}).get("name") or f"U+{hx}"
        extra_svgs[ch] = {
            "viewBox": "0 0 100 100",
            "paths": paths,
            "name": name,
        }
        print(f"  -> U+{hx} ({name}): {len(paths)} stroke paths")
    return extra_svgs


def main() -> None:
    chaisans_cps = build_chaisans()
    tc_pairs = parse_tiger_code_base()
    mains, variants_by_main, custom_rep = parse_huma_yaml()
    radicals = align_radicals(tc_pairs, mains, variants_by_main)
    extra_svgs = build_extra_svgs(custom_rep)

    # Verify 100% PUA coverage across all 241 groups (mains + variants)
    all_pua = set()
    total_forms = 0
    for item in radicals:
        forms = [item["main"]] + item["variants"]
        total_forms += len(forms)
        for form in forms:
            for ch in form:
                cp = ord(ch)
                if 0xE000 <= cp <= 0xF8FF:
                    all_pua.add(cp)

    uncovered = [
        hex(cp)
        for cp in sorted(all_pua)
        if cp not in chaisans_cps and chr(cp) not in extra_svgs
    ]
    if uncovered:
        raise RuntimeError(f"Uncovered PUA codepoints found: {uncovered}")

    DATA_OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(DATA_OUT_DIR / "radicals.json", "w", encoding="utf-8") as f:
        json.dump(radicals, f, ensure_ascii=False, indent=2)
    with open(DATA_OUT_DIR / "extraGlyphSvgs.json", "w", encoding="utf-8") as f:
        json.dump(extra_svgs, f, ensure_ascii=False, indent=2)

    print("\n=== Asset Pipeline Summary ===")
    print(f"ChaiSans-Regular.woff2: {(FONT_OUT_DIR / 'ChaiSans-Regular.woff2').stat().st_size} bytes")
    print(f"Radical groups: {len(radicals)} (total individual forms: {total_forms})")
    print(f"Unique PUA codepoints: {len(all_pua)}, uncovered: {len(uncovered)}")
    print("All assets verified and written successfully!")


if __name__ == "__main__":
    main()
