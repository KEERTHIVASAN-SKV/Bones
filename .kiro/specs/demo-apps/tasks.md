# Demo Apps Tasks

Every task traces to a demo step (D1 to D7 in `requirements.md`). Build in the order of the demo story, not in task-number order. A box is ticked only when its tests pass and the step works; keep this file in step with `STATUS.md`.

Decision filter before starting anything: does it appear in the demo script, a property test or a README claim? If not, skip it.

## Gates

| Gate | Evidence |
|------|----------|
| A: kernel safety | Property tests (seeded, 100+ runs): frontier safety, GC safety including the redacted log, fencing. `node scripts/quality-gate.mjs` passes. |
| B: the story works | In 3 tabs: stall a tab, the panel shows the frontier stuck and 0 bytes reclaimed; exorcise it, the frontier moves and bytes are reclaimed; the stalled tab's later edits are rejected. A deployed URL exists. |
| C: rejoin | An evicted tab rejoins from a snapshot with a new ID and shows the same list; the deployed URL still works. |
| D: second app | The Whiteboard works through the same flow; both apps deployed. |
| E: package | Video public; README, benchmark table and limits final. |

## Tasks

- [x] DA-0. **Spec from the demo script** (M0)
  - This folder.

- [x] DA-1. **Checklist: add, bury, live sync, late tab catch-up** (D1, R1)
  - `apps/cursed-checklist`: `replica.ts`, `transport.ts`, `sync.ts`, `session.ts`, `App.tsx`. 124 tests; three real Edge tabs checked.
  - Dependencies: kernel `applyOp`, `opsSince`.

- [x] DA-2. **Kernel pieces the demo needs** (Gate A; kernel tasks KER-018 to KER-033)
  - Done: membership with fencing by author and cutoff, Stage 1 GC with log redaction (D-A), `CRDT.updateMembership`, `updateStableFrontier(frontier, epoch)`, the eviction prepare hold (`holdAuthor`/`releaseAuthor`), queries, and the 22 Gate A property tests (frontier safety, GC safety including the redacted log, fencing). Snapshots (KER-027 to KER-029) are part of DA-9, not here.
  - Tracked in `.kiro/specs/crdt-kernel/tasks.md`.

- [x] DA-3. **Coordinator core** (D3, D4; R5)
  - Done: `coordinator/src/core.ts` (`CoordinatorCore`: `onHello`, `startEviction`, `onPrepared`, `abortEviction`, `getStatus`), pure (checked by `scripts/check-purity.mjs`), 116 tests: 104 on the core including 8 that drive it with real kernel replicas (stall, exorcise, reclaim, fence, a live target, lost messages), plus a 12-seed whole-stack test over a lossy network (`coordinator/tests/chaos.integration.test.ts`), 47 mutants caught.
  - Not here yet: the adapters that turn effects into messages (DA-4, DA-5).
  - Dependencies: DA-2.

- [x] DA-4. **Wire v2 and `pause()`** (D3, D5; R3, R5)
  - Done in `apps/cursed-checklist`: `protocol.ts` (one parser and the encoders for every message), `hello` carries `from` and `epoch`, `view`, `frontier`, `prepare`, `prepared`, `release`, `rejected`; `sync.ts` carries them to the kernel and has `pause()`/`resume()`, an unsent-edits counter and a per-author count of operations refused by fencing (`getStats`, `subscribe`). 179 app tests (55 new), 42 mutants caught; the three-tab Edge check still passes 16 of 16.
  - Not here yet: nothing in the running app SENDS the coordinator's messages until the control page exists (DA-5), and no button calls `pause()` yet (DA-6).
  - Dependencies: DA-2.

- [x] DA-5. **`/control` page** (D4; R5)
  - Done in `apps/cursed-checklist`: `control.html` is a second entry of the same Vite build (same origin as the app), `coordinatorAdapter.ts` runs the pure core on a transport with an injected clock, `ControlApp.tsx` lists members with last-heard time, the epoch, the frontier, an **Exorcise** button per member, an in-progress block with **Abort**, and the exorcised tabs with their cutoff and whether every tab holds them. The app page now shows a banner when its tab was exorcised, shows a notice instead of crashing when an edit is refused, and links to the control page.
  - Tested: 17 adapter tests, 4 of them drive the real tab code on one bus (stall, exorcise, reclaim, refusal counters, a live target, a stalled survivor and abort). 22 mutants of the adapter were caught. A throwaway real-Edge check with the control page and three tabs passed 15 of 15: join, epoch 3 then 4, Exorcise, cutoff shown, the exorcised tab shows the banner and refuses edits, survivors keep syncing, no console errors. That check exorcises a LIVE tab: the Stall button comes with DA-6, so the stall-then-exorcise story is not yet checked in a browser.
  - Dependencies: DA-3, DA-4.

