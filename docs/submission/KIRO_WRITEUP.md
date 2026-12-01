# How Bones was built with Kiro (DRAFT)

**This is a draft for the human to rewrite in their own words** (demo-apps task DA-13d). Every concrete claim points to a file or a commit in this repo. Where the repo holds no evidence, it says **NO EVIDENCE**. Numbers come from commands run in this repo on 2026-11-30; the commands are listed at the end.

## 1. Spec-driven versus vibe coding

**What the repo shows.**

- There are two Kiro specs. `.kiro/specs/crdt-kernel/` (requirements, design, tasks KER-001 to KER-080; `.config.kiro` records `"workflowType": "requirements-first"`) and `.kiro/specs/demo-apps/` (the apps, the coordinator and gates A to E).
- The first commits are spec documents: `67ad0da` (2026-11-13, "update(1) project requirements, design, and task specifications") and `f351b89` (2026-11-14).
- **Spec first, then code, for the Whiteboard.** The Whiteboard's requirements (R8.4 to R8.12) and design were committed in `8c40142` (2026-11-28 19:44), before any Whiteboard code. The code followed in `2f7d4bc` (2026-11-29 13:19).
- **Spec first for most of the Checklist, but not all of it.** The Checklist's first version came before its spec: `7abe28d` and `b59178e` (2026-11-26). The demo-apps spec was written the next morning, `92a23ec` (2026-11-27 10:31), derived from the demo script. Everything after it followed the spec: wire v2 `19a01ca`, the control page `4114b56`, the panel `de391e2` and Rejoin `c1bd7ed`.

**Where the spec changed the code (examples from the repo).**

1. **The eviction prepare phase.** The original plan's wire format had no prepare round. Requirement 10.3 (in `.kiro/specs/crdt-kernel/requirements.md`, section 10) needs survivors to freeze the target and report their sequence number, or a live target can split them. The deviation is recorded in `.kiro/specs/demo-apps/design.md` (the paragraph after the wire format). It became `holdAuthor`/`releaseAuthor` in the kernel (`ec91c6a`) and `prepare`, `prepared` and `release` messages in the coordinator (`9d10771`).
2. **Decision D-A: GC also redacts the operation log.** It was found in review: reclaiming the RGA payload frees nothing while the log still holds the insert with the same payload (`.kiro/specs/crdt-kernel/design.md`, "Decision D-A"). It was implemented in `61a7862`. The benchmark checks it on every run ("the operation log keeps no payload that the sequence has dropped", `kernel/scripts/bench-gc.mjs`).
3. **The RGA sibling order.** An early design draft ordered siblings oldest first. The spec review found that this puts a middle insert after its anchor's existing children, and the spec was corrected to newest first (`docs/archive/SPEC_REVIEW_FIXES_APPLIED.md`, the entry on sibling order; `.kiro/steering/tech.md`, "RGA Ordering Rule").

**What the spec did not catch (found by running things).**

- `isValidReplicaId` accepted non-strings that the regex coerces to a match (`5`, `["a.0"]`, `true`). Found while building snapshots and fixed with tests in `b7c6bbf` (STATUS.md, "Open issues").
- `estimatePayloadSize` threw on a cyclic or BigInt payload, which would have aborted a GC pass. Fixed in `ef24e8f` (STATUS.md, "Open issues").
- The Vitest version the plan asked for (5.1.1) was 8 days old, which breaks the project's own two-week rule. Most Vitest 4.1.x and 5.x releases also crashed npm 10.9.2's resolver. 5.1.0 was chosen with `legacy-peer-deps` (`6f3cd80`; STATUS.md, finding A5).
- After the deployed site was checked, a survivor's panel counted a rejoined tab's first edit, from an ID that no view listed yet, as "refused ... it was exorcised". Fixed in `ca22c6a`.

**A controlled comparison with vibe coding:** NO EVIDENCE. The repo has no part built both ways, so it cannot compare them; the examples above only show where the spec changed the result.

