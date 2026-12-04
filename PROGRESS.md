# PROGRESS.md

## Writer lock

```
LOCK: Claude (build session) · P8 follow-up · since 2026-12-04 11:03 IST
```

Only one agent writes to the repo at a time.
- **To take the lock:** before your first edit, change the line above to `LOCK: <agent> · <part> · since <YYYY-MM-DD HH:MM IST>` and save. If it is already taken by someone else, **stop and report**; do not write.
- **To release it:** set it back to `LOCK: free` after your gate commit, or when you stop.

## Status

| Part | Time box (IST) | Status | Gate | Commit | Notes |
|---|---|---|---|---|---|
| Planning | Fri 05:56–07:30 | done | n/a | 3a20466 | RESEARCH, DECISIONS, BLUEPRINT, PLAN, PROGRESS, CLAUDE, AGENTS |
| P0 Scaffold and spikes | Fri 07:30–09:00 | done (07:11–07:20) | G0 green | 752bc78 | manifold-3d works in the worker; no fallback needed. D-027 |
| P1 Sources and extraction | Fri 09:00–10:00 | done (07:21–07:27) | G1 green | 0727137 | 14 PDFs hash-verified; glyph repairs D-028 |
| P2 Rules pack and compiler | Fri 10:00–12:30 | done (07:28–07:45) | G2 green | a904b9c | 36 rules, all quotes found; G2.4 GIS check skipped until P3. D-030–D-033 |
| P3 Site data | Fri 12:30–14:30 | done (07:46–07:55) | G3 green | e51275c | 0.77 MB gzipped; default plot on Charoen Nakhon (30 m) |
| P4 Envelope engine | Fri 14:30–19:30 | done (resumed 08:22–08:23) | G4 green | 5f57da8 | E0–E8, limits, 15 tests including A2–A8 and the Phase A budget. D-034. |
| P5 Designs and checker | Fri 19:30–23:30 | done (08:26–08:39) | G5 green | 746bce3 | Two or more passing concepts per fixture/use. D-035–D-036. |
| P6 Map, 3D and live loop | Sat 07:30–11:30 | done (basemap 08:59–09:03) | G6 green | 0d1ceb4 | Local 3D at d890eb8, OpenFreeMap basemap and blocked-tile fallback. D-037–D-038. |
| P7 UI and client polish | Sat 11:30–15:30 | done (09:04–09:20) | G7 green | 7c41eae | Client panels, real special-area warnings, accessibility, D-039. |
| P8 Release candidate | Sat 15:30–16:30 | done (09:21–09:27) | G8 green | ef6ac81 | Root and subpath previews, secret scan and release documentation. D-040. |
| User: deploy, write-up, submit | Sat 18:00–22:00 | not started | n/a | | Agents do not deploy or submit |

## Log (newest first)

Format: `YYYY-MM-DD HH:MM IST · part · who · what changed · gate result (paste the summary line) · commit hash · next step`

- 2026-12-04 09:27 IST · P8 · Codex · Built the deployable root output in `dist/` and verified the `/test-base/` build. Each preview ran all 12 G6/G7 tests, including both shapes, accessibility and the blocked OpenFreeMap tile fallback. JavaScript was 0.813 MB gzip on both paths. The credential-pattern scan passed and confirmed .env ignored and untracked. Added README deployment instructions, copyright and attribution. · `G8 GREEN: release build, preview and secret scan pass (72.7s)`; `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass · G2 pass · G3 pass · G4 pass · G5 pass · G6 pass · G7 pass · G8 pass` · commit ef6ac81 · next: owner handoff.

- 2026-12-04 09:20 IST · P7 · Codex · Added the site, envelope, rules and design panels; live site warnings from committed zones and ordinance polygons; the provisional caps toggle; regulatory sources and Thai quotes; independent checklist outcomes and reasons; and the owner-approved axe test dependency. G7 verified a click-drawn L1, real riverside, Taksin, Krung Thonburi and outside-zone scenarios, both platform distance cases, EIA and the tablet panels. Fixed draw readiness and verified the interaction in three repeat runs. · `G7 GREEN: playwright pass (18.6s)` (5 tests, no critical axe findings) · commit 7c41eae · next: P8 release build and root/subpath preview checks.

- 2026-12-04 09:03 IST · P6 · Codex · Reviewed OpenFreeMap terms and added the Liberty basemap with attribution and automatic local fallback. Marked D-036 and D-037 approved and recorded D-038. Browser tests intercepted all provider requests, checked attribution with a valid tile and confirmed live edits after blocking tiles. · `G6 GREEN: playwright pass (13.4s)` (7 tests; Phase A p95 4.40 ms; drag frame p95 16.80 ms) · commit 0d1ceb4 · next: P7 UI, warnings and client polish.

