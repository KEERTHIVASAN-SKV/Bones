/**
 * Replica IDs and the values an app shows. Nothing here knows an app's value type: each app passes
 * its own validator (`isItem` in the Checklist, `isStroke` in the Whiteboard).
 */
import { CRDT, isValidReplicaId } from '@bones/kernel';
import type { Element } from '@bones/kernel';

/**
 * A new replica ID for this page load: `tab-<8 hex>.0` (`.0` is the incarnation).
 *
 * Never stored (no localStorage): a tab that reloads has lost its state, and reusing the old ID
 * would make it issue Op IDs that already exist, which other tabs would drop as duplicates and
 * silently diverge (README "Known limitations").
 *
 * Uses `crypto.getRandomValues`, which works on plain `http://` pages (for example a LAN IP while
 * testing on a phone). `crypto.randomUUID` exists only in secure contexts and would throw there.
 */
export function newReplicaId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return `tab-${hex}.0`;
}

/**
 * The ID a tab takes when it rejoins after being exorcised: the next incarnation of its old one
 * (`tab-1a2b3c4d.0` becomes `tab-1a2b3c4d.1`). The old ID stays evicted for good and the new one
 * starts its own sequence at 1, so no Op ID is ever reused.
 *
 * @param replicaId - The exorcised tab's ID
 * @returns The next incarnation, or a fresh random ID if `replicaId` does not end in `.<number>`
 *   (or the next number is not a safe integer)
 */
export function nextIncarnation(replicaId: string): string {
  const match = /^(.+)\.(\d+)$/.exec(replicaId);
  if (match !== null) {
    const next = Number(match[2]) + 1;
    if (Number.isSafeInteger(next)) {
      const id = `${match[1]}.${next}`;
      if (isValidReplicaId(id)) return id;
    }
  }
  return newReplicaId();
}

/**
 * The one CRDT for this page load.
 *
 * @param replicaId - Defaults to a fresh {@link newReplicaId}; tests pass a fixed one
 */
export function createReplica<T>(replicaId: string = newReplicaId()): CRDT<T> {
  return new CRDT<T>(replicaId);
}

/** A live CRDT element whose value has been checked by the app's validator. */
export type ValueElement<T> = Element<T> & { value: T };

/**
 * The elements an app renders: live (not deleted) elements, in sequence order, whose value passes
 * `isValue`. Operations carrying anything else are still APPLIED (dropping one would leave a gap in
 * its author's sequence and stall every later operation from that author); they are only hidden
 * here, and stay in the structure because later operations may be anchored on them.
 *
 * @param crdt - The replica to read
 * @param isValue - The app's validator for a value received from another tab
 * @returns Copies of the visible elements
 */
export function visibleValues<T>(crdt: CRDT<T>, isValue: (value: unknown) => value is T): ValueElement<T>[] {
  return crdt.getSequence().filter((e): e is ValueElement<T> => isValue(e.value));
}
