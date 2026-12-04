# PLAN.md: build parts, gates and time boxes

**Clock.** Started Fri 4 Dec 05:56 IST. Hard deadline Sun 6 Dec 05:56 IST. **Target: everything submitted by Sat 5 Dec 22:00 IST.** Agent build work stops at **Sat 18:00**. From 18:00 to 22:00 the user deploys, writes the doc and submits; that is not agent work.

**Rules of work** (full text in CLAUDE.md and AGENTS.md):
- One writer at a time: take the lock in PROGRESS.md.
- A part is done only when its gate command passes.
- Commit after each gate.
- Never deploy, push, submit or create accounts. Never print or commit `.env`.

**Gate command:** every part adds its checks to `npm run gate:<n>`. `npm run check` runs lint, typecheck and every gate so far. No gate may be weakened to pass; if a fixture is wrong, fix it in Appendix A with the corrected hand calculation and a DECISIONS entry.

**Two-shape rule.** Every gate checks numbers against the hand calculations in **Appendix A** for at least the rectangle **R1** and the L-shape **L1** (non-rectangular), in whatever form fits that part.

---

## Schedule

| Part | What | Time box (IST) | Hours | Gate |
|---|---|---|---|---|
| P0 | Scaffold and spikes | Fri 07:30–09:00 | 1.5 | G0 |
| P1 | Sources and extraction | Fri 09:00–10:00 | 1.0 | G1 |
| P2 | Rules pack and compiler | Fri 10:00–12:30 | 2.5 | G2 |
| P3 | Site data | Fri 12:30–14:30 | 2.0 | G3 |
| P4 | Envelope engine | Fri 14:30–19:30 | 5.0 | G4 |
| P5 | Programme, designs, checker | Fri 19:30–23:30 | 4.0 | G5 |
| (rest) | | Fri 23:30–Sat 07:30 | | |
| P6 | Map, 3D and live loop | Sat 07:30–11:30 | 4.0 | G6 |
| P7 | UI, warnings, client polish | Sat 11:30–15:30 | 4.0 | G7 |
| P8 | Release candidate | Sat 15:30–16:30 | 1.0 | G8 |
| Buffer | Fixes, then stretch goals | Sat 16:30–18:00 | 1.5 | must not break G0–G8 |

**If a part overruns by more than 30 minutes:** stop, write the state in PROGRESS.md, apply the next item of the cut list (BLUEPRINT §13), and move on. The core path is P4 → P5 → P6 → P7.

---

## P0 · Scaffold and spikes (G0)

- **Goal:** a running skeleton, with the risky libraries proven.
- **Scope:**
  - Vite + React + TS, ESLint + Prettier, Vitest, Playwright.
  - `src/geo/` with proj4 and the local transverse Mercator.
  - A spike that loads manifold-3d in a Web Worker.
  - A spike of a MapLibre map with a three.js custom layer showing a box at the demo site.
  - A Terra Draw polygon.
  - `npm run check`.
- **Done when:** `npm run dev` shows the map at Khlong San with a box and an editable polygon; the worker returns geometry; `npm run check` passes.
- **Gate G0** (`npm run gate:0`):
  1. Worker spike, two-shape check: manifold extrudes R1 and L1, offsets each inward by 6 m (round join) and slices at z = 1 m. **Area R1 = 1,064.00 ± 0.5 %; area L1 = 1,411.73 ± 0.5 %** (Appendix A, A2 and A5).
  2. `trimByPlane` on the R1 prism (6 m inset) with plane z ≤ 2(30 + y): height at (20, 6) = **72.0 ± 0.05 m**, and at (20, 44) = **148.0 ± 0.05 m**.
  3. A Playwright smoke test: the page loads, the canvas is non-empty, and no console errors.
- **If the manifold spike fails:** switch to the fallback in BLUEPRINT §2 and record it in DECISIONS (new entry).

## P1 · Sources and extraction (G1)

