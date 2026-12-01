# Devpost text (DRAFT)

For the author to rewrite in their own words and paste into the Devpost form (check each field's length limit first). Sources: `docs/submission/KIRO_WRITEUP.md`, README.md and STATUS.md; short references in parentheses point to a commit or a file. Places only the author can fill in are marked `[AUTHOR: ...]`. Word counts are in the last section.

## 1. Project description

Bones is a small, educational CRDT kernel with two demo apps that make one problem visible. In a collaborative app, a deleted item must stay as a tombstone until every replica has seen the delete, so one stalled replica can block cleanup for as long as it stays silent.

The kernel is TypeScript with no DOM, network, storage, clock or randomness in `kernel/src`. It is a Replicated Growable Array with version vectors, membership with fencing by author and cutoff, a stable frontier, and Stage 1 garbage collection. GC reclaims the payloads of deleted items, in the operation log too, and keeps the structural tombstones. Snapshots let an evicted replica rejoin under a new ID.

Two separate apps run on it: the Cursed Checklist and the Graveyard Whiteboard. Each has a Graveyard panel (tombstones, estimated payload bytes reclaimed, stable frontier, epoch, members) and a control page that runs the coordinator. In the demo, stall one window and nothing is reclaimed. Exorcise it from the control page, and the frontier moves and the payloads are reclaimed, while the tombstones stay. The exorcised window's later edits are refused. Rejoin restarts it from a snapshot under a new ID. In the Whiteboard each stroke is one large payload, so the numbers move faster.

A seeded benchmark (`npm run bench:gc`: 2,000 operations, 40% deletes, 100-character payloads, 3 replicas, one stalled) shows the eviction freeing 63.0% of the held estimated payload bytes, with the tombstone count unchanged.

Limits: the windows must be in one browser (BroadcastChannel, no server). There is no persistence. Estimated bytes are JSON lengths, not memory. It is not production-ready. The multi-replica convergence tests use at most 3 replicas; 5 and 10 or more are not covered (task KER-067 is open). Both apps were checked by hand on the live site in Edge on 2026-11-30; second browser: [AUTHOR: the result of the Chrome or Firefox check, or "not tested"].

Live: https://keerthivasan-skv.github.io/Bones/

## 2. Kiro write-up (short)

**Specs.** Bones was built from two Kiro specs. `.kiro/specs/crdt-kernel/` has the requirements, a design with 8 algorithms and tasks KER-001 to KER-080, in Kiro's requirements-first workflow. `.kiro/specs/demo-apps/` covers the two apps, the coordinator and gates A to E. The Whiteboard's spec was committed before its code (`8c40142`, then `2f7d4bc`). The Checklist's first version came a day before its spec (`7abe28d`, then `92a23ec`); everything after that followed the spec.

The spec changed the code in specific places. Requirement 10.3 needs survivors to freeze an evicted replica and report how much of it they hold, or a live target can split them. That became a prepare phase in the kernel and the coordinator (`ec91c6a`, `9d10771`). Design review found that reclaiming a payload frees nothing while the operation log still holds it, so GC also redacts the log (decision D-A, `61a7862`). Spec review also corrected the RGA sibling order from oldest-first to newest-first (`docs/archive/SPEC_REVIEW_FIXES_APPLIED.md`).

Running the code found what the spec did not. `isValidReplicaId` accepted non-strings (`b7c6bbf`), and `estimatePayloadSize` threw on cyclic payloads (`ef24e8f`). The requested Vitest release broke the project's two-week rule, and most Vitest 4.1 and 5 releases crashed npm 10's resolver (`6f3cd80`). The panel miscounted a rejoined tab's first edit as refused (`ca22c6a`).

**Steering.** `product.md` holds the framing. `tech.md` holds the stack, the kernel purity rules, the Op ID format, the RGA ordering rule and a "Not built" section. `submission.md` is always included: two app folders, `.kiro/` never ignored, the kernel frozen, no new dependencies, no claim the repo cannot show, and numbers only from commands (`98c8507`).

**Hooks.** There are five. `kernel-purity-guard` runs `check-purity` on save in `kernel/src` and the coordinator core. `kernel-quality-gate` runs purity, typecheck, lint and tests on Stop. `submission-check` runs at session start. `task-done-bookkeeping`, after a spec task, has the agent run the gate, tick honestly, update STATUS and commit. `claims-guard` rejects, on saving Markdown, claims the repo cannot show (`5b76c46`). Getting them working showed that Kiro starts hooks with a lowercase drive letter, which made Vitest load twice (`e30fa43`), and that a failing Stop hook started another turn (`8636f5f`). File-save hooks see only the agent's edits, so CI runs the same checks (`6fe3771`).

**Tests.** The kernel has 702 tests. 47 of them are fast-check property tests in six seeded files: convergence, frontier safety, GC safety including the redacted log, fencing and snapshot rejoin. Mutation checks were done by hand: eight commit messages state 292 deliberate bugs caught in the kernel and coordinator (README, "Property tests"). A 12-seed whole-stack test runs real replicas and the real coordinator over a lossy network. Four deliberate kernel bugs each make it fail (`3d85421`).

**Scope.** On Nov 26 the 18 specified properties were collapsed to 8 groups for schedule (`19af9ca`). There is no Node coordinator service; the core runs on each app's control page. The kernel was frozen at `ed749ee`.

**How Kiro was used.** [AUTHOR: which tasks ran through Kiro's spec-task flow, which were written in Kiro chat, and which were written by hand.] [AUTHOR: if other assistants helped with planning or review, one plain line saying so.] [AUTHOR: optional, one sentence of your own opinion on spec-driven versus vibe coding, marked as opinion.] No MCP server was used.

## Word counts

Counted on 2026-12-01 by splitting each section's text on whitespace (headings excluded), after the replica-count sentence was added: project description 318 words (306 without the `[AUTHOR: ...]` markers; that is over the target of 200 to 300, so shorten it when you rewrite it); Kiro write-up 528 words (478 without the markers, target 400 to 600). Recount after replacing the markers with your own text.
