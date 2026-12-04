"""One-off analysis (kept for provenance): infer which Thai mark each broken glyph stands for.

Some PDFs map the raised tone-mark glyphs (used after an upper vowel, e.g. ที่, นี้) to control
characters or ASCII. For every such character c in a source, we take each occurrence that sits between
Thai letters, substitute every candidate mark, and count how often the resulting 5-character context
occurs in the clean reference texts (S1, S17, S19). The candidate with the most hits wins.

    python -I -X utf8 scripts/extract/infer_repairs.py
"""
from __future__ import annotations

import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract import compose_sara_am  # noqa: E402
from registry import TEXT  # noqa: E402

CANDIDATES = "่้๊๋์ัิีึื็ํ"
THAI = re.compile(r"[ก-๎]")


def is_thai(ch: str) -> bool:
    return bool(THAI.match(ch))


def main() -> None:
    ref = "".join(compose_sara_am((TEXT / f"{s}.txt").read_text(encoding="utf-8")) for s in ("S1", "S17", "S19"))
    for sid in ("S5", "S6", "S7", "S8", "S9", "S10", "S18"):
        t = (TEXT / f"{sid}.txt").read_text(encoding="utf-8")
        ctx: dict[str, list[tuple[str, str]]] = defaultdict(list)
        for i, ch in enumerate(t):
            if is_thai(ch) or ch.isspace() or i < 3 or i + 2 >= len(t):
                continue
            if is_thai(t[i - 1]) and (is_thai(t[i + 1]) or t[i + 1] in "า"):
                ctx[ch].append((t[i - 3 : i], t[i + 1 : i + 3]))
        out = {}
        for ch, cs in sorted(ctx.items(), key=lambda kv: -len(kv[1])):
            score: Counter[str] = Counter()
            for left, right in cs[:300]:
                left, right = compose_sara_am(left), compose_sara_am(right)
                for cand in CANDIDATES:
                    if compose_sara_am(left + cand + right) in ref:
                        score[cand] += 1
            best = score.most_common(2)
            out[ch] = (len(cs), [(f"U+{ord(c):04X}", n) for c, n in best])
        print(sid, {repr(k): v for k, v in out.items()})


if __name__ == "__main__":
    main()
