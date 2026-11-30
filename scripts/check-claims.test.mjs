// Tests for scripts/check-claims.mjs, with Node's built-in test runner (no dependency).
// Usage: node --test scripts/check-claims.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from './check-claims.mjs';

test('allows the negated forms the docs use', () => {
  const ok = [
    'It is **not** a new CRDT algorithm, **not** production-ready, **not** a replacement for Yjs.',
    'This project is an educational CRDT implementation. It is not production-ready and does not replace Yjs, Automerge or Loro.',
    '- **No persistence.** If every tab is closed, the list is gone.',
    '**Not built yet:** other browsers or devices, persistence, the design pass.',
    '| `x` | Not built: multi-device sync |',
    'Never say: proven, provably correct, blazing.',
    'It is not formally proven correct.',
  ];
  for (const text of ok) assert.deepEqual(findClaims(text), [], text);
});

test('reports each forbidden claim that is not negated, with its line', () => {
  const text = [
    '# Bones',
    'Bones is production-ready and blazing fast.',
    'It is not slow. It keeps a persistent document.',
    'A revolutionary new algorithm, proven correct.',
    'Persistence works across devices; multi-device sync is on.',
  ].join('\n');
  const found = findClaims(text).map((f) => `${f.line}:${f.phrase}`);
  assert.deepEqual(found, [
    '2:production-ready',
    '2:blazing',
    '3:persistent',
    '4:new algorithm',
    '4:revolutionary',
    '4:proven',
    '5:multi-device',
    '5:persistence',
  ]);
});

test('a negation AFTER the phrase does not count, and other sentences do not lend theirs', () => {
  assert.equal(findClaims('Production-ready, or not?').length, 1);
  assert.equal(findClaims('This is not a toy. It is production-ready.').length, 1);
});

test('"persistence" is allowed only as "no persistence" or in a "not built" sentence', () => {
  assert.equal(findClaims('There is no persistence.').length, 0);
  assert.equal(findClaims('Without persistence the list is lost.').length, 1);
  assert.equal(findClaims('Persistence is not built.').length, 0);
});
