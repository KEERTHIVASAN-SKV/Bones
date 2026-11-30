# CRDT Kernel — Product Context

## What is Bones?

**Bones** is a specification-driven implementation of a Conflict-Free Replicated Data Type (CRDT) kernel for collaborative applications. It is built for the Kiroween Hackathon (Skeleton Crew category) and demonstrates how to use the Kiro IDE for spec-driven development.

## Who It's For

- **Hackers learning CRDT fundamentals** — the kernel is an educational reference implementation
- **Collaborative app builders** — the two demo apps (Graveyard Whiteboard, Cursed Checklist) show integration patterns
- **CRDT researchers** — seeded property-based tests (fast-check) and hand-run mutation checks test the design (design.md specifies 18 properties; STATUS.md says which are implemented)

## The Spooky Framing: Graveyard & Exorcism

The project embraces a *graveyard metaphor* for data deletion and membership management:

- **Tombstones** → deleted elements remain as "ghosts" in the structure, so later inserts can still anchor on them (there is no un-delete)
- **Graveyard Panel** → visualizes the ghost population (tombstones, reclaimed payloads, evicted replicas)
- **Exorcise Action** → operator manually evicts a stalled replica, freeing it from the "graveyard"
- **Stable Frontier** → operations that have "crossed over" and are safe to reclaim

This framing makes the underlying systems more intuitive and memorable, turning a technical data structure challenge into a narrative about managing digital hauntings.

## Core Principles

1. **Specification-Driven** — all code flows from formal requirements + algorithms in `.kiro/specs/crdt-kernel/`
2. **Deterministic** — no wall-clock time; same seed = identical results; reproducible in CI
3. **No Data Loss** — operations buffered indefinitely; never silently dropped
4. **Causally Consistent** — Version Vectors enforce causal ordering across all replicas
5. **Kernel Purity** — `/kernel` is pure TypeScript; no DOM, network, storage, randomness

## Key Delivery Artifacts

1. **CRDT Kernel** (pure TS library in `/kernel/src/`) — RGA + VV + GC + Snapshots
2. **Graveyard Whiteboard** — collaborative drawing app showcasing the graveyard visualization
3. **Cursed Checklist** — collaborative to-do app with membership status display
4. **Coordinator** — a pure decision core (`coordinator/src/core.ts`) for frontier computation and membership, run in the browser by each app's control page (no Node service is built)
5. **Spec & Design Docs** — `.kiro/specs/crdt-kernel/` (requirements, design, 80 tasks) and `.kiro/specs/demo-apps/` (the two apps and the coordinator)

## Success Criteria (goals; STATUS.md is the record of what is done)

- Two apps that sync across windows of one browser, each with the Graveyard panel and a control page
- The kernel passes its quality gate (purity, typecheck, lint, tests, including the property tests)
- The spec-driven workflow is visible in `.kiro/` (specs, steering, hooks)
- Every claim in the README, the video and the write-up can be shown in the repo (see `submission.md`); not every task in the task lists is done, and STATUS.md says which are open
