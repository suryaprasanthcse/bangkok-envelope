# BLUEPRINT.md: Bangkok plot-to-envelope tool (zone ย.8)

The master design. RESEARCH.md says *what the law is*, DECISIONS.md says *what we decided*, PLAN.md says *in what order we build it and how each part is checked*. This file says *how it works*. Rule IDs (Z…, B…) and decision IDs (D-…) refer to those files.

---

## 0. What we are building

A browser tool for a developer who owns a plot in Bangkok zone ย.8 (Khlong San demo site). They draw or edit the plot on a map, mark which side faces which road, pick **condo** or **office**, and see at once:

1. **The rules that apply.** Every rule with its value, its source clause and a V/I/A status.
2. **The allowed building envelope in 3D**, among the real surrounding buildings, built up **one rule at a time** so the effect of each rule is visible.
3. **At least two concept designs** that fit, each with floor-by-floor areas that add up, parking, and a pass/fail checklist.

Everything updates live as the plot, a road width or the building type changes. The tool is a static site and needs no keys.

---

## 1. Interface contract

| | What | Detail |
|---|---|---|
| **In** | Plot | A polygon drawn or edited on the map (Terra Draw). Vertices can be dragged. A default demo plot loads first (D-017). Up to 40 vertices; it must not self-intersect (validated). |
| | Edge tags | Each plot edge is `road(roadId)`, `private` or `water`. Tags are auto-detected: an edge within 3 m of an OSM road with a BMA width is a road, and an edge touching the river polygon is water. The user can always edit them. |
| | Roads | Per road: name, ROW width W (auto from BMA `ROAD_WIDTH`, editable), a "continues to another public road" checkbox (D-014), and a ล.2 flag (auto from plan data). |
| | Building type | `condo` or `office` (`hotel` is a stretch goal). |
| | Options | Envelope regime (auto, low-rise ≤ 9 m, low-rise < 23 m, high-rise or extra-large), D-020; the rainwater FAR-bonus what-if, D-009; the riverside provisional caps on/off, D-007; the Assumptions panel, D-022. |
| **Out** | Rules panel | Each applicable rule: value, limit, clause, Thai quote on hover, status badge (V/I/A), decision link. |
| | Envelope | A 3D solid per regime, with a step-through control (E0…E8). Each step shows the rule IDs, the area or volume removed, and one plain sentence. |
| | Limits | Maximum floor area (and which limit binds), maximum coverage, required open space, maximum height, regimes allowed and why, required parking. |
| | Designs | At least two massing options, each with a 3D model, a floor table (level, use, area), area totals, parking provided vs required, and a checklist (rule, value, limit, pass/fail, clause, status). |
| | Warnings | Plot outside ย.8; overlap with a special area (D-007, D-008); data gaps (road width unknown, estimated building heights); EIA information flags (D-010). |

---

