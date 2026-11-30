# Demo Apps Requirements

Spec for the two applications and the coordinator that show the Bones kernel working. It is derived from the demo script below, so every requirement traces to a step that must work on the **deployed** URL. The kernel's own requirements are in `.kiro/specs/crdt-kernel/`.

## The demo script (60 to 90 seconds)

| Step | What the viewer sees |
|------|----------------------|
| D1 | Two windows side by side, each with the Checklist. Items are added and buried; both windows stay in sync. A third tab opens late and catches up. |
| D2 | **Stress**: 200 items of about 100 characters are added, then all buried. The panel shows tombstones going up and payload bytes reclaimed still at 0, because the stable frontier waits for the slowest replica. |
| D3 | **Stall** on tab C. The panel shows the frontier stuck behind C. Reclaimed stays at 0 while edits continue. |
| D4 | On `/control`, **Exorcise** C. The epoch increases, the frontier moves, and payload bytes reclaimed jump. Tombstones (structure) stay, and the label says so. |
| D5 | Tab C resumes and tries to edit. Its edits beyond the cutoff are rejected, and the panel says so. |
| D6 | C presses **Rejoin**: a new replica ID, a snapshot restore, and the same list as the others. |
| D6w | The Whiteboard in two windows: strokes drawn in one appear in the other; **Scribble** buries about 100 large strokes, and stall then exorcise reclaims their points the same way (R8). |
| D7 | Closing line: the numbers from the benchmark table. |

## Glossary

- **Tombstone**: a deleted element. Its structural node stays after Stage 1 GC; only its payload is reclaimed.
- **Stable frontier**: the component-wise minimum, over active members, of the version vectors they acknowledged.
- **Stall**: a tab that sends and receives nothing (`pause()`), as if it were offline. It keeps its local edits.
- **Exorcise**: the operator evicts a member from the `/control` page.
- **Rejoin**: an evicted tab returns from a snapshot as a new incarnation (`tab-xxxx.1`).

## Requirements

### R1. Live sync between windows (D1)
1. WHEN an item is added or buried in one tab, THE other tabs of the same app and origin SHALL show the change.
2. WHEN a tab opens late or reloads, IT SHALL show the same items as the other tabs within one hello interval.
3. WHEN two tabs add at the same moment, ALL tabs SHALL show the same order.
4. THE app SHALL ignore any message that is not a well-formed message or a valid operation, and SHALL NOT throw.
5. Item text SHALL be rendered as text, never as HTML.

Status: **done** for the Checklist (`apps/cursed-checklist`, 124 tests, checked in three real Edge tabs).

### R2. Stress (D2)
1. A **Stress** button SHALL add 200 items of about 100 characters each and then bury them, using `crdt.insert`, `crdt.delete` and `sync.sendOp` exactly as a user's clicks do.
2. THE numbers shown afterwards SHALL come from the kernel's real GC path, not from a simulation.

### R3. Stall (D3)
1. A **Stall** button SHALL call `sync.pause()`: the tab stops sending and receiving, and keeps its local edits.
2. A paused tab SHALL show how many local edits have not been sent.
3. Staleness SHALL NOT be simulated with timers. Browsers throttle background tabs, so the demo is recorded in two separate windows.

### R4. Graveyard panel (D2, D3, D4)
1. THE panel SHALL show: tombstones **(structure kept)**, estimated payload bytes reclaimed (JSON length, not memory), stable frontier, epoch, members, evicted members.
2. THE panel SHALL NOT say "tombstones removed": Stage 1 GC reclaims payloads only, and the tombstone count never goes down.
3. WHEN a rejected edit is detected, THE panel SHALL say so (R6).

### R5. Control page and Exorcise (D4)
1. A `/control` page, in the same Vite build and origin as the app, SHALL list members with their last-heard time, the frontier and the epoch.
2. EACH member SHALL have an **Exorcise** button. Eviction is manual only; it SHALL NOT happen automatically.
3. THE coordinator SHALL treat a hello as the acknowledgement of a member's version vector (no separate ack message).
4. EVICTION SHALL follow the kernel's two-phase rule (`requirements.md` section 10 of the kernel spec): the cutoff is supplied by the coordinator from the survivors' version vectors.

### R6. Fencing is visible (D5)
1. WHEN a tab that was evicted keeps editing, SURVIVORS SHALL reject its operations beyond the cutoff.
2. THE evicted tab and the panel SHALL show a clear message that edits were rejected.

