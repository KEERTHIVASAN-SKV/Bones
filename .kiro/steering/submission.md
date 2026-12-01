---
inclusion: always
---

# Submission Rules (Kiroween 2026, Skeleton Crew)

These rules apply to every change in this repo until the project is submitted (own target: Dec 3, 2026; official deadline: Dec 4, 2026, 2:00 PM PT).

1. **Two separate apps.** The Skeleton Crew category needs two separate application folders under `apps/` (`apps/cursed-checklist` and `apps/graveyard-whiteboard`). Never merge them, rename them or remove one. `node scripts/check-submission.mjs` checks this.
2. **`.kiro/` is part of the submission.** Never add `.kiro` (or anything that matches it) to `.gitignore`.
3. **The kernel is frozen** (tag `kernel-freeze`). In `kernel/src` only bug fixes are allowed, each with a test that fails before the fix, and each recorded in STATUS.md.
4. **No new dependencies.** Do not add a package to any `package.json`. All versions stay pinned exactly (no `^`, no `~`), and none may be younger than 14 days when it is chosen (the two-week rule recorded in STATUS.md, finding A5).
5. **Never write a claim the repo cannot show.**
   - Not in the README, STATUS.md, the app READMEs, `docs/submission/` or any commit message: "production-ready", "multi-device" or "cross-device", "persistent", "new algorithm", "proven" or "provably correct", "replaces Yjs/Automerge/Loro", "tombstones removed". Saying what the project is NOT is fine ("not production-ready", "no persistence").
   - **Never mark a gate, a task or a checklist item as verified on the deployed URL, and never tick a manual check.** Only the human does that, after watching the live site. An automated or scripted run may be reported only as what it was (for example "a scripted headless run passed on a local build"), never as a manual check.
6. **Numbers come from commands.** Every number in the docs (test counts, coverage, benchmark figures, check counts) must come from a command run in this repo, and the docs say which command. If a number was not re-run after a change, say so instead of copying it forward.
