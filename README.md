# Bones

In a collaborative app, a deleted item cannot be cleaned up until every replica has seen the delete, so one stalled replica blocks that cleanup for as long as it stays silent. Bones shows this in two demo apps: stall one window, and nothing is reclaimed. Evict the stalled replica from the control page, and the payloads of the deleted items are reclaimed while their tombstones (the structure) stay.

A small, educational CRDT kernel: a Replicated Growable Array (RGA) with version vectors, membership and fencing, and tombstone reclamation, plus two demo apps. Built for the Kiroween 2026 hackathon (Skeleton Crew category) with spec-driven development in Kiro.

**Live demo:** <https://keerthivasan-skv.github.io/Bones/>. The Cursed Checklist is at [`/cursed-checklist/`](https://keerthivasan-skv.github.io/Bones/cursed-checklist/) and its control page (the coordinator) at [`/cursed-checklist/control.html`](https://keerthivasan-skv.github.io/Bones/cursed-checklist/control.html). The Graveyard Whiteboard is at [`/graveyard-whiteboard/`](https://keerthivasan-skv.github.io/Bones/graveyard-whiteboard/), with its own control page at [`/graveyard-whiteboard/control.html`](https://keerthivasan-skv.github.io/Bones/graveyard-whiteboard/control.html). For either app, open the control page in one window and the app in two more windows of the same browser (tabs sync through `BroadcastChannel`, so other browsers and devices are not connected). Without the control page open, nothing is reclaimed, and the app's panel says so.

## Status

Last verified numbers (tests, coverage) are in [STATUS.md](STATUS.md). Summary:

| Part | State |
|------|-------|
| Kernel setup, types, utilities, event emitter (KER-001 to KER-005) | done |
| Kernel RGA: insert, delete and tombstones, sequence queries, payload reclamation primitive (KER-006 to KER-010) | done, with seeded property tests |
| Kernel version-vector rules (`advanceContiguous`, `stableFrontier`), append-only op log with replay, dependency buffer (KER-011, 013 to 017) | done, tested; mutation-checked |
| Kernel `CRDT` class: local insert/delete, the `applyOp` pipeline (validation, duplicates, buffering, no-op handling, Lamport absorption, iterative unblocking), queries (including `opsSince` for catch-up and `getAllElements` for tombstones), events, Lamport-time limit | working and tested (fencing: see the membership row below) |
| Kernel membership, epochs and fencing by author and cutoff (KER-018 to KER-022) | done, 108 tests, mutation-checked |
| Kernel stable frontier, Stage 1 GC (payloads only; the tombstones stay) and the operation-log redaction that makes the freed memory real (KER-023 to KER-026) | done, tested, mutation-checked |
| Kernel eviction prepare phase (`holdAuthor`), snapshots and rejoin as a new incarnation (KER-027 to KER-033) | done, tested, mutation-checked |
| Gate A property tests: frontier safety, GC safety including the redacted log, fencing, snapshot rejoin (6 + 10 + 7 + 6 = 29 fast-check assertions in four files; see "Property tests") | done, seeded |
| `coordinator/` | the pure decision core (membership, frontier, manual two-phase eviction) is built and tested (116 tests, including a whole-stack test that runs real replicas and the core over a lossy network with a stalled replica and an eviction); it runs in the browser on the Checklist's control page. No Node service |
| `apps/cursed-checklist` | works: sync across tabs, the control page (Exorcise), the Graveyard panel, Stall and Stress buttons, and a **Rejoin** button for an exorcised tab. 8 tests in the app, plus the 211 in `shared/` that it also uses (219 together). The demo script D1 to D6, including two Rejoin cycles, passed on the deployed site in real Edge, driven by a script. Live at the URL above. Author-verified on the deployed URL in Edge on 2026-11-30; second browser not yet tested |
| `apps/graveyard-whiteboard` | works: live drawing (one operation per stroke), Undo (buries your newest stroke), Scribble and Bury all, the same control page, Graveyard panel, Stall and Rejoin (5 tests here; the shared logic is tested in `shared/`). The whole demo passed 36 of 36 checks in real Edge, driven by a script, on a local build of the Pages artifact. Author-verified on the deployed URL in Edge on 2026-11-30; second browser not yet tested |