- 2026-12-04 08:52 IST · P6 · Codex · Local MapLibre buildings and roads, step and concept meshes, Terra Draw editing, road width and type controls, two-phase worker and stale-response handling. Fixture DOM matches worker and hand calculations. Drag changed the plot without navigation. Verified the inland camera and the WebGL-disabled 2D plan. Static files total 0.752 MiB gzipped. · `G6 GREEN: playwright pass (10.3s)` (5 tests; Phase A p95 5.00 ms; drag frame p95 16.70 ms); full check through G6 passed before the added 2D case · commit d890eb8 · next: obtain owner approval for the OpenFreeMap terms check or sign off on the local map as the final basemap before starting P7.

- 2026-12-04 08:39 IST · P5 · Codex · Added G1–G4 concept programmes, deterministic floor-use polygons, recalculated area and parking totals, and an independent checker. Updated RESEARCH §3.2 and the B16 pack with the owner-approved clause 52(6) conditions. G5 checks frontage and fallback geometry, rectangle and L-shape programmes, the corner plane and four mutations. A2b verifies 7,120 m² office, 119 required spaces and 120 allocated spaces. · `G5 GREEN: vitest pass (2.8s)` (20 tests); `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass · G2 pass · G3 pass · G4 pass · G5 pass` · commit 746bce3 · next: P6 map, 3D and live loop.

- 2026-12-04 08:24 IST · P5 · Codex · Stopped during checker preparation under the owner's missing-rule stop condition. B16's fallback for buildings away from a public way is incomplete against the extracted ordinance. The rules pack and RESEARCH.md have not been edited. · G5 not run · P4 green at `5f57da8`; lock free · next: owner review of the B16 scope below.

- 2026-12-04 08:23 IST · P4 · Codex · E0–E8 and limits verified on rectangle, L-shape, corner, riverside, Taksin and station fixtures. Geometry invariants and the 30-vertex Phase A performance gate passed. A2b reports 119 required and 120 allocated spaces and checks allocated ≥ required (D-034). · `G4 GREEN: vitest pass (4.4s)`; 15 tests. · commit 5f57da8 · next: P5 programme, designs and independent checker.

- 2026-12-04 08:12 IST · P4 · Codex · Baseline at `7660b26`: `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass · G2 pass · G3 pass` (08:02 IST). G2 checked the tracked `public/data/zones.geojson`. Added E0–E8, limits, and G4 tests in the working tree. First run: `G4 RED: vitest FAIL (5.7s)` (empty-solid constructor, corrected). A focused run passed all 12 tests then present, with Phase A at 17.67 ms p95. Second run: `G4 RED: vitest FAIL (3.6s)` (14 of 15 passed, including all geometric fixtures and the performance budget). · No P4 implementation commit. · Next: clarify the preliminary office parking field against A2b, rerun G4 with a fresh lock, and proceed to P5 after green.

- 2026-12-04 07:55 IST · P3 · Claude (build session) · `scripts/site/` (http.ts: Overpass + BMA only, 1 req/s, cached in `.cache/site/`, generic UA, backoff when Overpass is busy; download.ts; geom.ts; build.ts) → `public/data/`: buildings (12,339; heights per D-016, `est` flag), roads (OSM, BMA ROW widths matched by name and ≤ 15 m; unmatched = null), water (Chao Phraya bank lines + small water polygons), stations (operating flag per D-013; MRT Purple Line stations tagged under construction are excluded), zones (BMA layer 1, Thai digits converted), special-areas (BMA ordinances clipped to the box and simplified 0.3 m; riverside strip + derived 0–3 / 3–15 / 15–45 m bands; Taksin 200 m / 300 m circles from the OSM monument node; retail/sign ordinances kept as notes without geometry, D-008), planned roads, ล.2/ล.3 lines, default-plot.json (40 × 50 m on Charoen Nakhon, picked from 116 candidates meeting D-017), ATTRIBUTION.json. Re-running the build gives byte-identical files. Core box: 2,696 buildings, tagged share 26.9 %. G2.4 (GIS cross-check) now runs and passes. · `G3 GREEN: vitest pass (1.9s)`; `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass · G2 pass · G3 pass` · commit e51275c · next: P4 (handed to Codex).

