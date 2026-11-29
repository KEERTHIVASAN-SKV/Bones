/**
 * What the Cursed Checklist stores and where it talks: the item type and its validator, and the
 * names that keep this app apart from the Whiteboard (its channel and its rejoin storage key).
 */
import type { CRDT } from '@bones/kernel';
import { createReplica as createAnyReplica, visibleValues } from '@bones/app-kit';
import type { ValueElement } from '@bones/app-kit';

/** Channel shared by every Cursed Checklist tab and its control page. */
export const CHANNEL_NAME = 'bones-checklist';

/** The `sessionStorage` key a rejoining tab uses to carry its snapshot across the reload. */
export const REJOIN_STORAGE_KEY = 'bones-checklist-rejoin';

/** A checklist item: the value stored in each CRDT element. */
export interface Item {
  text: string;
}

/** Longest item text accepted from the input box or from another tab. */
export const MAX_ITEM_LENGTH = 200;

/**
 * True if a value received from another tab is a well-formed item. Operations carrying anything
 * else are still applied (dropping one would leave a gap in its author's sequence and stall every
 * later op from that author), but {@link visibleItems} hides them, so the UI only ever renders
 * `{ text: string }`.
 */
export function isItem(value: unknown): value is Item {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const text = (value as { text?: unknown }).text;
  return typeof text === 'string' && text.length > 0 && text.length <= MAX_ITEM_LENGTH;
}

/** A live CRDT element whose value has been checked to be an {@link Item}. */
export type ItemElement = ValueElement<Item>;

/** A replica of items. `replicaId` defaults to a fresh random ID; tests pass a fixed one. */
export const createReplica = (replicaId?: string): CRDT<Item> => createAnyReplica<Item>(replicaId);

/**
 * The elements the UI renders: live elements, in sequence order, whose value is a well-formed
 * {@link Item}. Elements with any other value stay in the CRDT and are only hidden here.
 */
export const visibleItems = (crdt: CRDT<Item>): ItemElement[] => visibleValues(crdt, isItem);