- [x] DA-6. **Graveyard panel in the Checklist** (D2, D3, D4; R4)
  - Done: `panel.ts` (`panelModel`, the numbers; `runStress`, 200 items of 100 characters added then buried through the normal `insert`/`delete`/`sendOp` path) and `GraveyardPanel.tsx` (renders them, plus the **Stall this tab** / **Resume** and **Stress** buttons). Labels: `tombstones (structure kept)`, `payloads reclaimed`, `payload bytes reclaimed`, `stable frontier`, `epoch`, `members`, `evicted`. It says plainly when no control page is running (nothing can be reclaimed then).
  - Tested: 11 panel tests, 20 mutants caught. A throwaway real-Edge check of the whole demo script D1 to D5 (control page and three windows) passed 21 of 21: with C stalled, bytes reclaimed stays 0 on A and B after a 200-item stress run; after Exorcise it jumps to 22,200 and "200 of 200" payloads are reclaimed while the tombstone count stays 200.
  - Order matters for the recording: stall C BEFORE pressing Stress. With every tab live the frontier catches up within a few seconds and the zeros never show.
  - Dependencies: DA-2, DA-4.

- [x] DA-7. **Fencing made visible** (D5; R6)
  - Done: the survivors' panel shows "Refused N operations from <tab>: it was exorcised, and what it wrote beyond its cutoff is rejected" (counted once per distinct operation, from `sync.getStats().fenced`), and the exorcised tab shows a banner and a notice when an edit is refused. Covered by the DA-6 browser check (D5 steps).
  - Dependencies: DA-4, DA-6.

- [x] DA-8. **Early deploy** (all steps; R9; Gate B)
  - Done and live at `https://keerthivasan-skv.github.io/Bones/` (app at `/cursed-checklist/`, control page at `/cursed-checklist/control.html`). `.github/workflows/pages.yml` (steps checked against the current GitHub Pages documentation: `configure-pages@v5`, `upload-pages-artifact@v4`, `deploy-pages@v4`, `pages: write` and `id-token: write` on the deploy job, the `github-pages` environment), `scripts/assemble-site.mjs` (one folder per built app plus a landing page; fails if nothing was built), and a validated `BASE_PATH` for the Vite `base`. The GitHub Actions API shows `pages` and `ci` completed with `success` on `main` at `b7c6bbf` (2026-11-27).
  - Gate B evidence, 2026-11-28: the whole demo D1 to D5 was run against the deployed URL in Microsoft Edge (Chromium), driven by a script (headless, not a person watching windows): 21 of 21 checks passed. The author's manual run in Edge on 2026-11-30 is recorded in STATUS.md (Gates).
  - Dependencies: DA-1.

- [x] DA-9. **Snapshot and Rejoin** (D6; R7; Gate C)
  - Kernel snapshot tasks KER-027 to KER-029, `CRDT.snapshot()`, `CRDT.fromSnapshot(snapshot, newReplicaId)`, UI Rejoin button.
  - Done (2026-11-28): `rejoin.ts`, `rejoinSession.ts`, the two wire messages in `protocol.ts`, the Rejoin banner in `App.tsx`; see the Rejoin bullet in `STATUS.md`. 12 new tests (219 in the app at the time; since DA-11, 8 are in the app and 211 in `shared/`), 35 mutants caught. Demo D6 in real Edge, driven by a script, on a local build of the Pages artifact: 39 of 39 checks, two cycles (`.0` to `.1` to `.2`), same list, edits accepted again.
  - Gate C on the deployed URL (2026-11-28): the site built from `3281b83` passed D1 to D6 with a second rejoin cycle, 39 of 39 checks, in Microsoft Edge driven by a script.
  - Fixed after the live run (review note): a survivor counted an operation from a rejoined ID that its view did not list yet as "refused ... it was exorcised". Only authors the tab's view shows as evicted are counted now (test extended, 2 mutants caught).
  - Dependencies: DA-2, DA-6.