Replicas exchange operations and converge, a stalled replica holds back garbage collection, a manual eviction lets it move, the evicted replica's later edits are refused, and a returning replica rejoins from a snapshot under a new ID (see the examples below). What is NOT done yet: a second-browser check, the author's look at the design pass, the demo video and the write-up. Numbers are in [STATUS.md](STATUS.md).

## Run it

Requires Node.js 20 or newer.

```bash
# from the repo root
cd kernel
npm ci          # install the pinned dependencies
npm test        # run the kernel tests
cd ..
node scripts/quality-gate.mjs   # purity check, typecheck (src + tests), lint, tests
```

Other kernel scripts (run inside `kernel/`): `npm run typecheck`, `npm run build`, `npm run lint`, `npm run coverage`, `npm run bench:gc` (the GC benchmark, see below).

## Folder map

| Path | What it is |
|------|------------|
| `kernel/` | The pure TypeScript CRDT kernel (no DOM, network, storage, clocks or randomness in `kernel/src`) |
| `apps/graveyard-whiteboard/` | Collaborative drawing app with the control page and the Graveyard panel (works; see its README) |
| `apps/cursed-checklist/` | Collaborative to-do app with the control page and the Graveyard panel (works; see its README) |
| `shared/` | The logic both apps use (alias `@bones/app-kit`, no React): transport, wire format, sync, rejoin, the panel's numbers, the coordinator adapter; 211 tests. What a new app must supply: [Build a third app on Bones](shared/README.md#build-a-third-app-on-bones) |
| `coordinator/` | The coordinator's pure decision core (membership, frontier, manual eviction); no standalone service |
| `scripts/` | Guard scripts used by the hooks, CI and by hand: `check-purity.mjs`, `check-submission.mjs`, `check-claims.mjs` (with `check-claims.test.mjs`), `quality-gate.mjs`; and `assemble-site.mjs`, which lays out the Pages site |
| `.kiro/specs/crdt-kernel/` | Requirements, design and task list the code is built from |
| `.kiro/steering/` | Project context and technical conventions for the Kiro agent |
| `.kiro/hooks/` | Kiro agent hooks |
| `STATUS.md` | The single current-status document |
| `docs/archive/` | Older status documents, kept as history only |
| `BONES_PROJECT_SPEC.md` | The full project brief |

## What this is, and what it is not

Allowed claims, from the project spec (section 3.4):

