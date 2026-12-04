# DECISIONS.md

One entry per call made where the brief or the law left room. The brief says no questions are answered, so every unclear point is decided here, with a reason.

**Basis**: V verified, I inferred, A assumed (see the RESEARCH.md legend). Rule IDs (Z1, B10, …) refer to RESEARCH.md.

**Format**: decision · reason · basis · revisit if. New decisions are appended with the next free ID. To overturn a decision, add a new entry that says so; never edit the old one silently.

---

## Scope and law

**D-001 · Plan in force: the 2013 Bangkok Comprehensive Plan, as amended on 13 Mar 2026.** (4 Dec 06:30)
- Reason: the 2015 and 2019 Town Planning Acts keep the 2013 plan in force (ม.14 and ม.111). BMA amended it in March 2026. The 4th revision only finished its 90-day posting on 9 Nov 2026.
- Basis: V (RESEARCH §1).
- Revisit if: the 4th revision is published in the Royal Gazette. Swapping in a new rules pack is a data change (D-024).

**D-002 · One zone: ย.8. Demo site: sub-area ย.8-18, Khlong San. Building types: condo and office. Hotel only as a stretch goal.**
- Reason: condo has no zoning size cap here, so the answer comes from geometry. Office has four road-width tiers, so switching type changes the answer. Every input case exists within 1 km.
- Basis: V (RESEARCH §2).
- Revisit if: we run out of time for office. Fallback: condo plus the office checklist only.

**D-003 · When national and Bangkok building rules conflict, apply the stricter. Relaxations written into the law (Reg 55 ข้อ 45/46, BKK ข้อ 49 ¶2) are applied as written.**
- Reason: Building Control Act s.9–10 let Bangkok's ordinance add to or override the regulations. In a feasibility tool, overstating what can be built is the worse error. A written relaxation is not a conflict.
- Basis: V (the Act), A (the policy).

## Geometry rules

**D-004 · Required open space.**
- Condo = max(5 % × floor area, 30 % × plot, 30 % × largest floor).
- Office = max(5 % × floor area, 10 % × plot, 10 % × largest floor).
- At least 50 % of the *required* open space must be permeable planting. A paved fire lane does not count as permeable.
- Open space = plot − the ground projection of every built part. Upper floors and overhangs count as cover.
- Reason: Z2 plus B10 (BKK ข้อ 52, Reg 33 ข้อ 6, Reg 55 ข้อ 33). `ปราศจากสิ่งปกคลุม` means free of any cover.
- Basis: V (each rule), A (the maximum; the permeable base; fire lane not permeable, from F9).

**D-005 · Road setback lines** follow RESEARCH table 3.2b.
- The centreline is the frontage edge offset outward by ROW/2.
- Road width means the right-of-way (`เขตทาง`).
- A planned widening line replaces the existing edge.
- Per frontage edge, take the maximum of all rows that apply.
- Reason: ข้อ 41 measures from the centreline for narrow roads and from the edge for wide ones. We have ROW widths but no surveyed centrelines; OSM centrelines are off by ±2–5 m, which is worse than the symmetry assumption.
- Basis: V (rules), I (ROW meaning), A (symmetric road).
- Revisit if: a user supplies surveyed road edges. A per-edge override exists for this.

**D-006 · Which road sets the height plane when a plot touches several roads.**
1. One frontage road: that road.
2. Corner of two unequal roads (frontage edges meet at a plot vertex): the **wider** road (ข้อ 46). The design must keep its length along the narrower road ≤ 60 m.
3. Two unequal roads on opposite sides, ≤ 60 m apart: the **wider** road (ข้อ 45). The design's width along the wider road must be ≤ 60 m.
4. A road ≥ 80 m wide within 100 m, with access ≥ 12 m: that road (BKK ข้อ 49 ¶2).
5. Otherwise: the nearest road to the building (ข้อ 44). The envelope uses the **lowest** plane of all frontage roads at each point.

- In every case, distance is measured to the far ROW line, extended as a straight line. That is never shorter than the true distance, so the result is conservative.
- If a design fails a 60 m check, the checker reruns with case 5.
- Basis: V (text), I (the relaxations still apply in Bangkok), A (min-of-planes for case 5).

