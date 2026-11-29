/**
 * The Whiteboard's tests, as budgeted in R8.12: stroke validation (valid input and each invalid
 * case), point downsampling (the cap and the dot), and one Undo smoke test over two real tabs.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { startSync } from '@bones/app-kit';
import type { Sync } from '@bones/app-kit';
import { createBus } from '@bones/app-kit/testing';
import {
  addStroke,
  CHANNEL_NAME,
  COORD_MAX,
  createReplica,
  downsample,
  isStroke,
  MAX_POINTS,
  MAX_WIDTH,
  MIN_SPACING,
  REJOIN_STORAGE_KEY,
  undoOwnStroke,
  visibleStrokes,
} from './model';
import type { Point, Stroke } from './model';

const running: Sync[] = [];
afterEach(() => {
  for (const sync of running.splice(0)) sync.stop();
});

const ok: Stroke = { color: '#7fff7a', width: 4, points: [[0, 0], [COORD_MAX, COORD_MAX]] };

describe('isStroke (values received from other tabs, R8.5)', () => {
  it('accepts a stroke at every limit, and uses its own channel and rejoin key', () => {
    expect(isStroke(ok)).toBe(true);
    expect(isStroke({ color: '#ABCdef', width: 1, points: [[0.5, 999.9]] })).toBe(true);
    expect(isStroke({ color: '#000000', width: MAX_WIDTH, points: Array.from({ length: MAX_POINTS }, (_, i): Point => [i, i]) })).toBe(true);
    expect([CHANNEL_NAME, REJOIN_STORAGE_KEY]).toEqual(['bones-whiteboard', 'bones-whiteboard-rejoin']);
  });

  it('rejects each malformed case', () => {
    const cases: Array<[string, unknown]> = [
      ['null', null],
      ['a string', 'stroke'],
      ['an array', [ok]],
      ['missing points', { color: ok.color, width: ok.width }],
      ['an extra key', { ...ok, hidden: 'x'.repeat(100) }],
      ['color without #', { ...ok, color: '7fff7a' }],
      ['short color', { ...ok, color: '#fff' }],
      ['color name', { ...ok, color: 'red' }],
      ['width 0', { ...ok, width: 0 }],
      ['width too big', { ...ok, width: MAX_WIDTH + 1 }],
      ['fractional width', { ...ok, width: 2.5 }],
      ['width as a string', { ...ok, width: '4' }],
      ['no points', { ...ok, points: [] }],
      ['too many points', { ...ok, points: Array.from({ length: MAX_POINTS + 1 }, (): Point => [1, 1]) }],
      ['points not an array', { ...ok, points: 'x' }],
      ['a point with three numbers', { ...ok, points: [[1, 2, 3]] }],
      ['a point that is an object', { ...ok, points: [{ x: 1, y: 2 }] }],
      ['a negative coordinate', { ...ok, points: [[-1, 5]] }],
      ['a coordinate past the edge', { ...ok, points: [[5, COORD_MAX + 1]] }],
      ['NaN', { ...ok, points: [[Number.NaN, 5]] }],
      ['Infinity', { ...ok, points: [[5, Number.POSITIVE_INFINITY]] }],
      ['a coordinate as a string', { ...ok, points: [['1', 2]] }],
    ];
    for (const [why, value] of cases) expect(isStroke(value), why).toBe(false);
  });
});

describe('downsample (the points a finished stroke keeps)', () => {
  it('caps a long gesture at MAX_POINTS, evenly, keeping the first and the last point; drops points closer than MIN_SPACING', () => {
    const raw = Array.from({ length: 2000 }, (_, i): Point => [(i % 1000) * 0.9 + 1, Math.floor(i / 1000) * 400 + 1]);
    const out = downsample(raw);
    expect(out).toHaveLength(MAX_POINTS);
    expect(out[0]).toEqual(raw[0]);
    expect(out[out.length - 1]).toEqual(raw[raw.length - 1]);
    expect(isStroke({ color: '#ffffff', width: 2, points: out })).toBe(true);

    const jitter: Point[] = [[100, 100], [100.5, 100.5], [101, 101], [110, 100], [110.5, 100.2], [120, 100]];
    const kept = downsample(jitter);
    expect(kept).toEqual([[100, 100], [110, 100], [120, 100]]);
    for (let i = 1; i < kept.length - 1; i++) expect(Math.hypot(kept[i][0] - kept[i - 1][0], kept[i][1] - kept[i - 1][1])).toBeGreaterThan(MIN_SPACING);
  });

  it('a click, or a gesture that never moved far enough, is a dot: two identical points; nothing gives nothing', () => {
    expect(downsample([[300, 400]])).toEqual([[300, 400], [300, 400]]);
    expect(downsample([[300, 400], [301, 400.5], [300.5, 401]])).toEqual([[300, 400], [300, 400]]);
    expect(isStroke({ color: '#ffffff', width: 8, points: downsample([[300, 400]]) })).toBe(true);
    expect(downsample([])).toEqual([]);
  });
});

describe('SMOKE: Undo over two real tabs (R8.8)', () => {
  it('buries only the newest stroke this tab drew; the other tab sees it buried, its own strokes stay, newer strokes stay on top', () => {
    const bus = createBus();
    const a = createReplica('a.0');
    const b = createReplica('b.0');
    const syncA = startSync(a, bus.connect());
    const syncB = startSync(b, bus.connect());
    running.push(syncA, syncB);

    const a1 = addStroke(a, syncA, { ...ok, color: '#111111' });
    const a2 = addStroke(a, syncA, { ...ok, color: '#222222' });
    const b1 = addStroke(b, syncB, { ...ok, color: '#333333' }); // B's stroke is the newest on the board
    expect(visibleStrokes(b).map((s) => s.id)).toEqual([a1, a2, b1]); // drawing order = sequence order

    expect(undoOwnStroke(a, syncA)).toBe(a2); // A's newest, not B's newer one
    expect(visibleStrokes(a).map((s) => s.id)).toEqual([a1, b1]);
    expect(visibleStrokes(b).map((s) => s.id)).toEqual([a1, b1]);
    expect(b.getGCStats().tombstoneCount).toBe(1); // the stroke went to the Graveyard on both tabs

    expect(undoOwnStroke(a, syncA)).toBe(a1);
    expect(undoOwnStroke(a, syncA)).toBeUndefined(); // nothing of A's left: B's stroke is never touched
    expect(visibleStrokes(b).map((s) => s.id)).toEqual([b1]);
  });
});
