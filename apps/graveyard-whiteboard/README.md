# Graveyard Whiteboard

Collaborative drawing board built on the Bones CRDT kernel (`/kernel`). Every stroke is one CRDT element. Undo buries a stroke: it becomes a tombstone, and the Graveyard panel shows when its points are reclaimed. Task DA-12 in `.kiro/specs/demo-apps/tasks.md` (KER-079 in the kernel task list); the spec is requirement R8 in `.kiro/specs/demo-apps/requirements.md` and the "Whiteboard" section of `.kiro/specs/demo-apps/design.md`, written before the code.

This is one of the two separate application folders required by the Skeleton Crew category (the other is `apps/cursed-checklist`).

## What works today

- Draw with the mouse, a pen or a finger. A stroke is sent when you lift the pen: other windows see finished strokes, not strokes in progress. A click makes a dot.
- Open the page in two or more windows of the same browser and they stay in sync. Newer strokes are drawn on top, in every window (the sequence order is the drawing order).
- **Undo** buries the newest stroke that this window drew. Other windows' strokes are never touched, and a buried stroke is never restored (it is not a history undo).
- **Scribble** adds 100 random strokes of about 150 points, in batches of 10 so the page stays responsive; **Bury all** then buries every stroke on the board. This is the Whiteboard's version of the Checklist's Stress.
- The same control page (Exorcise), Graveyard panel, **Stall**, refused-edit notice and **Rejoin** as the Checklist.

**Not built yet:** other browsers or devices, persistence, the design pass.

## Run it

Needs Node 22.12 or newer (Vitest 5).

```bash
cd apps/graveyard-whiteboard
npm ci
npm run dev        # open the printed URL in two windows, and control.html in a third
npm test           # 5 tests
npm run build      # typecheck + production build into dist/
```

The shared logic (sync, rejoin, the panel's numbers, the coordinator adapter) is in `shared/` and has its own 211 tests (`cd shared && npm ci && npm test`).

## How it works

| File | Role |
|------|------|
| `src/model.ts` | the stroke `{ color, width, points }`, `isStroke`, `downsample`, `addStroke`, `undoOwnStroke`; the channel `bones-whiteboard` and the rejoin key `bones-whiteboard-rejoin` |
| `src/Board.tsx` | the canvas: pointer capture, `touch-action: none`, redraws every visible stroke on each change |
| `src/scribble.ts` | Scribble and Bury all, through the same path as drawing and Undo |
| `src/session.ts` | the one replica and one sync per page load (restored from a snapshot after a Rejoin) |
| `control.html`, `src/control.tsx`, `src/ControlApp.tsx`, `src/controlSession.ts` | the control page (copied from the Checklist; same origin, so it shares the channel) |
| `src/GraveyardPanel.tsx`, `src/App.tsx`, `src/main.tsx` | the panel (with Scribble) and the page |

**Strokes.** Points are stored in logical units from 0 to 1000 (the board is square), so a stroke looks the same in a window of any size. A point is kept only if it is more than 2 units from the last kept one, and a stroke keeps at most 400 points (decimated evenly, first and last kept). `isStroke` accepts exactly `{ color: "#rrggbb", width: 1 to 24, points: 1 to 400 pairs in [0, 1000] }`. A value from another window that fails it is still **applied** (dropping an operation would stall that author's later operations) but never drawn.

**Why strokes matter for the Graveyard.** A stroke is one large payload (100 Scribble strokes are about 190,000 estimated bytes), so reclaiming buried strokes moves the panel's numbers much more than buried checklist items do. The numbers are estimates: the JSON length of the payload, not memory.

## Tests

5 tests in `src/model.test.ts`, the budget in requirement R8.12: stroke validation (valid input at every limit, and 22 malformed cases), downsampling (the 400-point cap, the spacing rule, the dot) and one Undo smoke test over two real tabs. Drawing, rendering and Scribble are not covered by automated tests in the repo. They were checked in real Edge with a throwaway script (not committed) that drives the control page and three windows. It draws a stroke and a dot and checks that the other windows paint them, then runs Undo, Stall, Scribble and Bury all. With the stalled window holding the frontier back, nothing is reclaimed. After Exorcise, all 102 payloads are reclaimed and the estimated bytes jump from 250 to 191,434 while the tombstones stay at 102. The stalled window's stroke is refused, and Rejoin restarts it as `.1` with the same board, after which its strokes are accepted again. The run passed 36 of 36 checks with no console errors.

## Known limitations

- **Same browser only**, **no persistence**, **hidden windows sync slowly**, and **no authentication**: the same limits as the Checklist (see its README).
- Strokes appear in other windows only when they are finished.
- Rejoin needs another running, non-stalled window of this app and the control page; the strokes an exorcised window drew after its cutoff are discarded.
- The board redraws every stroke on each change, which is fine for a few hundred strokes and is not built for thousands.

This project is an educational CRDT implementation. It is not production-ready and does not replace Yjs, Automerge or Loro.
