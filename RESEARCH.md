# RESEARCH.md: Bangkok building rules for one zone (ย.8, Khlong San)

Research done in the planning session on Fri 4 Dec 2026, 05:56 to 06:35 IST. This file is the citation record that the rules file (`rules/*.yaml`) will be compiled from. Every rule has a source, a clause and a status.

**Status legend**

| Mark | Meaning |
|---|---|
| **V** verified | Read in the primary legal text (Thai), clause cited. |
| **I** inferred | Follows from verified text, but needs interpretation; the reasoning is stated. |
| **A** assumed | Our own decision where the law is silent or we could not read the source; the reason is stated. |

Source codes such as [S1] are listed in section 9.

---

## 1. Which plan is in force today, and how we know

**Answer: the 2013 Bangkok Comprehensive Plan (ผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556), as amended on 13 March 2026. The 4th revision is still a draft.**

| # | Evidence | Status |
|---|---|---|
| 1 | The 2013 plan was issued as a Ministerial Regulation in the Royal Gazette (Vol. 130, Part 41 Kor) on **16 May 2013**. Clause 1 gave it a 5-year term. [S1 ข้อ 1] | V |
| 2 | The 5-year term no longer applies. Town Planning Act No. 4 (2015) replaced section 26: plans no longer expire and must be reviewed at least every 5 years instead. Its section 14 keeps existing plan regulations in force until replaced. [S4 ม.10, ม.14] | V |
| 3 | The Town Planning Act 2019 keeps existing plan regulations in force until a new plan for the same area is issued, and lets them be amended in part in the meantime. [S3 ม.111] Where two plans cover one area, the later one prevails. [S3 ม.33] | V |
| 4 | **BMA amended the 2013 plan on 13 March 2026**: Bangkok Ordinance "ให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2569", Royal Gazette Vol. 143, Special Part 66 Ngor, pp. 40–45, in force 14 Mar 2026, under section 111 ¶2. It replaces the factory exception (1)(ก) in most zone clauses (rail depots, item 76(1); water works, item 90), adds clause 33/1 (government health facilities exempt from use rules) and changes the factory annex. **It does not change FAR, OSR or any condo, office or hotel rule.** [S2] | V for pp. 1 and 5 (read as page images, because the PDF's Thai text layer is broken). I for pp. 2–4, which repeat the same pattern for each zone clause. |
| 5 | The 4th revision (ปรับปรุงครั้งที่ 4) had its 90-day public posting from **10 Aug to 9 Nov 2026**. That is a pre-enactment step, so it is not law yet. [S12] | V |
| 6 | Bangkok Post (16 May 2026): the new plan is "set to take effect in 2027". [S13] | V (news) |

Conclusion: an amendment issued in March 2026 under section 111 only works on a plan that is in force. Together with the draft's status, that settles it. **We build on the 2013 plan as amended on 13 Mar 2026.**

The draft 4th revision is published on BMA's GIS [S11c]. For our demo area it gives Khlong San ย.11-21/ย.11-23 at FAR 6 and **OSR 7%** (up from 5%), and moves the ICONSIAM block to พ.6-2 (FAR 7, OSR 5.5). It is **not in force**. It is useful later to show that a new plan is a data change, not a code change.

---

## 2. Zone choice: ย.8, high-density residential (brown), demo site in sub-area ย.8-18, Khlong San

Sub-area ย.8-18 runs along the Thonburi bank of the Chao Phraya. Its boundaries, from the plan's own description [S1, list of sub-areas, p. 162 of the gazette annex] (V):

- North: Lat Ya Road, south side.
- East: the Chao Phraya, west bank.
- South: Krung Thonburi Road, north side.
- West: three lines: 550 m parallel to Somdet Phra Chao Taksin Road, 150 m parallel to the Wongwian Yai–Mahachai railway, and 750 m parallel to Charoen Nakhon Road.

BMA's GIS puts ICONSIAM, Charoen Nakhon Soi 13 and points 750 m inland all in ย.8-18, at FAR 6 and OSR 5 [S11a] (V).

**Why ย.8:**

1. **Condo is unrestricted by zoning here.** `อาคารอยู่อาศัยรวม` is not on ย.8's list of banned uses. So a condo is limited only by geometry: FAR, open space, setbacks, the height plane, and high-rise road access. That is what the envelope engine shows best.
2. **Office has four floor-area tiers tied to road width**, plus a transit-station exception. This gives the clearest "thresholds that change the rules by floor area", and switching between condo and office changes the answer a lot, which makes the live update worth watching.
3. **The demo area exercises every input within 1 km:**
   - roads with a 30 m right-of-way (Charoen Nakhon) and 28 m (Lat Ya, Krung Thonburi), plus an 80 m section of Krung Thonburi;
   - sois of 1.5–8 m [S11d];
   - three operating BTS Gold Line stations (Krung Thon Buri, Charoen Nakhon, Khlong San) and BTS Krung Thon Buri on the Silom line [S15];
   - river frontage, which brings in the ล.3 planting strip and the 6 m water setback;
   - a dense real skyline: OSM has The River (73 floors, 266 m), Magnolias Waterfront (70 floors, 318 m) and Mandarin Oriental Residences (52 floors, 272 m) [S15].
4. **The data exists:** zone polygons and road right-of-way widths from BMA's GIS, and buildings, water and stations from OSM.

**Alternatives considered:**

- **ย.9/ย.10** (Sukhumvit, Ratchada): only one office threshold (>10,000 m²), so less to show.
- **พ.3**: condo and office have identical tiers, so switching building type barely changes the result.
- **ย.1–ย.4**: condos are banned or tiny.

**Two building types:**

- **Condo** (`อาคารอยู่อาศัยรวม` in the plan; `อาคารชุด` in the parking rule).
- **Office** (`สำนักงาน`).
- Hotel is a possible third (ย.8: over 50 rooms needs a 16 m road or a station within 500 m), as a stretch goal.

---

## 3. Rules

### 3.1 Zoning rules: 2013 plan, clause 15 (ย.8) and general clauses

| ID | Rule | Source | Status |
|---|---|---|---|
| Z1 | **FAR ≤ 6 : 1.** Total floor area of all floors of all buildings ÷ plot area. Plots split after use keep the 6:1 total. | S1 ข้อ 15 ¶3 (1); definition ข้อ 4. Cross-checked against S10 (ASA/ISA table) and S11a (GIS attributes): all three agree. | V |
| Z2 | **OSR ≥ 5 % of total floor area.** Open space means open-to-sky ground (`ที่ว่างอันปราศจากสิ่งปกคลุม`). It must not fall below the building-control minimum (B10). **At least 50 % of the open space must be permeable planting.** | S1 ข้อ 15 ¶3 (2); definition ข้อ 4 | V |
| Z3 | Condo: not on ย.8's banned list, so allowed at any size by zoning. | S1 ข้อ 15 ¶2 (a closed list of banned uses) | V |
| Z4 | Office, by operating area (`พื้นที่ประกอบการ`):<br>≤ 1,000 m²: allowed.<br>1,000–2,000 m²: needs a road with ROW ≥ 12 m.<br>2,000–5,000 m²: needs ROW ≥ 16 m.<br>5,000–10,000 m²: needs ROW ≥ 30 m.<br>> 10,000 m²: **banned**.<br>Every tier is also allowed **within 500 m of a mass-transit station** instead of meeting the road width. | S1 ข้อ 15 ¶2 (12) | V |
| Z5 | Hotel: over 50 rooms needs ROW ≥ 16 m or a station within 500 m. | S1 ข้อ 15 ¶2 (8) | V |
| Z6 | Commerce over 5,000 m²: up to 10,000 m² needs ROW ≥ 16 m; above 10,000 m² needs ROW ≥ 30 m; either tier is also allowed within 500 m of a station. This matters only for a retail podium. | S1 ข้อ 15 ¶2 (11) | V |
| Z7 | What **"on a public road with ROW ≥ X m"** means. The plot has a side at least F m long fronting that road, where F = 12 m for X = 10 or 12, 16 m for X = 16, and 30 m for X = 30. The road keeps that width until it joins another public road, which must be at least 8, 8, 12 or 16 m wide respectively. The plot lies within 200, 300 or 500 m of the road edge. | S1 ข้อ 36 | Text V. Geometric reading I (see F1). |
| Z8 | The 500 m station distance is **measured from the edge of the station platform** (`แนวเขตชานชาลา`). | S1 ข้อ 37 | V |
| Z9 | Planting strips. **ล.2**: land on listed roads keeps 2 m clear of the ROW for planting (fences, gates and driveways excepted). **ล.3**: land on public waterways keeps 3 m clear if the waterway is under 10 m wide, 6 m if 10 m or wider. In the demo area: the **Chao Phraya west bank is ล.3-7**, and **Krung Thonburi Road**, the southern edge of ย.8-18, is **ล.2-32** from Charoen Nakhon westward. | S1 ข้อ 40; S1 list of ล.2 roads (ล.2-32 = ถนนกรุงธนบุรี); GIS layer 8 [S11a] | V |
| Z10 | Planned road widenings (`ถนนสาย ก/ข`). The planned ROW line counts as the road edge for setbacks, and land inside it is for transport only. One such line, ข55 (16 m), touches the demo area. | S1 ข้อ 36 ¶ last, ข้อ 45; GIS layer 4 | V (text), I (where the line runs) |
| Z11 | **FAR bonuses (all together ≤ 20 %, ข้อ 57).**<br>ข้อ 52 affordable housing: bonus ≤ 4 × the affordable area.<br>ข้อ 53 public open space: bonus ≤ 5 × the area given; **only for `อาคารสาธารณะ`** (public buildings), in ย.8–ย.10 and พ.2–พ.5.<br>ข้อ 54 public parking near stations: ≤ 30 m² of bonus per extra space; **only for public buildings**.<br>ข้อ 55 rainwater storage: storing ≥ 1 m³ per 50 m² of plot gives +5 %; more storage gives a proportional bonus up to +20 %.<br>ข้อ 56 certified green building: levels 1–4 give +5 / 10 / 15 / 20 %.<br>**Condos and offices are not public buildings** (the definition lists theatres, hotels, hospitals, markets, malls and the like), so ข้อ 53 and ข้อ 54 do not apply. | S1 ข้อ 51–57; definition of `อาคารสาธารณะ`: Reg 55 ข้อ 1, BKK ord. ข้อ 5 | V (text). Decision **D-009**: no bonus in the main numbers. ข้อ 55 is modelled as an opt-in what-if; the others are a note. |
| Z12 | ย.8 has no zoning setback or height limit; ย.1 does (12 m height, 2 m all round). | S1 ข้อ 15 vs ข้อ 8; GIS `LUP_MAX_HE = 0` for ย.8 | V |

### 3.2 Building-control rules (national ministerial regulations and the Bangkok ordinance)

The Building Control Act lets Bangkok's ordinance add to or differ from the ministerial regulations (s.10) [S8]. **Decision: where the two differ, apply the stricter rule** (A). This is a pre-architect feasibility tool, and overstating what can be built is the worse error.

| ID | Rule | Source | Status |
|---|---|---|---|
| B1 | **Building line from the road.** Which line each tier is measured from is in table 3.2b.<br>Road < 6 m: every building sets back ≥ 3 m from the road centreline.<br>Buildings over 2 storeys or 8 m, large buildings, commercial buildings (**offices count**: `อาคารพาณิชย์` covers business services) and public buildings: road < 10 m → ≥ 6 m from the **centreline**; road 10–20 m → ≥ width/10 from the **ROW edge**; road > 20 m → ≥ 2 m from the ROW edge.<br>Bangkok exempts homes of ≤ 3 storeys, ≤ 10 m and ≤ 1,000 m² from the 6 m rule. | Reg 55 ข้อ 41 [S5]; BKK ord. ข้อ 50 [S7]; definition of `อาคารพาณิชย์`: Reg 55 ข้อ 1, BKK ord. ข้อ 5 | V |
| B2 | **Water setback:** waterway < 10 m wide → 3 m; ≥ 10 m → **6 m**; lakes and sea → 12 m. The Chao Phraya takes the 6 m rule, because it is a river, not a lake or sea. | Reg 55 ข้อ 42 | V (rule), I (Chao Phraya class) |
| B3 | **Height plane:** the height at any point ≤ **2 × the horizontal distance** from that point, measured at right angles, to the **far edge** of the nearest public road.<br>Two unequal roads on opposite sides (≤ 60 m apart): measure from the wider road. Corner of two unequal roads: measure from the wider road, but the building's length along the narrower road ≤ 60 m.<br>Bangkok: a plot within 100 m of a road ≥ 80 m wide, with access ≥ 12 m, measures from that wide road.<br>**When a plot touches more than one road, see D-006.** The wider road governs only in the corner case (ข้อ 46) and the facing-roads case (ข้อ 45), and each comes with a 60 m length check on the design. Otherwise the nearest road governs, and the envelope takes the lowest plane of all frontage roads. | Reg 55 ข้อ 44–46; BKK ord. ข้อ 49 | V (text). I: Reg 55's corner and facing-roads relaxations still apply in Bangkok, because the BKK ordinance restates ข้อ 44 and does not exclude them, and s.9 of the Building Control Act keeps ministerial regulations in force locally. |
| B4 | **Walls with openings or balconies, distance to the plot boundary:** height ≤ 9 m → ≥ 2 m; 9–23 m → ≥ 3 m. Bangkok words it as storeys 1–2 → 2 m, storey 3 and up → 3 m, **on the sides facing private land** (`ด้านชิดที่ดินเอกชน`). On the road side B1 and B5 govern instead. Blank walls can come closer (≥ 0.5 m), or sit on the boundary up to 15 m high with the neighbour's written consent. | Reg 55 ข้อ 50; BKK ord. ข้อ 54 | V. We assume openings on all sides (A, the conservative choice). |
| B5 | **Clear space all round a building** (Bangkok): height ≤ 15 m → ≥ 1 m; > 15 m → ≥ 2 m. | BKK ord. ข้อ 55 | V |
| B6 | **Definitions.**<br>High-rise (`อาคารสูง`): ≥ **23 m**, measured from ground to the roof deck.<br>Extra-large (`อาคารขนาดใหญ่พิเศษ`): ≥ **10,000 m²** in one building, counting all floors together or any single floor.<br>Large (`อาคารขนาดใหญ่`, Bangkok): > 2,000 m², or ≥ 15 m and > 1,000 m². | Reg 33 ข้อ 1 [S6]; BKK ord. ข้อ 5 | V |
| B7 | **High-rise and extra-large buildings:** every outer part, above or below ground, ≥ **6 m** from neighbouring land and from the public road. A **6 m clear fire lane all round** the building, which may sit inside the setback. | Reg 33 ข้อ 3, ข้อ 4 | V |
| B8 | **High-rise and extra-large road access.** Total floor area ≤ 30,000 m²: a plot side ≥ 12 m long on a public road with **ROW ≥ 10 m**, continuing to another road ≥ 10 m. Over 30,000 m²: **ROW ≥ 18 m**. The 12 m-wide strip from the road to the building must be kept clear for fire trucks.<br>So **on a soi under 10 m, a condo must stay under 23 m and under 10,000 m²**. This is Bangkok's well-known "8-storey condo". | Reg 33 ข้อ 2 | V (rule), I (consequence) |
| B9 | High-rise and extra-large: FAR ≤ 10. This never binds in ย.8, where zoning caps FAR at 6. | Reg 33 ข้อ 5 | V |
| B10 | **Minimum open space** (the floor under zoning's OSR):<br>Residential (condo): Reg 55 ข้อ 33(1) → 30 % of the **largest floor**; BKK ord. ข้อ 52(1) → 30 % of **land**; Reg 33 ข้อ 6(1), for high-rise and extra-large → 30 % of **land**.<br>Commercial and other non-residential (**office**): Reg 55 ข้อ 33(2) → 10 % of the largest floor; BKK ord. ข้อ 52(2) → **10 % of land**; Reg 33 ข้อ 6(2) → 10 % of land.<br>**Decision D-004:**<br>condo open space = max(5 % × floor area, 30 % × plot, 30 % × largest floor);<br>office open space = max(5 % × floor area, 10 % × plot, 10 % × largest floor).<br>The 10 % floor binds whenever office floor area < 2 × plot area. For example, a 1,000 m² office on a 2,000 m² plot needs 200 m², not 50 m². | Reg 55 ข้อ 33; BKK ord. ข้อ 52; Reg 33 ข้อ 6 | V (each rule), A (taking the maximum) |
| B11 | **Floor area** (`พื้นที่อาคาร`): inside the outer edge of beams or walls, **including balconies**, excluding the roof deck and stairs above the roof. | Reg 33 ข้อ 1 | V |
| B12 | **Parking in inner Bangkok.**<br>Counts: condo 1 space per unit for units ≥ 60 m²; office 1 space per 60 m² (offices ≥ 300 m²); large building the greater of the sum by use and **1 space per 120 m² of building area** (we read that area to include the parking floors: literal and conservative, A).<br>Space sizes (Reg 41): 2.40 × 5.00 m at 90°, 2.40 × 5.50 m angled over 30°, 2.40 × 6.00 m parallel. 90° bays need two-way aisles. Clear height ≥ 2.10 m.<br>Driveways (Reg 7 ข้อ 8): 6.00 m two-way, 3.50 m one-way.<br>Khlong San gets inner-Bangkok rates because it was part of the 1971 Nakhon Luang municipality. | Reg 7 ข้อ 1–3, 8 (as amended by Regs 41 and 64) [S9]; Reg 41 ข้อ 2, 4 [S16] | V (rates and sizes), I (Khlong San), A (area base). Design use: D-011. |
| B13 | **Parking floors count toward FAR.** The 2013 plan's public-parking bonus explicitly exempts the *extra* parking from FAR and OSR, which only makes sense if parking normally counts. Parking floors are also "building area" under Reg 33 ข้อ 1. A BMA explainer that might settle this would not load from here (connection reset). | S1 ข้อ 54 ¶2; Reg 33 ข้อ 1 | **I** (still not stated outright). Counting it is the conservative choice. |
| B14 | Condo units ≥ 20 m². | Reg 55 ข้อ 19 | V |
| B15 | Separation between buildings on the same plot depends on height and openings: 4 m, 5 m or 6 m between walls with openings, for buildings under 23 m. This matters for two-tower concepts. | Reg 55 ข้อ 48 | V |
| B16 | **Bangkok "on a public way" test.** The road-facing wall must be longer than 1/8 of the building's outside perimeter and within 20 m of the public way. Otherwise commercial buildings and buildings over 2 storeys or 8 m need a front open space at least 6 m wide (12 m if over 3 storeys). Residential buildings of up to 3 storeys are exempt from this fallback. Where the fallback applies, the open space must run continuously for at least 1/6 of the outside perimeter and may include adjoining side space. It must connect to the public way by an internal road at least 6 m wide, with at least 5 m clear height where the road passes under a building. Commercial and public buildings also need a continuous, uncovered 2 m rear walkway. | BKK ord. ข้อ 52(6)(7), ข้อ 53 [S7 pp. 15–16] | V. Checked against each concept's geometry. |
| B17 | **High-rise fire access strip.** A strip at least 12 m wide must run from the road to the building, kept clear for fire trucks. | Reg 33 ข้อ 2 ¶3 | V. A design check. |

### 3.2b Which line each road setback is measured from

The envelope offsets the plot's frontage edge by the distance in the last column. "Centreline" means the frontage edge offset outward by ROW/2. This assumes the plot boundary is the near ROW edge and the road is symmetric (A, D-005). Road width means the right-of-way width (`เขตทาง`), as the 2013 plan writes `ขนาดเขตทาง` and the BKK ordinance defines `เขตทาง` as the full width between property lines (I).

| Tier | Rule | Measured from | Clause | Setback from the plot edge, ROW = W |
|---|---|---|---|---|
| Any building, road W < 6 m | ≥ 3 m | **road centreline** | Reg 55 ข้อ 41 ¶1; BKK ข้อ 50 ¶1 | max(0, 3 − W/2) |
| > 2 storeys or > 8 m, large, commercial (incl. office) or public building; W < 10 m | ≥ 6 m | **road centreline** | Reg 55 ข้อ 41 ¶2 (1); BKK ข้อ 50 ¶2 (1) | 6 − W/2 (6 m road → 3 m) |
| Same buildings; 10 ≤ W ≤ 20 m | ≥ W/10 | **ROW edge** (`เขตถนนสาธารณะ`) | Reg 55 ข้อ 41 ¶2 (2); BKK ข้อ 50 ¶2 (2) | W/10 (12 m road → 1.2 m) |
| Same buildings; W > 20 m | ≥ 2 m | **ROW edge** | Reg 55 ข้อ 41 ¶2 (3); BKK ข้อ 50 ¶2 (3) | 2 m |
| High-rise (≥ 23 m) or extra-large (≥ 10,000 m²) | ≥ 6 m | **the public road**, i.e. its edge | Reg 33 ข้อ 4 | 6 m |
| Every building: clear space all round | 1 m (≤ 15 m) / 2 m (> 15 m) | the building outline, so it applies on the road side too | BKK ข้อ 55 | 1 m / 2 m |
| ล.2-listed road (Krung Thonburi Rd, ล.2-32) | 2 m planting strip | **ROW line** (`แนวเขตทาง`) | 2013 plan ข้อ 40(1) | 2 m (no building) |
| Planned widening (`ถนนสาย ก/ข`, e.g. ข55, 16 m) | the planned ROW line replaces the existing edge | planned ROW line | 2013 plan ข้อ 36 ¶ last, ข้อ 45 | everything is measured from the new line, and the land inside it is not buildable |

The governing setback per frontage edge is the **maximum** of the rows that apply. Example: a 15 m-plus building on a 12 m road gets 2 m (BKK ข้อ 55), not the 1.2 m from ข้อ 41.

### 3.3 Thresholds that change the rules by floor area or height

| Threshold | What switches on | Source |
|---|---|---|
| Office > 1,000 / 2,000 / 5,000 / 10,000 m² | Needs road ROW 12 / 16 / 30 m (or a station within 500 m). Above 10,000 m², banned. | Z4 |
| Height > 8 m or > 2 storeys | The road building line goes up to 6 m from the centreline (roads < 10 m) | B1 |
| Height > 9 m | Distance from walls with openings to the boundary goes from 2 m to 3 m | B4 |
| Height > 15 m | Clear space round the building goes from 1 m to 2 m. A building of ≥ 15 m and > 1,000 m² becomes a "large building". | B5, B6 |
| Floor area > 2,000 m² | Large building: B1 setbacks apply, and large-building parking (B12) | B6 |
| Height ≥ 23 m | High-rise: 6 m from all boundaries, fire lane, road access ≥ 10 m, open space 30 % of land (residential) | B6–B10 |
| Floor area ≥ 10,000 m² | Extra-large: the same set as high-rise | B6–B8 |
| Floor area > 30,000 m² (high-rise or extra-large) | Road access ROW ≥ 18 m | B8 |
| Zoning's OSR × floor area vs 30 % of land | At FAR 6 the two are equal (5 % × 6 = 30 %), so for a full-FAR condo **both bind at 70 % site coverage**; for an office, zoning's OSR binds | Z2, B10 |

### 3.4 Special areas near the demo site

| Instrument | Where | Rules | Status | Tool behaviour |
|---|---|---|---|---|
| **Chao Phraya riverside ordinance, both banks** (BKK, 2542/1999; Royal Gazette Vol. 116, Part 40 Ngor, p. 47, 20 May 1999) | Its title lists the Khlong San subdistricts (สมเด็จเจ้าพระยา, คลองสาน, **คลองต้นไทร**, บางลำภูล่าง). Its GIS polygon is a **strip about 45 m wide along both banks for the whole Khlong San stretch**: scanned every 0.001° of latitude from 13.716 to 13.730, the west-bank strip measures 45–77 m. **It covers the river frontage of ย.8-18.** | Reported by two secondary sources: within 3 m of the bank, only dykes, bridges, drains, fences and walls; 3–15 m, buildings ≤ 8 m (no shophouses), 2 m from boundaries or 4 m between buildings; 15–45 m, buildings ≤ 16 m. | Scope V (title, GIS). **Text not read**: the gazette returns 403 and the Wayback Machine has no copy. Caps I (secondary only). | **D-007.** The default demo plot sits in the core of ย.8-18, at least 100 m from the strip. Any plot that overlaps the strip gets a red warning. The strip is drawn, and the reported caps are applied as a **provisional, labelled** envelope step that is on by default and can be switched off. |
| **King Taksin Monument height control** (Ministerial Regulation, 2563/2020; Royal Gazette Vol. 137, Part 41 Kor, 9 Jun 2020) [S17] | Zone 1: a 200 m radius from the monument centre at Wongwian Yai. Zone 2: the 100 m ring outside that (200–300 m). Covers parts of Hiran Ruchi and Bang Yi Ruea (Thon Buri) and Somdet Chao Phraya and Khlong Ton Sai (Khlong San). | Zone 1: height ≤ **17 m**. Zone 2: height ≤ **27 m**, measured from ground to the top of the highest storey's wall. Cream walls, dark grey roofs, non-reflective cladding. | **V** (full text read) | Modelled as a height cap where a plot falls inside. **Not in BMA's ordinance layer**, because it is a ministerial regulation, so we add it ourselves. It lies about 550 m or more west of ย.8-18 (I; P3 tests this). |
| Rattanakosin buffer, area 2 (BKK, 2542/1999; Vol. 116, Part 32 Ngor, p. 50) | North of about lat 13.729: Lat Ya Road and beyond, on the east bank | Not read | Scope V (GIS), text not read | Warning on overlap. Outside ย.8-18. |
| Krung Thonburi Road, both sides (BKK, 2535/1992) | A strip at lon 100.491–100.5045, lat 13.720–13.7215 | Not read | Scope V (GIS), text not read | Warning on overlap. Mostly west of ย.8-18. |
| Retail and wholesale (BKK, 2548/2005); signs (2549/2006) | City-wide areas | Retail/wholesale buildings and signs only | Scope V | Note only. Does not apply to condo or office. |

---

## 4. Where sources disagree

| # | Disagreement | How we resolve it |
|---|---|---|
| 1 | **Open-space base**: Reg 55 uses 30 % of the *largest floor*; the BKK ordinance and Reg 33 use 30 % of *land*. | Apply the strictest (B10). |
| 2 | **BMA GIS vs the regulation text.**<br>ย.9-4: GIS says FAR 6 / OSR 5; text says ย.9 is 7 / 4.5.<br>พ.3-16: GIS says 8 / 4; text says 7 / 4.5.<br>ศ. zones: GIS has **OSR 75**; the ISA table says **7.5**, which looks like a decimal slip. | The GIS is used **only to find which zone a plot is in**. Numbers always come from the rules file. A compiler test compares the two and lists mismatches. |
| 3 | **Height measured three ways**: the plane (Reg 55 ข้อ 44) measures from road or ground level to the highest point; the high-rise test (Reg 33) measures from ground to the roof deck; ย.1 measures from road level to the top of the top-floor wall. | Each rule keeps its own measure. Ground = road level = 0 m (Bangkok is flat; A). |
| 4 | **"Large building"**: the parking rule (Reg 7) uses ≥ 15 m and > 1,000 m², or > 2,000 m² *on any floor*; the BKK ordinance uses total floor area. | Use the BKK definition for setbacks and the Reg 7 definition for parking. |
| 5 | **GIS label vs plan text**: GIS layer 8 names line ล.2-32 "ถนนวิทยุ" (Wireless Road, in Pathum Wan), but its geometry runs along Krung Thonburi Road, and the plan lists ล.2-32 as Krung Thonburi Road. | A label error in the GIS. We use the geometry, and take the meaning from the plan. |
| 6 | **Plan status, by source**: Bangkok Post's headline "Bangkok rolls out first city plan since 2013" vs its body, which says "take effect in 2027". Wikipedia puts the 90-day posting in June 2026; the official site says 10 Aug–9 Nov 2026. | Trust the primary sources: S2, S3, S12. |

---

## 5. Thai-only documents, and how they were read

**Thai only:**

- all legal texts: S1–S9;
- the ASA/ISA summary table (S10);
- all BMA GIS attribute names and values (S11);
- the plan4bangkok site (S12).

**English:** Bangkok Post (S13) and Wikipedia (S14), which were used only for plan status.

**How they were read:**

1. **Text extraction.** PDFs from ASA's law library (a mirror of the Royal Gazette text) went through PyMuPDF to get Unicode Thai. Thai digits were converted to Arabic, and the clauses were searched with scripts. pdftotext garbled the Thai; PyMuPDF did not.
2. **Image fallback.** One PDF, the 2026 amendment (S2), has a broken font map. Its pages were rendered to images and read visually.
3. **Cross-checks.** Numbers were checked against BMA's GIS attributes (S11) and ASA's summary table (S10). For ย.8 all three agree on FAR 6 and OSR 5 %.
4. **Translation.** Translations here are machine-assisted (Claude). **No Thai speaker has checked them.** Clauses where wording matters most: ข้อ 36 (F1), Reg 33 ข้อ 2 and ข้อ 4, BKK ord. ข้อ 49.

---

## 6. Site data: buildings, roads, zones

| Layer | Source | Licence | Coverage of the demo area | Decision |
|---|---|---|---|---|
| Building footprints and heights | **OpenStreetMap** via the Overpass API [S15] | ODbL 1.0: "© OpenStreetMap contributors". The extracted file is a derived database under ODbL. | Box lat 13.712–13.735, lon 100.495–100.515: **2,778 buildings**. **29 %** of footprint area and **37 %** of the 154 buildings over 1,000 m² carry `height` or `building:levels`. The landmark towers are tagged. | Height comes from `height`, then `building:levels × 3.2 m`, then an estimate by footprint and type. **Estimated heights are drawn in a lighter shade** and counted in the UI. |
| Roads (geometry, names) | OSM | ODbL | Complete for named roads | Use OSM |
| Road right-of-way width | **BMA road layer** `ROAD_BMA` (`ROAD_WIDTH` = ROW width) [S11d] | **Not stated** on the service | Main roads have widths: Charoen Nakhon 30 m, Lat Ya 28 m, Krung Thonburi 28 m / 80 m, Itsaraphap 21–23 m. Sois: partial (1.5–8 m, some missing). | Auto-fill the width; **the user can always override it**. Missing widths default to "unknown; please enter". |
| Zone polygons | BMA GIS `BMAGI_Planing/MapServer/1` [S11a] | Copyright text: "สำนักผังเมืองกรุงเทพมหานคร". **No licence stated.** | All of Bangkok | Pre-extract only the demo area, with attribution. **Location lookup only** (see section 4, row 2). |
| Special ordinances, planned roads, ล.2/ล.3 strips | BMA GIS layers 2, 4/5, 8 | Not stated | All of Bangkok | Pre-extract for the demo area; show as overlays and warnings |
| Water (Chao Phraya) | OSM | ODbL | Complete | Use OSM |
| Transit stations and platforms | OSM `railway=station` and `railway=platform` | ODbL | All BTS, MRT and Gold Line stations nearby | Measure from platform geometry where mapped; otherwise from the station node, which gives a smaller, conservative catchment |
| Terrain | none | none | Bangkok is about 1–2 m above sea level | Flat ground (A) |
| Basemap | OpenFreeMap vector tiles or a self-hosted Protomaps extract (both need no key) | OSM-based; attribution required | Global | **Terms to be checked in the build** (not read in this session) |

**Runtime:** the tool calls **no live service**. BMA's servers may be slow or geo-blocked: our requests to `bangkok.go.th` got a Cloudflare 403, though the GIS API answered. All data is extracted at build time into static files.

---

## 7. Accounts and keys: for you to decide

**Nothing in the recommended stack needs an account or an API key.** Optional items, each needing an account you would create:

| Item | Needs | Recommendation |
|---|---|---|
| Google Photorealistic 3D Tiles (a real 3D mesh of Bangkok) | Google Cloud account, Maps API key, billing; its terms limit caching | **Skip.** OSM extrusions are enough, cost nothing, and stay under our control. |
| Cesium ion (hosts OSM Buildings and Google tiles) | Account and token | Skip |
| Hosting | GitHub (you have it) or Netlify, Vercel or Cloudflare Pages | Your choice. It is a static site, so any host works. **You deploy.** |

---

## 8. Open questions and flags (not guessed)

| # | Flag | What we do until it is resolved |
|---|---|---|
| F1 | ข้อ 36: what "within 200/300/500 m of the ROW edge" and "one side ≥ X, other side ≥ 8 m" mean is ambiguous. | Check the frontage length automatically. **You confirm** that the road continues to another public road (a checkbox). The distance test passes whenever the plot fronts the road. |
| F2 | Which stations count for the 500 m rule. The Gold Line opened in 2020, after the 2013 plan; lines under construction are mapped in OSM. | Count operating BTS, MRT, ARL and Gold Line stations; exclude anything under construction. |
| F3 | Operating area (`พื้นที่ประกอบการ`) vs gross floor area for the office tiers. | Use the office's gross floor area **including its parking** (conservative). |
| F4 | Parking counts toward FAR (B13, inferred). | Count it. This is conservative. |
| F5 | EIA thresholds: **resolved, from secondary sources** (D-010).<br>Condo: ≥ 80 units or ≥ 4,000 m² of usable area (MONRE notification item 31), from ASA's summary table dated 16 Jan 2024 [S18].<br>Office: high-rise or extra-large private office buildings (item 27.3), from ONEP's own 2025 consultation paper, which quotes the 2023 notification [S19].<br>Riverside high-rise (item 27.1): depends on an annex list of rivers we did not read. | Show **information flags only** (not rules) for condo and office. Leave out the riverside item, and say so in the UI. |
| F6 | BMA GIS licence not stated. | Extract a small subset with attribution. **Fallback:** digitise ย.8-18 from its legal boundary text using OSM roads and river, and have users type road widths. |
| F7 | Texts of three special-area ordinances not read (Royal Gazette blocked; no archive copy): riverside 1999, Rattanakosin buffer 1999, Krung Thonburi Road 1992. | Riverside: warning plus provisional caps from secondary sources (D-007). The other two: warning only (D-008). The Taksin Monument rule **was** read and is modelled. |
| F8 | Machine reading of Thai law. | A Thai-speaker spot check of the four key clauses in section 5 would remove most of the risk. |
| F9 | Z2 asks that ≥ 50 % of the open space be permeable planting, while B7 asks for a 6 m paved fire lane all round a high-rise. On a tight plot the 6 m ring is all fire lane. Does a grass-paver lane count as permeable? The law is silent. Also unclear: is the 50 % measured on the *required* open space or the *actual* open space? | Conservative: grass pavers do **not** count, and the 50 % is measured on the required open space. Concepts must find planting outside the fire lane, and the checklist shows this. |

---

## 9. Worked examples (hand calculations, to become test fixtures)

Plot: a 40 m × 50 m rectangle (2,000 m²), fronting the road on its 40 m side. Floor-to-floor height 3.2 m (A). Ground = road level (A).

**A. Condo on Charoen Nakhon Road (ROW 30 m)**

| Step | Rule | Result |
|---|---|---|
| 1 | FAR 6 (Z1) | Floor area ≤ 12,000 m². That is ≥ 10,000 m², so the building is **extra-large** and the high-rise rules apply. |
| 2 | Road access (B8) | ROW 30 m ≥ 10 m and frontage 40 m ≥ 12 m: pass. |
| 3 | Setbacks: 6 m from every boundary (B7); the road building line is 2 m (B1, road > 20 m), so 6 m governs | Buildable footprint 28 × 38 = **1,064 m²** |
| 4 | Open space (Z2, B10): max(5 % × 12,000 = 600 m²; 30 % × 2,000 = 600 m²) | Need ≥ 600 m². The 6 m ring gives 936 m²: pass. Coverage is capped by the setbacks, not by open space. |
| 5 | Height plane (B3): H ≤ 2 × (30 + d), where d is the distance from the frontage | Front face (d = 6): H ≤ **72 m**. Rear face (d = 44): H ≤ **148 m**. The envelope slopes at 2:1 above 72 m. |
| 6 | Result | FAR binds: about 11–12 floors on the full footprint (≈ 36–38 m), well inside the plane. Parking: ≥ 100 spaces (12,000 / 120, B12). At about 30 m² a space that is ~3,000 m², and it counts toward FAR (B13). |

**B. The same condo on a 6 m soi**

| Step | Rule | Result |
|---|---|---|
| 1 | ROW 6 m < 10 m (B8) | **No high-rise, no extra-large**: height < 23 m and floor area < 10,000 m², even though FAR alone would allow 12,000 m² |
| 2 | Setbacks: road building line 6 m from the centreline (B1), which is 3 m from the plot edge; walls with openings 3 m from the side and rear boundaries (B4, 9–23 m tall); 2 m all round (B5); the 3 m rule governs | Footprint 34 × 44 = 1,496 m² |
| 3 | Open space: 30 % of land (B10) = 600 m² | Coverage ≤ **1,400 m²**: open space now binds, not the setbacks |
| 4 | Height plane: H ≤ 2 × (6 + d) | 18 m at d = 3; 23 m at d = 5.5. **Floor 6 steps back 0.6 m and floor 7 steps back 2.2 m.** |
| 5 | Result | **7 floors, < 23 m, about 9,700–9,800 m²** (about 80 % of the FAR maximum): the Bangkok "8-storey condo". It is 9,705 m² if the footprint runs right up to the front building line, and 9,800 m² if it sits at the rear, clear of the plane (PLAN A3). |

**C. Office on the same two plots** (Z4)

| Case | Result |
|---|---|
| Charoen Nakhon (30 m road) | Office ≤ **10,000 m²**. Above that is banned in ย.8, so the office gets less than the condo's 12,000 m². |
| 6 m soi, more than 500 m from any station | Office ≤ **1,000 m²** |
| 6 m soi, within 500 m of Charoen Nakhon station's platform | Zoning allows up to 10,000 m², but B8 still forces < 10,000 m² and < 23 m, so about 9,700 m², as in B |

A non-rectangular plot (an L-shape or a skewed quadrilateral) is hand-calculated in PLAN.md's test gates.

---

## 10. Sources

All accessed 4 Dec 2026. The SHA-256 prefix is of the file we downloaded. Most legal PDFs come from the ASA law library, a mirror of Royal Gazette texts, because `ratchakitcha.soc.go.th` and `bangkok.go.th` returned 403 to us.

| ID | Document (Thai title, English gloss) | Where | SHA-256 (prefix) |
|---|---|---|---|
| S1 | กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556 (Bangkok Comprehensive Plan 2013). Royal Gazette Vol. 130, Part 41 Kor, 16 May 2013, 287 pp. | http://download.asa.or.th/03media/04law/cpa/mr56-bma-full.pdf | 90210c6508848f4d |
| S2 | ข้อบัญญัติกรุงเทพมหานคร เรื่อง ให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2569 (2026 amendment). Royal Gazette Vol. 143, Special Part 66 Ngor, 13 Mar 2026. | https://download.asa.or.th/03media/04law/cpa/bb69-bma.pdf | 843e7c901bd61fb9 |
| S3 | พระราชบัญญัติการผังเมือง พ.ศ. 2562 (Town Planning Act 2019). Royal Gazette Vol. 136, Part 71 Kor, 29 May 2019; ss. 33, 111. | http://download.asa.or.th/03media/04law/cpa/cpa62.pdf | 10d509630f7a9d53 |
| S4 | พระราชบัญญัติการผังเมือง (ฉบับที่ 4) พ.ศ. 2558 (Town Planning Act No. 4, 2015). Royal Gazette Vol. 132, Part 86 Kor, 8 Sep 2015; ss. 10, 14. | https://reic.or.th/Upload/58_33965_1540186042_47552.PDF | 6ad7dc83a8704244 |
| S5 | กฎกระทรวง ฉบับที่ 55 (พ.ศ. 2543) (Ministerial Regulation 55), consolidated to Reg 68 (2020) | http://download.asa.or.th/03media/04law/cba/mr/mr43-55-upd68(bm).pdf | 0ad89f2d5527339b |
| S6 | กฎกระทรวง ฉบับที่ 33 (พ.ศ. 2535) (high-rise and extra-large buildings), consolidated with Regs 42, 50, 64 | http://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf | 2eba308ef7a92b74 |
| S7 | ข้อบัญญัติกรุงเทพมหานคร เรื่อง ควบคุมอาคาร พ.ศ. 2544 (Bangkok Building Control Ordinance 2001) | http://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf | 00c093149488d5c3 |
| S8 | พระราชบัญญัติควบคุมอาคาร พ.ศ. 2522 (Building Control Act 1979), consolidated; ss. 9, 10 | http://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf | 38282dd04585926c |
| S9 | กฎกระทรวง ฉบับที่ 7 (พ.ศ. 2517) (parking), consolidated with Regs 41, 64 | http://download.asa.or.th/03media/04law/cba/mr/mr17-07-upd64.pdf | c5e75bb9a58f7533 |
| S10 | ตารางสรุปข้อกำหนดการใช้ประโยชน์ที่ดินตามผังเมืองรวมกรุงเทพมหานคร 2556 (ASA/ISA summary table). Secondary source, cross-check only. | http://download.asa.or.th/03media/04law/cpa/BMA_LandUse_2556.pdf | 114f50634fe9b10f |
| S11a | BMA City Planning GIS: 2013 land-use plan (layer 1), special ordinances (layer 2), planned roads (layers 4/5), open space (layer 8) | https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer | live service |
| S11c | BMA GIS: draft 4th revision, 90-day version (not in force) | https://cpudgiapp.bangkok.go.th/arcgis/rest/services/Plan4BKK | live service |
| S11d | BMA GIS: roads with ROW width | https://cpudgiapp.bangkok.go.th/arcgis/rest/services/ROAD/ROAD_BMA/FeatureServer | live service |
| S12 | PLAN4BANGKOK (BMA's consultant site for the 4th revision): 90-day posting, 10 Aug–9 Nov 2026 | https://plan4bangkok.com/process/ | page |
| S13 | Bangkok Post, "Bangkok rolls out first city plan since 2013", 16 May 2026 | https://www.bangkokpost.com/thailand/general/3255824/bangkok-rolls-out-first-city-plan-since-2013 | page |
| S14 | Wikipedia, "Bangkok Comprehensive Plan" (status only; conflicts with S12) | https://en.wikipedia.org/wiki/Bangkok_Comprehensive_Plan | page |
| S15 | OpenStreetMap via the Overpass API: building counts and tags, transit stations | https://overpass-api.de/api/interpreter | query on 4 Dec 2026 |
| S16 | กฎกระทรวง ฉบับที่ 41 (พ.ศ. 2537) (parking space sizes, clear height, car lifts). Royal Gazette Vol. 111, Part 37 Kor, 31 Aug 1994. The PDF has no text layer, so it was read as page images. | http://download.asa.or.th/03media/04law/cba/mr37-41.pdf | 97b6ab57888457f4 |
| S17 | กฎกระทรวงกำหนดบริเวณห้ามก่อสร้างหรือดัดแปลงอาคารบางชนิดหรือบางประเภท ในพื้นที่บางส่วนในท้องที่แขวงหิรัญรูจี แขวงบางยี่เรือ เขตธนบุรี และแขวงสมเด็จเจ้าพระยา แขวงคลองต้นไทร เขตคลองสาน พ.ศ. 2563 (King Taksin Monument height control). Royal Gazette Vol. 137, Part 41 Kor, 9 Jun 2020. | http://download.asa.or.th/03media/04law/cba/mr/mr63-66i.pdf | b5662b74f0feca15 |
| S18 | ASA, "ประเภทและขนาดของโครงการ ... ที่ต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม (บางส่วน)" (EIA thresholds summary; PDF dated 16 Jan 2024). Secondary. | https://download.asa.or.th/03media/04law/eqa/eia-sum.pdf | 61e85894bcab7545 |
| S19 | ONEP (สผ.), consultation paper on a draft amendment to the MONRE EIA notification of 20 Dec 2023. It quotes the current item 27 (high-rise and extra-large buildings by location or use). | https://www.onep.go.th/wp-content/uploads/2025/01/09075725680124.pdf | b43c25b992409025 |
| S20 | Landthaimart, "ซื้อที่ดินสร้างบ้านติดแม่น้ำ…": a real-estate article quoting the BKK riverside ordinance's 3 / 15 / 45 m bands. Secondary. | https://landthaimart.com/articles/buy-land/ | page |
| S21 | BMA GIS layer 2: full attributes of the riverside ordinance, including the title with its Khlong San subdistricts and the gazette reference; polygon scanned by us | https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/2 | live service |

---

## 11. Follow-up checks (requested 4 Dec, 06:40 IST)

| # | Question | Finding | Decision |
|---|---|---|---|
| 1 | Does commercial (office) open space have a floor above OSR's 5 % of floor area? | **Yes.** BKK ord. ข้อ 52(2): **10 % of land**; Reg 55 ข้อ 33(2): 10 % of the largest floor; Reg 33 ข้อ 6(2): 10 % of land for high-rise and extra-large buildings. Offices are `อาคารพาณิชย์`, which covers business services. | D-004: office open space = max(5 % × floor area, 10 % × plot, 10 % × largest floor) |
| 2 | Centreline or edge for each road-setback tier? | Table 3.2b. Roads < 6 m and taller buildings on roads < 10 m: **centreline**. Roads 10–20 m and > 20 m: **ROW edge**. Reg 33's 6 m: road edge. ล.2: ROW line. Planned widenings move the edge. | D-005 |
| 3 | Riverside ordinance 1999: text and scope | Scope: **it covers the ย.8-18 riverfront**, a strip about 45 m wide (GIS scan plus a title naming the Khlong San subdistricts). Text: not obtainable here (gazette 403, no archive copy). Two secondary sources give 3 / 15 / 45 m bands with 8 m and 16 m caps. Also found: the **2020 Taksin Monument height rule** (17 m / 27 m), read in full. | D-007 (riverside), D-008 (Taksin and other areas) |
| 4 | FAR bonuses | ข้อ 55 (rainwater) is a pure quantity: 1 m³ per 50 m² gives +5 %, proportional up to +20 %. ข้อ 53 and 54 do not apply to condos or offices (public buildings only). ข้อ 52 and 56 depend on prices and certification. | D-009: none in the main numbers; ข้อ 55 as an opt-in what-if; the rest as a note |
| 5 | EIA flags | Condo ≥ 80 units or ≥ 4,000 m² (ASA summary of item 31). Office high-rise or extra-large (item 27.3, ONEP paper). | D-010: information flags only |
| 6 | Parking in designs, and in FAR? | Rates in Reg 7; space sizes and clear height in Reg 41. Counting toward FAR is **still inferred** (B13). | D-011 |
| 7 | Height plane with more than one road | Reg 55 ข้อ 44: nearest road. ข้อ 45: facing roads ≤ 60 m apart → wider road, if the building's width along it ≤ 60 m. ข้อ 46: corner → wider road, if the building's length along the narrower road ≤ 60 m. BKK ข้อ 49 ¶2: a road ≥ 80 m wide within 100 m. | D-006 |

## 12. Corrections log (what the first pass got wrong, and how it was caught)

| # | First claim | What was wrong | How it was caught |
|---|---|---|---|
| 1 | "The riverside ordinance does not cover ย.8-18 south of lat 13.7285" | My point queries (ICONSIAM, mid-riverside) sat 100–170 m inland. The strip is only about 45 m wide, and vertex sampling missed long straight edges. | Re-checked for follow-up item 3: read the ordinance's full title (Khlong San subdistricts are listed), then scanned the polygon latitude by latitude. |
| 2 | "No ล.2 road crosses ย.8-18" | GIS line ล.2-32 is labelled "ถนนวิทยุ" (Wireless Road), but its geometry is Krung Thonburi Road, and the plan lists ล.2-32 as Krung Thonburi Road. | Checked where the line actually runs, then searched the plan text for "ล.2-32". |
| 3 | Office open space listed as 5 % of floor area only (in the chat summary; the file already had "10 % of the same base") | The 10 % of land floor binds for small offices | Raised by the user. Now explicit in B10 and D-004. |
