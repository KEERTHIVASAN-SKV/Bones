/**
 * A value type for the shared tests (never imported by an app). It has the same shape and rules as
 * the Cursed Checklist's item (`apps/cursed-checklist/src/model.ts`), so the moved tests keep
 * testing the same things; shared code itself never sees it.
 */
import type { CRDT } from '@bones/kernel';
import { createReplica as createAnyReplica, visibleValues } from './replica';
import type { ValueElement } from './replica';

export interface Item {
  text: string;
}

export const MAX_ITEM_LENGTH = 200;

export function isItem(value: unknown): value is Item {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const text = (value as { text?: unknown }).text;
  return typeof text === 'string' && text.length > 0 && text.length <= MAX_ITEM_LENGTH;
}

/** A replica of items (`createReplica` from replica.ts with the item type filled in). */
export const createReplica = (replicaId?: string): CRDT<Item> => createAnyReplica<Item>(replicaId);

/** The visible, well-formed items, as an app would render them. */
export const visibleItems = (crdt: CRDT<Item>): ValueElement<Item>[] => visibleValues(crdt, isItem);
