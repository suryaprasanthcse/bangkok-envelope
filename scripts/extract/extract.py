"""Extract Unicode Thai text from the cached PDFs (BLUEPRINT §10, stage S1).

For every registry source with read: text → sources/text/<id>.txt:
  * PyMuPDF page text (pdftotext garbles Thai; PyMuPDF does not, RESEARCH §5);
  * Unicode NFC; Thai digits ๐–๙ → 0–9;
  * broken glyphs repaired (per-source tone-mark maps, Thai private-use block, sara am, S17's swapped
    sara aa / sara am; see below and D-028);
  * whitespace normalised: every run of spaces/tabs/newlines becomes one space;
  * one `[[P<n>]]` marker line before each page (n = PDF page number, 1-based).
For read: image sources the hand-typed excerpts in sources/excerpts/<id>.txt are copied to
sources/text/<id>.txt unchanged (they carry `image-read: true` in their header).

    python -I scripts/extract/extract.py [--only S1,S5]
"""
from __future__ import annotations

import argparse
import re
import sys
import unicodedata
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from registry import EXCERPTS, TEXT, cache_path, load_registry  # noqa: E402

THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
WS = re.compile(r"\s+")


TONE = "่-๋"
NIK, AA, AM = "ํ", "า", "ำ"


def compose_sara_am(text: str) -> str:
    """Sara am written as nikhahit + sara aa (with a tone mark either side of the nikhahit) → ำ."""
    text = re.sub(f"{NIK}([{TONE}]){AA}", lambda m: m.group(1) + AM, text)
    text = re.sub(f"([{TONE}]){NIK}{AA}", lambda m: m.group(1) + AM, text)
    return text.replace(NIK + AA, AM)


MAI_EK, MAI_THO, MAI_TRI, MAI_CHATTAWA, THANTHAKHAT = "่", "้", "๊", "๋", "์"

# Broken glyph maps. Several PDFs map the raised tone-mark glyphs (used after an upper vowel, as in ที่ or
# นี้) to control characters or ASCII, and each PDF uses its own codes. The maps below were inferred by
# scripts/extract/infer_repairs.py (score every candidate mark against the clean texts S1, S17, S19) and
# then checked by eye on sample words (ที่ เรื่อง พื้น นี้ ตั้ง น้ำ ทิ้ง รื้อ สิทธิ์). Characters that are genuine in a
# source (".", and "/" in S6 "เมตร/ชั่วโมง") are not in its map.
GLYPH_REPAIRS: dict[str, dict[str, str]] = {
    "S5": {"+": MAI_EK, "4": MAI_EK, "=": MAI_THO, "1": MAI_THO, "/": MAI_THO, "W": THANTHAKHAT},
    "S6": {"4": MAI_EK, "": MAI_EK, "3": MAI_THO, "": MAI_THO, "&": MAI_THO},
    "S7": {"": MAI_EK, "0": MAI_EK, "": MAI_EK, ">": MAI_THO, "": MAI_THO, "7": MAI_THO, "K": THANTHAKHAT},
    "S8": {"": MAI_EK, "": MAI_EK, "1": MAI_THO, "+": MAI_THO, '"': MAI_THO},
    "S9": {"'": MAI_EK, "": MAI_EK, "9": MAI_THO, "/": MAI_THO},
    "S18": {"'": MAI_EK, "": MAI_THO},
}
# Microsoft's Thai private-use glyph block (positional variants), used by S10.
THAI_PUA = {
    "": "ฐ", "": "ิ", "": "ี", "": "ึ", "": "ื",
    "": MAI_EK, "": MAI_THO, "": MAI_TRI, "": MAI_CHATTAWA, "": THANTHAKHAT,
    "": MAI_EK, "": MAI_THO, "": MAI_TRI, "": MAI_CHATTAWA, "": THANTHAKHAT,
    "": "ญ", "": "ั", "": "ํ", "": "็", "": MAI_EK,
    "": MAI_THO, "": MAI_TRI, "": MAI_CHATTAWA, "": THANTHAKHAT, "": "ุ",
    "": "ู", "": "ฺ",
}
THAI_CHAR = re.compile(r"[ก-๎]")
UPPER_VOWEL = re.compile(r"[ัิ-ื็]")


