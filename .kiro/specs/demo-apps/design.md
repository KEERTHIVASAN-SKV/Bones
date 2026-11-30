# Demo Apps Design

How the apps and the coordinator are built so that the demo script in `requirements.md` works. The kernel's design is in `.kiro/specs/crdt-kernel/design.md`.

## Components

```
kernel/src            pure CRDT (no DOM, network, storage, clock)
shared/               LOGIC ONLY: transport, protocol, sync, rejoin, panel model, coordinator adapter, test networks   (S5; see "Shared code")
coordinator/src/core  pure coordinator logic: membership, acks, frontier, eviction   (S6)
apps/cursed-checklist   Vite app: main page + /control page, channel "bones-checklist"
apps/graveyard-whiteboard   Vite app: main page + /control page, channel "bones-whiteboard"
```

Apps and `shared/` import the kernel and the coordinator core through Vite aliases (no package publishing). The Checklist already imports the kernel this way. Each app keeps its own folder, as the hackathon requires; `shared/` is extracted only once the Checklist flow works (it did on Nov 28), so nothing is shared before it is needed.

## Shared code (DA-11)

`shared/` (alias `@bones/app-kit`) holds the modules that do not depend on the app's value type or on React: `transport`, `protocol`, `sync`, `rejoin`, the panel MODEL (`panelModel`), `coordinatorAdapter`, `test-support` (as `@bones/app-kit/testing`), and the generic parts of `replica` (`newReplicaId`, `nextIncarnation`, `createReplica<T>`, `visibleValues`) and of `rejoinSession` (`createRejoinSession(key)`). As built (Nov 29), `controlSession` and the load buttons (the Checklist's Stress, the Whiteboard's Scribble) stay in each app: the first names the app's channel and the second makes the app's values. Three things become parameters: the channel name, the rejoin storage key, and the value validator (`isItem` for the Checklist, `isStroke` for the Whiteboard).

**React stays in each app** (`App.tsx`, `main.tsx`, `session.ts`, `GraveyardPanel.tsx`, `ControlApp.tsx`, `control.tsx`), copied, not shared. Reason: Vite resolves a bare `react` import from the importing file's folder upward, so a component under `shared/` would not find the app's React, and giving `shared/` its own React would load two copies and break hooks ("Invalid hook call"). The kernel never hit this because it has no dependencies. Shared components would need `resolve.dedupe` and aliases for `react`, `react-dom` and `react/jsx-runtime`; that is out of scope.

`shared/` has its own `package.json`, `tsconfig.json`, `vitest.config.ts` and CI job, like the coordinator. Timebox: 2 hours. If the move is still red after 30 minutes of fixing, revert and copy the files into the Whiteboard instead, and say so in the README.

## Whiteboard (DA-12)

- **Model** (`src/model.ts`): `Stroke = { color, width, points }`, `isStroke(value)` with the rules of R8.5, `MAX_POINTS = 400`, `COORD_MAX = 1000`.
- **Drawing:** pointer events with `setPointerCapture`, `touch-action: none` on the canvas. Points are converted to logical units (0 to 1000) on input. A point is kept only if it is more than 2 units from the last kept point; if there are still more than `MAX_POINTS`, they are decimated evenly (first and last kept). A stroke with one point becomes two identical points (a dot). The in-progress stroke is drawn locally only. On `pointerup` the stroke is inserted after the last visible element (`crdt.insert(last?.id, stroke)`), so it draws on top, and sent with `sync.sendOp`.
- **Rendering:** on every `sequenceChanged`, clear the canvas and draw every visible element whose value passes `isStroke`, in sequence order, scaled from logical units to the canvas size (and the device pixel ratio). A few hundred strokes redraw fast enough.
- **Undo:** delete the newest visible stroke whose element ID starts with `crdt.replicaId + ':'`.
- **Scribble:** about 100 random-walk strokes of about 150 points, inserted in batches of 10 with `setTimeout(…, 0)` between batches, through the same insert-and-send path; then **Bury all** deletes every visible stroke the same way. The panel's numbers move exactly as with the Checklist's Stress.
- **Wiring:** channel `bones-whiteboard`, rejoin key `bones-whiteboard-rejoin`, Vite `base` from `BASE_PATH` (`/<repo>/graveyard-whiteboard/` in Pages), a second entry `control.html` (same origin, so it shares the channel), aliases for the kernel, the coordinator core and `@bones/app-kit`. `ci.yml` gets a Whiteboard job (test, build); `pages.yml` builds it next to the Checklist; `scripts/assemble-site.mjs` already lays out both.
- **Panel and control page:** the same `GraveyardPanel` and `ControlApp` as the Checklist (copied React views over the shared model). The panel's Stress button is replaced by Scribble.

