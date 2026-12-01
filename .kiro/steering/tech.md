# CRDT Kernel — Technical Stack & Conventions

## Build, Test, and Runtime Stack

| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Language** | TypeScript 5.x (strict mode) | Type safety for complex distributed algorithms |
| **Runtime** | Node.js 20+ for the kernel and coordinator tests; Node 22.12+ for `shared/` and the apps (Vitest 5); browsers run the apps | CI uses Node 22 for every job |
| **Package Manager** | npm, one `package.json` and lock file per folder (no workspaces) | Each folder installs and tests on its own; aliases join them |
| **Build Tool** | `tsc` for the kernel (`kernel/dist`); Vite 8 for the two apps | The kernel is a plain library; the apps need a dev server and a bundle |
| **Test Framework** | Vitest 2.0.5 (kernel, coordinator), Vitest 5.1.0 (`shared/`, apps) | Pinned; see STATUS.md finding A5 for why the apps use 5.1.0 |
| **Property Testing** | fast-check 3.19.0 | Seeded property-based tests in `kernel/tests/*.properties.test.ts` |
| **Assertions** | Vitest `expect()` | Built-in; no extra dependency |
| **Web Transport** | BroadcastChannel only: windows of one browser, one origin | The demo is same-browser; see "Not built" |
| **Storage** | None. `sessionStorage` is used only to carry a Rejoin snapshot across one reload | See "Not built" |
| **UI Framework** | React 18.3.1 + TypeScript, in each app (not in `shared/`) | A second React copy would break hooks (`shared/README.md`) |
| **Hosting** | GitHub Pages, built by `.github/workflows/pages.yml` | Static files only; no server |

## Not built (planned in early drafts, not in the repo)

- WebSocket or WebRTC transport, and anything that connects different browsers or devices.
- Persistence (IndexedDB or files): closing every window loses the document.
- A Node.js coordinator service: the coordinator core runs in the browser on each app's control page.
- Stage 2 GC (removing tombstones), and data types other than the RGA sequence.
- The `kernel/testing/` helpers (deterministic network, arbitraries, fixtures, builders): tests use seeded helpers inside the test files and `kernel/tests/support/history.ts` instead.

## Directory Structure (as it is in the repo)

```
/Bones (repo root)
├── LICENSE, README.md, STATUS.md    # MIT licence; overview; the single status document
├── BONES_PROJECT_SPEC.md            # the project brief
├── .gitignore                       # never ignores .kiro/
├── .kiro/
│   ├── specs/crdt-kernel/           # kernel requirements, design (8 algorithms), tasks (KER-001 to KER-080)
│   ├── specs/demo-apps/             # the two apps and the coordinator: requirements, design, tasks (DA-*)
│   ├── steering/                    # product.md, tech.md (this file), submission.md
│   └── hooks/                       # kernel-purity-guard, kernel-quality-gate, submission-check, task-done-bookkeeping, claims-guard
├── kernel/                          # pure CRDT kernel (no DOM, network, storage, clock, randomness)
│   ├── src/                         # index, types, rga, vv, oplog, buffer, membership, gc, snapshot, crdt, utils, events
│   ├── tests/                       # 29 test files: unit tests, *.properties.test.ts, support/history.ts
│   └── scripts/bench-gc.mjs         # the GC benchmark (reads kernel/dist; `npm run bench:gc`)
├── coordinator/                     # pure decision core: membership, frontier, manual two-phase eviction
│   ├── src/core.ts, src/index.ts
│   └── tests/                       # core, eviction, integration and the whole-stack chaos test
├── shared/                          # @bones/app-kit: the apps' logic, no React (transport, protocol, sync,
│   └── src/                         #   rejoin, rejoinSession, panel model, coordinatorAdapter, replica, test-support)
├── apps/
│   ├── cursed-checklist/            # Vite + React: index.html (app) and control.html (coordinator)
│   │   └── src/                     # model, stress, session, controlSession, App, GraveyardPanel, ControlApp
│   └── graveyard-whiteboard/        # Vite + React: index.html (app) and control.html (coordinator)
│       └── src/                     # model, scribble, Board, session, controlSession, App, GraveyardPanel, ControlApp
├── scripts/                         # check-purity, check-submission, check-claims (+ its node:test file), quality-gate, assemble-site (Pages)
├── docs/archive/                    # older status documents, history only
└── .github/workflows/               # ci.yml (kernel, coordinator, shared, checklist, whiteboard), pages.yml
```