- 2026-12-04 07:45 IST · P2 · Claude (build session) · `rules/bkk-2013-am2026-y8.yaml`: Z1–Z12, B1–B17, SA1–SA4 (Taksin V; riverside provisional I; two warning-only areas), EIA1–EIA2, P1 parking module, plus legal-basis citations (S2, S3, S4, S8) and a not-applicable list (Reg 55 ข้อ 51 is for structures such as tanks and masts, not condos or offices; ข้อ 53/54 bonuses are for public buildings). Every quote is found by the quote check (whitespace ignored; page checked where given). `scripts/rules/compile.ts` (zod schema, quote check, deterministic output) → `src/rules/compiled.json` + generated `types.ts`; `src/rules/helpers.ts` (roadSetback, sideSetback, ringSetback, officeCap, openSpaceReq, parkingReq, parkingProvided, regimeAllowed, farBonusRain, …), with no legal numbers in code. User decisions: `yaml` npm package approved (D-030); D-031 (Chao Phraya = waterway ≥ 10 m → 6 m) and D-032 (openings assumed on all sides) accepted. D-033 extends the extraction repairs (S17 swapped sara aa/am; digits after upper vowels). · `G2 GREEN: vitest pass (1.4s)` (87 passed, 1 skipped = G2.4 until P3); `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass · G2 pass` · commit a904b9c · next: P3. Note for P3: G2.4 looks for a ย.8-18 feature in `public/data/zones.geojson` with properties `code`, `far`, `osr` (percent).

- 2026-12-04 07:27 IST · P1 · Claude (build session) · `sources/registry.yaml` with all 23 entries (S1–S10, S11a/c/d, S12–S21). `fetch.py` downloaded the 14 PDFs (1 req/s, generic UA) to the git-ignored cache; every SHA-256 matched its RESEARCH §10 prefix and the full hashes are now in the registry. `extract.py` (PyMuPDF) wrote `sources/text/*.txt` for S1, S3–S10, S17–S19 with `[[P<n>]]` markers, Arabic digits and normalised whitespace, plus glyph repairs (D-028: private-use block, per-PDF tone-mark codes, sara am). Hand-typed `image-read: true` excerpts for S2 pp. 1 and 5 and S16 p. 1 (S16's text layer is font garbage, as RESEARCH says). New decisions D-028, D-029. · `G1 GREEN: pytest pass (1.8s)` (98 tests); `check GREEN: lint pass · typecheck pass · G0 pass · G1 pass` · commit 0727137 · next: P2.

- 2026-12-04 07:20 IST · P0 · Claude (build session) · Vite + React 18 + TS strict, ESLint, Prettier, Vitest, Playwright (system Edge, D-027). `src/geo/` (proj4 local TM at 13.7235 N, 100.505 E; manifold loader; shoelace). Worker spike: manifold-3d 3.5 offsets R1/L1 by 6 m (round join), slices at z = 1 m, trims R1 by z ≤ 2(30 + y): R1 1,064.00 · L1 1,412.01 (+0.02 %) · h(20,6) 72.006 · h(20,44) 147.998, same numbers in Node and in the browser worker. MapLibre 6 map (blank style; OpenFreeMap waits for the P6 terms check) with a three.js custom layer (box + trimmed prism) and an editable Terra Draw polygon (R1 at the origin = 2,000.0 m²). MapLibre 6 needs `setWorkerUrl` under Vite (src/map/setup.ts). `npm run build` works: JS 552 KB gzipped. · `G0 GREEN: vitest pass (1.1s) · playwright pass (3.9s)`; `check GREEN: lint pass · typecheck pass · G0 pass` · commit 752bc78 · next: P1.

- 2026-12-04 07:30 IST · Planning · Claude (planning session) · Research and plan written. Zone ย.8 (Khlong San, ย.8-18); condo + office; 2013 plan as amended in Mar 2026 confirmed in force. Follow-up checks done: office open space 10 % of plot; setback lines (centreline vs edge); riverside ordinance scope corrected (it covers the ย.8-18 river frontage), with provisional caps; Taksin Monument height rule found and verified; FAR bonus (ข้อ 55 opt-in only); EIA information flags; parking in designs; multi-road height plane. · n/a · not committed (awaiting the user) · next: P0.

## Open issues

- BMA GIS licence unstated (D-015 fallback ready).
- Riverside ordinance text unread (D-007). Apply the provisional caps; replace them if the gazette text becomes readable.
- Parking counts toward FAR: still **inferred** (B13).
- BMA layer 2 holds more ordinances in the context box than RESEARCH §3.4 lists (1.3 Thonburi bank opposite Rattanakosin, 1.4 around Wat Arun, 2.5 around Somdet Ya park, 6.25 Charoen Rat road, 6.31, 3.1). All are unread, so they are warnings on overlap (CLAUDE.md). P3 checked: none of them touches ย.8-18; the only warning area that does is the Krung Thonburi Road ordinance (6.23), which RESEARCH already lists. Worth a line in the write-up.