**Which tasks ran through Kiro's spec-task flow and which were written in chat or by hand:** NO EVIDENCE in the repo. Git records one author for every commit (87 commits up to `60282a6` on 2026-12-01, from `git rev-list --count HEAD`; the author from `git log --format="%an"`) and does not record which tool wrote the code. The human must fill this in.

## 2. Steering

Three files in `.kiro/steering/`:

- `product.md`: what the project is, the graveyard framing (tombstones, exorcise, stable frontier), the principles. Corrected on 2026-11-30 to name the Skeleton Crew category and to stop claiming things that are not built (`98c8507`).
- `tech.md`: the stack, the kernel purity rules (no `Date.now`, `Math.random`, DOM, network or storage in `kernel/src`; never `localeCompare` for ordering), the Op ID format, the RGA ordering rule, the type mapping from early drafts, and a "Not built" section (`98c8507`).
- `submission.md` (front matter `inclusion: always`): the six submission rules. Two separate app folders, `.kiro/` never ignored, the kernel frozen, no new dependencies, no claim the repo cannot show, and numbers only from commands (`98c8507`).

How steering changed the work: the purity rules in `tech.md` are the rules `scripts/check-purity.mjs` enforces (it is run by the `kernel-purity-guard` hook and by `scripts/quality-gate.mjs`).

## 3. Hooks

Five hooks in `.kiro/hooks/` (from their JSON files):

| Hook | Trigger | What it does |
|------|---------|--------------|
| `kernel-purity-guard` | PostFileSave, matching `kernel/src/**/*.ts` and `coordinator/src/core.ts` | `node scripts/check-purity.mjs` |
| `kernel-quality-gate` | Stop | `node scripts/quality-gate.mjs --hook` (purity, typecheck, lint, tests; reports a failure to the agent) |
| `submission-check` | SessionStart | `node scripts/check-submission.mjs` |
| `task-done-bookkeeping` | PostTaskExec | an agent prompt: run the gate, tick `tasks.md` only when the criteria are met by passing tests, update STATUS.md with verified facts, commit with the task ID |
| `claims-guard` | PostFileSave, matching `\.md$` | `node scripts/check-claims.mjs` (added in `5b76c46`) |

What the hooks found or forced, with evidence:

- Kiro starts hooks with a lowercase drive letter, so Vitest loaded two copies of itself and every test file failed with "No test suite found". The scripts now canonicalize the path (`e30fa43`; STATUS.md, "Hooks").
- A failing gate in the Stop hook started another agent turn. A `--hook` mode now reports the failure without that, and CI keeps exit 1 (`8636f5f`).
- Per the Kiro documentation, file-event hooks fire on the agent's edits only. CI covers hand edits (`6fe3771`; README "Kiro hooks, and what they do not cover").
- The claims guard flagged a phrase quoted in a README sentence written while it was being wired up. The sentence was reworded (`5b76c46`).
- The purity guard reports a planted `Date.now`, `Math.random`, timer, `console` or `fetch` (STATUS.md, "Coordinator", "Guard rails"). A real violation it stopped: NO EVIDENCE.

## 4. Property-based tests and mutation checks

