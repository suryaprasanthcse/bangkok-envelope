"""G1: sources and extraction (PLAN P1)."""
from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "extract"))

from extract import (  # noqa: E402
    repair_swapped_aa_am,
    compose_sara_am,
    extract_pdf,
    repair_dropped_am,
    repair_glyphs,
)
from registry import KINDS, READS, REQUIRED, TEXT, cache_path, load_registry, sha256  # noqa: E402

REGISTRY = load_registry()
BY_ID = {s["id"]: s for s in REGISTRY}
EXPECTED_IDS = [f"S{i}" for i in range(1, 11)] + ["S11a", "S11c", "S11d"] + [f"S{i}" for i in range(12, 22)]
TEXT_IDS = ["S1", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S17", "S19"]
IMAGE_IDS = ["S2", "S16"]


def text(sid: str) -> str:
    return (TEXT / f"{sid}.txt").read_text(encoding="utf-8")


def clause(sid: str, start: str, end: str) -> str:
    t = text(sid)
    i = t.index(start)
    j = t.index(end, i + len(start))
    return t[i:j]


# --- G1.1 registry -----------------------------------------------------------------------------


def test_registry_covers_every_source_once():
    ids = [s["id"] for s in REGISTRY]
    assert len(ids) == len(set(ids))
    assert ids == EXPECTED_IDS


@pytest.mark.parametrize("src", REGISTRY, ids=lambda s: s["id"])
def test_registry_entry_fields(src):
    for f in REQUIRED:
        assert src.get(f), f"{src['id']} lacks {f}"
    assert src["kind"] in KINDS and src["read"] in READS
    assert src["url"].startswith(("http://", "https://"))
    if src["kind"] == "pdf":
        assert re.fullmatch(r"[0-9a-f]{16}", src["sha256Prefix"])
        assert re.fullmatch(r"[0-9a-f]{64}", src["sha256"])
        assert src["sha256"].startswith(src["sha256Prefix"])
    else:
        assert src["read"] == "none"
    if src["read"] == "image":
        assert src["imagePages"]


@pytest.mark.parametrize("src", [s for s in REGISTRY if s["kind"] == "pdf"], ids=lambda s: s["id"])
def test_cached_hash_matches(src):
    p = cache_path(src)
    if not p.exists():
        pytest.skip("not cached; run scripts/extract/fetch.py")
    assert sha256(p) == src["sha256"]


# --- text files ----------------------------------------------------------------------------------


@pytest.mark.parametrize("sid", TEXT_IDS + IMAGE_IDS)
def test_text_file_exists_with_page_markers(sid):
    t = text(sid)
    assert "[[P1]]" in t
    assert len(t) > 500


@pytest.mark.parametrize("sid", IMAGE_IDS)
def test_image_read_excerpts_are_flagged(sid):
    assert BY_ID[sid]["read"] == "image"
    t = text(sid)
    assert t.startswith("# image-read: true")
    for p in BY_ID[sid]["imagePages"]:
        assert f"[[P{p}]]" in t


@pytest.mark.parametrize("sid", sorted(p.stem for p in TEXT.glob("*.txt")))
def test_text_is_clean(sid):
    t = text(sid)
    assert not re.search("[๐-๙]", t), "Thai digits left"
    assert not re.search(r"[\x00-\x09\x0b-\x1f]", t), "control characters left"
    assert not re.search("[-]", t), "private-use glyphs left"
    assert "ํา" not in t, "split sara am left"
    assert not re.search("[ก-ฮ่-๋] า", t), "dropped sara am left"
    # Normal Thai has several sara aa for each sara am; S17's font once had it the other way round.
    assert t.count("า") >= 3 * t.count("ำ"), "sara aa / sara am ratio looks swapped"


@pytest.mark.parametrize("sid", TEXT_IDS + ["S10", "S18"])
def test_extraction_is_reproducible(sid):
    pdf = cache_path(BY_ID[sid])
    if not pdf.exists():
        pytest.skip("not cached; run scripts/extract/fetch.py")
    assert extract_pdf(pdf, sid) == text(sid)


# --- G1.2 anchors --------------------------------------------------------------------------------

ANCHORS = {
    "S1": ["ข้อ 15 ที่ดินประเภท ย. 8", "ข้อ 36", "ข้อ 37", "ข้อ 40", "ข้อ 55"],
    "S5": ["ข้อ 41", "ข้อ 44"],
    "S6": ["ข้อ 2", "ข้อ 4"],
    "S7": ["ข้อ 49", "ข้อ 52", "ข้อ 55"],
    "S17": ["17 เมตร", "27 เมตร"],
}


@pytest.mark.parametrize("sid,anchor", [(s, a) for s, xs in ANCHORS.items() for a in xs])
def test_anchor_present(sid, anchor):
    assert anchor in text(sid)


# --- G1.3 two-shape numbers ---------------------------------------------------------------------


def test_s1_clause_15_has_far_and_osr():
    c = clause("S1", "ข้อ 15 ที่ดินประเภท ย. 8", "ข้อ 16 ที่ดินประเภท")
    assert "6 : 1" in c  # FAR, feeds A2–A6 gfaMax
    assert "ร้อยละห้า" in c  # OSR 5 %, feeds A3 / A6 open space


def test_s7_clause_52_has_open_space_shares():
    c = clause("S7", "ข้อ 52 อาคารแต่ละหลัง", "ข้อ 53")
    assert "30 ใน 100" in c  # residential, A3 / A6
    assert "10 ใน 100" in c  # other, A4 (office)


def test_s17_taksin_caps_read_correctly():
    t = text("S17")
    assert "ภายในบริเวณที่ 1 ห้ามก่อสร้างอาคารที่มีความสูงเกิน 17 เมตร" in t
    assert "ภายในบริเวณที่ 2 ห้ามก่อสร้างอาคารที่มีความสูงเกิน 27 เมตร" in t
    assert "อาศัยอำนาจตามความใน" in t


def test_s16_bay_and_clear_height():
    t = text("S16")
    assert "ความกว้างไม่น้อยกว่า 2.40 เมตร และความยาวไม่น้อยกว่า 5.00 เมตร" in t
    assert "ต้องไม่น้อยกว่า 2.10 เมตร" in t


# --- repair unit tests ---------------------------------------------------------------------------


def test_compose_sara_am_orders():
    assert compose_sara_am("นํ้า") == "น้ำ"  # nikhahit, tone, aa
    assert compose_sara_am("น้ํา") == "น้ำ"  # tone, nikhahit, aa
    assert compose_sara_am("กําหนด") == "กำหนด"


def test_repair_glyphs_maps_per_source_and_spares_numbers():
    assert repair_glyphs("ที\x07ว่าง", "S7") == "ที่ว่าง"
    assert repair_glyphs("พื>นที\x07", "S7") == "พื้นที่"
    assert repair_glyphs("ข้อ 4 ข้อ 34", "S6") == "ข้อ 4 ข้อ 34"  # real numbers untouched
    assert repair_glyphs("ที4 ปราศจาก", "S6") == "ที่ ปราศจาก"  # after an upper vowel
    assert repair_glyphs("ที4ตั้ง", "S6") == "ที่ตั้ง"
    assert repair_glyphs("เมตร/ชั่วโมง", "S6") == "เมตร/ชั่วโมง"  # "/" is genuine in S6
    assert repair_glyphs("ทีดิน", "S10") == "ที่ดิน"


def test_repair_swapped_aa_am():
    assert repair_swapped_aa_am("อ ำนำจตำมควำมใน") == "อำนาจตามความใน"


def test_repair_dropped_am():
    assert repair_dropped_am("การจ ากัดสิทธิ") == "การจำกัดสิทธิ"
    assert repair_dropped_am("ข้อ 2 าง") == "ข้อ 2 าง"  # only after a Thai character
