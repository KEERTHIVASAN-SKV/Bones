# Demo script (DRAFT, target 2:45, hard limit 2:50)

For the human to rehearse and then record (demo-apps task DA-13d). It is built from the demo steps D1 to D6 and D6w in `.kiro/specs/demo-apps/requirements.md`. The button names and messages below were checked on the live site on 2026-12-01 by a scripted headless run in Edge, which also ran the Checklist steps in this order. Every number on screen comes from the apps or from `npm run bench:gc`. Do not read out a number you did not see.

## Before you press record

- Use the live site: `https://keerthivasan-skv.github.io/Bones/`. Use **separate windows side by side, not tabs.** Browsers slow down timers in background tabs, so a hidden tab can take up to a minute to catch up (app READMEs, "Known limitations").
- Reload every window first, so no old replicas are left over.
- Open the **control page** first, then **window A** and **window B** side by side, and **window C** where you can reach it.
- **Stall C BEFORE you press Stress.** If every window is live, the frontier catches up within a few seconds and the zero never shows.
- **Make C's offline edit while C is stalled, before the Exorcise.** That edit is the one A refuses after C resumes. A tab that already knows it was exorcised refuses its own new edits, so an edit made after Resume never reaches A.
- Have the README's benchmark table ready in a fourth window or as an overlay.

## The script

| Time | On screen | Say (about) |
|------|-----------|-------------|
| 0:00 to 0:15 | The landing page | "When you delete something in a collaborative app, it has to stay as a tombstone until every replica has seen the delete. One stalled device can block that cleanup for good. Bones shows that, and shows the fix." |
| 0:15 to 0:30 | Open the Checklist's **Control page (the coordinator)**, then the Cursed Checklist in A, B and C | "This control page runs the coordinator, so it stays open the whole time. The three windows are three replicas. They sync inside this one browser; there is no server." (Say this within the first 20 seconds.) |
| 0:30 to 0:38 | A: type an item, **Add**. It appears in B and C | "Edits sync between the windows." |
| 0:38 to 1:00 | C: **Stall this tab**, then add an item on C (C's panel says 1 local edit not sent yet). A: **Stress (200 items, then bury all)**. Point at A's panel: `tombstones (structure kept)` 200, `estimated payload bytes reclaimed` 0, `stable frontier` not moving | "C is stalled, as if it went offline, and it keeps writing. A adds 200 items and buries them; each burial leaves a tombstone. Nothing is reclaimed, because the frontier waits for the slowest replica." |
| 1:00 to 1:18 | Control page: **Exorcise** on C's row. Back to A: the epoch goes up, `estimated payload bytes reclaimed` jumps and flashes, `payloads reclaimed` reads 200 of 200, and the tombstones stay at 200 | "The operator exorcises C. The frontier moves and the payloads are reclaimed. The tombstones stay: this is Stage 1 GC, which frees payloads, not structure." |
| 1:18 to 1:30 | C: **Resume**. C shows "This tab was exorcised" and "1 offline edit was not accepted by the other tabs and will be discarded if you rejoin." A's panel shows "Refused 1 operation from ..." | "C comes back. The edit it wrote offline is past its cutoff, so A refuses it, and both sides say so." |
| 1:30 to 1:40 | C: **Rejoin**. The footer ID goes from `.0` to `.1`, and C shows the same list as A and B | "C rejoins from a snapshot under a new ID, with the same list as the others. Its offline edit was discarded." |
| 1:40 to 2:18 | The Graveyard Whiteboard's control page and two windows. Draw a stroke in one; it appears in the other when the pen lifts. **Undo (bury my last stroke)**, then **Scribble (100 strokes)** and **Bury all**. Point at the panel's tombstones and estimated bytes | "The second app is a whiteboard on the same kernel. A stroke appears in the other window when the pen lifts, and Undo buries it. Same kernel, different payload: about 100 characters per checklist item, about 1,900 per stroke, so the freed bytes are much larger. The panel, the control page and the Stall, Exorcise and Rejoin buttons work the same way here; this clip shows drawing, Undo, Scribble and Bury all." |
| 2:18 to 2:33 | The README benchmark table, then `.kiro/` in the editor: `specs/`, `steering/`, `hooks/` | "The benchmark: with one replica stalled, 125,541 estimated bytes stay held. After the eviction, 46,398, so 63 percent is freed, in this one seeded scenario. The specs, steering files and hooks are all in the .kiro folder: two specs, three steering files, five hooks. The Whiteboard's spec was written before its code. The property tests are seeded." |
| 2:33 to 2:45 | The README's "Known limitations" | "It's an educational kernel: one browser, no persistence, and not production-ready. The code is in the repo." |

## Numbers you may say, and where they come from

- **200** tombstones and **"200 of 200"** payloads reclaimed: the Stress button adds and buries exactly 200 items (`apps/cursed-checklist/src/stress.ts`, `STRESS_COUNT`). Anything buried before Stress adds to the count, so read the panel; don't assume.
- "Estimated payload bytes reclaimed" after the Exorcise: read it from the panel. `apps/cursed-checklist/src/stress.test.ts` checks that 200 stressed items give more than 20,000. The exact value on screen is the one to say.
- **About 100 characters per checklist item**: each Stress item's text is exactly 100 characters (`STRESS_LENGTH` in `apps/cursed-checklist/src/stress.ts`). **About 1,900 per stroke**: a Scribble stroke, the size used for the README's second benchmark scenario ("Second scenario: stroke-sized payloads"). A stroke you draw by hand can be much smaller. Scribble strokes are random, so the Whiteboard's numbers differ in every take; read them off the screen.
- **125,541**, **46,398** and **63.0%**: `cd kernel && npm run bench:gc` (seed 20261128, 2,000 operations, 40% deletes, 100-character payloads, 3 replicas, one stalled after 200 operations). Say "in this scenario".
- **Five hooks, three steering files, two specs**: `.kiro/hooks/*.json`, `.kiro/steering/*.md`, `.kiro/specs/*/`.

## Things not to say

Nothing from the list in `.kiro/steering/submission.md`, rule 5. Also do not say that it works across devices, or that the tombstones go away. Say "estimated bytes", not "memory".

## If something goes wrong while recording

- The numbers stop moving after the control page was reloaded: reloading it resets the coordinator (STATUS.md, "Control page limits"; `coordinator/README.md`, "Where it runs"). Reload every window, control page first, and start again.
- A shows no "Refused" line: C's edit was made after **Resume**. After Resume, C says "This tab was exorcised, so it can no longer add or complete items." Start again and make the edit while C is stalled.
- Rejoin says "No tab answered within 5 seconds": A or B is stalled or closed. Resume one, then press **Rejoin** again.
- A window lags: it is probably a hidden tab. Make it a visible window.