## Coordinator

The coordinator logic is a **pure core** with two thin adapters (S6):

- `coordinator/src/core.ts`: state is the epoch, the active set, the evicted map with cutoffs, the last acknowledged version vector per member and a last-heard time supplied by the caller. Functions: `onHello`, `frontier`, `evict`. No timers, no I/O, no clock reads; the caller passes `now`.
- Adapter 1, in the browser: the `/control` page of each app, using the core over the same `BroadcastChannel` as the app tabs. It is a second page **inside each app** because `BroadcastChannel` only connects pages of the same origin (a coordinator on another origin could not reach the tabs).
- Adapter 2, Node: the existing `coordinator/` service folder, for a future WebSocket transport. Not on the demo path.

Rules:

- A **hello** is the acknowledgement of a member's version vector. A hello from an unknown, not-evicted replica adds it to the active set (epoch + 1). A hello from an evicted replica is answered with a rejection carrying the current epoch. A hello at a stale epoch is NOT an acknowledgement: it is answered with the current view. No replica is joined while an eviction is being prepared (a newcomer was not asked to freeze the target); it retries on its next hello.
- `frontier` is the kernel's `stableFrontier` over **active members only**, with an empty vector for a member that has not acknowledged.
- Eviction is manual and two-phase (kernel spec, section 10.3). `startEviction(target)` asks the survivors to freeze the target; each survivor calls `crdt.holdAuthor(target)` and replies with the contiguous seq it returns; when every survivor has replied the cutoff is the **max** of the replies (never derived from time) and the view is published. The eviction is then **pending** until every active member's acknowledged vector holds the target's operations up to the cutoff. That hello **is** the `evict-confirm`, so there is no confirm message; `getStatus` lists who is still backfilling. The first reply of a survivor wins, so a repeated reply cannot inflate the cutoff.
- `abortEviction()` backs out of a prepare that cannot finish (a stalled survivor): the survivors release the target and the operator can exorcise the stalled one instead.
- Retries need no timers in the core: a survivor that has not replied is asked again when it says hello, and the frontier is re-broadcast on a hello at most every `frontierResendMs` (default 3 s), so a lost message cannot strand garbage collection.
- No automatic eviction. A member that has been silent is only shown as stalled.
- Limits: the core keeps its state in memory, so reloading the control page resets the coordinator (open tabs keep their view; keep the control page open). A tab that is reloaded gets a new replica ID and leaves its old ID behind as a silent member that holds the frontier back until it is exorcised.

## Wire format v2

Every message is a JSON string. Everything received is untrusted: parsed in `try/catch`, malformed input ignored, never thrown.

```
{ t: 'op',       op: '<serializeOp output>' }
{ t: 'hello',    from: '<replicaId>', epoch: <number>, vv: { <replicaId>: <seq> } }   // also the ack
{ t: 'view',     view: <serialized membership view> }                                 // from the coordinator
{ t: 'frontier', epoch: <number>, vv: { <replicaId>: <seq> } }                        // from the coordinator
{ t: 'prepare',  target: '<replicaId>', epoch: <number> }                             // from the coordinator: survivors freeze the target
{ t: 'prepared', from: '<replicaId>', target: '<replicaId>', epoch: <number>, seq: <number> }   // a survivor's reply
{ t: 'release',  target: '<replicaId>' }                                              // from the coordinator: an eviction was aborted
{ t: 'rejected', to: '<replicaId>', epoch: <number> }                                 // from the coordinator: a control message was refused
{ t: 'snapshot-request', from: '<old replicaId>' }                                    // an exorcised tab asks to rejoin
{ t: 'snapshot', to: '<old replicaId>', snap: '<serializeSnapshot output>' }          // a surviving tab's answer
```

**Rejoin (DA-9).** `snapshot-request` and `snapshot` go tab to tab; the coordinator ignores them. A tab answers only if it is an active member in its own view, is not paused, and its view shows the requester as evicted. It waits a random 0 to 300 ms and drops its answer if it hears another answer to the same requester first. The requester validates the first answer with `deserializeSnapshot` (the kernel checks everything; the snapshot came from another script) and requires it to show its own old ID as evicted; it then stores the string in `sessionStorage` and reloads. At startup the page restores it with `CRDT.fromSnapshot(snapshot, nextIncarnation(oldId))` (`tab-1a2b3c4d.0` becomes `.1`), after removing the stored copy, and the new ID joins through its first hello, like any new tab. Rejected: swapping the `crdt` object under React while the page runs. No kernel or coordinator change.

