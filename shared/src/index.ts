/**
 * @bones/app-kit: the logic the Bones demo apps share (DA-11). No React: each app keeps its own
 * views (Vite resolves `react` from the importing file's folder, so a component here would not find
 * the app's React, and a second copy would break hooks). Apps import this through an alias, like
 * the kernel. In-memory test networks are a separate entry, `@bones/app-kit/testing`.
 */
export { createBroadcastTransport } from './transport';
export type { Transport } from './transport';

export {
  decode,
  encodeFrontier,
  encodeHello,
  encodeOp,
  encodePrepare,
  encodePrepared,
  encodeRejected,
  encodeRelease,
  encodeSnapshot,
  encodeSnapshotRequest,
  encodeView,
  MAX_SNAPSHOT_CHARS,
} from './protocol';
export type { Incoming } from './protocol';

export { HELLO_INTERVAL_MS, startSync } from './sync';
export type { Sync, SyncOptions, SyncStats } from './sync';

export { MAX_ANSWER_DELAY_MS, REJOIN_TIMEOUT_MS } from './rejoin';
export type { RejoinStatus } from './rejoin';

export { createRejoinSession, getSessionStore, unacceptedEdits } from './rejoinSession';
export type { RejoinSession, SessionStore } from './rejoinSession';

export { createReplica, newReplicaId, nextIncarnation, visibleValues } from './replica';
export type { ValueElement } from './replica';

export { panelModel } from './panel';
export type { PanelModel } from './panel';

export { STALL_AFTER_MS, startCoordinator } from './coordinatorAdapter';
export type { CoordinatorAdapter } from './coordinatorAdapter';