**D-007 · Riverside ordinance 1999** (text unreadable; it covers the ย.8-18 river frontage).
- The default demo plot sits in the core of ย.8-18, at least 100 m from the strip.
- Any plot that overlaps the strip gets a red warning naming the ordinance, saying its text is unverified, and showing the strip.
- The reported caps are applied as a provisional envelope step, on by default and labelled "unverified (secondary sources)":
  - 0–3 m from the bank: no building;
  - 3–15 m: ≤ 8 m;
  - 15–45 m: ≤ 16 m.
- Reason: drawing a 300 m tower at the water's edge would be wrong under the real law. Leaving the caps off is the bigger risk.
- Basis: scope V, caps I.
- Revisit if: the gazette text (Vol. 116, Part 40 Ngor, p. 47) becomes readable.

**D-008 · Other special areas.**
- King Taksin Monument rule (2020, read in full): modelled as height caps of 17 m within 200 m and 27 m from 200 to 300 m.
- Rattanakosin buffer 1999 and Krung Thonburi Road 1992 (texts unread): warning on overlap only.
- Retail 2005 and signs 2006: note only, because they don't apply to condos or offices.
- Reason: model what we have read; flag what we have not.
- Basis: V (Taksin), scope V (others).

**D-009 · FAR bonuses are excluded from the main numbers.**
- ข้อ 55 (rainwater storage) is modelled as an **opt-in what-if**, off by default: bonus = min(20 %, 5 % × V ÷ (plot/50)) of base FAR, with V the stored volume in m³. Example: 40 m³ on a 2,000 m² plot gives FAR 6.3.
- All other bonuses are shown as a note:
  - ข้อ 52 (affordable housing): depends on pricing;
  - ข้อ 53 and ข้อ 54: public buildings only, so not condos or offices;
  - ข้อ 56: depends on certification.
- Reason: ข้อ 55 is the only bonus that is a pure quantity of the design. "+5 %" is read as 5 % of base FAR (6 → 6.3).
- Basis: V (text), I (percentage of base FAR).

**D-010 · EIA: information flags only, never a pass/fail rule.**
- Condo: ≥ 80 units or ≥ 4,000 m² usable area (item 31). Usable area = net floor area, excluding parking (A).
- Office: high-rise or extra-large (item 27.3).
- The riverside high-rise item (27.1) is left out, because its annex list of rivers was not read. The UI says so.
- Basis: I (secondary: ASA summary dated Jan 2024; ONEP 2025 consultation paper).

**D-011 · Parking is part of every design.**
- Required spaces:
  - condo: 1 per unit ≥ 60 m²;
  - office: 1 per 60 m² of office floor area;
  - large building: max(sum by use, 1 per 120 m² of total floor area **including parking floors**).
- Design module (Reg 41): 2.40 × 5.00 m bays at 90°, 6.00 m two-way aisles. That is 19.2 m² per bay plus a 1.25 factor for ramps, columns and turning = **24 m² gross per space** (A).
- Parking floor-to-floor 3.0 m (≥ 2.10 m clear, Reg 41 ข้อ 4).
- **Parking floors count toward FAR** (B13, inferred; conservative), and the checklist line says "inferred".
- Basis: V (rates and sizes), I (FAR), A (module, area base).

**D-012 · An office's "operating area" (`พื้นที่ประกอบการ`) = its total floor area, including its own parking.**
- Reason: the plan defines it to include "continuous use" areas; this is the conservative reading.
- Basis: I/A.

**D-013 · The 500 m station rule counts operating stations only** (BTS, MRT, ARL, Gold Line); stations under construction are excluded.
- Distance is measured from OSM platform geometry where mapped, otherwise from the station node, which gives a smaller, conservative catchment.
- Basis: V (ข้อ 37 measures from the platform edge), A (which stations count).

**D-014 · Clause 36 frontage test.**
- Automatic: the plot has frontage of at least 12 m on a 10 or 12 m road, 16 m on a 16 m road, or 30 m on a 30 m road, along edges tagged as that road.
- User checkbox: "this road continues at this width to another public road".
- The distance part passes whenever the plot fronts the road.
- Basis: V (text), I (reading; F1).

## Data and site

**D-015 · Site data is pre-extracted to static files. The live site calls nothing at runtime.**
- OSM (ODbL): buildings, roads, water, stations.
- BMA GIS: zones, road widths, special areas, planned roads and planting strips. A small subset of the demo area only, with attribution. Its licence is unstated.
- Fallback if the BMA licence is a problem: digitise ย.8-18 from its legal boundary text using OSM features, and have users type road widths.
- Reason: BMA servers are geo-blocked or slow, and a client demo cannot depend on them.
- Basis: V (coverage measured).

