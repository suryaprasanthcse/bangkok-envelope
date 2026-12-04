# PROGRESS.md

## Writer lock

```
LOCK: free
```

Only one agent writes to the repo at a time.
- **To take the lock:** before your first edit, change the line above to `LOCK: <agent> · <part> · since <YYYY-MM-DD HH:MM IST>` and save. If it is already taken by someone else, **stop and report**; do not write.
- **To release it:** set it back to `LOCK: free` after your gate commit, or when you stop.

## Status

| Part | Time box (IST) | Status | Gate | Commit | Notes |
|---|---|---|---|---|---|
| Planning | Fri 05:56–07:30 | done | n/a | not committed | RESEARCH, DECISIONS, BLUEPRINT, PLAN, PROGRESS, CLAUDE, AGENTS |
| P0 Scaffold and spikes | Fri 07:30–09:00 | not started | G0 | | |
| P1 Sources and extraction | Fri 09:00–10:00 | not started | G1 | | |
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

- 2026-12-04 07:30 IST · Planning · Claude (planning session) · Research and plan written. Zone ย.8 (Khlong San, ย.8-18); condo + office; 2013 plan as amended in Mar 2026 confirmed in force. Follow-up checks done: office open space 10 % of plot; setback lines (centreline vs edge); riverside ordinance scope corrected (it covers the ย.8-18 river frontage), with provisional caps; Taksin Monument height rule found and verified; FAR bonus (ข้อ 55 opt-in only); EIA information flags; parking in designs; multi-road height plane. · n/a · not committed (awaiting the user) · next: P0.

## Open issues

- BMA GIS licence unstated (D-015 fallback ready).
- Riverside ordinance text unread (D-007). Apply the provisional caps; replace them if the gazette text becomes readable.
- Parking counts toward FAR: still **inferred** (B13).
- OpenFreeMap terms to be checked in P6 (D-025).
