/**
 * What the Graveyard Whiteboard stores (requirement R8 in `.kiro/specs/demo-apps/requirements.md`,
 * design "Whiteboard"): a stroke is ONE sequence element, `{ color, width, points }`, created when
 * the pointer is released. Its points are in logical units from 0 to COORD_MAX, so a stroke looks
 * the same in a window of any size, and the sequence order is the drawing order (newer on top).
 *
 * Also the names that keep this app apart from the Checklist: its channel and its rejoin key.
 */
import type { CRDT, OpIdKey } from '@bones/kernel';
import { createReplica as createAnyReplica, visibleValues } from '@bones/app-kit';
import type { Sync, ValueElement } from '@bones/app-kit';

/** Channel shared by every Whiteboard tab and its control page. */
export const CHANNEL_NAME = 'bones-whiteboard';

/** The `sessionStorage` key a rejoining tab uses to carry its snapshot across the reload. */
export const REJOIN_STORAGE_KEY = 'bones-whiteboard-rejoin';

/** Most points a stroke may carry (R8.5). */
export const MAX_POINTS = 400;
/** The logical canvas is COORD_MAX by COORD_MAX units, whatever the window size. */
export const COORD_MAX = 1000;
export const MIN_WIDTH = 1;
export const MAX_WIDTH = 24;
/** A point is kept only if it is MORE than this far (logical units) from the last kept point. */
export const MIN_SPACING = 2;

/** `[x, y]` in logical units. */
export type Point = [number, number];

/** A stroke: the value stored in each CRDT element. */
export interface Stroke {
  /** `#rrggbb` */
  color: string;
  /** Line width in logical units, an integer from MIN_WIDTH to MAX_WIDTH. */
  width: number;
  /** 1 to MAX_POINTS points; a dot is two identical points. */
  points: Point[];
}

const COLOR = /^#[0-9a-fA-F]{6}$/;
const isCoord = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= COORD_MAX;
const isPoint = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && isCoord(v[0]) && isCoord(v[1]);

/**
 * True if a value received from another tab is a well-formed stroke (R8.5): exactly the keys
 * `color`, `width` and `points`, with the rules above. Operations carrying anything else are still
 * APPLIED (dropping one would leave a gap in its author's sequence and stall every later operation
 * from that author), but {@link visibleStrokes} hides them, so nothing else is ever drawn (R8.6).
 */
export function isStroke(value: unknown): value is Stroke {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== 3) return false;
  const { color, width, points } = value as Record<string, unknown>;
  if (typeof color !== 'string' || !COLOR.test(color)) return false;
  if (typeof width !== 'number' || !Number.isInteger(width) || width < MIN_WIDTH || width > MAX_WIDTH) return false;
  if (!Array.isArray(points) || points.length < 1 || points.length > MAX_POINTS) return false;
  return points.every(isPoint);
}

/**
 * A screen position converted to logical units, clamped to the canvas and rounded to 0.1 unit.
 *
 * @param x - Position in CSS pixels from the canvas's left edge
 * @param y - Position in CSS pixels from the canvas's top edge
 * @param size - The canvas's CSS size (it is square)
 */
export function toLogical(x: number, y: number, size: number): Point {
  const scale = size > 0 ? COORD_MAX / size : 0;
  const clamp = (v: number): number => Math.round(Math.min(COORD_MAX, Math.max(0, v * scale)) * 10) / 10;
  return [clamp(x), clamp(y)];
}

const farEnough = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) > MIN_SPACING;

/**
 * The points a finished stroke keeps (design "Whiteboard"). A point is kept only if it is more than
 * MIN_SPACING from the last kept one, and the stroke ends where the gesture ended. If more than
 * MAX_POINTS remain, they are decimated evenly, keeping the first and the last. A gesture that
 * never moved far enough becomes a dot: two identical points.
 *
 * @param raw - The points of the gesture, in logical units, in order
 * @returns At most MAX_POINTS points (empty only if `raw` is empty)
 */
export function downsample(raw: readonly Point[]): Point[] {
  if (raw.length === 0) return [];
  const kept: Point[] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    if (farEnough(raw[i], kept[kept.length - 1])) kept.push(raw[i]);
  }
  if (kept.length === 1) return [kept[0], [kept[0][0], kept[0][1]]]; // never moved far enough: a dot
  kept[kept.length - 1] = raw[raw.length - 1]; // end exactly where the pointer was released
  if (kept.length <= MAX_POINTS) return kept;
  const out: Point[] = [];
  for (let i = 0; i < MAX_POINTS; i++) out.push(kept[Math.round((i * (kept.length - 1)) / (MAX_POINTS - 1))]);
  return out;
}

/** A live CRDT element whose value has been checked to be a {@link Stroke}. */
export type StrokeElement = ValueElement<Stroke>;

/** A replica of strokes. `replicaId` defaults to a fresh random ID; tests pass a fixed one. */
export const createReplica = (replicaId?: string): CRDT<Stroke> => createAnyReplica<Stroke>(replicaId);

/** The strokes to draw, in drawing order (older first). Elements with any other value stay in the CRDT and are only hidden. */
export const visibleStrokes = (crdt: CRDT<Stroke>): StrokeElement[] => visibleValues(crdt, isStroke);

/**
 * Add a finished stroke on top of everything (after the last visible element, so it draws last)
 * and send it, like any local edit.
 *
 * @throws RangeError if this tab was exorcised and may not write any more (the kernel's refusal)
 */
export function addStroke(crdt: CRDT<Stroke>, sync: Pick<Sync, 'sendOp'>, stroke: Stroke): OpIdKey {
  const sequence = crdt.getSequence();
  const op = crdt.insert(sequence[sequence.length - 1]?.id, stroke);
  sync.sendOp(op);
  return op.id;
}

/**
 * Undo (R8.8): bury the newest visible stroke that THIS tab drew. It is a delete, not a history
 * undo: the stroke goes to the Graveyard and is never restored. Other tabs' strokes are untouched.
 *
 * @returns The buried stroke's ID, or undefined if this tab has no visible stroke
 * @throws RangeError if this tab was exorcised and may not write any more
 */
export function undoOwnStroke(crdt: CRDT<Stroke>, sync: Pick<Sync, 'sendOp'>): OpIdKey | undefined {
  const mine = `${crdt.replicaId}:`;
  const own = visibleStrokes(crdt).filter((e) => e.id.startsWith(mine));
  const newest = own[own.length - 1];
  if (newest === undefined) return undefined;
  sync.sendOp(crdt.delete(newest.id));
  return newest.id;
}