- **Goal:** machine-readable Thai sources for the quote check.
- **Scope:**
  - `sources/registry.yaml`, covering every source S1–S21.
  - `scripts/extract/fetch.py`, which downloads to a git-ignored cache and checks SHA-256 against RESEARCH §10.
  - `scripts/extract/extract.py`: PyMuPDF; Thai digits to Arabic; whitespace normalised; `[[P<n>]]` page markers.
  - Commit `sources/text/*.txt`, plus hand-typed excerpts for the image-read sources S2 (pp. 1 and 5) and S16, with an `image-read: true` flag.
- **Done when:** the text files exist for S1, S3–S9, S17 and S19, plus the excerpts.
- **Gate G1** (`npm run gate:1`, which calls pytest):
  1. Every registry entry has its fields, and the hashes of cached files match.
  2. Anchor strings are present: S1 has `ข้อ 15 ที่ดินประเภท ย. 8`, `ข้อ 36`, `ข้อ 37`, `ข้อ 40`, `ข้อ 55`; S5 has `ข้อ 41`, `ข้อ 44`; S6 has `ข้อ 2`, `ข้อ 4`; S7 has `ข้อ 49`, `ข้อ 52`, `ข้อ 55`; S17 has `17 เมตร`, `27 เมตร`.
  3. Two-shape check (numbers that feed the fixtures): S1's clause 15 text contains `6 : 1` and `ร้อยละห้า`, the numbers behind A3 and A6. S7's ข้อ 52 contains `30 ใน 100` and `10 ใน 100`, which feed A3/A6 and A4.

## P2 · Rules pack and compiler (G2)

- **Goal:** every rule in RESEARCH §3 as data with a real Thai quote, compiled to typed helpers.
- **Scope:**
  - `rules/bkk-2013-am2026-y8.yaml`: rules Z1–Z12, B1–B17, special areas, EIA flags, parking; statuses; decision IDs.
  - `scripts/rules/compile.ts` → `src/rules/compiled.json` and `types.ts`.
  - Helpers: `roadSetback`, `sideSetback`, `ringSetback`, `officeCap`, `openSpaceReq`, `parkingReq`, `regimeAllowed`, `farBonusRain`.
- **Done when:** the UI and engine could use the rules without reading YAML.
- **Gate G2** (`npm run gate:2`):
  1. The zod schema passes.
  2. **Quote check:** every `quoteTh` is found, whitespace-normalised, in its `sources/text/<id>.txt`.
  3. Every rule with status I or A has a `decision`.
  4. GIS cross-check: ย.8 FAR = 6 and OSR = 5 in the YAML match `public/data/zones.geojson` (skipped until P3, then required).
  5. Table tests from Appendix A, A1 (setbacks, office caps, open space, parking, bonus) all pass.
  6. Two-shape check: `openSpaceReq` and `parkingReq` for R1 and L1 at their `gfaMax` equal A3 and A6.

## P3 · Site data (G3)

- **Goal:** all context data as static files.
- **Scope:**
  - `scripts/site/*.ts` (Overpass and BMA REST, per BLUEPRINT §9).
  - Outputs in `public/data/`: `buildings.geojson`, `roads.geojson`, `water.geojson`, `stations.geojson`, `zones.geojson`, `special-areas.geojson` (including the riverside strip and its bands, and the Taksin circles), `planned-roads.geojson`, `l2l3.geojson`, `default-plot.json`, `ATTRIBUTION.json`.
  - Road widths matched; heights per D-016.
- **Done when:** the files are committed, under 3 MB gzipped in total, and re-runnable.
- **Gate G3** (`npm run gate:3`):
  1. Buildings in the core box number ≥ 2,500; `estimated` is set where untagged; the reported tagged share of footprint area is ≥ 25 %.
  2. Roads: Charoen Nakhon has `rowWidth` 30, and Lat Ya and Krung Thonburi have 28.
  3. ย.8-18 is present; the default plot lies inside it, ≥ 100 m from the riverside strip, outside all special areas, fronts Charoen Nakhon, and is 1,800–2,400 m² (D-017).
  4. The riverside strip covers the ย.8-18 river frontage: a sample point 20 m from the bank at lat 13.724 is inside.
  5. The Taksin circles are present and do not intersect ย.8-18 (to confirm the inference in RESEARCH §3.4).
  6. Operating stations Krung Thon Buri, Charoen Nakhon and Khlong San are present; none of them is under construction.
  7. Two-shape check: R1 and L1 placed at the default-plot origin, converted to longitude and latitude and back, keep areas of **2,000.00** and **2,700.00** ± 0.01 %.