## 2. Stack, and why

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| Language and build | **TypeScript + Vite** | Types catch unit and shape bugs. Fast dev server. The static build output fits D-025. | Plain JS (no types); Next.js (it brings a server we don't need) |
| UI | **React 18** | The framework agents write most reliably. Simple state model. | Svelte (fine, but less agent fluency) |
| Map | **MapLibre GL JS** | Open source, no key. Vector basemap, GPU fill-extrusion for about 3,000 context buildings, custom 3D layers. | Mapbox (needs a key); CesiumJS (heavy globe, harder to customise; tiles need a token) |
| Drawing | **Terra Draw** (MapLibre adapter) | Maintained. Polygon mode with vertex dragging and validation. | mapbox-gl-draw (stale; needs hacks for MapLibre) |
| 3D overlay | **three.js** inside a MapLibre custom layer | Real meshes: sloped planes, transparency, edges, per-step colours. The model matrix is a well-documented pattern. | deck.gl (good, but mesh styling is clumsier); a pure three.js scene (loses the map) |
| Geometry | **manifold-3d** (WASM; Apache-2.0), run in a **Web Worker** | One library covers both jobs. `CrossSection` (Clipper2) does robust 2D offsets and booleans with round joins. `Manifold` does extrusion, `trimByPlane`, `slice(z)` (floor areas) and volume. It is robust on any polygon, convex or not. | turf / JSTS (slow, float-fragile); hand-written clipping (bug risk); three-bvh-csg (not watertight-guaranteed) |
| Projection | **proj4** with a local transverse Mercator centred on the site | Exact metres for areas and offsets (D-019) | Web Mercator maths (scale error about 3 % at 13.7° N) |
| Schemas | **zod** | Validates the rules file, data files and worker messages | Hand checks |
| Tests | **Vitest** (unit, golden, property tests with fast-check), **Playwright** (end to end, screenshots, timings) | Fast, TS-native, runs in CI or locally | Jest (slower with ESM and WASM) |
| Data scripts | **Python 3** (PyMuPDF; source extraction only) and **Node TS** (site data, rules compile) | PyMuPDF is the only extractor that read the Thai PDFs cleanly | pdftotext (garbled Thai) |

**First thing in P0:** a spike confirms manifold-3d's API (`CrossSection.ofPolygons`, `.offset`, `.subtract`, `Manifold.extrude`, `.trimByPlane`, `.slice`, `.getMesh`) and that it runs in a worker. If the spike fails, the fallback is `clipper2-js` for 2D plus our own convex plane-clipping of the extruded prism (PLAN P0).

---

## 3. Architecture

```mermaid
flowchart LR
  subgraph Static["Static files (built once, committed)"]
    R[rules/compiled.json]:::d
    S[public/data/*.geojson<br/>buildings, roads, water,<br/>zones, special areas, stations]:::d
  end
  subgraph Main["Main thread"]
    UI[React UI<br/>panels, steps, checklists]
    MAP[MapLibre<br/>basemap + context extrusions]
    DRAW[Terra Draw<br/>plot editing]
    TL[three.js custom layer<br/>envelope + designs]
  end
  subgraph Worker["Web Worker"]
    ENG[Engine<br/>envelope steps + limits]
    DES[Design generators]
    CHK[Independent checker]
    MF[(manifold-3d WASM)]
  end
  DRAW -- plot ring --> UI
  UI -- "{seq, plot, edges, roads, type, options}" --> ENG
  S --> UI
  S -- site context --> ENG
  R --> ENG
  ENG --> DES --> CHK
  ENG & DES & CHK -- "{seq, steps, limits, designs, checklist}<br/>(stale seq dropped)" --> UI
  UI --> TL
  UI --> MAP
  ENG -.uses.- MF
  DES -.uses.- MF
  CHK -.uses.- MF
  classDef d fill:#eef,stroke:#88a
```

- **One-way data flow.** The UI never computes geometry. It sends inputs and draws results.
- **The worker owns manifold-3d.** Results carry the request's sequence number, and stale results are dropped.
- **Coordinates.** Everything in the worker is in local metres (D-019). Results include `toMercator` matrices for drawing.

---

## 4. Data model (TypeScript, abbreviated)

```ts
type Vec2 = [number, number];                     // metres, local TM (D-019)
type EdgeTag = { kind: 'road'; roadId: string } | { kind: 'private' } | { kind: 'water'; widthClass: 'lt10' | 'ge10' };
interface Road { id: string; name: string; rowWidth: number; source: 'bma' | 'user'; continuesThrough: boolean; l2Listed: boolean; plannedRowLine?: Vec2[] }
interface PlotInput { ring: Vec2[]; edges: EdgeTag[]; roads: Road[]; type: 'condo' | 'office' | 'hotel'; options: Options }
type Regime = 'LR9' | 'LR23' | 'HR';             // D-020
interface Step { id: `E${number}`; title: string; ruleIds: string[]; status: 'V' | 'I' | 'A';
  solid?: MeshData; footprint?: Vec2[][]; removedArea: number; removedVolume: number; note: string }
interface Limits { gfaMax: number; gfaBinding: string; coverageMax: number; openSpaceReq: number;
  heightMax: number; regimesAllowed: Regime[]; regimeReasons: Record<Regime, string>; parkingReq: number }
interface Floor { level: number; z0: number; z1: number; use: 'residential' | 'office' | 'parking' | 'lobby'; polygon: Vec2[][]; area: number }
interface Design { id: string; name: string; regime: Regime; floors: Floor[]; parkingSpaces: number; totals: Totals }
interface CheckItem { ruleId: string; label: string; value: number | string; limit: number | string; unit: string;
  pass: boolean; status: 'V' | 'I' | 'A'; citation: string; decision?: string }
```

---

## 5. The envelope: one rule per geometric step

**Set-up.** Plot polygon P (metres), edges tagged, roads with ROW width W, building type T. The steps run **once per regime** in {LR9, LR23, HR}. Setbacks depend on the *whole building's* class, so a 20 m building keeps 3 m from boundaries on every floor (D-020).

**Edge distances.** Every inset uses the **Euclidean distance to the plot edge**: plot − ∪ buffer(edge segment, d_e) with round caps. It is exact for any shape, including L-shapes and plots with reflex corners, where a miter join would be wrong (see fixture L1).

| Step | Name | Rules | Geometric operation | What visibly changes |
|---|---|---|---|---|
| **E0** | Plot prism | none | Extrude P to the display height (the highest plane value on the plot, capped at 300 m) | A tall translucent prism on the real plot |
| **E1** | No-build strips | Z9, Z10, B2, D-007 | Subtract from P: the planned-widening ROW polygon; the ล.2 2 m strip along listed roads; along water edges, max(ล.3 3/6 m, Reg 55 ข้อ 42 3/6 m); the riverside ordinance's 0–3 m zone (provisional). **Road edges move to the planned ROW line** before E2. | Thin slices vanish along roads and the river; hatched in the colour of the rule |
| **E2** | Road building line | B1, B5, B7 (road side) | Per road edge e: d_e = max(table 3.2b row for (W, T, regime), BKK ข้อ 55 ring (1 m if ≤ 15 m, 2 m if > 15 m), HR ? 6 : 0) → subtract buffer(e, d_e) | The front face pulls back. Narrow sois pull back by 6 − W/2 from the centreline. |
| **E3** | Side and rear distances | B4, B5, B7 | Per private or water edge: d_e = max(B4: 2 m for LR9, 3 m for LR23; B5 ring; HR ? 6 : 0) → subtract buffer(e, d_e) | Sides and rear pull in; a 6 m ring for high-rise |
| **E4** | Regime height cap | B6, B8 | LR9: cap at 9 m. LR23: cap at 23 m (roof deck below 23 m). HR: no cap, **but HR is only allowed if** a road edge has W ≥ 10 m and frontage ≥ 12 m (W ≥ 18 m if floor area > 30,000 m²); otherwise the HR envelope is empty and the reason is shown. | The solid is cut flat at 9 m or 23 m, or HR is greyed out with "needs a road ≥ 10 m" |
| **E5** | Height plane | B3, D-006 | For each governing road g: half-space z ≤ 2·(W_g + n_g·(p − p_g)), where p_g is on g's frontage line and n_g is the inward unit normal → `trimByPlane`. Corner and facing-roads cases use the wider road; otherwise one trim per frontage road (the minimum). Sloped plots with polyline frontage use one trim per frontage segment line (conservative). | A 2:1 slope rising away from the road |
| **E6** | Special-area caps | D-007, D-008 | For each cap region C with height h (Taksin 17 m and 27 m; riverside 3–15 m band ≤ 8 m and 15–45 m band ≤ 16 m, provisional): solid = (solid ∖ prism(C)) ∪ (solid ∩ prism(C, h)) | Low steps where a cap region crosses the plot, outlined in red with a warning |
| **E7** | Area limits | Z1, Z2, Z4, B8, B9, B10, D-004, D-012 | Not a cut. Computes `gfaMax` = min(FAR·plot [× bonus if opted in], office tier cap, 9,999 m² if LR, 30,000 m² if HR and W < 18 m, 10·plot). Computes `openSpaceReq(gfa)` and `coverageMax = plot − openSpaceReq(gfaMax)`. | Two overlays: (a) a **FAR fill line**, the height at which floors at the full envelope slice would use up `gfaMax`; (b) a **coverage band**, a hatched inner band whose area equals the required open space (drawn by inward offset to the target area, labelled "illustrative") |
| **E8** | Final envelope | all above | The solid after E6, plus slice areas per candidate floor level (via `slice(z)`) for the designs | The final shape, with numbers |

**Regime choice.** For each allowed regime, achievable floor area = min(`gfaMax`, Σ over floors of slice area, with floor heights from D-022). The default view is the regime with the larger achievable area (D-020). The UI shows both numbers, e.g. "high-rise allowed: up to 12,000 m²; low-rise: up to 9,705 m²".

**Determinism and tolerance.** Clipper2 runs at 1 mm precision and arcs are polygonised at a 5 cm tolerance. All tests allow ±0.5 % on areas and ±0.05 m on heights unless they state otherwise.

---

## 6. Floor areas that add up

1. **Floor area (FAR area)** = Σ over floors of polygon area, including balconies (B11), parking floors (B13, D-011) and the lobby. It excludes the roof deck and rooftop stair or equipment rooms. Areas use the shoelace formula on exact polygons and are rounded only for display (1 m²).
2. **Identities**, asserted by the checker and in tests:
   - floor area = Σ by use (residential or office + parking + lobby + amenity), exact to 0.01 m²;
   - net saleable or lettable = residential or office floor area × efficiency (D-022);
   - parking spaces provided = ⌊parking floor area ÷ 24⌋ ≥ required (D-011);
   - coverage = area(∪ ground projections of all floors) ≤ `coverageMax`;
   - open space = plot − coverage ≥ `openSpaceReq(actual floor area)`;
   - permeable planting polygon ≥ 50 % of `openSpaceReq` and outside the fire lane (D-004);
   - floor area ≤ `gfaMax`;
   - each floor ⊆ the envelope slice at its top (the top floor also at parapet top = roof + 1.2 m, A);
   - roof deck < 23 m for low-rise and < 9 m for LR9;
   - office floor area ≤ its tier cap (Z4, D-012).
3. **One source of truth.** Totals are always recomputed from `floors[]`; no total is ever stored separately. The UI floor table and the totals are both rendered from the same array.

---

## 7. Concept designs, and how they are checked

The generators are deterministic and parametric. They read the envelope slices and limits from E8; they never re-derive rules.

| ID | Name | Regime | Massing logic |
|---|---|---|---|
| **G1** | Tower on podium | HR | Podium: parking and lobby floors. Footprint = slice at podium top, offset inward until its area ≤ `coverageMax` and a planting area is left outside the fire lane. Tower plate = slice at each level offset inward to the target plate area (450–1,200 m², D-022), pushed back from the road by an extra one-sided offset along road edges. Tower floors are stacked while the plate stays ≥ 450 m², depth ≥ 12 m and floor area ≤ `gfaMax`. Floors step back automatically where the plane cuts. |
| **G2** | Low-rise block | LR23 (or LR9) | Every floor = slice ∩ coverage target. Up to ⌊(23 − ε − lobby) ÷ floor height⌋ floors (7 for condo). The top floors step back at the plane. Parking on the ground floor plus the next floors as needed. |
| **G3** | Tower with basement parking | HR | Like G1, but parking goes below ground: up to 3 basement levels inside the 6 m ring (B7 applies underground too). The podium shrinks to the lobby, freeing coverage for planting. Basement floors count toward FAR (B13). This shows the trade-off between cost and ground space. |
| **G4** | Low-rise, basement parking | LR23 | Variant of G2, used whenever HR is not allowed, so at least two designs always exist |

- **Office.** The same massing with office floor heights (4.0 m), parking at 1 per 60 m², and the tier cap (Z4).
- **Hotel (stretch).** Room count ≈ net area ÷ 32 m². The 50-room trigger in Z5.
- **Fallback.** If a generator can't meet its minimums (e.g. tower depth < 12 m), it returns `infeasible` with the reason. The UI still shows two designs by falling back to G2 or G4 variants.

**The checker is independent** (`src/check/`). It imports the rules, the site context and the design's `floors[]`, **never generator code**. It recomputes every value from geometry and outputs `CheckItem[]` with citations. Checklist lines:

1. Use allowed (Z3/Z4)
2. Floor area ≤ FAR (Z1)
3. Office tier (Z4, Z7, Z8)
4. Open space (Z2, B10)
5. Permeable planting (Z2)
6. Road building line (B1)
7. Side distances (B4, B5)
8. High-rise ring (B7)
9. Height plane (B3)
10. Regime caps (B6)
11. High-rise road access (B8)
12. Fire access strip (B17)
13. Bangkok "on a public way" test (B16)
14. Special areas (D-007, D-008)
15. Parking (B12, D-011)
16. 60 m length checks (D-006)
17. Unit size ≥ 20 m² (B14)
18. EIA flags (info)

**Mutation tests** take a passing design, inflate a floor, raise the height, move a wall closer and drop parking, and assert that the checker flips the matching lines to fail.

---

## 8. Live updates, kept smooth on a normal laptop

| Technique | Detail |
|---|---|
| Worker | All geometry runs off the main thread. The worker loads manifold WASM once, and each message carries a `seq`. |
| Two phases | **Phase A** (while dragging, throttled to one request per animation frame): envelope for the current regime only, E0–E6, typically 5–20 ms. **Phase B** (150 ms after the last input): all regimes, limits, designs and checklist, typically under 300 ms. |
| Caching | Site context, rules and the projection are cached in the worker. Results are memoised on a hash of the inputs, so toggling building type back and forth is instant. |
| Rendering | three.js `BufferGeometry` is updated in place, with no new materials per frame. MapLibre `triggerRepaint` is called only when a result arrives. Context buildings are a single GPU fill-extrusion layer, culled to a radius of about 800 m. |
| Budgets (tested in P6) | Phase A p95 < 30 ms (Node, 30-vertex plot). Phase B p95 < 300 ms. Drag frame time p95 < 33 ms (Playwright performance marks). Initial load < 4 s on broadband, with gzipped data under 3 MB. |
| Degrade gracefully | No WebGL2: a 2D map, numbers and checklists. Basemap fails: a plain background (D-025). |

---

## 9. Site data pipeline (`scripts/site/`)

**Box:** lat 13.705–13.740, lon 100.490–100.525 (ย.8-18 plus context). Runs once; outputs are committed to `public/data/`.

1. **OSM via Overpass.** Buildings with height tags; highways; water polygons; `railway=station|platform` (with lifecycle tags, to drop anything under construction, D-013).
2. **BMA ArcGIS REST.**
   - Layer 1: zone polygons in and around the box.
   - Layer 2: special ordinances.
   - Layers 4 and 5: planned roads.
   - Layer 8: ล.2 and ล.3 lines.
   - `ROAD_BMA`: widths, matched to OSM ways by name and distance under 15 m; unmatched roads get `rowWidth = null` and the UI asks for a value.
3. **Derived layers.**
   - Taksin Monument circles of 200 m and 300 m, centred on the OSM node of the monument.
   - The riverside strip as given by BMA, plus its 3 m and 15 m inner bands, computed from the bank line.
4. **Heights** per D-016, with `estimated: true` where no tag exists.
5. **Attribution.** `public/data/ATTRIBUTION.json` lists ODbL for OSM and BMA (สำนักผังเมือง), shown in the UI footer.
6. **Tests (G3)** check counts, coverage, schema, the box, that the default plot meets D-017, and that every special area is present.

---

## 10. The compiler pipeline: rule documents to screen

Each stage reads **only** the previous stage's output. Each has its own test gate in PLAN.md.

```mermaid
flowchart LR
  A["S0 Sources<br/>sources/registry.yaml<br/>(URL, SHA-256, date)"] --> B["S1 Extract<br/>scripts/extract/*.py<br/>→ sources/text/*.txt"]
  B --> C["S2 Rules (authored)<br/>rules/bkk-2013-am2026-y8.yaml<br/>(params + Thai quotes + clause + V/I/A)"]
  C --> D["S3 Compile<br/>scripts/rules/compile.ts<br/>→ src/rules/compiled.json + types"]
  D --> E["S4 Engine<br/>src/engine/*<br/>envelope steps + limits"]
  E --> F["S5 Designs + checker<br/>src/designs/*, src/check/*"]
  F --> G["S6 View<br/>src/ui/*, src/three/*<br/>3D + checklists"]
```

| Stage | Input | Output | Test (gate) |
|---|---|---|---|
| **S0 Sources** | URLs in RESEARCH §10 | `sources/registry.yaml` (id, Thai and English title, URL, SHA-256, retrieved, how read: text or image). PDFs are **not** committed (size); `scripts/extract/fetch.py` re-downloads and checks hashes. | Registry schema valid; every source cited by the rules exists in the registry (G1) |
| **S1 Extract** | PDFs | `sources/text/<id>.txt`: Unicode Thai, Thai digits → Arabic, whitespace normalised, `[[P<n>]]` page markers. Image-read sources have hand-typed excerpts with an `image-read` flag. | Each text contains its anchor strings (e.g. `ข้อ 15 ที่ดินประเภท ย. 8`, `ข้อ 36`, `ข้อ 44`); digits normalised; page markers present (G1) |
| **S2 Rules** | Extracted text, RESEARCH.md, DECISIONS.md | `rules/*.yaml`. Per rule: `id`, `title`, `params`, `appliesWhen`, `status`, `decision`, `citations[{source, clause, page, quoteTh, glossEn}]`. | (a) zod schema; (b) **quote check**: every `quoteTh` occurs, whitespace-normalised, in `sources/text/<source>.txt`; (c) status I or A requires a `decision`; (d) **GIS cross-check**: ย.8 FAR and OSR in YAML = BMA layer 1 attributes for ย.8-18 (G2) |
| **S3 Compile** | YAML | `src/rules/compiled.json` + `src/rules/types.ts` + pure helpers (`roadSetback(W, cls, edge)`, `officeCap(W, frontage, nearStation)`, `openSpaceReq(...)`, `parkingReq(...)`) | Snapshot; deterministic output; table-driven unit tests against RESEARCH table 3.2b, Z4 and B10 (G2) |
| **S4 Engine** | compiled rules + site + plot | `EnvelopeResult` (steps per regime, limits) | **Hand-calculated fixtures** (PLAN Appendix A: rectangle R1 and L-shape L1 on a 30 m road and a 6 m soi, corner plot Q1); invariants (each step removes, never adds; envelope ⊆ plot prism); property tests (G4) |
| **S5 Designs + checker** | `EnvelopeResult` | `Design[]`, `CheckItem[]` | Each fixture yields ≥ 2 designs that pass; the identities of §6 hold; mutation tests catch violations (G5) |
| **S6 View** | results | Screen | Playwright: on-screen numbers equal the engine JSON (DOM text vs worker output); steps render; checklists show citations; warnings appear on riverside and Taksin plots; timing budgets (G6, G7) |

**Why this shape:**
- A rule change is a YAML edit that must pass the quote check, so no rule exists without a real Thai source.
- The engine is pure and testable without a browser.
- The checker is a second, independent reading, so the 3D view can't silently disagree with the law.

---

## 11. Orrery: every module, its inputs and outputs, and its gate

| # | Module | Path | Inputs | Outputs | Gate |
|---|---|---|---|---|---|
| M0 | Source registry + fetch | `sources/registry.yaml`, `scripts/extract/fetch.py` | URLs | Downloaded PDFs (not committed), hashes | G1 |
| M1 | Extractor | `scripts/extract/extract.py` | PDFs | `sources/text/*.txt` | G1 |
| M2 | Rules pack | `rules/bkk-2013-am2026-y8.yaml` | M1 text, RESEARCH, DECISIONS | Rule data with citations | G2 |
| M3 | Rules compiler | `scripts/rules/compile.ts` | M2 | `src/rules/compiled.json`, types, helpers | G2 |
| M4 | Site data builder | `scripts/site/*.ts` | Overpass, BMA REST | `public/data/*.geojson`, `ATTRIBUTION.json`, `default-plot.json` | G3 |
| M5 | Geo core | `src/geo/*` (projection, polygon utils, manifold wrapper) | none | `toLocal`, `toMercator`, `buffer`, `offsetToArea`, `slice` | G0 (spike), G4 |
| M6 | Envelope engine | `src/engine/*` | M3, M4 context, M5, `PlotInput` | `EnvelopeResult` (E0–E8 per regime, limits) | G4 |
| M7 | Programme and parking | `src/designs/programme.ts` | M3, D-022 | Unit counts, parking required and provided, efficiency | G5 |
| M8 | Design generators | `src/designs/g1..g4.ts` | M6, M7 | `Design[]` | G5 |
| M9 | Checker | `src/check/*` | M3, M4, `Design` | `CheckItem[]` | G5 |
| M10 | Worker orchestrator | `src/worker/*` | messages | Results with `seq`; two-phase scheduling; memoisation | G6 |
| M11 | Map and 3D view | `src/map/*`, `src/three/*` | M4 data, results | Basemap, context extrusions, envelope and design meshes | G6, G7 |
| M12 | UI panels | `src/ui/*` | results | Inputs, rules panel, steps, limits, designs, checklists, warnings, sources | G7 |
| M13 | Release build | `vite.config.ts`, `README.md` | all | `dist/` (static) | G8 |

```mermaid
flowchart TB
  M0-->M1-->M2-->M3
  M4-->M6
  M3-->M6
  M5-->M6
  M6-->M7-->M8-->M9
  M3-->M9
  M6 & M8 & M9-->M10-->M12
  M10-->M11
  M4-->M11
  M11 & M12-->M13
```

---

## 12. Hosting (the user deploys)

- `npm run build` → `dist/`: hashed JS and CSS, manifold WASM, `data/*.geojson`. No server and no environment variables. Every asset is relative, so any static host works.
- **Subpath support.** `VITE_BASE=/repo-name/ npm run build` for GitHub Pages project sites; the default is `/`.
- **Host options:** GitHub Pages, Netlify, Vercel or Cloudflare Pages. All serve static files and need no app keys. **The user chooses one and deploys (D-025).** Agents never deploy.
- The footer shows OSM (ODbL) and BMA attribution, the rules-pack version and the build date.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| manifold-3d API or worker issue | P0 spike first. Fallback: clipper2-js for 2D plus our own prism-and-plane clipper (the envelope is "prism ∩ half-spaces", which is easy to clip). |
| Slow drawing on integrated GPUs | Context radius of 800 m, no shadows, merged geometry, `devicePixelRatio` capped at 1.5 |
| Missing soi widths | Ask the user and mark as user-supplied; never guess silently |
| OSM heights estimated for 70 % of footprints | Show estimated buildings lighter, with a count. The envelope doesn't depend on them. |
| BMA data licence unstated | Attribution, a small subset only. Fallback in D-015. |
| Time | Cut list below. PLAN gates protect the core. |

**Cut list, in order, if behind:**
1. Hotel.
2. The ข้อ 55 bonus toggle.
3. G3 and G4 (keep G1 and G2, plus a parking-strategy variant).
4. The manual regime selector (auto only).
5. The coverage-band overlay (keep the number).
6. Context radius down to 500 m.