`prepare`, `prepared` and `release` are additions to the Nov 26 plan's list of messages. Requirement 10.3 and KER-77 need a prepare round (the survivors must freeze the target and report their seq, otherwise a live target splits them), and the plan's `hello` cannot carry that. There is still no separate confirm message.

- A tab applies a `view` with `crdt.updateMembership(view)` (ignores a non-increasing epoch) and a `frontier` with `crdt.updateStableFrontier(vv)` **only if** its epoch equals the tab's current epoch (kernel requirement 11.8).
- Control messages are fenced by epoch and membership, edit operations by author and cutoff. The two mechanisms are never mixed (kernel requirement 10.0).
- Any script on the same origin can post a `view` or `frontier`. The README keeps the "honest peers" assumption.

## Stall, stress, rejoin

- `Sync.pause()` / `resume()`: a paused sync sends and receives nothing and keeps counting local edits that were not sent. No timers are used to fake staleness.
- Stress: 200 items of about 100 characters, then bury all, through the same code path as user clicks.
- Rejoin (built, DA-9; see "Wire format v2"): the evicted tab asks a surviving tab for a snapshot, reloads, and restores with `CRDT.fromSnapshot(snapshot, newReplicaId)` under `tab-xxxx.1`, then feeds every later operation through `applyOp`. A replica restored from a snapshot starts a fresh operation log, so it can only answer a hello with operations after the snapshot point (a README limitation).

## Graveyard panel

Reads kernel queries only: `getAllElements()` (tombstones), `getGCStats()` (payloads reclaimed, bytes saved, replicas evicted, frontier), `getMembershipView()`. Labels: `tombstones (structure kept)`, `estimated payload bytes reclaimed` (JSON length, not memory), `stable frontier`, `epoch`, `members`, `evicted`. "Bytes saved" counts payload cleared from **both** the sequence and the operation log (kernel decision D-A).

## Package (DA-13, R11 and R12)

- **Landing page (DA-13a):** `scripts/assemble-site.mjs` writes `_site/index.html`. Three lines go at the top: open a control page first, then the app in two more windows of this browser; the direct links to both apps and both control pages (already listed); windows sync inside one browser (simulated network, no server). The script checks the HTML it wrote and exits 1 if any of the three lines is missing. Plain HTML, no dependency.
- **Design pass (DA-13b):** CSS and markup only, no behaviour change. One stylesheet, `shared/src/theme.css`, imported by both apps through the alias `@bones/app-kit/theme.css` (a CSS file has no bare imports, so the React rule of "Shared code" does not apply). The panel's `dl` keeps its `dt`/`dd` pairs and its label texts; the three story numbers get a large type size; the reclaimed-bytes value replays a short CSS animation (under 1 second) when it changes, by giving the element a new React `key`.
- **Claims guard (DA-13c):** `scripts/check-claims.mjs` scans `README.md`, `STATUS.md`, `apps/*/README.md` and `docs/submission/*.md` and exits 1 on a forbidden phrase outside a negation. Its test uses Node's built-in `node:test` (no dependency). A Kiro hook `claims-guard` runs it on PostFileSave of a `.md` file; CI runs it too. `scripts/check-submission.mjs` also fails if the README has no "Known limitations" section or if `.kiro/steering/product.md` contains "BONES track".
- **Submission drafts (DA-13d):** `docs/submission/KIRO_WRITEUP.md` and `docs/submission/DEMO_SCRIPT.md`. Every concrete claim cites a file or a commit; anything without evidence is marked "NO EVIDENCE". Numbers only from commands run in this repo.
- **Final check (DA-13e):** a fresh clone runs every CI command, the checks and the benchmark; STATUS.md records the commit, the date and the printed counts. It does not change any gate to "verified on the deployed URL".

## Deploy

GitHub Pages through GitHub Actions: check out the whole repo (the aliases read `../../kernel`), Node 22, build each app with its own Vite `base` (its sub-path), publish. Verify the exact workflow steps against the current GitHub Pages documentation before relying on them. Each night the demo script runs on the deployed URL.

## Risks

| Risk | Handling |
|------|----------|
| Background tabs throttle timers, so a hidden tab's hello can slow to once a minute. | Record in two separate windows; make "stall" an explicit button. |
| `BroadcastChannel` is same-origin only. | `/control` is a page inside each app. Each app has its own channel name. |
| Deploying late means failing late. | Deploy the Checklist on day 2, then nightly. |
