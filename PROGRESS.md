# PROGRESS.md

## Writer lock

```
LOCK: Claude (build session) · P1 · since 2026-12-04 07:21 IST
```

Only one agent writes to the repo at a time.
- **To take the lock:** before your first edit, change the line above to `LOCK: <agent> · <part> · since <YYYY-MM-DD HH:MM IST>` and save. If it is already taken by someone else, **stop and report**; do not write.
- **To release it:** set it back to `LOCK: free` after your gate commit, or when you stop.

## Status

| Part | Time box (IST) | Status | Gate | Commit | Notes |
|---|---|---|---|---|---|
| Planning | Fri 05:56–07:30 | done | n/a | 3a20466 | RESEARCH, DECISIONS, BLUEPRINT, PLAN, PROGRESS, CLAUDE, AGENTS |
| P0 Scaffold and spikes | Fri 07:30–09:00 | done (07:11–07:20) | G0 green | 752bc78 | manifold-3d works in the worker; no fallback needed. D-027 |
| P1 Sources and extraction | Fri 09:00–10:00 | done (07:21–07:27) | G1 green | see log | 14 PDFs hash-verified; glyph repairs D-028 |
| P2 Rules pack and compiler | Fri 10:00–12:30 | not started | G2 | | |
| P3 Site data | Fri 12:30–14:30 | not started | G3 | | |
| P4 Envelope engine | Fri 14:30–19:30 | not started | G4 | | |
| P5 Designs and checker | Fri 19:30–23:30 | not started | G5 | | |
| P6 Map, 3D and live loop | Sat 07:30–11:30 | not started | G6 | | |
| P7 UI and client polish | Sat 11:30–15:30 | not started | G7 | | |
| P8 Release candidate | Sat 15:30–16:30 | not started | G8 | | |
| User: deploy, write-up, submit | Sat 18:00–22:00 | not started | n/a | | Agents do not deploy or submit |

## Log (newest first)

Format: `YYYY-MM-DD HH:MM IST · part · who · what changed · gate result (paste the summary line) · commit hash · next step`

- 2026-12-04 07:27 IST · P1 · Claude (build session) · `sources/registry.yaml` with all 23 entries (S1–S10, S11a/c/d, S12–S21). `fetch.py` downloaded the 14 PDFs (1 req/s, generic UA) to the git-ignored cache; every SHA-256 matched its RESEARCH §10 prefix and the full hashes are now in the registry. `extract.py` (PyMuPDF) wrote `sources/text/*.txt` for S1, S3–S10, S17–S19 with `[[P<n>]]` markers, Arabic digits and normalised whitespace, plus glyph repairs (D-028: private-use block, per-PDF tone-mark codes, sara am). Hand-typed `image-read: true` excerpts for S2 pp. 1 and 5 and S16 p. 1 (S16's text layer is font garbage, as RESEARCH says). New decisions D-028, D-029. · `G1 GREEN: pytest pass (1.8s)` (98 tests); `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass` · commit: see the P1 hash line below · next: P2.

- 2026-12-04 07:20 IST · P0 · Claude (build session) · Vite + React 18 + TS strict, ESLint, Prettier, Vitest, Playwright (system Edge, D-027). `src/geo/` (proj4 local TM at 13.7235 N, 100.505 E; manifold loader; shoelace). Worker spike: manifold-3d 3.5 offsets R1/L1 by 6 m (round join), slices at z = 1 m, trims R1 by z ≤ 2(30 + y): R1 1,064.00 · L1 1,412.01 (+0.02 %) · h(20,6) 72.006 · h(20,44) 147.998, same numbers in Node and in the browser worker. MapLibre 6 map (blank style; OpenFreeMap waits for the P6 terms check) with a three.js custom layer (box + trimmed prism) and an editable Terra Draw polygon (R1 at the origin = 2,000.0 m²). MapLibre 6 needs `setWorkerUrl` under Vite (src/map/setup.ts). `npm run build` works: JS 552 KB gzipped. · `G0 GREEN: vitest pass (1.1s) · playwright pass (3.9s)`; `check GREEN: lint pass · typecheck pass · G0 pass` · commit 752bc78 · next: P1.

- 2026-12-04 07:30 IST · Planning · Claude (planning session) · Research and plan written. Zone ย.8 (Khlong San, ย.8-18); condo + office; 2013 plan as amended in Mar 2026 confirmed in force. Follow-up checks done: office open space 10 % of plot; setback lines (centreline vs edge); riverside ordinance scope corrected (it covers the ย.8-18 river frontage), with provisional caps; Taksin Monument height rule found and verified; FAR bonus (ข้อ 55 opt-in only); EIA information flags; parking in designs; multi-road height plane. · n/a · not committed (awaiting the user) · next: P0.

## Open issues

- BMA GIS licence unstated (D-015 fallback ready).
- Riverside ordinance text unread (D-007). Apply the provisional caps; replace them if the gazette text becomes readable.
- Parking counts toward FAR: still **inferred** (B13).
- OpenFreeMap terms to be checked in P6 (D-025).