- [x] DA-10. **Benchmark** (D7; R10)
  - `kernel/scripts/bench-gc.mjs`: N operations with one stalled replica versus the same run after eviction.
  - Done (2026-11-28): `npm run bench:gc` in `kernel/`. Four runs of one seeded history (no GC, stalled and never evicted, evicted, nobody stalled); it reports estimated payload bytes held in the sequence and in the log, the tombstone count (unchanged, and the script checks it), payloads reclaimed, estimated bytes saved and run time. Nine built-in checks; five deliberate kernel bugs each make it fail. The README contains the script's output, unedited, and its limits. No new tests were added to the suite.
  - Dependencies: DA-2.

- [x] DA-11. **Extract `shared/`** (R8; S5; design "Shared code")
  - Done (2026-11-29): `shared/src/` with 211 tests, the Checklist with 8 (the same 219 as before); `controlSession` and Stress stayed in the app (they name the channel and make items). `ci.yml` has a `shared` job. D1 to D6 with two rejoin cycles: 39 of 39 in real Edge on a local build of the Pages artifact. About one hour; no fallback needed. The Checklist uses `vite.config.ts` for its tests, so there is no separate `vitest.config.ts` there.
  - Logic only (no React): `transport`, `protocol`, `sync`, `rejoin`, the panel model, `coordinatorAdapter`, `controlSession`, `test-support`, and the generic parts of `replica` and `rejoinSession`, with their tests, to `shared/src/`, imported by the alias `@bones/app-kit`. Both app folders must still exist.
  - Parameters instead of constants: channel name, rejoin storage key, value validator.
  - `shared/package.json`, `tsconfig.json`, `vitest.config.ts`, a `shared` job in `ci.yml`, and the alias in the Checklist's `vite.config.ts`, `vitest.config.ts` and `tsconfig.json`.
  - Done when: kernel 702, coordinator 116, and shared plus Checklist together 219 tests pass (no test lost, none added); the Checklist builds, and the D1 to D6 browser run passes on its build.
  - Timebox 2 hours; revert and copy if still red after 30 minutes of fixing (and say so in the README).
  - Dependencies: DA-5, DA-6, DA-9.

- [x] DA-12. **Graveyard Whiteboard** (R8; Gate D; design "Whiteboard")
  - `src/model.ts` (`Stroke`, `isStroke`, downsampling), a canvas view with pointer capture, Undo (bury the newest own stroke), Scribble then Bury all, Stall, the copied panel and control page, the Rejoin banner.
  - Wiring: channel `bones-whiteboard`, key `bones-whiteboard-rejoin`, `BASE_PATH` `/<repo>/graveyard-whiteboard/`, a CI job, build and test steps in `pages.yml`.
  - Tests: `isStroke` (valid and each invalid case), downsampling (cap and dot), one Undo smoke test.
  - Done when (Gate D): on the deployed URL, two windows draw live, Scribble moves the panel's numbers, stall then exorcise reclaims, Rejoin works.
  - Built (2026-11-29): 5 tests; real Edge on a local build of the Pages artifact 36 of 36 (see STATUS, Gate D); `ci.yml` and `pages.yml` wired.
  - Ticked on the author's instruction, after the author's manual check on the deployed URL in Edge on 2026-11-30: drawing synced between windows; strokes and dots; Undo; Stall with the others still drawing and burying; no reclamation while stalled; Exorcise reclaiming payloads with the tombstones kept; the exorcised tab refused; Rejoin under a new ID, then syncing and drawing worked. Scribble is not named in the author's report. Second browser not yet tested.
  - Dependencies: DA-11.

- [x] DA-10b. **Second benchmark scenario** (D7; R10)
  - A `--payload` option in `bench-gc.mjs`; the README shows the item-sized and a stroke-sized scenario side by side, each with its scenario line, only as printed.
  - Done (2026-11-29): `npm run bench:gc -- --payload 1900`; the README's second table is the script's output, unedited, with a note that the two scenarios are different histories. The default output is unchanged.
  - Dependencies: DA-10, DA-12.

- [ ] DA-13. **Package** (Gate E; R11, R12; design "Package")
  - Split into DA-13a to DA-13e below. The human-only parts are NOT tasks for the agent and stay unticked until the human does them: the manual run of both apps on the deployed URLs (and recording Gate D), the video, the blog post, the social post, student details, the Devpost form.
  - Dependencies: DA-12, DA-10.

