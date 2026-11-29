/**
 * Scribble and Bury all (R8.9): the Whiteboard's version of the Checklist's Stress (demo step D2).
 * Scribble adds SCRIBBLE_COUNT random-walk strokes of SCRIBBLE_POINTS points through the same
 * `addStroke` path as drawing, in batches with a pause between them so the page stays responsive.
 * Bury all then deletes every visible stroke, the same way Undo does. Each stroke is one large
 * payload, so the panel's estimated reclaimed bytes grow much faster than with checklist items.
 */
import type { CRDT } from '@bones/kernel';
import type { Sync } from '@bones/app-kit';
import { addStroke, COORD_MAX, downsample, visibleStrokes } from './model';
import type { Point, Stroke } from './model';

export const SCRIBBLE_COUNT = 100;
export const SCRIBBLE_POINTS = 150;
const BATCH = 10;
const COLORS = ['#e8e4d9', '#7fff7a', '#ff5c5c', '#b48cff', '#ffb347'];

/** What a Scribble or a Bury all did. */
export interface LoadResult {
  done: number;
  /** Set only if the kernel refused to create more operations (this tab was exorcised). */
  refused?: true;
}

/** One random-walk stroke. `random` returns numbers in [0, 1). */
export function scribbleStroke(random: () => number): Stroke {
  let x = 50 + random() * (COORD_MAX - 100);
  let y = 50 + random() * (COORD_MAX - 100);
  let angle = random() * 2 * Math.PI;
  const raw: Point[] = [];
  for (let i = 0; i < SCRIBBLE_POINTS; i++) {
    angle += (random() - 0.5) * 1.2;
    x = Math.min(COORD_MAX, Math.max(0, x + Math.cos(angle) * 6));
    y = Math.min(COORD_MAX, Math.max(0, y + Math.sin(angle) * 6));
    raw.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  }
  return { color: COLORS[Math.floor(random() * COLORS.length)], width: 2 + Math.floor(random() * 6), points: downsample(raw) };
}

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Add SCRIBBLE_COUNT strokes, BATCH at a time.
 *
 * @param onProgress - Called after each batch with how many were added so far
 */
export async function scribble(
  crdt: CRDT<Stroke>,
  sync: Pick<Sync, 'sendOp'>,
  random: () => number = Math.random,
  onProgress: (done: number) => void = () => undefined
): Promise<LoadResult> {
  const result: LoadResult = { done: 0 };
  while (result.done < SCRIBBLE_COUNT) {
    try {
      for (let i = 0; i < BATCH && result.done < SCRIBBLE_COUNT; i++) {
        addStroke(crdt, sync, scribbleStroke(random));
        result.done++;
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      result.refused = true;
      return result;
    }
    onProgress(result.done);
    await pause();
  }
  return result;
}

/** Bury (delete) every visible stroke, whoever drew it. */
export function buryAll(crdt: CRDT<Stroke>, sync: Pick<Sync, 'sendOp'>): LoadResult {
  const result: LoadResult = { done: 0 };
  try {
    for (const stroke of visibleStrokes(crdt)) {
      sync.sendOp(crdt.delete(stroke.id));
      result.done++;
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.refused = true;
  }
  return result;
}