- A small, educational CRDT kernel.
- The kernel is tested with seeded property-based tests (fast-check) and hand-run mutation checks. `design.md` specifies 18 properties; eight property groups are implemented, as 60 seeded fast-check assertions (see "Property tests" below, and STATUS.md for which groups and why the rest were collapsed).
- It aims to make tombstone reclamation, membership and fencing visible (the Graveyard panel in the apps).
- It uses a small coordinator for membership and compaction authorization; edits are peer-to-peer. (Built as a pure core that runs on the Checklist's control page; there is no standalone service.)
- Evicted peers must rejoin from a snapshot, as a new replica. (Built in the kernel, and in the Cursed Checklist as the Rejoin button: a surviving tab sends a snapshot, the exorcised tab validates it and restarts as the next incarnation of its ID, for example `tab-1a2b3c4d.0` to `tab-1a2b3c4d.1`. The edits it made after its cutoff are discarded.)

It is **not** a new CRDT algorithm, **not** production-ready, **not** a replacement for Yjs, Automerge or Loro, **not** fully decentralized (membership needs the coordinator), and **not** formally proven correct.

## Design in brief

- **Op IDs** are strings `` `${replicaId}:${seq}` `` (type `OpIdKey`), never objects.
- **The RGA is an anchor tree.** Each element is a child of the element it was inserted after (or of HEAD). The sequence is an iterative depth-first traversal. Siblings are ordered **newest first** by `(lamport, replicaId)`, compared by code unit (never `localeCompare`). A local insert therefore lands immediately after its anchor, and an element's descendants always stay contiguous.
- **Version vectors** track the highest *contiguous* applied sequence per replica; buffered operations never advance them. An operation that changes nothing (for example a second concurrent delete of the same element) still counts as applied.
- **Fencing** of edit operations is by author and eviction cutoff, never by the operation's `epoch` field. Control messages are fenced separately by epoch and membership.
- **Eviction** is manual only (an operator action), in two phases: publish the new membership with a per-author cutoff, then complete once every surviving replica has confirmed it holds the evicted replica's operations up to that cutoff.
- **Garbage collection (Stage 1)** reclaims the payload of a deleted element once any delete of it is causally stable, and keeps the structural node so it still works as an anchor.
- **Kernel purity:** no `Date.now()`, `Math.random()`, DOM, network or storage in `kernel/src`. `scripts/check-purity.mjs` enforces it.

Algorithm numbering follows `.kiro/specs/crdt-kernel/design.md`: 1 insert (RGA tree), 2 delete, 3 apply remote operation (fencing, duplicates, dependency buffering), 4 contiguous version-vector update, 5 stable frontier, 6 Stage 1 GC, 7 snapshot creation, 8 snapshot rejoin.

## Kiro hooks, and what they do not cover

Five hooks live in `.kiro/hooks/`:

| Hook | Trigger | Does |
|------|---------|------|
| `kernel-purity-guard` | File Save, on `kernel/src/**/*.ts` and `coordinator/src/core.ts` | runs `scripts/check-purity.mjs` |
| `kernel-quality-gate` | Agent Stop | runs `scripts/quality-gate.mjs --hook` (purity, typecheck, lint, tests) |
| `submission-check` | Session Start | runs `scripts/check-submission.mjs` |
| `task-done-bookkeeping` | Post Task Execution | asks the agent to run the gate, tick `tasks.md` only when acceptance criteria are met by passing tests, update `STATUS.md`, and commit |
| `claims-guard` | File Save, on `*.md` | runs `scripts/check-claims.mjs`: fails when the README, STATUS.md, the app READMEs or `docs/submission/` use a phrase from the list in `.kiro/steering/submission.md` (rule 5) outside a negation |

Limits, stated plainly:

- Per the Kiro documentation, the file-event triggers (File Create, File Save, File Delete) fire when **the agent** changes files. The purity guard therefore protects the agent's edits only; it does not see edits you make by hand in the editor.
- That gap is covered by CI (`.github/workflows/ci.yml`), which runs the same quality gate, the submission check and the claims check on every push and pull request.
- The claims guard matches phrases, so it catches careless wording, not a claim made in other words.
- The hooks have not been exercised in a long unattended agent run. Treat them as guard rails, not as proof of correctness.

## Public API (kernel/src/index.ts)

Working today:

```typescript
import { CRDT } from './kernel/src/index.js';

const alice = new CRDT<string>('site1.0');
const bob = new CRDT<string>('site2.0');

const h = alice.insert(undefined, 'H');   // insert at the start; returns the operation to broadcast
const i = alice.insert(h.id, 'i');        // insert right after h

bob.applyOp(h);                           // returns { status, changed, unblocked, fenced }
bob.applyOp(i);                           // out-of-order or duplicate delivery is fine: buffered or ignored

bob.getSequence();                        // visible elements, in order (copies)
bob.getVV();                              // highest contiguous applied seq per replica
bob.getAllElements();                     // every element INCLUDING tombstones (for the Graveyard panel)
alice.opsSince(bob.getVV());              // what bob still lacks, in causal order (catch-up)
bob.delete(i.id);                         // tombstone an element; returns the operation to broadcast
bob.on('sequenceChanged', () => render());
```

`applyOp` outcomes: `applied` (possibly unblocking buffered operations), `buffered` (a dependency is missing; never dropped, version vector not advanced), `duplicate`, `fenced` (the author was evicted and the operation is beyond its cutoff, or the author is not a member; nothing changes. A replica created without a membership view accepts every author). Malformed operations throw `TypeError` and change nothing; that includes a Lamport time above `MAX_LAMPORT` (2^48), and a replica whose own clock reaches that limit refuses further local operations (`RangeError`). Use `deserializeOp` for operations received as JSON and `assertValidOperation` for any other untrusted operation.

Catch-up: a transport that does not replay old messages (for example `BroadcastChannel`) should have each replica send its version vector now and then and answer a peer's vector with `opsSince(thatVector)`. A peer holding buffered operations can only send what it has applied, so catching up can take more than one round; repeating the exchange converges.

Membership, garbage collection and snapshots:

```typescript
import { CRDT, computeStableFrontier, createMembership, removeReplica, serializeSnapshot, deserializeSnapshot } from '@bones/kernel';

const members = createMembership(['alice.0', 'bob.0']);       // epoch 0; edits are fenced by AUTHOR and CUTOFF
const alice = new CRDT<string>('alice.0', members);

// eviction, phase 1: the survivors freeze the target and report how much of it they hold
const seq = alice.holdAuthor('bob.0');                         // contiguous applied seq: the reply to the coordinator
// phase 2: the coordinator publishes the view; the cutoff is the max of the survivors' replies
alice.updateMembership(removeReplica(members, 'bob.0', seq));  // epoch 1; bob's later operations are refused ("fenced")

// garbage collection: payloads (not tombstones) go once every member has applied the delete
const frontier = computeStableFrontier(acks, new Set(['alice.0']));
alice.updateStableFrontier(frontier, alice.getMembershipView().epoch);   // applied only at the current epoch
alice.getGCStats();                                              // tombstoneCount stays; payloadsReclaimed and bytesSaved (estimated: JSON length) grow

// rejoin: a snapshot (validated when read back), restored under a NEW replica ID
const json = serializeSnapshot(alice.snapshot());
const rejoined = CRDT.fromSnapshot(deserializeSnapshot(json), 'bob.1');   // 'bob.0' itself is refused: an evicted ID never returns
```
## Core types

From `kernel/src/types.ts`:

```typescript
type OpIdKey = `${string}:${number}`;

interface Operation<T> {
  id: OpIdKey;
  type: 'insert' | 'delete';
  anchor?: OpIdKey;        // insert: position after this element (undefined = HEAD)
  target?: OpIdKey;        // delete: which element
  value?: T;               // insert only
  lamport: number;
  replicaId: string;
  epoch?: number;          // diagnostic only, never used for fencing
}

interface Element<T> {
  id: OpIdKey;
  anchor: OpIdKey | undefined;   // parent in the RGA tree
  lamport: number;
  value?: T;
  deleted: boolean;
  deletedAt?: OpIdKey;
  payloadReclaimed: boolean;
}

type VersionVector = Map<string, number>;   // replicaId -> highest contiguous applied seq
```

## Property tests

Three different counts, taken from the code (the `fc.assert` calls in `kernel/tests`; nothing else in the repo uses fast-check):

- **Specified:** `design.md` specifies 18 correctness properties. On Nov 26 the plan collapsed them to 8 groups (STATUS.md, "S4 scope collapse").
- **Implemented:** 60 fast-check assertions (`fc.assert`), every one with seed 12345: 47 in the six `*.properties.test.ts` files and 13 inside four unit-test files.
- **Runs:** the `numRuns` each assertion sets in its test file:

| File | `fc.assert` calls | `numRuns` |
|------|-------------------|-----------|
| `rga.properties.test.ts` | 6 | 200 each |
| `crdt.properties.test.ts` | 12 | 150 for 11; 80 for one (VV contiguity, "Property 6") |
| `frontier.properties.test.ts` | 6 | 150 each |
| `gc.properties.test.ts` | 10 | 150 each |
| `fencing.properties.test.ts` | 7 | 150 each |
| `snapshot.properties.test.ts` | 6 | 150 each |
| `vv.test.ts` | 9 | 200 for 8; 500 for one (transitivity) |
| `setup.test.ts` | 2 | 100 each (they check the fast-check setup itself) |
| `oplog.test.ts` | 1 | 200 |
| `utils.test.ts` | 1 | 100 |

`setup.test.ts` also draws 20 values with `fc.sample` to check that a seed repeats; that is not an assertion. Elsewhere in the docs, "29 files" is the number of test files in `kernel/tests` and 702 the number of tests in them.

What the property files check. RGA:

- Convergence: any causal delivery order gives the identical sequence.
- Idempotence: re-applying operations changes nothing.
- Subtree contiguity at any depth.
- Sibling-order invariant (newest first, child newer than parent).
- A delete changes visibility only, never structural order.
- A local insert at visible index k lands at visible index k.

`CRDT` (multi-replica, with partial syncs, concurrent edits and concurrent duplicate deletes):

- Convergence: any shuffle of the same operations, with duplicates, gives identical replicas, including the original authors.
- Idempotence: delivering everything again changes nothing and emits no event.
- Version-vector contiguity: it never skips, never regresses, equals the applied prefix, and buffered operations never advance it.
- Delete-before-insert converges to the same result as insert-before-delete.
- The log holds each operation once, in an order that replays without buffering.
- A local insert at visible index k lands at index k after convergence, on both replicas (this fails without Lamport-clock absorption).
- Catch-up: repeating the `opsSince` exchange converges two or three replicas (and a late joiner), whatever order the catch-up operations arrive in.

Membership, garbage collection and snapshots (seeded, 150 runs each, in `frontier.properties.test.ts`, `gc.properties.test.ts`, `fencing.properties.test.ts` and `snapshot.properties.test.ts`): 6 frontier-safety, 10 GC-safety, 7 fencing (the 6 of Gate A, plus one for the eviction prepare hold, added in `ec91c6a`) and 6 snapshot-rejoin properties. They check, for example, that GC never changes what is visible, that a payload is reclaimed only when every member has the delete, and that a replica restored from a snapshot converges with one that stayed connected. These are tests, not a proof.

The test suite was also mutation-checked by hand: each guard in the RGA, version-vector rules, op log, buffer, validator and `CRDT` pipeline was removed in turn (about 75 distinct deliberate bugs for that code alone), and a test had to fail. Survivors found this way were fixed by adding tests, not by weakening the check.

Every commit whose message states "N mutants caught" (`git log`), oldest first:

| Commit | Area | Stated in the message |
|--------|------|-----------------------|
| `121e2ee` | kernel | 20 mutants caught |
| `32babdf` | kernel | 42 mutants caught |
| `61a7862` | kernel | 36 mutants caught |
| `ef24e8f` | kernel | 38 + 8 mutants caught |
| `9ce9bd2` | kernel | 21 of 22 mutants caught by the property tests alone (the 22nd by a unit test, STATUS.md, "Gate A property tests") |
| `ec91c6a` | kernel | 19 mutants caught |
| `9d10771` | coordinator | 45 mutants caught |
| `19a01ca` | app | 42 + 2 mutants caught |
| `4114b56` | app | 22 mutants caught |
| `de391e2` | app | 20 mutants caught |
| `b7c6bbf` | kernel | 62 mutants caught |
| `c1bd7ed` | app | 35 mutants caught |
| `ca22c6a` | app | 2 mutants caught |

Kernel and coordinator: 20 + 42 + 36 + 38 + 8 + 22 + 19 + 45 + 62 = 292 mutants caught, in the 8 commits `121e2ee`, `32babdf`, `61a7862`, `ef24e8f`, `9ce9bd2`, `ec91c6a`, `9d10771` and `b7c6bbf` (counting 22 for `9ce9bd2`). These are the counts the messages state; they are not re-run here.

## Benchmark: what evicting a stalled replica frees

`kernel/scripts/bench-gc.mjs` replays one seeded history through the built kernel (`kernel/dist`) and reports what garbage collection holds and frees. Run it with `cd kernel && npm run bench:gc` (it builds first). The script plays the coordinator's part with the kernel's own functions (`computeStableFrontier`, `removeReplica`); it is not the browser app. The same history is replayed four ways: with no GC at all, with one replica stalled and never evicted, with that replica evicted, and with nobody stalled. The numbers below are the script's output, pasted from a run on 2026-11-28; only the run times change from run to run. The script checks its own results and exits with an error if one fails (GC safety against the replicas' real version vectors, an unchanged visible list, an unchanged tombstone count, the log holding no dropped payload).
Node v22.17.0, seed 20261128, 2,000 operations (40% deletes, 100-character payloads), 3 replicas. c.0 is live for the first 200 operations and then stalls (sends and receives nothing). Numbers are read from survivor a.0. Cutoff used for the eviction: 71. Eviction step (membership change + GC pass): 2.6 ms.