def repair_glyphs(text: str, source_id: str) -> str:
    """Replace broken tone-mark codes that follow a Thai character. Digits are replaced only when a Thai
    character also follows, or when they sit right after an upper vowel (no real number does), so a real
    number such as "ข้อ 4" is never touched."""
    text = "".join(THAI_PUA.get(ch, ch) for ch in text)
    table = GLYPH_REPAIRS.get(source_id)
    if not table:
        return text
    out = list(text)
    for i, ch in enumerate(text):
        if ch not in table or i == 0 or not THAI_CHAR.match(text[i - 1]):
            continue
        if ch.isdigit() and not (
            (i + 1 < len(text) and THAI_CHAR.match(text[i + 1])) or UPPER_VOWEL.match(text[i - 1])
        ):
            continue
        out[i] = table[ch]
    return "".join(out)


def repair_dropped_am(text: str) -> str:
    """S3 and S17 drop sara am and leave a space: "การจ ากัด" → "การจำกัด". Sara aa never starts a Thai
    word, so a Thai character, a space, then sara aa can only be this artefact."""
    return re.sub(r"([ก-ฮ่-๋]) า", lambda m: m.group(1) + AM, text)


# S17's body font encodes every sara aa as sara am, and the real sara am as a space + sara am
# ("อ ำนำจ" is อำนาจ). Its page headers and closing remarks use other fonts, which are correct or follow
# the S3 pattern (handled by repair_dropped_am). G1 checks the aa:am ratio of every text.
SWAPPED_AA_AM = {"S17"}


def repair_swapped_aa_am(text: str) -> str:
    keep = "\ue000"  # private-use placeholder; none survive extraction
    return text.replace(" " + AM, keep).replace(AM, AA).replace(keep, AM)


def normalise(text: str, source_id: str = "") -> str:
    text = unicodedata.normalize("NFC", text).translate(THAI_DIGITS)
    # Drop zero-width characters PDFs sometimes carry between Thai glyphs.
    text = text.replace("​", "").replace("﻿", "")
    text = repair_glyphs(text, source_id)
    text = compose_sara_am(text)
    text = WS.sub(" ", text).strip()
    if source_id in SWAPPED_AA_AM:
        text = repair_swapped_aa_am(text)
    return repair_dropped_am(text)


def extract_pdf(path: Path, source_id: str) -> str:
    out = []
    with pymupdf.open(path) as doc:
        for i, page in enumerate(doc, start=1):
            out.append(f"[[P{i}]]")
            out.append(normalise(page.get_text("text"), source_id))
    return "\n".join(out) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    only = {s for s in args.only.split(",") if s}
    TEXT.mkdir(parents=True, exist_ok=True)
    missing = 0
    for src in load_registry():
        if only and src["id"] not in only:
            continue
        dest = TEXT / f"{src['id']}.txt"
        if src["read"] == "text":
            pdf = cache_path(src)
            if not pdf.exists():
                print(f"{src['id']}: no cached PDF; run fetch.py first")
                missing += 1
                continue
            dest.write_text(extract_pdf(pdf, src["id"]), encoding="utf-8", newline="\n")
            print(f"{src['id']}: {dest.stat().st_size:,} bytes")
        elif src["read"] == "image":
            exc = EXCERPTS / f"{src['id']}.txt"
            if not exc.exists():
                print(f"{src['id']}: excerpt missing: {exc}")
                missing += 1
                continue
            dest.write_text(exc.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
            print(f"{src['id']}: excerpt copied (image-read)")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