There is no root `package.json`: each folder has its own. The apps, `shared/` and the coordinator import the kernel (and each other) from source through aliases in `vite.config.ts`, `vitest.config.ts` and `tsconfig.json` paths (`@bones/kernel`, `@bones/coordinator`, `@bones/app-kit`).

## Code Style & Conventions

### Naming & Identifiers

- **Op IDs** — use canonical string format: `` `${replicaId}:${seq}` `` everywhere (type: `OpIdKey`)
  - Never convert to/from objects; use strings directly for Map keys, Set members, serialization
- **Replica IDs** — strings of letters, digits, `_`, `.` and `-` (never `:`, which separates the seq in an Op ID), in the form `site.incarnation`; the apps use `tab-<8 hex>.0`, and a rejoining tab takes the next incarnation (`.1`); see `isValidReplicaId` in `kernel/src/utils.ts`
- **Lamport timestamps** — numbers, monotonically increasing per replica
- **Sequences** — numbers, contiguous from 1 upward per replica

### Determinism Rules (KERNEL PURITY)

- **No `Date.now()`, `new Date()`, `Math.random()`** in `/kernel/src/` — ever
- **No async I/O, network, storage** in `/kernel/src/` — pure functions only
- **No DOM, CSS, global state** in `/kernel/src/` — transport layer and apps handle these
- **String comparison only** for Op ID tie-breaking — use `a < b ? -1 : a > b ? 1 : 0`, never `localeCompare()`
- **Immutability default** — return new objects; document any copy-on-write (COW) patterns

### Type Definitions

```typescript
// Canonical Op ID representation (everywhere)
type OpIdKey = `${string}:${number}`;

// Core types (in types.ts)
interface Operation<T> {
  id: OpIdKey;  // NOT an object, always a string
  type: 'insert' | 'delete';
  anchor?: OpIdKey;        // insert: position after
  target?: OpIdKey;        // delete: which element
  value?: T;               // insert only
  lamport: number;         // Lamport timestamp
  replicaId: string;
  // epoch field is diagnostic-only (not used for fencing)
  epoch?: number;
}

interface Element<T> {
  id: OpIdKey;
  anchor: OpIdKey | undefined;  // parent in the RGA tree (undefined = HEAD); never changes
  lamport: number;
  value?: T;
  deleted: boolean;
  deletedAt?: OpIdKey;
  payloadReclaimed: boolean;
}

type VersionVector = Map<string, number>;  // replicaId → highest CONTIGUOUS applied seq
type OpIdKey = `${string}:${number}`;
```

The per-replica sequence number is the `seq` part of `Operation.id`; read it with `parseOpId(op.id)`. There is no separate `seq` field.

### RGA Ordering Rule (source of truth)

The RGA is a **tree**: each element is a child of its `anchor` (or of HEAD). The visible/structural order is a **depth-first, pre-order traversal** of that tree. Children of the same parent are ordered **newest first**: higher `(lamport, replicaId)` comes first, comparing `lamport` numerically and then `replicaId` by code unit (never `localeCompare`).

- A local insert has the highest Lamport value the replica has seen, so it becomes the first child of its anchor and lands **immediately after** the anchor (this is what makes "insert at visible index k lands at k" hold, Requirement 1.8).
- An element's whole subtree stays contiguous. A concurrent sibling is never placed inside another sibling's subtree.
- Traversal must be iterative (explicit stack), not recursive: typing a long string creates a chain as deep as the string.
- This matches the standard RGA rule in requirements.md §1.3. An earlier draft of design.md scanned oldest-first; that ordering puts a middle insert after its anchor's existing children and was removed (see docs/archive/SPEC_REVIEW_FIXES_APPLIED.md, "Correctness cases").

### Type Mapping (design.md drafts → `kernel/src/types.ts`)

`types.ts` and this file are the source of truth. Older drafts of design.md/requirements.md used the names on the left.

| Earlier draft | Now |
|---------------|-----|
| `OpId` object `{ replicaId, seq }` | `OpIdKey` string `` `${replicaId}:${seq}` `` |
| `Operation.replicaId` + `Operation.seq` (no `id`) | `Operation.id` (OpIdKey) + `Operation.replicaId`; seq = `parseOpId(id).seq` |
| `Operation.anchorId` | `Operation.anchor` |
| `Operation.elementId` | `Operation.target` |
| `Element.epoch` | removed (epoch is diagnostic-only, kept on `Operation.epoch`) |
| (none) | `Element.anchor` (new; required for tree order and snapshots) |
| `MembershipView.activeReplicas` | `MembershipView.activeMembers` |
| (cutoffs kept separately) | `MembershipView.evictedMembers: Map<replicaId, cutoff>` |
| `GCStats { bytesReclaimed, tombstonesRetained, reclaimableOps }` | `GCStats { tombstoneCount, payloadsReclaimed, bytesSaved, replicasEvicted, stableFrontier }` |
| `Snapshot { sequence, vv, membership, metadata }` | `Snapshot { elements, vv, membership (MembershipView), lamportClock, replicaId, gcStats?, stableFrontier? }` (no wall-clock field) |
| `OperationBuffer { buffer, missingOps }` | `OperationBuffer { ops, missing }` |

