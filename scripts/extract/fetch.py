"""Download every PDF source in sources/registry.yaml to sources/cache/ (git-ignored) and verify SHA-256.

A file whose hash does not start with the registry's sha256Prefix (or equal its full sha256) is deleted
and reported; it is never used. One request per second; a generic user agent that identifies no person.

    python -I scripts/extract/fetch.py [--only S1,S5]
"""
from __future__ import annotations

import argparse
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from registry import CACHE, cache_path, load_registry, sha256  # noqa: E402

UA = "bkk-y8-envelope-build/0.1 (static research tool; build-time fetch)"


def fetch(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r, dest.open("wb") as f:
        while chunk := r.read(1 << 16):
            f.write(chunk)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    only = {s for s in args.only.split(",") if s}
    CACHE.mkdir(parents=True, exist_ok=True)
    bad = 0
    for src in load_registry():
        if src["kind"] != "pdf" or (only and src["id"] not in only):
            continue
        dest = cache_path(src)
        if not dest.exists():
            print(f"{src['id']}: downloading {src['url']}")
            try:
                fetch(src["url"], dest)
            except Exception as e:  # noqa: BLE001
                print(f"{src['id']}: FAILED download: {e}")
                dest.unlink(missing_ok=True)
                bad += 1
                time.sleep(1)
                continue
            time.sleep(1)
        h = sha256(dest)
        want_full = src.get("sha256")
        ok = h == want_full if want_full else h.startswith(src["sha256Prefix"])
        print(f"{src['id']}: sha256 {h} {'OK' if ok else 'MISMATCH (deleted)'}")
        if not ok:
            dest.unlink()
            bad += 1
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