### R7. Rejoin (D6)
1. AN evicted tab SHALL show "evicted" and a **Rejoin** button.
2. REJOIN SHALL restore from a snapshot under a new replica ID, and feed every later operation through the normal `applyOp` path.
3. AFTER rejoin, THE tab SHALL show the same items as the others.

### R8. Whiteboard (second app)
1. `apps/graveyard-whiteboard` SHALL be a separate app folder (hackathon rule) with strokes stored as sequence elements whose payload is an array of points, so payloads are large.
2. IT SHALL support live drawing in two windows and undo by burying a stroke.
3. IT SHALL show the same panel and `/control` page, and use its own channel name (`bones-whiteboard`).
4. A stroke SHALL be ONE operation, created when the pointer is released (not one per point). Other windows SHALL see a stroke when it is finished, not while it is drawn.
5. A stroke's payload SHALL be `{ color, width, points }`: `color` a `#rrggbb` string, `width` an integer from 1 to 24, `points` 1 to 400 pairs of finite numbers in logical units from 0 to 1000 (so a stroke looks the same in a window of any size). A single click SHALL make a dot.
6. A received value that is not a valid stroke SHALL still be APPLIED (dropping an operation leaves a gap in its author's sequence and stalls every later operation from that author) and SHALL NOT be drawn.
7. Newer strokes SHALL be drawn on top of older ones: the sequence order is the drawing order.
8. **Undo** SHALL bury (delete) the newest visible stroke that THIS tab drew. It is not a history undo: a buried stroke goes to the Graveyard and is never restored.
9. **Scribble** SHALL add about 100 strokes of about 150 points through the same path as drawing, in small batches so the page stays responsive, then offer **Bury all**. This is the Whiteboard's version of Stress (D2) and SHALL move the panel's numbers the same way.
10. Stall, Exorcise, the refused-edit notice and Rejoin (R3, R5, R6, R7) SHALL work in the Whiteboard as in the Checklist, with its own rejoin storage key (`bones-whiteboard-rejoin`).
11. IT SHALL be deployed at `/<repo>/graveyard-whiteboard/` with its control page at `.../control.html`, and built and tested in CI like the Checklist.
12. Tests (the budget): stroke validation (valid input and each invalid case), point downsampling (the 400-point cap and the dot), and one smoke test for Undo. No more.

### R9. Deployed and verified (all steps)
1. BOTH apps SHALL be deployed to public URLs (GitHub Pages through GitHub Actions, each with its own Vite `base`).
2. EVERY demo step SHALL be run on the **deployed** URL, in two separate windows, before the video is recorded. A failed step is the next day's first task.

### R10. Honest numbers (D7)
1. A benchmark script outside `kernel/src` SHALL report operations, payload bytes held in the sequence and in the log before and after GC, the tombstone count (stated as unchanged) and run time.
2. THE README SHALL contain only numbers that script printed, and SHALL state the limits plainly.

### R11. Judge experience
1. A judge who opens the live site once SHALL understand within 30 seconds how to see the demo: open a control page first, then two or more windows of one app, in the same browser.
2. THE landing page SHALL say that the windows sync inside one browser only (a simulated network, no server), and SHALL link directly to both apps and both control pages.
3. THE Graveyard panel's story numbers (tombstones, estimated payload bytes reclaimed, stable frontier) SHALL be readable at 125% browser zoom, and a change of the reclaimed bytes SHALL be visible (a short highlight). Both apps SHALL look the same. Label texts SHALL NOT change (tests, scripts and the demo script use them).

### R12. Package
1. THE README, STATUS.md, the write-up and the demo script SHALL match the repo. A claim SHALL be limited to what a command or a manual run shows, and SHALL say which.
2. A check SHALL fail when the docs contain a forbidden claim (the list in `.kiro/steering/submission.md`, rule 5) outside a negation, when the README has no "Known limitations" section, or when the steering still names the wrong category.
3. NOTHING automated SHALL mark a gate, task or checklist item as verified on the deployed URL. Only the human does that, after watching the live site.

## Out of scope

More app unit tests beyond one smoke test per feature, persistence (IndexedDB), WebRTC, login, rooms, editing or reordering items, history undo and redo (the Whiteboard's Undo only buries a stroke, R8.8), erasing part of a stroke, live in-progress strokes in other windows, shared React components in `shared/` (see the design), drag and drop, Stage 2 structural GC, a third app, extra data types.