### CRDT API Signature

```typescript
class CRDT<T> {
  constructor(replicaId: string);

  // Local operations (replicaId already known)
  insert(anchorId: OpIdKey | undefined, value: T): Operation<T>;
  delete(elementId: OpIdKey): Operation<T>;

  // Apply any op (local ops go through the same pipeline). Malformed op: TypeError, state untouched.
  // status: 'applied' | 'buffered' | 'duplicate' | 'fenced'
  applyOp(op: Operation<T>): ApplyResult;

  // Queries (read-only)
  getSequence(): Element<T>[];
  getVV(): VersionVector;
  getMembershipView(): MembershipView;
  isElementDeleted(elementId: OpIdKey): boolean;
  isCausallyStable(opId: OpIdKey): boolean;
  getStableFrontier(): VersionVector;
  getGCStats(): GCStats;
  // Also implemented: readonly replicaId; getOps() (the applied-op log); getPendingCount(); getLamportClock()

  // Events
  on(event: 'sequenceChanged' | 'membershipChanged' | 'gcEvent', cb: () => void): void;
  off(event: string, cb: () => void): void;

  // Snapshots
  snapshot(): Snapshot<T>;
  // Restores state only; post-snapshot ops must then go through applyOp().
  // `replicaId` defaults to snapshot.replicaId (restart of the same replica).
  // A rejoining evicted replica MUST pass a NEW replicaId (new incarnation).
  static fromSnapshot(snapshot: Snapshot<T>, replicaId?: string): CRDT<T>;
}
```

### JSDoc Requirements

- **All public methods** must have JSDoc with `@param`, `@returns`, `@throws` (if applicable)
- **All type definitions** must have JSDoc describing semantics (e.g., "immutable", "causally stable", "stable frontier = min(active members)")
- **All algorithms** must reference the design doc (e.g., `// Algorithm 3 (applyOp) from design.md`)

### Testing Conventions

- **Unit tests** use inline seeding: `fc.seed(12345)` passed to property generators
- **Deterministic network** uses seeded RNG for message ordering
- **Each PBT property** should run ≥100 iterations (the property files use 150 or 200; one property in `crdt.properties.test.ts` runs 80); shrinking must produce minimal examples. Today: 60 seeded fast-check assertions (`fc.assert`): 47 in the six `kernel/tests/*.properties.test.ts` files and 13 more inside four unit-test files (100, 200 or 500 runs; README.md, "Property tests", lists every file); design.md specifies 18 properties, and STATUS.md (S4) records how they were collapsed
- **No flaky timeouts** — use deterministic clock or condition checks instead

## Code Quality Gates

- **TypeScript strict mode** enabled (no `any`, no implicit `any`)
- **ESLint** passes on all source files
- **Test coverage** > 85% for core modules (`/kernel/src/`)
- **No `console.log` in production code** (tests & demos okay)
- **All dependencies pinned** to exact versions (no `^`, no `~`)

## How Kiro Specs & Steering Work Here

- **specs/** — `crdt-kernel/`: requirements (numbered sections 1 to 18; 16 is skipped), design (8 algorithms, 18 specified properties), tasks KER-001 to KER-080; `demo-apps/`: the apps, the coordinator and the gates A to E
- **steering/** — this file (stack and conventions), product.md (framing), submission.md (submission and honest-claims rules)
- **hooks/** — `kernel-purity-guard` (PostFileSave on kernel/src and coordinator/src/core.ts: `scripts/check-purity.mjs`), `kernel-quality-gate` (Stop: `scripts/quality-gate.mjs --hook`), `submission-check` (SessionStart: `scripts/check-submission.mjs`), `task-done-bookkeeping` (PostTaskExec: asks the agent to run the gate, tick honestly, update STATUS.md and commit), `claims-guard` (PostFileSave on `*.md`: `scripts/check-claims.mjs`)
- Kiro agent uses all three to guide implementation and catch deviations early