- [x] DA-13a. **Landing page text and links** (R11.1, R11.2)
  - Done (2026-11-29): `_site/index.html` built locally has the three lines; the self-check exited 1 for each of three deliberate breakages (line 1 removed, line 3 removed, control-page links removed). Not yet seen on the deployed URL.
  - Done when: `node scripts/assemble-site.mjs`, run after building both apps, writes `_site/index.html` with the three lines (control page first, then two more windows; links to both apps and both control pages; "Windows sync inside one browser (simulated network). No server."), and the script exits 1 if any of them is missing.

- [ ] DA-13b. **Design pass** (R11.3)
  - Agent part done (2026-11-29), box left for the human: `shared/src/theme.css` (dark theme, one button and input style) imported by both apps' pages as `@bones/app-kit/theme.css`; the three story numbers use the class `story` (30.4 CSS px measured at 125% zoom; the frontier's `id:seq` text is in `code` at 0.6 of that, about 18 px, because it is long); the reclaimed bytes replay a 0.8 s CSS animation (`bones-flash`) when they change, not on page load, and not with reduced motion. Labels unchanged (checked). Tests: shared 211, Checklist 8, Whiteboard 5; both builds pass; scripted headless runs on a local build: Checklist 39 of 39, Whiteboard 36 of 36, style checks 13 of 13. Still needed: the human looks at both apps in Edge.
  - Done when: both apps import one shared stylesheet; the three story numbers are large; the reclaimed-bytes value highlights for under 1 second when it changes; every label text is unchanged; `shared/` and both apps pass their tests and builds; the scripted browser runs of both apps still pass on a local build. Then the HUMAN looks at it in Edge (not a task the agent can tick).

- [x] DA-13c. **Claims guard hook and submission-check extension** (R12.2)
  - Done (2026-11-29): `scripts/check-claims.mjs` (15 phrases; a negation word must come before the phrase in the same sentence; "persistent"/"persistence" only after "no"/"not" or in a "not built" sentence) and `scripts/check-claims.test.mjs` (`node --test`, 4 tests pass, with passing and failing samples). On the repo: 4 files scanned, 11 phrase occurrences seen, all negated, so no real overclaim was found; a planted overclaim is reported. `check-submission.mjs` now also fails without "## Known limitations" in the README or with "BONES track" in product.md (both broken on purpose, both failed). Hook `claims-guard` (five hooks in total); CI runs the test and the check in the kernel job.
  - Done when: `scripts/check-claims.mjs` and its `node:test` file exist and pass (with at least one passing and one failing sample); `.kiro/hooks/claims-guard.json` runs it on PostFileSave of `.md` files (five hooks in total); `scripts/check-submission.mjs` also checks the README's "Known limitations" section and product.md's category; both scripts pass on the repo, and any real overclaim they found is listed for the human, not silently reworded.

- [x] DA-13d. **Kiro write-up and demo script drafts** (R12.1)
  - Done as DRAFTS (2026-11-30): `docs/submission/KIRO_WRITEUP.md` (30 commit citations and 23 file citations, all checked to exist; 4 "NO EVIDENCE" marks, among them which tasks ran through Kiro's spec-task flow) and `docs/submission/DEMO_SCRIPT.md` (2:45, labels checked against the app source). `check-claims` passes on both. While collecting the evidence, the README's mutant total was found to be a mis-sum (278); the commit messages give 292 for the kernel and coordinator, and the README now says so. The human still rewrites both drafts in their own words.
  - Done when: `docs/submission/KIRO_WRITEUP.md` (sections: spec-driven vs vibe coding, steering, hooks, property-based tests and mutation checks, scope decisions, MCP, limits) and `docs/submission/DEMO_SCRIPT.md` (timed, under 2:50, real button labels, "stall C BEFORE Stress") exist; every concrete claim cites a file or a commit, or says "NO EVIDENCE"; every number comes from a command run in this repo; `node scripts/check-claims.mjs` passes on them. The human then rewrites them in their own words.

- [ ] DA-13e. **Final fresh-clone check and STATUS update** (R12.1, R12.3)
  - Run only after the human has done the manual run of both apps on the deployed URLs.
  - Done when: from a fresh clone, every CI command, `node scripts/quality-gate.mjs`, `node scripts/check-submission.mjs`, `node scripts/check-claims.mjs`, `npm run bench:gc` and `node scripts/assemble-site.mjs` pass; STATUS.md records the commit, the date and the printed counts; no gate was changed to "verified on the deployed URL" by the agent.

## Spill rule

If a day runs over, cut in this order: panel styling, the Whiteboard's extras, the benchmark's extra rows, snapshot UI polish. Never cut fencing, GC safety, payload redaction, the property tests or the Graveyard panel.
