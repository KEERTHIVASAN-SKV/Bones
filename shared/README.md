# Shared app logic (`@bones/app-kit`)

The logic both Bones demo apps use (task DA-11 in `.kiro/specs/demo-apps/tasks.md`, design "Shared code"). The apps import it through a Vite alias, like the kernel. It is not published.

| File | Role |
|------|------|
| `src/transport.ts` | a thin wrapper over `BroadcastChannel`; the channel name is required (each app has its own) |
| `src/protocol.ts` | the wire format: one place that encodes and parses every message (untrusted input) |
| `src/sync.ts` | `startSync(crdt, transport)`: broadcasts local operations, applies received ones, answers hellos, carries the coordinator's messages to the kernel, pause (stall) |
| `src/rejoin.ts` | Rejoin over the wire: who answers a `snapshot-request`, and which `snapshot` the exorcised tab keeps |
| `src/rejoinSession.ts` | Rejoin across the reload, under the app's own `sessionStorage` key (`createRejoinSession(key)`) |
| `src/panel.ts` | `panelModel`: the Graveyard panel's numbers, for any value type |
| `src/coordinatorAdapter.ts` | runs the pure coordinator core (`coordinator/src/core.ts`) on a transport with an injected clock |
| `src/replica.ts` | replica IDs (`newReplicaId`, `nextIncarnation`), `createReplica<T>`, `visibleValues(crdt, isValue)` |
| `src/test-support.ts` | in-memory test networks; imported as `@bones/app-kit/testing`, never by app code |
| `src/test-items.ts` | a value type for these tests only (the same rules as the Checklist's item) |

**No React here, on purpose.** Vite resolves a bare `react` import from the importing file's folder upward, so a component in `shared/` would not find the app's React, and giving `shared/` its own copy would load React twice and break hooks. The React views (`GraveyardPanel.tsx`, `ControlApp.tsx`) are therefore copied into each app.

What each app supplies: its value type and validator (`isItem`, `isStroke`), its channel name (`bones-checklist`, `bones-whiteboard`) and its rejoin storage key.

```bash
cd shared
npm ci
npm run typecheck
npm test          # 211 tests
```
