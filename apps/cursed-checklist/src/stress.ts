/**
 * The Stress button (demo step D2): add STRESS_COUNT items of STRESS_LENGTH characters, then bury
 * them all, through the same `crdt.insert` / `crdt.delete` / `sync.sendOp` path as a user's clicks,
 * so the panel's numbers come from the real path. (Moved here from the shared panel module: it
 * makes Checklist items. The Whiteboard has Scribble instead.)
 */
import type { CRDT, OpIdKey } from '@bones/kernel';
import type { Sync } from '@bones/app-kit';
import { visibleItems } from './model';
import type { Item } from './model';

/** How many items the Stress button adds and then buries. */
export const STRESS_COUNT = 200;
/** How long each stress item's text is (about 100 characters, as in the demo script). */
export const STRESS_LENGTH = 100;

export interface StressResult {
  added: number;
  buried: number;
  /** Set only if the kernel refused to create more operations (this tab was exorcised). */
  refused?: true;
}

/** Item `i` of the stress run: `ghost 001 xxxx...`, exactly STRESS_LENGTH characters. */
function stressText(i: number): string {
  return `ghost ${String(i).padStart(3, '0')} `.padEnd(STRESS_LENGTH, 'x');
}

/**
 * Add STRESS_COUNT items after the last visible item, then bury all of them.
 *
 * If the kernel refuses to create more operations (this tab was exorcised) it stops and says so;
 * it never throws for that.
 *
 * @param crdt - This tab's replica
 * @param sync - Where every operation is sent
 * @returns How many items were added and buried
 */
export function runStress(crdt: CRDT<Item>, sync: Pick<Sync, 'sendOp'>): StressResult {
  const result: StressResult = { added: 0, buried: 0 };
  const current = visibleItems(crdt);
  let anchor: OpIdKey | undefined = current[current.length - 1]?.id;
  const ids: OpIdKey[] = [];
  try {
    for (let i = 1; i <= STRESS_COUNT; i++) {
      const op = crdt.insert(anchor, { text: stressText(i) });
      sync.sendOp(op);
      ids.push(op.id);
      anchor = op.id;
      result.added++;
    }
    for (const id of ids) {
      sync.sendOp(crdt.delete(id));
      result.buried++;
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.refused = true;
  }
  return result;
}