| run | tombstones (structure kept) | visible items | payloads reclaimed | estimated payload bytes held in the sequence | estimated payload bytes held in the operation log | estimated bytes saved | run time (ms) |
|---|---|---|---|---|---|---|---|
| no GC at all | 791 | 418 | 0 of 791 | 134,199 | 134,199 | 0 | 157.6 |
| c stalled, never evicted (= before the eviction) | 791 | 418 | 78 of 791 | 125,541 | 125,541 | 8,658 | 161.1 |
| c stalled, then exorcised (after the eviction) | 791 | 418 | 791 of 791 | 46,398 | 46,398 | 87,801 | 167.2 |
| nobody stalled (reference) | 791 | 418 | 791 of 791 | 46,398 | 46,398 | 87,801 | 147.4 |

Eviction freed 79,143 of 125,541 estimated payload bytes held in the sequence (63.0%) and 79,143 of 125,541 in the operation log (63.0%). The tombstone count stayed at 791: Stage 1 GC reclaims payloads, not structure.

Estimated bytes are the JSON length of each payload (`estimatePayloadSize`), not memory. The sequence and the log share the same payload objects, so the two byte columns are not added together. Run times depend on the machine; every other number is the same on every run.

Built-in checks:
- pass: the visible list is identical in all four runs (GC changes only what is held, never what is shown)
- pass: a.0 and b.0 hold the same list after the eviction
- pass: the eviction did not change the tombstone count (structure is kept)
- pass: nothing was reclaimed in the "no GC" run
- pass: GC safety, checked against the replicas' real version vectors: no payload was reclaimed unless every active member had applied a delete of it (all four runs, and the stalled replica counts as active until it is evicted)
- pass: while c is stalled and not evicted, fewer payloads are reclaimed than when nobody is stalled
- pass: the eviction reclaimed payloads and freed estimated bytes
- pass: after the eviction the stalled run holds exactly what the nobody-stalled run holds
- pass: the operation log keeps no payload that the sequence has dropped (log redaction, design decision D-A)