## P4 · Envelope engine (G4)

- **Goal:** steps E0–E8 per regime, plus limits, exactly as in BLUEPRINT §5.
- **Scope:** `src/engine/*` and `src/geo/*`, pure and running in Node too. Steps can be run one at a time for tests.
- **Done when:** every fixture in Appendix A, A2–A8, matches. Invariants hold. Phase A takes under 30 ms p95 in Node for a 30-vertex plot.
- **Gate G4** (`npm run gate:4`):
  1. **Golden fixtures** A2 (R1, 30 m), A3 (R1, 6 m), A5 (L1, 30 m), A6 (L1, 6 m), A7 (Q1, corner), A8 (riverside and Taksin step tests): footprint areas, plane heights, slice areas, `gfaMax` with its binding limit, regimes allowed with reasons, `coverageMax`.
  2. Invariants, with fast-check over random simple polygons of 4–30 vertices: every step's volume ≤ the previous step's; every step ⊆ the plot prism; slices shrink or stay equal as z rises.
  3. A benchmark: the Phase A p95 budget.

## P5 · Programme, designs, checker (G5)

- **Goal:** at least two designs for every input, a checklist that is a second reading of the law, and areas that add up.
- **Scope:** `src/designs/programme.ts`, generators G1–G4, and `src/check/*` (no imports from `src/designs/*` except types).
- **Done when:** every fixture in A2–A7 × {condo, office} yields at least two designs that pass all their checklist lines.
- **Gate G5** (`npm run gate:5`):
  1. For every fixture and type: at least 2 designs; every checklist line passes, or is marked `info` (EIA).
  2. Identities from BLUEPRINT §6 hold to 0.01 m²: Σ floors = floor area = Σ by use; parking provided ≥ required; open space ≥ required; floor area ≤ `gfaMax`.
  3. **Two-shape numbers:**
     - R1 (30 m, office): office floor area 7,120 and 120 spaces, if the design uses the full 10,000 m² cap (A2b).
     - R1 (6 m, condo): G2 floor area ≥ 9,310 m² (95 % of the 9,800 m² bound in A3c) and < 10,000.
     - L1 (6 m, condo): G2 floor area < 10,000 and ≥ 95 % of its A6c bound.
  4. **Mutation tests:** +1 floor → the FAR line fails; a wall moved 1 m into the setback → the setback line fails; parking −1 → the parking line fails; roof raised above 23 m on a 6 m soi → the regime line fails.
  5. Corner plot Q1: the design's length along road B ≤ 60 m passes; forcing a length of 61 m makes the checker use case 5 and fail the plane line (A7).

## P6 · Map, 3D and live loop (G6)

- **Goal:** the real site in 3D, with live updates and no reload.
- **Scope:**
  - MapLibre with the OpenFreeMap style (**check its terms; record in DECISIONS**).
  - Context buildings as fill-extrusion, estimated ones lighter.
  - The three.js layer: envelope steps, designs, colours per step.
  - The worker orchestrator (two phases, `seq`, memoisation).
  - Terra Draw editing wired to the worker; edge-tag and road-width editing.
- **Done when:** dragging a vertex, changing a road width or switching type updates the 3D view and the numbers within budget.
- **Gate G6** (`npm run gate:6`, Playwright):
  1. Load fixtures R1 and L1 through the URL hash or a test hook, at the default-plot origin. **The on-screen `gfaMax`, footprint area and maximum height equal A2, A3, A5 and A6** (DOM text equals worker JSON and the hand calculation).
  2. Drag a vertex 5 m: the numbers change with no navigation event.
  3. Set the road width 30 → 6: HR disappears with the reason "needs a road ≥ 10 m".
  4. Switch condo → office on R1 at 30 m: `gfaMax` goes from 12,000 to 10,000, binding "office tier".
  5. Performance marks: Phase A p95 < 30 ms in the worker; drag frame p95 < 33 ms (CI proxy).
  6. Data load is under 3 MB gzipped.

