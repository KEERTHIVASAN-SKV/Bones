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

## Build a third app on Bones

No third app is planned for this submission (`.kiro/specs/demo-apps/requirements.md` lists it under "Out of scope"). These are the extension points, read from the two apps:

- **The app supplies `src/model.ts`:** its value type and validator (`Item` and `isItem` in the Checklist, `Stroke` and `isStroke` in the Whiteboard), its channel name (`CHANNEL_NAME`) and its rejoin storage key (`REJOIN_STORAGE_KEY`).
- **Its pages:** `src/session.ts` (one replica and one sync per page: `createBroadcastTransport`, `createRejoinSession`, `startSync`), `src/controlSession.ts` (`startCoordinator` on the same channel), the views `src/App.tsx`, `src/GraveyardPanel.tsx` (renders `panelModel`) and `src/ControlApp.tsx`, the entries `src/main.tsx` and `src/control.tsx` (both import `@bones/app-kit/theme.css`), and `index.html` and `control.html`.
- **Its build setup:** `vite.config.ts` (the `BASE_PATH` check, aliases for `@bones/kernel`, `@bones/coordinator`, `@bones/app-kit`, `@bones/app-kit/testing` and `@bones/app-kit/theme.css`, and both pages as inputs), `tsconfig.json` (its `paths`), and `package.json`, `package-lock.json` and `.npmrc` copied from an existing app and renamed (no new dependencies).
- **It gets** from `shared/` (`@bones/app-kit`) the transport, the wire protocol, sync, rejoin, the panel model, the coordinator adapter and `theme.css`; from `kernel/` the CRDT; from `coordinator/` the decision core.

Wiring it in (these files are not changed here):

- `.github/workflows/ci.yml`: a job like `whiteboard`: `npm ci`, `npm test` and `npm run build` in the app's folder, with its `package-lock.json` as the `cache-dependency-path`.
- `.github/workflows/pages.yml`: its `package-lock.json` added to `cache-dependency-path`, then `npm ci`, `npm test` and `npm run build` in its folder with `BASE_PATH: /${{ github.event.repository.name }}/<name>/`.
- `scripts/assemble-site.mjs`: it copies every `apps/<name>/dist` that has an `index.html` by itself, but the app needs an entry in `APPS` (title, text and its control page). Without one, the landing page has no link to the app's control page and the script's self-check exits 1 (tried on a copy of the script outside the repo).

`ControlApp.tsx` is identical in both apps today, and so are `control.tsx`, `controlSession.ts` and `main.tsx` (same SHA-256). They are copied rather than shared, because `shared/` holds no React (see "No React here, on purpose" above).