What this shows and does not show:

- While `c.0` is stalled and not evicted, only payloads whose delete `c.0` applied before it stalled can be reclaimed (78 of 791). After it is exorcised, all 791 are, and the stalled run ends with exactly what the run in which nobody stalled holds.
- The tombstones are not freed: Stage 1 GC reclaims payloads only. The structural nodes stay, so the tombstone count never goes down.
- The unit is estimated bytes (JSON length of the payload), which is not the memory a browser uses. The sequence and the log hold the same payload objects, so the two byte columns are not added together.
- It is one seeded scenario with 3 replicas and 100-character payloads, in one process, with full delivery between live replicas. It says nothing about other workloads, network loss, or large documents.

### Second scenario: stroke-sized payloads

The same script with `npm run bench:gc -- --payload 1900` (in PowerShell, quote the separator: `npm run bench:gc '--' --payload 1900`, because PowerShell removes a bare `--`): each payload is 1,900 characters, about one Whiteboard Scribble stroke (in the browser run, 100 Scribble strokes were about 191,000 estimated bytes). Output from a run on 2026-11-29 (the scenario line, the table and the summary; all nine built-in checks passed, as above):

Node v22.17.0, seed 20261128, 2,000 operations (40% deletes, 1900-character payloads), 3 replicas. c.0 is live for the first 200 operations and then stalls (sends and receives nothing). Numbers are read from survivor a.0. Cutoff used for the eviction: 69. Eviction step (membership change + GC pass): 7.3 ms.