- `kernel/tests/` has 29 test files with 702 tests (`cd kernel && npx vitest run`).
- 47 property-based tests (`fc.assert`) are in the six `*.properties.test.ts` files: `rga` 6, `crdt` 12, `frontier` 6, `gc` 10, `fencing` 7, `snapshot` 6. Another 13 are inside unit-test files. They are seeded (seed 12345). The property files run each property 150 or 200 times, except one in `crdt.properties.test.ts` that runs 80 times (`numRuns` in the test files).
- `design.md` specifies 18 properties. On 2026-11-26 the property group was collapsed to 8 (convergence, idempotence, VV contiguity, delete-before-insert, frontier safety, GC safety, fencing, snapshot rejoin), for schedule (STATUS.md, "S4 scope collapse"; `19af9ca`).
- **Mutation checks, by hand.** A guard is removed or changed, and a test must fail. Summed from the commit messages that state "N mutants caught" (`git log`): 292 in the 8 kernel and coordinator commits (`121e2ee`, `32babdf`, `61a7862`, `ef24e8f`, `9ce9bd2`, `ec91c6a`, `9d10771`, `b7c6bbf`), and 415 across all 13 commits that state a count.
- Gate A: 21 of 22 deliberate bugs were caught by the property tests alone (`9ce9bd2`), and the 22nd by a unit test (STATUS.md, "Gate A property tests" row).
- The whole-stack test `coordinator/tests/chaos.integration.test.ts` runs 12 seeds of real replicas and the real coordinator over a lossy network. Four deliberate kernel bugs each made all 12 seeds fail: `isCausallyStable` always true, `isFenced` always false, log redaction removed, GC never reclaiming (`3d85421`).
- The GC benchmark `kernel/scripts/bench-gc.mjs` checks itself. Five deliberate kernel bugs each made at least one of its nine checks fail (`ed749ee`).
- **Benchmark** (`cd kernel && npm run bench:gc`, run 2026-11-30): seed 20261128, 2,000 operations (40% deletes, 100-character payloads), 3 replicas, `c.0` stalled after 200 operations. With `c.0` stalled and not evicted, 78 of 791 payloads are reclaimed and 125,541 estimated payload bytes are held. After the eviction, 791 of 791 are reclaimed and 46,398 are held, so the eviction freed 79,143 (63.0%). The tombstone count stays at 791. "Estimated bytes" are JSON lengths, not memory.

## 5. Scope decisions

- **Collapsed for schedule (S4, 2026-11-26).** The separate unit-test, property, integration and documentation task groups were collapsed (STATUS.md, "S4 scope collapse"; `19af9ca`).
- **No Node coordinator service.** The pure core runs in the browser on each app's control page, and KER-077 stays open (`.kiro/specs/crdt-kernel/tasks.md`, KER-77 note).
- **The kernel is frozen** at `ed749ee` (tag `kernel-freeze`), and only bug fixes are allowed since (`.kiro/steering/submission.md`, rule 3).
- **Rejoin by reload.** The snapshot is carried across a reload in `sessionStorage`, instead of swapping the replica under a running React page (`c1bd7ed`; `.kiro/specs/demo-apps/design.md`, "Wire format v2").
- **Shared logic without React.** `shared/` holds no components, because Vite resolves `react` from the importing file's folder, and a second copy would break hooks (`f517376`; `shared/README.md`).
- **Test budget.** After the freeze, only the tests named in the plan were added, for example the Whiteboard's 5 (`.kiro/specs/demo-apps/requirements.md`, R8.12).

## 6. MCP

No MCP server was used in this repo.

## 7. Limits

- An educational CRDT kernel; it is not production-ready and does not replace Yjs, Automerge or Loro (README, "What this is, and what it is not").
- Same browser only. Windows sync through `BroadcastChannel`; other browsers and devices are not connected (README, "Known limitations").
- No persistence. Closing every window loses the document (`.kiro/steering/tech.md`, "Not built").
- The Whiteboard has 5 tests of its own (`apps/graveyard-whiteboard/src/model.test.ts`). The logic it shares with the Checklist is tested in `shared/` (211 tests).
- The scripted browser runs of the demo were headless, and the scripts are not in the repo. The author checked both apps by hand on the deployed URL in Edge on 2026-11-30 (STATUS.md, "Gates"); a second browser is not tested yet.

## Commands behind the numbers (run 2026-11-30)

| Number | Command |
|--------|---------|
| 702 kernel tests, 29 files | `cd kernel && npx vitest run` |
| 116 coordinator tests | `cd coordinator && npm test` |
| 211 shared tests | `cd shared && npm test` |
| 8 Checklist tests, 5 Whiteboard tests | `npm test` in each app folder |
| 4 claims-guard tests | `node --test scripts/check-claims.test.mjs` |
| 47 + 13 property tests | counting `fc.assert(` in `kernel/tests/*.test.ts` |
| mutants 292 and 415 | summing "N mutants caught" in `git log --format=%B` |
| benchmark figures | `cd kernel && npm run bench:gc` |
| 87 commits up to `60282a6` (2026-12-01), one author | `git rev-list --count HEAD`, `git log --format="%an"` |