## P7 · UI, warnings, client polish (G7)

- **Goal:** something you could put in front of a client.
- **Scope:**
  - Panels: Inputs, Rules (with V/I/A badges and Thai-quote tooltips), Envelope steps (a step slider with a plain sentence per step), Limits, Designs (3D toggle, floor table, totals), Checklist, Warnings, Sources/About (attribution, rules-pack version, what isn't modelled), Assumptions panel.
  - Warnings for: outside ย.8; riverside overlap (red; provisional caps toggle); Taksin zones; unread ordinances; unknown road width; estimated heights.
  - Empty, loading and error states; keyboard focus; layout that works from 1280 px down to tablet width.
- **Done when:** a non-expert can go from default plot → edit → compare two designs → read why something fails, without help.
- **Gate G7** (`npm run gate:7`, Playwright scenario suite):
  1. Draw L1 through the UI (programmatic clicks); A6's numbers appear.
  2. Move the plot onto the riverside strip: the red warning appears and the provisional step is listed.
  3. Office on a soi 600 m from a station: cap 1,000. Move it within 500 m of a platform: cap 10,000.
  4. A plot outside ย.8 shows the outside-zone warning.
  5. Every checklist line shows a clause and a status.
  6. EIA flag for a condo with ≥ 80 units; no EIA flag for a 1,000 m² office.
  7. Screenshot each scenario into `test-results/` for human review.
  8. An axe accessibility scan finds no critical issues.

## P8 · Release candidate (G8)

- **Goal:** a static build the user can deploy.
- **Scope:** `npm run build`; a `VITE_BASE` subpath option; a README with "how to deploy (you do it)"; a secret scan; a licence and attribution file.
- **Done when:** `dist/` serves correctly from `npm run preview` and from a subpath.
- **Gate G8** (`npm run gate:8`):
  1. The build succeeds; the JS bundle (excluding WASM and data) is under 1.5 MB gzipped.
  2. G6 and G7's e2e suite re-run against `npm run preview`, both at root and at `/test-base/`.
  3. The secret scan (gitleaks, or a grep for key patterns) is clean; `.env` is not tracked.
  4. Two-shape check: the preview build reproduces A2 and A5 on screen.
- **Handoff:** the agent stops here and reports. **The user deploys.**

## Stretch goals (only after G8, never at its expense)

- S1: hotel type.
- S2: the ข้อ 55 rainwater what-if toggle (D-009; fixture A1.5).
- S3: draft 4th-revision rules pack comparison (D-024).
- S4: PNG/JSON export of a design.
- S5: a soi-width survey prompt.

---

## Appendix A: hand-calculated fixtures

**Conventions:**
- Local metres; the road side is y < 0; the frontage edge lies on y = 0. The building type is condo unless stated.
- Floor-to-floor 3.2 m (D-022). Parking module 24 m² per space (D-011).
- No station within 500 m unless stated. "Continues through" = true.
- Tolerances: areas ±0.5 % (round-join arcs), heights ±0.05 m, money-free.

All numbers were re-checked by a script (grid sampling at 0.1 m matched the analytic L-shape areas to 0.1 m²).

### A1 · Table tests (P2)

**A1.1 Road setback, distance from the plot frontage edge** (RESEARCH table 3.2b)

| W (m) | Light: ≤ 2 storeys, ≤ 8 m, residential, not large | Strict: > 8 m, large, commercial or public | HR or extra-large |
|---|---|---|---|
| 4 | 1.0 (3 − 2, from centreline) | 4.0 (6 − 2, from centreline) | 6.0 |
| 6 | 0 | 3.0 | 6.0 |
| 8 | 0 | 2.0 | 6.0 |
| 10 | 0 | 1.0 (W/10, from edge) | 6.0 |
| 12 | 0 | 1.2 | 6.0 |
| 20 | 0 | 2.0 | 6.0 |
| 30 | 0 | 2.0 | 6.0 |

Ring (BKK ข้อ 55): 1.0 m if height ≤ 15 m, 2.0 m if > 15 m. Side and rear (B4): 2.0 m if height ≤ 9 m, 3.0 m from 9 to 23 m, 6.0 m for HR.

**A1.2 Office cap, `officeCap(W, frontage, nearStation, continuesThrough)`**

| Case | Result |
|---|---|
| (6, 40, F, T) | 1,000 |
| (6, 40, **T**, T) | 10,000 |
| (12, 40, F, T) | 2,000 |
| (12, 10, F, T) | 1,000 (frontage < 12) |
| (16, 40, F, T) | 5,000 |
| (30, 40, F, T) | 10,000 |
| (30, 20, F, T) | 5,000 (frontage ≥ 16 but < 30) |
| (30, 14, F, T) | 2,000 |
| (30, 40, F, **F**) | 1,000 (D-014) |
| any, 10,001 m² | banned |

**A1.3 Open space required** (D-004)

| Case | Result |
|---|---|
| Condo (floor area 12,000; plot 2,000; largest floor 1,064) | 600 |
| Condo (9,999.99; 2,700; 1,890) | 810 |
| Office (1,000; 2,000; 1,000) | **200** (10 % of plot binds) |
| Office (10,000; 2,000; 1,500) | 500 |

**A1.4 Parking** (D-011)

| Case | Spaces |
|---|---|
| Condo, total 12,000, all units < 60 m² | 100 |
| Office, office area 7,120 | 119 (⌈118.67⌉) |
| Office, total 10,000, large-building rule | 84, so the office rule (119) governs |

**A1.5 Rainwater bonus** (D-009), plot 2,000 m²: V = 40 m³ → FAR 6.30; 80 → 6.60; 160 → 7.20; 200 → 7.20 (cap).

### A2 · R1: rectangle 40 × 50 m (2,000 m²), road on the 40 m side, W = 30 m

| Item | Expected |
|---|---|
| Regimes allowed | LR9, LR23, HR (W ≥ 10 and frontage 40 ≥ 12) |
| HR footprint (6 m every edge) | 28 × 38 = **1,064.00 m²** |
| LR23 footprint (road 2 m, private 3 m) | 34 × 45 = **1,530.00 m²** |
| LR9 footprint (road 2 m, private 2 m) | 36 × 46 = **1,656.00 m²** |
| Plane (HR) | 2(30 + y): **72.0 m** at y = 6, **148.0 m** at y = 44 |
| `gfaMax`, condo | **12,000**, binding FAR (Z1) |
| `openSpaceReq` / `coverageMax`, condo | 600 / **1,400 m²** |
| `parkingReq` at 12,000 | **100** |
| EIA flag, condo | yes (≥ 80 units once the mix is applied) |

**A2b · R1 at 30 m, office**

| Item | Expected |
|---|---|
| `gfaMax` | **10,000**, binding office tier (Z4) |
| `openSpaceReq` / `coverageMax` | 500 / 1,500 |
| Full-cap design | office 7,120 + parking 2,880 (120 spaces) = 10,000 |
| EIA flag, office | yes (extra-large) |

### A3 · R1 on a soi, W = 6 m

| Item | Expected |
|---|---|
| Regimes allowed | LR9, LR23. **HR: no**, reason "needs a road ≥ 10 m" (B8) |
| LR23 footprint (road 6 − 3 = 3 m, private 3 m) | 34 × 44 = **1,496.00 m²** |
| LR9 footprint (road 3 m, private 2 m) | 36 × 45 = **1,620.00 m²** |
| Plane | 2(6 + y): **18.0 m** at y = 3; **23.0 m** at y = 5.5 |
| LR23 slice at z = 19.2 (floor 6 top) | front edge at y = 3.6 → 34 × 43.4 = **1,475.60 m²** |
| LR23 slice at z = 22.4 (floor 7 top) | front edge at y = 5.2 → 34 × 41.8 = **1,421.20 m²** |
| `gfaMax` (LR23) | **< 10,000** (9,999.99), binding extra-large threshold (B6, B8) |
| `openSpaceReq` / `coverageMax` | 600 / **1,400** |
| A3c capacity bound | Σ over 7 floors of min(slice, 1,400) = **9,800 m²**. G2 must reach ≥ 9,310 and stay < 10,000. |
| Office on this soi, no station | cap **1,000** |

### A5 · L1: L-shape (2,700 m²), road on the 60 m bottom edge, W = 30 m

Vertices: (0,0) (60,0) (60,30) (30,30) (30,60) (0,60). Reflex corner at (30,30).

| Item | Expected |
|---|---|
| Regimes allowed | LR9, LR23, HR |
| HR footprint, 6 m every edge, **round join at the reflex corner** | 48·18 + 18·48 − 18·18 + (36 − 9π) = **1,411.73 m²**. A miter join would give 1,404.00, which is wrong. |
| LR23 footprint (road 2 m, private 3 m) | 54·25 + 24·55 − 24·25 + (9 − 2.25π) = **2,071.93 m²** |
| Plane (HR) | **72.0 m** at y = 6; **168.0 m** at y = 54 |
| `gfaMax`, condo | **16,200**, binding FAR |
| `openSpaceReq` / `coverageMax` | 810 / **1,890** (setbacks bind first for HR: 1,411.73 < 1,890) |
| `parkingReq` at 16,200 | **135** |

### A6 · L1 on a soi, W = 6 m

| Item | Expected |
|---|---|
| Regimes allowed | LR9, LR23. HR: no |
| LR23 footprint (3 m uniform; round join) | 54·24 + 24·54 − 24·24 + (9 − 2.25π) = **2,017.93 m²** |
| Slice at z = 19.2 | minus a 0.6 × 54 strip → **1,985.53 m²** |
| Slice at z = 22.4 | minus a 2.2 × 54 strip → **1,899.13 m²** |
| `gfaMax` (LR23) | **< 10,000**, binding extra-large threshold |
| `openSpaceReq` / `coverageMax` | 810 / **1,890** |
| A6c capacity bound | Σ over 7 floors of min(slice, 1,890) = 5·1,890 + 1,890 + 1,890 = **13,230**; with `gfaMax` → **9,999.99**. G2 must reach ≥ 9,500 and stay < 10,000. |

### A7 · Q1: corner plot 40 × 50 m. Road A on the south edge (W = 30); road B on the west edge (W = 8)

| Item | Expected |
|---|---|
| Height-plane road | **Road A** (corner of unequal roads, ข้อ 46, D-006 case 2) |
| Plane at (6, 6) | **72.0 m**. Under case 5 it would be 2(8 + 6) = 28.0 m. The test asserts 72.0, and asserts 28.0 when the 60 m check is forced to fail. |
| HR footprint | 28 × 38 = **1,064.00 m²** |
| LR23 footprint (A: 2 m; B: 6 − 4 = 2 m; private: 3 m) | 35 × 45 = **1,575.00 m²** |
| 60 m check | Building length along road B ≤ 50 m < 60 m: pass |

### A8 · Step tests for special areas (P4; synthetic)

| Item | Expected |
|---|---|
| **Riverside** | Plot 40 m along a straight bank × 60 m inland; only E1 and E6 enabled. E1 removes max(water setback 6, ล.3 6, riverside 3) = 6 m → **240 m²** removed. E6 caps the 6–15 m band at 8 m and the 15–45 m band at 16 m. Slice at z = 5 m: **40 × 54 = 2,160 m²** (y from 6 to 60). Slice at z = 10 m: **40 × 45 = 1,800 m²** (y from 15 to 60). Slice at z = 20 m: **40 × 15 = 600 m²** (y from 45 to 60). The plot's water edge is taken as the bank line (A). |
| **Taksin** | Plot 100 × 100 m whose centre is 150 m from the monument (straddling zones 1 and 2); E6 only. Slice at z = 20 m excludes the zone-1 part. Slice at z = 30 m excludes all of zone 1 and zone 2 inside the plot. Areas are computed in the test from exact circle-polygon intersections (polygonised at 0.05 m) and must match within 0.5 %. |
| **Station** | A plot whose nearest point is 499 m from a platform polygon → `nearStation` true; at 501 m → false. |