| run | tombstones (structure kept) | visible items | payloads reclaimed | estimated payload bytes held in the sequence | estimated payload bytes held in the operation log | estimated bytes saved | run time (ms) |
|---|---|---|---|---|---|---|---|
| no GC at all | 783 | 434 | 0 of 783 | 2,325,687 | 2,325,687 | 0 | 748.2 |
| c stalled, never evicted (= before the eviction) | 783 | 434 | 75 of 783 | 2,182,362 | 2,182,362 | 143,325 | 617.7 |
| c stalled, then exorcised (after the eviction) | 783 | 434 | 783 of 783 | 829,374 | 829,374 | 1,496,313 | 630.6 |
| nobody stalled (reference) | 783 | 434 | 783 of 783 | 829,374 | 829,374 | 1,496,313 | 601.8 |

Eviction freed 1,352,988 of 2,182,362 estimated payload bytes held in the sequence (62.0%) and 1,352,988 of 2,182,362 in the operation log (62.0%). The tombstone count stayed at 783: Stage 1 GC reclaims payloads, not structure.

The payload text is drawn from the same seeded generator as the edits, so a larger payload also changes which edits happen (783 tombstones here, 791 above). The two tables are two scenarios, not one history at two payload sizes. In both, the eviction freed about the same share (62.0% and 63.0%); with larger payloads the same share is far more bytes (1,352,988 here, 79,143 above).

