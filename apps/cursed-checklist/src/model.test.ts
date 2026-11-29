/**
 * The Checklist's own model: the item validator and the names that keep this app apart from the
 * Whiteboard. (These tests were in shared/ before the extraction: isItem in replica.test.ts and the
 * channel name in transport.test.ts. They are unchanged apart from the imports.)
 */
import { describe, it, expect } from 'vitest';
import { CHANNEL_NAME, isItem, MAX_ITEM_LENGTH, REJOIN_STORAGE_KEY } from './model';

describe('the names this app uses', () => {
  it('uses the channel bones-checklist and its own rejoin storage key', () => {
    expect(CHANNEL_NAME).toBe('bones-checklist');
    expect(REJOIN_STORAGE_KEY).toBe('bones-checklist-rejoin');
  });
});

describe('isItem (values received from other tabs)', () => {
  it('accepts { text } with 1 to MAX_ITEM_LENGTH characters', () => {
    expect(isItem({ text: 'a' })).toBe(true);
    expect(isItem({ text: 'x'.repeat(MAX_ITEM_LENGTH) })).toBe(true);
  });

  it('rejects anything else', () => {
    for (const bad of [
      undefined,
      null,
      'text',
      42,
      [],
      ['text'],
      {},
      { text: '' },
      { text: 'x'.repeat(MAX_ITEM_LENGTH + 1) },
      { text: 5 },
      { text: null },
      { title: 'a' },
    ]) {
      expect(isItem(bad)).toBe(false);
    }
  });
});
