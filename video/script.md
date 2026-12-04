# Bangkok ย.8 development envelope

The caption column is the exact on-screen and SRT copy. Times are seconds from the start. The diagrams are schematic. The live capture shows the app’s own figures, controls and checklist for the demo plot as the inputs change.

| Scene | Start | End | Visual | Caption | Source notes |
| --- | ---: | ---: | --- | --- | --- |
| Problem | 0 | 7 | question | Before hiring an architect, what can fit on this Bangkok plot? | BLUEPRINT.md §0 and DECISIONS.md D-002, project purpose and audience. |
| Problem | 7 | 14 | dimensions | How much floor area, how tall, and what shape? | BLUEPRINT.md §0–1, envelope and limits. |
| Problem | 14 | 21 | documents | The answers are spread across Thai planning and building rules. | DECISIONS.md D-001, D-003 and D-028, plan, national and city rules, and Thai extracts. |
| Terms | 21 | 26 | far | FAR · total floor area ÷ plot area | rules/bkk-2013-am2026-y8.yaml Z1. The diagram shows stacked floor plates over the plot. |
| Terms | 26 | 31 | open | Open space · plot area free of building cover | DECISIONS.md D-004 and rules/bkk-2013-am2026-y8.yaml Z2, B10. |
| Terms | 31 | 36 | setback | Setback · the required gap from a reference line | DECISIONS.md D-005, D-032 and rules/bkk-2013-am2026-y8.yaml B1, B4. |
| Terms | 36 | 41 | plane | Height plane · twice the distance to the far road edge | rules/bkk-2013-am2026-y8.yaml B3 (I for the pack entry) and DECISIONS.md D-006. “Twice” is the clause's height multiplier. Diagram shows the single-road case. |
| Terms | 41 | 46 | high | High-rise trigger · 23 m or higher to the roof deck | rules/bkk-2013-am2026-y8.yaml B6 (V) and DECISIONS.md D-020. |
| Terms | 46 | 51 | envelope | Envelope · the space a building can occupy under modelled rules | BLUEPRINT.md §5 and DECISIONS.md D-020. |
| Site | 51 | 58 | plan | Bangkok Comprehensive Plan · 2013, amended in 2026 | DECISIONS.md D-001 (V) and D-024, the plan version in the rules pack. |
| Site | 58 | 65 | site | Khlong San · ย.8-18 demo site · base FAR 6 | DECISIONS.md D-002, D-017 and rules/bkk-2013-am2026-y8.yaml Z1 (V). |
| Site | 65 | 72 | types | Condo size follows the limits. Offices add road-width tiers. | DECISIONS.md D-002 explains the contrast within the same zone. rules/bkk-2013-am2026-y8.yaml Z3, Z4, Z7 and Z8 cover zoning and the operating-station exception. |
| Rules | 72 | 79 | yaml | One YAML pack holds 36 rules and assumptions. | rules/bkk-2013-am2026-y8.yaml, count of top-level rule IDs Z1–Z12, B1–B17, SA1–SA4, EIA1–EIA2 and P1. PROGRESS.md P2 log corroborates 36. DECISIONS.md D-024 describes versioning. |
| Rules | 79 | 86 | quote | The quote check matches supplied Thai excerpts against extracted sources. | PLAN.md G2 and DECISIONS.md D-028, D-033. The artwork uses the short Z1 extract “ไม่เกิน 6 : 1”. SA2–SA4 have citations without quoteTh, since the ordinance texts were unread (D-007, D-008). |
| Rules | 86 | 93 | status | V · verified. I · inferred. A · assumed. Helpers read compiled values. | DECISIONS.md status legend and D-024; src/rules/helpers.ts, compiled rules accessed by ID instead of hard-coded legal numbers. |
| Envelope | 93 | 96 | e0 | E0 · Start with the plot prism. | BLUEPRINT.md §5, E0 (initial shape); DECISIONS.md D-020. |
| Envelope | 96 | 99 | e1 | E1 · Remove applicable no-build strips. | BLUEPRINT.md §5, E1; rules/bkk-2013-am2026-y8.yaml Z9, Z10, B2 and DECISIONS.md D-007. |
| Envelope | 99 | 102 | e2 | E2 · Move back from the road. | BLUEPRINT.md §5, E2; rules/bkk-2013-am2026-y8.yaml B1, B5, B7 and DECISIONS.md D-005. |
| Envelope | 102 | 105 | e3 | E3 · Inset the sides and rear. | BLUEPRINT.md §5, E3; rules/bkk-2013-am2026-y8.yaml B4, B5, B7 and DECISIONS.md D-032. |
| Envelope | 105 | 108 | e4 | E4 · Apply the regime’s height cap where relevant. | BLUEPRINT.md §5, E4; rules/bkk-2013-am2026-y8.yaml B6, B8 and DECISIONS.md D-020. The example depicts a height-capped regime. |
| Envelope | 108 | 111 | e5 | E5 · Slice under the road height plane. | BLUEPRINT.md §5, E5; rules/bkk-2013-am2026-y8.yaml B3 (I) and DECISIONS.md D-006. |
| Envelope | 111 | 114 | e6 | E6 · Apply applicable special-area caps. | BLUEPRINT.md §5, E6 and DECISIONS.md D-007, D-008; the diagram illustrates a cap region and gives it no legal dimensions. |
| Envelope | 114 | 117 | e7 | E7 · Overlay floor-area and coverage limits. | BLUEPRINT.md §5, E7 (no solid cut); rules/bkk-2013-am2026-y8.yaml Z1, Z2, Z4, B8, B9, B10. |
| Envelope | 117 | 120 | e8 | E8 · Read the final envelope and floor slices. | BLUEPRINT.md §5, E8; DECISIONS.md D-020. |
| Live demo | 120 | 124 | demo-plot | Drag a plot corner. The envelope updates live. | README.md; BLUEPRINT.md §1; DECISIONS.md D-017, D-037. |
| Live demo | 124 | 128 | demo-road | Try a narrower road. The high-rise option drops out. | PLAN.md G6 and rules/bkk-2013-am2026-y8.yaml B8 (V). The action changes the road right-of-way from 30 m (D-017 demo input) to 6 m (PLAN.md G6 scenario), then restores it for the office view. |
| Live demo | 128 | 132 | demo-office | Switch from condo to office. The office tier can bind. | DECISIONS.md D-002, D-012, D-039; rules/bkk-2013-am2026-y8.yaml Z4, Z7, Z8. |
| Live demo | 132 | 136 | demo-step | Step through the cuts on the actual site. | README.md; BLUEPRINT.md §5 E0–E8; DECISIONS.md D-020, D-037. |
| Live demo | 136 | 140 | demo-far | FAR 6 × plot area = base floor-area limit. | rules/bkk-2013-am2026-y8.yaml Z1 (V); DECISIONS.md D-042; PROGRESS.md FAR-label follow-up. This line is the FAR calculation, which can differ from the binding limit. |
| Live demo | 140 | 144 | demo-first | Open a concept and show its massing. | README.md; BLUEPRINT.md §7; DECISIONS.md D-036, D-039. |
| Live demo | 144 | 148 | demo-second | Switch to a second concept and compare the floor areas. | BLUEPRINT.md §7; PLAN.md G5; DECISIONS.md D-036, D-039. “Second” is a view action supported by the two-design minimum on the demo. |
| Live demo | 148 | 152 | demo-checks | Read pass/fail results, citations and status on each check. | BLUEPRINT.md §7; DECISIONS.md D-039, D-043. The checks shown are the actual results, with any informational or unchecked items distinguished by the app. |
| Build | 152 | 159 | research | Research and planning came before implementation. | PROGRESS.md Planning entry and PLAN.md schedule; DECISIONS.md D-026. |
| Build | 159 | 166 | agents | Claude built P0–P3. Codex built P4–P8. | PROGRESS.md original P0 through P8 log entries. Separate owner-review and FAR-label follow-ups were logged under Claude. DECISIONS.md D-026. |
| Build | 166 | 173 | gates | Gates used hand-calculated rectangle and L-shape fixtures. One writer worked at a time. | PLAN.md two-shape rule and Appendix A; DECISIONS.md D-026 and PROGRESS.md writer lock. |
| Corrections | 173 | 176.5 | open | Office open space includes a 10% plot-area minimum. | DECISIONS.md D-004; rules/bkk-2013-am2026-y8.yaml B10 (A for the combined treatment) and PLAN.md A1.3; PROGRESS.md Planning follow-up. |
| Corrections | 176.5 | 180 | setback | Setbacks distinguish the road centreline from its edge. | DECISIONS.md D-005; rules/bkk-2013-am2026-y8.yaml B1; PROGRESS.md Planning follow-up. |
| Corrections | 180 | 183.5 | special | The riverside strip applies there. Its caps remain provisional (I). | DECISIONS.md D-007; rules/bkk-2013-am2026-y8.yaml SA2 (I); PROGRESS.md Planning follow-up. “There” refers to the highlighted ย.8-18 river frontage, as labelled in the diagram. |
| Corrections | 183.5 | 187 | access | Checker review caught omitted access conditions in clause 52(6). | DECISIONS.md D-035 (V for the text); rules/bkk-2013-am2026-y8.yaml B16 (V); PROGRESS.md P5 stopped then resumed. |
| Corrections | 187 | 190.5 | status | Checklist labels now use the weakest rule status. | DECISIONS.md D-043 and PROGRESS.md P8 owner-review follow-up. |
| Corrections | 190.5 | 194 | precision | One area format keeps the FAR arithmetic readable. | DECISIONS.md D-042 and PROGRESS.md P8 owner-review follow-up. |
| Corrections | 194 | 197.5 | width | Implausible road widths stop the calculation. | DECISIONS.md D-041 (A, input validation) and PROGRESS.md P8 owner-review follow-up. |
| Corrections | 197.5 | 201 | corner | A corner-plot regression test catches setbacks edge by edge. | DECISIONS.md D-043, PROGRESS.md P8 owner-review follow-up and PLAN.md A7. |
| Limits | 201 | 206.25 | parking | Parking counts toward FAR by inference (I). | DECISIONS.md D-011; rules/bkk-2013-am2026-y8.yaml B13 (I); PROGRESS.md Open issues. |
| Limits | 206.25 | 211.5 | special | Next: read the gazette text and replace provisional riverside caps. | DECISIONS.md D-007; rules/bkk-2013-am2026-y8.yaml SA2 (I); PROGRESS.md Open issues. |
| Limits | 211.5 | 216.75 | documents | Unread special ordinances produce overlap warnings. | DECISIONS.md D-008, D-023 and D-039; rules/bkk-2013-am2026-y8.yaml SA3, SA4 and PROGRESS.md Open issues. |
| Limits | 216.75 | 222 | limits | Feasibility only. Structure, internal fire systems and lifts remain outside scope. | README.md and DECISIONS.md D-023. |
| End | 222 | 232 | end | Live tool · https://bangkok-envelope.netlify.app<br>Source · https://github.com/suryaprasanthcse/bangkok-envelope | README.md and PROGRESS.md FAR-label follow-up for the live URL. Repository URL supplied in the task and checked against the configured Git remote. |