**D-016 · Context building heights.**
- Use OSM `height`; else `building:levels` × 3.2 m; else an estimate: 2 storeys (7 m) for footprints under 200 m², 4 storeys (14 m) above that.
- Estimated buildings are drawn lighter, and the UI shows the share estimated.
- Basis: A (the estimate rule), V (coverage: 29 % of footprint area tagged).

**D-017 · The default demo plot is chosen by script in P3.**
- Criteria: inside the ย.8-18 polygon; ≥ 100 m from the riverside strip; outside all special areas; fronting Charoen Nakhon Road (ROW 30 m); about 40 × 50 m.
- A test enforces these criteria.

## Build and hosting

**D-018 · Stack.** BLUEPRINT §2 gives the reasons.
- TypeScript, Vite, React.
- MapLibre GL JS for the map, drawing (via Terra Draw) and context extrusions.
- three.js in a MapLibre custom layer for the envelope and designs.
- manifold-3d (WASM: Clipper2 for 2D, Manifold for 3D) for geometry, in a Web Worker.
- proj4 for coordinates; zod for schemas; Vitest and Playwright for tests.

**D-019 · All geometry is in metres**, in a local transverse Mercator projection centred on the demo site; longitude and latitude are used only for display.
- Reason: exact areas and offsets. Scale error is under 0.01 % across 3 km.

**D-020 · The envelope is shown per building regime, because setbacks depend on the whole building's height and area class.**
- Regimes: "low-rise" (< 23 m and < 10,000 m², itself split into ≤ 9 m and 9–23 m) and "high-rise or extra-large".
- The tool shows which regimes the plot allows, and defaults to the one with the larger allowed floor area.
- Reason: a 20 m building must keep 3 m from boundaries at every floor, not just above 9 m. A single blended solid would mislead.
- Basis: V (B4, B7 apply to the whole building).

**D-021 · Flat ground; road level = ground level = 0 m.** Bangkok sits about 1–2 m above sea level. A.

**D-022 · Design defaults** (shown and editable in an Assumptions panel).
- Floor-to-floor heights: condo 3.2 m, office 4.0 m, parking 3.0 m, podium lobby 4.5 m.
- Net-to-gross efficiency: condo 0.75, office 0.80.
- Average condo unit 35 m² net, so no units are ≥ 60 m² unless the mix is edited.
- Tower floor plate between 450 and 1,200 m²; minimum tower depth 12 m.
- Basis: A (typical Bangkok practice; stated plainly as an assumption).

