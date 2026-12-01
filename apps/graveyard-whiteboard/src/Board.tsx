import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import { COORD_MAX, downsample, toLogical } from './model';
import type { Point, Stroke, StrokeElement } from './model';

/** The board's background (strokes are light on dark, like chalk on a slate). */
const BACKGROUND = '#16161d';

/** Draw one stroke, scaled from logical units to the canvas's pixels. */
function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, scale: number): void {
  const [first] = stroke.points;
  const isDot = stroke.points.every((p) => p[0] === first[0] && p[1] === first[1]);
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width * scale;
  if (isDot) {
    // a zero-length line is not painted by canvas: draw the dot as a filled circle
    ctx.beginPath();
    ctx.arc(first[0] * scale, first[1] * scale, (stroke.width * scale) / 2, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(first[0] * scale, first[1] * scale);
  for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i][0] * scale, stroke.points[i][1] * scale);
  ctx.stroke();
}

interface BoardProps {
  /** The strokes to draw, in drawing order (older first). */
  strokes: StrokeElement[];
  color: string;
  width: number;
  /** A gesture ended: the finished stroke, already downsampled. */
  onStroke(stroke: Stroke): void;
  /** The id of the element that sums up the board in text; screen readers read it as the canvas's description. */
  describedBy?: string;
}

/**
 * The drawing surface. It redraws every visible stroke on each change (fine for a few hundred
 * strokes). The stroke being drawn is shown only here; other windows see it when the pointer is
 * released (R8.4). Pointer capture keeps a gesture going when the pointer leaves the canvas, and
 * `touch-action: none` stops a finger from scrolling the page instead of drawing.
 */
export function Board({ strokes, color, width, onStroke, describedBy }: BoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = useRef<Point[] | null>(null);
  const latest = useRef({ strokes, color, width });
  latest.current = { strokes, color, width };

  /** Size the canvas to its CSS box and the device pixel ratio, then draw everything. */
  function redraw(): void {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const size = Math.max(1, Math.round(canvas.clientWidth * ratio));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const scale = size / COORD_MAX;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, size, size);
    for (const element of latest.current.strokes) drawStroke(ctx, element.value, scale);
    const points = current.current;
    if (points !== null && points.length > 0) {
      drawStroke(ctx, { color: latest.current.color, width: latest.current.width, points: points.length === 1 ? [points[0], points[0]] : points }, scale);
    }
  }

  useEffect(redraw);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => redraw());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const pointAt = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return toLogical(event.clientX - box.left, event.clientY - box.top, box.width);
  };

  function down(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = [pointAt(event)];
    redraw();
  }
  function move(event: PointerEvent<HTMLCanvasElement>): void {
    if (current.current === null) return;
    current.current.push(pointAt(event));
    redraw();
  }
  function up(event: PointerEvent<HTMLCanvasElement>): void {
    const points = current.current;
    current.current = null;
    if (points === null) return;
    points.push(pointAt(event));
    onStroke({ color: latest.current.color, width: latest.current.width, points: downsample(points) });
    redraw();
  }
  function cancel(): void {
    current.current = null; // the browser took the gesture away (for example a system gesture): nothing is added
    redraw();
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label="Drawing board"
      aria-describedby={describedBy}
      style={{ width: 'min(100%, 640px)', aspectRatio: '1 / 1', display: 'block', touchAction: 'none', borderRadius: 8, cursor: 'crosshair' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
    />
  );
}
