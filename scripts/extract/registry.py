"""Shared helpers: load sources/registry.yaml and locate the cache."""
from __future__ import annotations

import hashlib
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "sources" / "registry.yaml"
CACHE = ROOT / "sources" / "cache"
TEXT = ROOT / "sources" / "text"
EXCERPTS = ROOT / "sources" / "excerpts"

REQUIRED = ("id", "titleTh", "titleEn", "url", "kind", "read")
KINDS = {"pdf", "service", "page"}
READS = {"text", "image", "none"}


def load_registry() -> list[dict]:
    with REGISTRY.open(encoding="utf-8") as f:
        return yaml.safe_load(f)["sources"]


def cache_path(src: dict) -> Path:
    return CACHE / f"{src['id']}.pdf"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()
