/**
 * The Stress button's work (runStress, demo step D2), moved from the shared panel tests with
 * runStress itself. The tests are unchanged; only the imports point at the shared package now.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { MembershipView } from '@bones/kernel';
import { createReplica as createAnyReplica, encodeFrontier, encodeView, panelModel, startSync } from '@bones/app-kit';
import type { Sync } from '@bones/app-kit';
import { createBus, createManualTransport } from '@bones/app-kit/testing';
import { isItem, visibleItems } from './model';
import type { Item } from './model';
import { runStress, STRESS_COUNT, STRESS_LENGTH } from './stress';

const createReplica = (id: string) => createAnyReplica<Item>(id);

const running: Sync[] = [];
function start(...args: Parameters<typeof startSync<Item>>): Sync {
  const sync = startSync(...args);
  running.push(sync);
  return sync;
}
afterEach(() => {
  for (const sync of running.splice(0)) sync.stop();
  vi.useRealTimers();
});

const view = (active: string[], evicted: Array<[string, number]>, epoch: number): MembershipView => ({
  activeMembers: new Set(active),
  evictedMembers: new Map(evicted),
  epoch,
});
describe('runStress: 200 items of about 100 characters, then bury them all, through the normal path', () => {
  it('adds and buries exactly STRESS_COUNT items; each is a valid item of STRESS_LENGTH characters', () => {
    expect(STRESS_COUNT).toBe(200);
    expect(STRESS_LENGTH).toBe(100);
    const crdt = createReplica('a.0');
    const sent: string[] = [];
    const sync = { sendOp: (op: { id: string }) => sent.push(op.id) } as unknown as Sync;
    const result = runStress(crdt, sync);

    expect(result).toEqual({ added: 200, buried: 200 });
    expect(visibleItems(crdt)).toHaveLength(0); // everything is buried
    const all = crdt.getAllElements();
    expect(all).toHaveLength(200);
    expect(all.every((e) => e.deleted)).toBe(true);
    expect(all.every((e) => isItem(e.value) && (e.value as { text: string }).text.length === 100)).toBe(true);
    expect(sent).toHaveLength(400); // 200 inserts and 200 deletes, each broadcast like a user's click
  });

  it('lands after the items already there, and leaves them alone', () => {
    const crdt = createReplica('a.0');
    const keep = crdt.insert(undefined, { text: 'keep me' });
    runStress(crdt, { sendOp: () => undefined } as unknown as Sync);
    expect(visibleItems(crdt).map((e) => e.value.text)).toEqual(['keep me']);
    expect(crdt.getAllElements()[0].id).toBe(keep.id);
  });

  it('reaches other tabs: they end up with the same tombstones and the same (empty) visible list', () => {
    const bus = createBus();
    const a = createReplica('a.0');
    const b = createReplica('b.0');
    const syncA = start(a, bus.connect());
    start(b, bus.connect());
    runStress(a, syncA);
    expect(b.getAllElements()).toHaveLength(200);
    expect(visibleItems(b)).toHaveLength(0);
    expect(panelModel(b, { paused: false, unsent: 0, fenced: {} }).tombstones).toBe(200);
  });

  it('stops quietly when the tab was exorcised: it reports what it did, and nothing throws', () => {
    const t = createManualTransport();
    const crdt = createReplica('c.0');
    start(crdt, t);
    t.receive(encodeView(view(['a.0'], [['c.0', 25]], 2))); // may write 25 operations at most
    const result = runStress(crdt, { sendOp: () => undefined } as unknown as Sync);
    expect(result.refused).toBe(true);
    expect(result.added + result.buried).toBe(25);
  });

  it('with the panel and a coordinator frontier, stress turns into reclaimed bytes', () => {
    const t = createManualTransport();
    const crdt = createReplica('a.0');
    const sync = start(crdt, t);
    t.receive(encodeView(view(['a.0'], [], 1)));
    runStress(crdt, sync);
    expect(panelModel(crdt, sync.getStats())).toMatchObject({ tombstones: 200, payloadsReclaimed: 0, bytesReclaimed: 0 });
    t.receive(encodeFrontier(1, new Map([['a.0', 400]])));
    const model = panelModel(crdt, sync.getStats());
    expect(model.tombstones).toBe(200); // structure kept
    expect(model.payloadsReclaimed).toBe(200);
    expect(model.bytesReclaimed).toBeGreaterThan(200 * 100); // each payload is at least its 100 characters
  });
});