**D-023 · Not modelled; shown as notes:**
- unread special ordinances (apart from D-007's provisional caps);
- structure, fire systems inside buildings, lifts;
- EIA as a rule;
- FAR bonuses other than the opt-in ข้อ 55;
- multiple high-rise towers on one plot (only one tower per design);
- terrain;
- shadows and right-to-light (no Bangkok rule found).

**D-024 · Rules are versioned data.** `rules/bkk-2013-am2026-y8.yaml` is the only rules pack in force. A pack for the draft 4th revision can be added later without code changes.

**D-025 · Hosting.**
- A static site (`npm run build` → `dist/`). The user deploys it themselves to any static host.
- No server, no keys, no accounts needed by the app.
- Basemap: OpenFreeMap vector tiles. Their terms are to be checked in P6. If they fail to load, the app falls back to a plain background, because everything that matters comes from our own static files.

**D-026 · Process.**
- One writer at a time.
- Commit after each gate.
- Agents never deploy, push, submit or create accounts, and never print or commit `.env`.
- Rules are in CLAUDE.md and AGENTS.md (identical).

## Build-time additions

**D-027 · Playwright runs on the installed Microsoft Edge (`channel: 'msedge'`), not a downloaded browser.** (4 Dec 07:19, P0)
- Reason: CLAUDE.md rule 8 limits downloads to named npm/pip packages; `npx playwright install` would fetch browser binaries. Edge is already on the user's Windows machine and is Chromium, so WebGL2 and workers behave like Chrome. `PW_CHANNEL=chrome` switches to the installed Chrome.
- Basis: A (tooling).
- Revisit if: the gates must run on a machine without Edge (CI). Then installing Playwright's Chromium needs the user's OK.

**D-028 · Extracted Thai text is repaired, in documented and tested steps, before any quote check.** (4 Dec 07:26, P1)
- What: several source PDFs encode Thai badly. (a) S1, S10 use Microsoft's Thai private-use glyph block (U+F700–F71A) for positional tone marks and vowels; mapped back to the standard characters. (b) S5–S9, S18 map the raised tone marks to control characters or ASCII, with a different code per PDF; per-source maps in `scripts/extract/extract.py`, inferred by `infer_repairs.py` (score each candidate mark against the clean texts S1, S17, S19) and checked by eye on sample words. Digits are replaced only between Thai letters, so real numbers are untouched. (c) Sara am written as nikhahit + sara aa is composed to ำ. (d) S3 and S17 drop ำ and leave a space ("การจ ากัด"); a Thai character + space + sara aa is repaired, since sara aa never starts a word.
- Reason: without this, quotes typed in normal Thai (P2) would not be found, or would have to carry the PDFs' garbage into the UI.
- Basis: I (the maps are inferred; G1 asserts the texts are clean and the repairs are reproducible).
- Revisit if: a Thai reader finds a wrong character in a quote. Fix the map, re-extract, re-run G1 and G2.

**D-029 · Python reads YAML with PyYAML, which was already installed in the user's Python (nothing downloaded).** (4 Dec 07:26, P1)
- Reason: `sources/registry.yaml` is YAML (BLUEPRINT §10). PyYAML is not named in BLUEPRINT or PLAN, but it was present, so rule 8 (downloads) is not engaged. PyMuPDF was also already installed; only pytest (named in PLAN) was installed.
- Basis: A (tooling).

**D-030 · The rules compiler parses YAML with the `yaml` npm package (eemeli/yaml, ISC, no dependencies).** (4 Dec 07:31, P2)
- Reason: `scripts/rules/compile.ts` reads `rules/*.yaml` in Node (BLUEPRINT §10). The package is not named in BLUEPRINT or PLAN, so the user was asked and approved it (rule 8).
- Basis: A (tooling; user-approved).

**D-031 · The Chao Phraya is a public waterway ≥ 10 m wide for Reg 55 ข้อ 42: a 6 m water setback, not the 12 m for lakes and sea.** (4 Dec 07:31, P2)
- Reason: ข้อ 42 gives 12 m only for large bodies of water such as lakes and the sea; the Chao Phraya is a river far wider than 10 m. The ล.3 strip (Z9) is also 6 m there, so E1 removes 6 m either way (fixture A8).
- Basis: I. Proposed by the build session; accepted by the user.
- Revisit if: a BMA permit or a Thai reader treats the Chao Phraya as a "large water body".

**D-032 · The envelope assumes walls with openings on every side facing private land (Reg 55 ข้อ 50, BKK ข้อ 54).** (4 Dec 07:31, P2)
- So side and rear distances are 2 m up to 9 m and 3 m from 9 to 23 m (6 m for high-rise, B7). The blank-wall relaxation (0.5 m, or on the boundary up to 15 m with the neighbour's written consent) is not modelled and is listed as such.
- Reason: a feasibility envelope must not depend on facade details nobody has designed yet; this is the conservative choice.
- Basis: A. Proposed by the build session; accepted by the user.
- Revisit if: a user wants a blank-wall option (a per-edge toggle and a new fixture).

**D-033 · Two more extraction repairs, found while quoting in P2 (extends D-028).** (4 Dec 07:45, P2)
- (a) S17 (Taksin rule): its body font encodes every sara aa as sara am and the real sara am as a space + sara am ("อ ำนำจ" is อำนาจ). Repaired for S17 only; G1 now checks that every text has at least 3 sara aa per sara am, and that S17's 17 m / 27 m clauses read correctly.
- (b) A digit stand-in for a tone mark is also repaired when it sits right after an upper vowel (ั ิ ี ึ ื ็), e.g. S6 "ที4 ปราศจาก" → "ที่ ปราศจาก". No real number follows an upper vowel directly.
- Basis: I (G1 asserts the result). Revisit if: as D-028.

**D-034 · Report required and allocated parking spaces as distinct fields.** (4 Dec 08:22, P4)
- Required spaces come from B12 applied to the programme's use areas. Allocated spaces come from the parking module in that programme or layout. Verify allocated ≥ required.
- Reason: in A2b, 120 allocated bays occupy 2,880 m². The remaining 7,120 m² of office requires 119 spaces. Allocating 119 bays would leave 7,144 m² of office at the same GFA and trigger a requirement of 120 spaces.
- Basis: V for B12 rates, A for the D-011 parking module and preliminary area split, approved by the owner.
- Revisit if: the mix, parking module, or treatment of parking in GFA changes.

**D-035 · Complete the B16 fallback check in the rules pack.** (4 Dec 08:26, P5)
- Record and check the residential exemption, connected open-space length, internal road width and under-building clearance in clause 52(6). Concepts aim for the primary clause 53 frontage test. Use “not checked” with a reason whenever supplied geometry cannot verify an applicable condition.
- Reason: the checker needs the full fallback geometry when the building does not satisfy clause 53.
- Basis: V, S7 pp. 15–16, Bangkok Building Control Ordinance clauses 52(6), 52(7) and 53. Approved by the owner.
- Revisit if: new surveyed access or building geometry permits additional verification.

**D-036 · Use geometric floor zones and straight access strips in the concept models.** (4 Dec 08:38, P5)
- Store use polygons with their level and vertical extent. Recompute area and parking from those polygons. The condo podium reserves a lobby equivalent to one typical gross unit area. The office entrance circulation stays in the office use area.
- Give the generator a front-aligned starting plate, a smaller tower plate where applicable, and separate ground and basement parking placements. Check the top parapet against the road and special-area heights, and measure the B6 threshold at the roof deck.
- Model access as a straight strip with both end widths and the intervening clearance checked against the concept floor geometry. Verify the continuous front and side space independently from the incoming route. If the polygon or route is missing, report the affected condition as “not checked”.
- Reason: use polygons can share a level and still add up, while straight strips and explicit footprints are measurable on a concept without surveyed circulation or structural details.
- Basis: A for the layout and data representation, D-011, D-022, BLUEPRINT §6 and RESEARCH §4 row 3 for the measurement references. Owner-approved as written.
- Revisit if: the design includes multiple connected route segments, a surveyed underside clearance, or a separate office lobby use.

**D-037 · Connect the local MapLibre view to the worker and committed site layers.** (4 Dec 08:49, P6)
- Keep the committed roads, water, buildings and plotted meshes visible on the local background. Start the camera inland so the foreground skyline leaves the envelope visible. Browsers without WebGL2 show the local 2D plan and calculations.
- Prefer operating platform lines to compatible station nodes when a name or network does not conflict and the geometries are within 75 m. The match distance is for associating the static data. The legal station catchment remains Z8.
- Preserve frontage tags while moving vertices and identify nearby data when drawing new edges. Missing surveyed ROW widths and through-road continuity are editable inputs. The worker returns a quick envelope before the full result and discards stale responses.
- Reason: the map and calculator can be tested with local data, and a dragged boundary needs to keep the owner's existing road inputs.
- Basis: A for the camera, station matching and edit behaviour, D-013, D-015 and BLUEPRINT §8. Owner-approved as written.
- Revisit if: surveyed frontages or station-platform relations are added, or the owner clears the OpenFreeMap terms check and selects a basemap that satisfies D-015.

**D-038 · Use OpenFreeMap Liberty tiles with the committed local map as automatic fallback.** (4 Dec 09:00, P6)
- The public instance permits website and commercial use without registration or an API key. Display OpenFreeMap, © OpenMapTiles and © OpenStreetMap contributors on the online map.
- The owner approved this basemap as a narrow exception to D-015. Regulatory, site and calculation data continue to come from the repository. Browser tests intercept the provider requests and cover automatic fallback on a blocked tile or unavailable style. The app does not prefetch or download tile packs.
- Reason: a contextual basemap adds labels and orientation. The committed map keeps the site usable when the public service is unavailable.
- Basis: V, [OpenFreeMap Terms of Service](https://openfreemap.org/tos/) (updated 24 Nov 2026), [attribution and public instance policy](https://openfreemap.org/#attribution) and [Liberty integration guide](https://openfreemap.org/quick_start/). Owner-authorized conditional on those terms.
- Revisit if: the terms, attribution, allowed assets or service availability change.

**D-039 · Group the client view into site and envelope, rules, and design comparison.** (4 Dec 09:16, P7)
- Use the worker's plot intersections against the committed zone and ordinance polygons. Show applicable warnings above the panels, and let the viewer show the special areas on the map. Show the office zoning tier separately from the buildable floor-area cap.
- Keep measured values and citations with each checklist result. Identify unread applicable ordinances or switched-off provisional limits as “not checked” with the reason.
- Add the owner-approved `axe-core` development dependency to scan the three panels in the browser scenario gate.
- Reason: the regulations, concept quantities and data gaps need to be distinguishable during a client review.
- Basis: A for layout and test wiring, made by Codex. **Owner-approved** (4 Dec 11:03), including the test dependency.
- Revisit if: additional ordinance geometries, status metadata or accessibility requirements are added.

**D-040 · Verify the static release at the root and a mounted path.** (4 Dec 09:22, P8)
- Run the same browser scenarios against preview builds at `/` and `/test-base/`. Keep the root deployable build in `dist/` and the subpath test build in the ignored workspace cache.
- Check the source and built files for credential patterns without reading dotenv files or echoing matched content. The build takes the mount path from the process option.
- Document source-code copyright with rights reserved and preserve the separately attributed third-party terms.
- Reason: verify the user can hand over the same app on the chosen static host and preserve the existing publication permissions.
- Basis: A for release wiring and documentation, D-025, D-038 and PLAN P8. Made by Codex. **Owner-approved** (4 Dec 11:03): the original source code and project documentation are "all rights reserved" (LICENSE); third-party attributions (ATTRIBUTION.md, public/data/ATTRIBUTION.json) are unchanged.
- Revisit if: the owner selects a different license or host mount path.

**D-041 · Road ROW widths outside 1–100 m are refused as input errors.** (4 Dec 11:14, P8 follow-up)
- The engine computes no envelope, the road-width field shows an inline warning and the page shows the same message as an alert, exactly as for a missing, zero or negative width. Bounds live in `src/engine/assumptions.ts` (`inputBounds`); they are plausibility checks, not legal numbers.
- Reason: a typo such as 300 m would otherwise produce a confident but meaningless envelope. The owner asked for this check and gave 1–100 m as the example range; the widest road near the site is about 80 m.
- Basis: A. Owner-directed.
- Revisit if: the tool is used where a wider right-of-way is real.

**D-042 · The plot area used for every limit is the measured area floored to 0.01 m², and all areas display with thousands separators and two decimals.** (4 Dec 11:14, P8 follow-up)
- Engine (FAR cap, open space, coverage), checker and design totals all use `areaForLimits()` (`src/geo/polygon.ts`). The Site panel shows "FAR 6 × plot 2,000.04 m² = 12,000.24 m²", so the displayed cap equals FAR × the displayed plot area. One formatter (`src/format.ts`) serves every panel and the checklist.
- Reason: rounding the plot area down is the conservative direction (at most 0.06 m² of floor area less at FAR 6), and it removes the visible mismatch between the panels.
- Basis: A. Owner-directed.
- Revisit if: a surveyed plot area is supplied (then use it as given).

**D-043 · A checklist line's status is the weakest status of every rule its result depends on, and setbacks are reported per edge.** (4 Dec 11:14, P8 follow-up)
- Each check lists all rules it uses (`ruleIds`, shown as "Depends on …"). Any check comparing total floor area also depends on B11 and B13 (parking counted, inferred), so it can never show V. For example, "Total floor area including parking" is I; open space and parking are A (D-004, D-011); side and rear setbacks are A (D-032).
- Road, side/rear, water and high-rise ring setbacks are measured edge by edge, each against its own requirement. The checklist shows a table (edge number as in the UI, side, measured, required, result); the headline value is the governing edge. Previously the road check compared the smallest distance with the smallest requirement, which could pass a building too close to a narrower road on a corner plot.
- Basis: V for the method; the statuses come from the rules pack. Owner-directed.
- Revisit if: a rule's status changes in the rules pack (the checklist follows automatically).

**D-044 · Rule labels follow their effect on the plot, and concepts that are not shown are listed with their reason.** (5 Dec 04:54, P8 follow-up, audit fixes)
- E1 lists a no-build strip (Z10 planned right of way, Z9 planting strip, Z9/B2 water setback, SA2 riverside band) only when that strip covers more than 0.01 m² of the plot; only then is it subtracted. Before, Z10 and SA2 appeared whenever the site data held such a strip anywhere, so the inland default plot showed "riverside band is provisional" and a "Provisional" badge. The SA2 note and badge now appear only when SA2 applies to the plot.
- The Designs panel lists each concept the generator tried but does not show, as "<name>: not shown, <reason>", using the reasons the worker already returns (envelope does not fit, or the independent checklist fails). Passing concepts are shown as before.
- Basis: A (presentation; no rule value changes). Owner-directed after the 5 Dec audit.
- Revisit if: a strip should be shown as context even when it misses the plot.
