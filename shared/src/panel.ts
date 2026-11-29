/**
 * What the Graveyard panel shows (`panelModel`). A plain function, no React: each app's panel
 * component only renders what it returns, so the numbers can be tested without a browser. It works
 * for any value type (Checklist items, Whiteboard strokes). The apps' own load buttons (the
 * Checklist's Stress, the Whiteboard's Scribble) live in the apps.
 *
 * Honest labels (the demo-apps design, "Graveyard panel"): Stage 1 GC drops only the PAYLOAD of a
 * buried element. The tombstone (the structural node) stays, so "tombstones" never goes down and the
 * panel says "structure kept". The savings are ESTIMATED payload bytes: the kernel measures the JSON
 * length of a payload (`estimatePayloadSize`), which is not the memory the browser frees.
 */
import type { CRDT } from '@bones/kernel';
import type { SyncStats } from './sync';

export interface PanelModel {
  /** True once a coordinator has published a view to this tab (epoch above 0). Without one nothing is ever reclaimed. */
  coordinated: boolean;
  epoch: number;
  /** Active members, sorted. Before a coordinator exists: just this tab. */
  members: string[];
  /** Exorcised tabs and the number of their operations that are still accepted, sorted by ID. */
  evicted: Array<{ id: string; cutoff: number }>;
  /** Buried elements still in the structure (a reclaimed payload leaves its tombstone behind). */
  tombstones: number;
  /** How many of those lost their payload. */
  payloadsReclaimed: number;
  /** Estimated bytes of payload freed, each counted once. */
  bytesReclaimed: number;
  /** The stable frontier this tab holds, sorted: `[replicaId, seq]`. */
  frontier: Array<[string, number]>;
  /** Operations refused because their author was exorcised and they lie beyond its cutoff. */
  refused: Array<{ author: string; count: number }>;
  paused: boolean;
  /** Edits made while paused that have not been sent yet. */
  unsent: number;
}

const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The numbers for the panel, read from the kernel and the sync counters.
 *
 * @param crdt - This tab's replica
 * @param stats - `sync.getStats()`
 * @returns A fresh snapshot (changing it changes nothing)
 */
export function panelModel<T>(crdt: CRDT<T>, stats: SyncStats): PanelModel {
  const view = crdt.getMembershipView();
  const gc = crdt.getGCStats();
  return {
    coordinated: view.epoch > 0,
    epoch: view.epoch,
    members: [...view.activeMembers].sort(byId),
    evicted: [...view.evictedMembers].map(([id, cutoff]) => ({ id, cutoff })).sort((a, b) => byId(a.id, b.id)),
    tombstones: gc.tombstoneCount,
    payloadsReclaimed: gc.payloadsReclaimed,
    bytesReclaimed: gc.bytesSaved,
    frontier: [...gc.stableFrontier].sort(([a], [b]) => byId(a, b)),
    refused: Object.entries(stats.fenced)
      .map(([author, count]) => ({ author, count }))
      .sort((a, b) => byId(a.author, b.author)),
    paused: stats.paused,
    unsent: stats.unsent,
  };
}
