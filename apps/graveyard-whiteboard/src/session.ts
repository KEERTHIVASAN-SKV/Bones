/**
 * This page load's replica and its sync (the same rules as the Checklist's session.ts). Module
 * scope on purpose: exactly one of each per page, whatever React renders. Importing this file starts
 * syncing, so only App.tsx imports it.
 */
import { createBroadcastTransport, createRejoinSession, getSessionStore, startSync } from '@bones/app-kit';
import { CHANNEL_NAME, REJOIN_STORAGE_KEY } from './model';
import type { Stroke } from './model';

const transport = createBroadcastTransport(CHANNEL_NAME);

/** Rejoin across a reload, under this app's own storage key. */
export const rejoinSession = createRejoinSession<Stroke>(REJOIN_STORAGE_KEY);

/** The CRDT of this tab: a new random ID, or restored from a snapshot after a Rejoin. */
export const crdt = rejoinSession.createSessionReplica(getSessionStore());

/** Broadcasts this tab's strokes and answers other tabs' hellos. */
export const sync = startSync(crdt, transport);

// Vite hot reload re-runs this module: release the old channel and timer first.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    sync.stop();
    transport.close();
  });
}
