/**
 * This page load's replica and its sync. Module scope on purpose: there must be exactly one of
 * each per page, whatever React renders or re-renders (two replicas in one tab would be two
 * authors, and a second sync would double every message).
 *
 * Importing this file starts syncing, so only the app entry (App.tsx) imports it; tests build
 * their own replicas with `createReplica` and `startSync`.
 */
import { createBroadcastTransport, createRejoinSession, getSessionStore, startSync } from '@bones/app-kit';
import { CHANNEL_NAME, REJOIN_STORAGE_KEY } from './model';
import type { Item } from './model';

const transport = createBroadcastTransport(CHANNEL_NAME);

/** Rejoin across a reload, under this app's own storage key. */
export const rejoinSession = createRejoinSession<Item>(REJOIN_STORAGE_KEY);

/**
 * The CRDT of this tab: a new random replica ID, unless this page load follows a Rejoin, in which
 * case it is restored from the snapshot the old page stored.
 */
export const crdt = rejoinSession.createSessionReplica(getSessionStore());

/** Broadcasts this tab's operations and answers other tabs' hellos. */
export const sync = startSync(crdt, transport);

// Vite hot reload re-runs this module: release the old channel and timer first.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    sync.stop();
    transport.close();
  });
}