The scene explaining corrections distinguishes planning cross-checks, the checker review, and owner feedback. The repo does not attribute every correction to an independent test or to a particular AI.

## Narration

The voiceover explains the visual cues and adds context for the live interactions. Times are seconds from the start. The separate narration subtitles use this wording.

| Start | End | Spoken text | Source notes |
| ---: | ---: | --- | --- |
| 0.55 | 12 | Say you’re looking at a plot in Bangkok. Before commissioning a design, you want to know what could fit and what limits it. | BLUEPRINT.md §0; DECISIONS.md D-002. |
| 12 | 21 | That takes more than looking up the zoning. Thai planning and building rules measure different things. | DECISIONS.md D-001 and D-003; BLUEPRINT.md §5. |
| 21 | 26 | Floor area ratio compares all the stacked floor areas with the land area. | rules/bkk-2013-am2026-y8.yaml Z1. |
| 26 | 31 | Measure open space from above. Even an overhang counts as cover. | DECISIONS.md D-004; rules/bkk-2013-am2026-y8.yaml Z2, B10. |
| 31 | 36 | A setback moves the building line inward, leaving a gap at the boundary. | DECISIONS.md D-005, D-032; rules/bkk-2013-am2026-y8.yaml B1, B4. |
| 36 | 41 | The road plane rises as you move away from the opposite road edge. | DECISIONS.md D-006; rules/bkk-2013-am2026-y8.yaml B3 (I for the pack entry). |
| 41 | 46 | At twenty-three metres to the roof deck, high-rise rules kick in. | rules/bkk-2013-am2026-y8.yaml B6 (V); DECISIONS.md D-020. |
| 46 | 51 | Together, those limits give you a three-dimensional space to design within. | BLUEPRINT.md §5; DECISIONS.md D-020. |
| 51 | 61.5 | The demo applies Bangkok’s twenty-thirteen plan, as amended in twenty twenty-six, to a plot on Charoen Nakhon Road in Khlong San. | DECISIONS.md D-001, D-017, D-024; README.md. |
| 61.5 | 72 | The base ratio is six here. A condo and an office on the same plot can have different limits because offices also face zoning tiers. | DECISIONS.md D-002, D-012; rules/bkk-2013-am2026-y8.yaml Z1, Z3, Z4, Z7, Z8. |
| 72 | 79 | The rule pack holds thirty-six entries. The calculator loads the compiled values from that file. | PROGRESS.md P2 log; DECISIONS.md D-024; src/rules/helpers.ts; rules/bkk-2013-am2026-y8.yaml Z1–Z12, B1–B17, SA1–SA4, EIA1–EIA2 and P1. |
| 79 | 86 | Where there’s a Thai quote, a test checks it against the extracted source text. | PLAN.md G2; DECISIONS.md D-028, D-033. |
| 86 | 93 | The status tells you whether the entry is verified, inferred from a source, or assumed by the tool. | DECISIONS.md status legend; DECISIONS.md D-024. |
| 93 | 99 | Start with the whole plot as a solid. Cut out any land where building is excluded. | BLUEPRINT.md §5 E0, E1; DECISIONS.md D-020. |
| 99 | 105 | Then move in the road face and the side and rear faces. Their distances can differ. | BLUEPRINT.md §5 E2, E3; DECISIONS.md D-005, D-032. |
| 105 | 111 | A regime can cap the roof. The road height plane trims the solid wherever it sits lower. | BLUEPRINT.md §5 E4, E5; DECISIONS.md D-006, D-020. |
| 111 | 120 | Special areas can lower part of the roof. Area limits sit over the shape, and the final floor slices feed the designs. | BLUEPRINT.md §5 E6–E8; DECISIONS.md D-007, D-008, D-020. |
| 120 | 128 | Watch the envelope change as the corner moves. Narrow the road and the high-rise option drops out on this plot. | PLAN.md G6; DECISIONS.md D-017, D-037; rules/bkk-2013-am2026-y8.yaml B8. |
| 128 | 136 | Switch to office and the office tier governs. The slider lets you see which constraints change the shape. | DECISIONS.md D-039; BLUEPRINT.md §5; rules/bkk-2013-am2026-y8.yaml Z4, Z7, Z8. |
| 136 | 144 | This multiplication shows the base zoning allowance. The office tier sets a lower cap for these designs. | DECISIONS.md D-012, D-042; PROGRESS.md FAR-label follow-up; rules/bkk-2013-am2026-y8.yaml Z1, Z4. |
| 144 | 152 | Compare a tower on a podium with one that parks underground. The independent checklist shows the measured result and the rules behind it. | BLUEPRINT.md §7; DECISIONS.md D-036, D-039, D-043. “One” refers to the other concept. |
| 152 | 162 | The team researched the rules before building. Claude handled the scaffold, sources, rule pack and site data. Codex took the geometry onward. | PROGRESS.md Planning and P0–P8 entries; DECISIONS.md D-026. |
| 162 | 173 | The parts had test gates. Hand-calculated results for a rectangle and an L-shaped plot gave the tests a comparison. A writer lock kept edits serial. | PLAN.md two-shape rule and Appendix A; PROGRESS.md writer lock; DECISIONS.md D-026. |
| 173 | 180 | Office open space has a plot-area minimum. Road setbacks can start at the centreline or the edge. | DECISIONS.md D-004, D-005; PROGRESS.md Planning follow-up. |
| 180 | 187 | Riverside caps here are provisional. Checker review caught missing access conditions in the ordinance. | DECISIONS.md D-007, D-035; PROGRESS.md Planning and P5 entries; rules/bkk-2013-am2026-y8.yaml SA2 (I), B16. |
| 187 | 194 | A checklist label now follows the weakest rule involved. Consistent area precision makes the displayed multiplication add up. | DECISIONS.md D-042, D-043; PROGRESS.md P8 owner review. |
| 194 | 201 | Implausible road widths stop the calculation. A corner-plot test exposed the need to check each road edge separately. | DECISIONS.md D-041, D-043; PROGRESS.md P8 owner review. |
| 201 | 211.5 | Parking counts towards floor area in this model by inference. The riverside caps need a fresh check against the original gazette text. | DECISIONS.md D-007, D-011; PROGRESS.md Open issues; rules/bkk-2013-am2026-y8.yaml SA2 (I), B13 (I). |
| 211.5 | 222 | Unread ordinances get warnings where they overlap the plot. Detailed structure, internal fire systems and lifts still need separate work. | DECISIONS.md D-008, D-023, D-039; PROGRESS.md Open issues. |
| 222 | 232 | Try the live tool to explore a plot. The repository link takes you to the rules, decisions, and tests behind it. | README.md; DECISIONS.md D-024; PLAN.md gates. Repository URL supplied in the task. |