## Specification

Full specification documents are in `.kiro/specs/crdt-kernel/`:

- `requirements.md`: the formal requirements
- `design.md`: algorithms, data structures and invariants
- `tasks.md`: 80 implementation tasks in 10 phases

## Known limitations

- A single trusted coordinator (no consensus protocol).
- No Stage 2 GC: tombstones are retained forever; only payloads are reclaimed.
- No sharding: every replica holds the whole document.
- Sequence (RGA) only: no maps, sets or counters.
- An evicted peer cannot merge old edits beyond its cutoff; it must rejoin from a snapshot as a new replica.
- The kernel assumes replicas do not forge or alter operations. For example, `applyInsert` ignores a second operation that reuses an existing ID even if its contents differ. That is correct for honest replicas but gives no protection against a buggy or malicious peer. The coordinator's frontier likewise assumes replicas report their version vectors honestly. The kernel also does not limit the size of the dependency buffer: a peer that sends many operations with a gap before them makes all of them stay buffered (5,000 were tried), so it assumes peers are honest. A peer that sends an operation at the Lamport limit stops other replicas from creating local operations.
- A replica that loses its state must come back with a new replica ID. If it reused its old ID, it would issue Op IDs that already exist (for example `alice:1` again, with different content); other replicas drop those as duplicates and silently diverge. The demo apps therefore create a new replica ID on every page load and never store it.
- A replica restored from a snapshot starts a fresh operation log, so it can only answer a hello with operations after the snapshot point.
- The reclaimed-bytes numbers are estimates: the JSON length of a payload, not measured memory.
- The demo apps sync through `BroadcastChannel`: tabs of one browser on one origin. Other browsers and devices are not connected, and nothing is stored between page loads.
- The multi-replica convergence tests use at most 3 replicas (the replica lists in `kernel/tests/support/history.ts`, `kernel/tests/crdt.properties.test.ts`, `kernel/tests/rga.properties.test.ts` and `coordinator/tests/chaos.integration.test.ts` have three names); 5 and 10 or more are not covered (task KER-067 is open).
- Educational scope: not optimized for production performance.

## Prior art

crdt.tech, the RGA paper (Roh et al.), Kleppmann and Beresford's JSON CRDT paper, Shapiro et al.'s CRDT paper, Yjs, Automerge and Loro. This project is an independent, from-scratch implementation for learning.

## License

MIT. See [LICENSE](LICENSE). Copyright 2026 Keerthivasan S.
