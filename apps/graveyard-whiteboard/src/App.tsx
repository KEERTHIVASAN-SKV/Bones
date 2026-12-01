import { useEffect, useId, useState } from 'react';
import { getSessionStore, REJOIN_TIMEOUT_MS, unacceptedEdits } from '@bones/app-kit';
import type { RejoinStatus } from '@bones/app-kit';
import { Board } from './Board';
import { GraveyardPanel } from './GraveyardPanel';
import { addStroke, MAX_WIDTH, MIN_WIDTH, undoOwnStroke, visibleStrokes } from './model';
import type { Stroke, StrokeElement } from './model';
import { crdt, rejoinSession, sync } from './session';

const COLORS: Array<[string, string]> = [
  ['#e8e4d9', 'bone'],
  ['#7fff7a', 'ectoplasm'],
  ['#ff5c5c', 'blood'],
  ['#b48cff', 'phantom'],
  ['#ffb347', 'pumpkin'],
];
const WIDTHS = [2, 4, 8, 16].filter((w) => w >= MIN_WIDTH && w <= MAX_WIDTH);

/** The strokes to draw; re-reads whenever the CRDT's visible sequence changes (local or remote). */
function useStrokes(): StrokeElement[] {
  const [strokes, setStrokes] = useState<StrokeElement[]>(() => visibleStrokes(crdt));
  useEffect(() => {
    const refresh = (): void => setStrokes(visibleStrokes(crdt));
    crdt.on('sequenceChanged', refresh);
    refresh();
    return () => crdt.off('sequenceChanged', refresh);
  }, []);
  return strokes;
}

/** This tab's cutoff if the coordinator exorcised it, else undefined. */
function useEvictedCutoff(): number | undefined {
  const [cutoff, setCutoff] = useState(() => crdt.getMembershipView().evictedMembers.get(crdt.replicaId));
  useEffect(() => {
    const refresh = (): void => setCutoff(crdt.getMembershipView().evictedMembers.get(crdt.replicaId));
    crdt.on('membershipChanged', refresh);
    refresh();
    return () => crdt.off('membershipChanged', refresh);
  }, []);
  return cutoff;
}

/** Where this tab's Rejoin request stands; re-read whenever sync reports a change. */
function useRejoinStatus(): RejoinStatus {
  const [status, setStatus] = useState<RejoinStatus>(() => sync.getRejoin());
  useEffect(() => {
    const refresh = (): void => setStatus(sync.getRejoin());
    const unsubscribe = sync.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, []);
  return status;
}

export function App() {
  const strokes = useStrokes();
  const evictedCutoff = useEvictedCutoff();
  const rejoin = useRejoinStatus();
  const [color, setColor] = useState(COLORS[0][0]);
  const [width, setWidth] = useState(4);
  const [notice, setNotice] = useState<string | null>(null);
  const [rejoinNote, setRejoinNote] = useState<string | null>(null);
  const summaryId = useId();

  // A snapshot arrived: keep it for the next page load and reload (the replica is not swapped under the running page).
  useEffect(() => {
    if (rejoin.state !== 'ready') return;
    if (rejoinSession.stashRejoin(getSessionStore(), rejoin.snapshot, crdt.replicaId)) {
      location.reload();
    } else {
      setRejoinNote('This browser blocks session storage, so the page cannot restart from the snapshot. Reload the page to get a new replica instead.');
    }
  }, [rejoin]);

  function startRejoin(): void {
    setRejoinNote(
      sync.requestRejoin() ? null : 'This tab is stalled, so it cannot ask for a snapshot. Resume it first, then press Rejoin.'
    );
  }

  /** An exorcised tab's kernel refuses to create operations past its cutoff (RangeError): say so instead of crashing. */
  function guarded(action: () => void): void {
    try {
      action();
      setNotice(null);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      setNotice('This tab was exorcised, so it can no longer draw or undo.');
    }
  }

  const ownCount = strokes.filter((s) => s.id.startsWith(`${crdt.replicaId}:`)).length;

  return (
    <main>
      <h1>Graveyard Whiteboard</h1>
      {evictedCutoff !== undefined && (
        <section aria-label="Rejoin">
          <p role="alert">
            This tab was exorcised. The other tabs keep its first {evictedCutoff} operations and refuse the rest.
          </p>
          {unacceptedEdits(crdt) > 0 && (
            <p>
              {unacceptedEdits(crdt)} offline edit{unacceptedEdits(crdt) === 1 ? ' was' : 's were'} not accepted by the
              other tabs and will be discarded if you rejoin.
            </p>
          )}
          <p>
            <button type="button" onClick={startRejoin} disabled={rejoin.state === 'waiting' || rejoin.state === 'ready'}>
              Rejoin
            </button>{' '}
            Rejoining restarts this tab from a snapshot of the other tabs, under a new replica ID.
          </p>
          {rejoin.state === 'waiting' && <p>Asking the other tabs for a snapshot...</p>}
          {rejoin.state === 'timed-out' && (
            <p role="alert">
              No tab answered within {REJOIN_TIMEOUT_MS / 1000} seconds. Rejoin needs another tab of this app that is
              still a member and not stalled. Open or resume one, then press Rejoin again.
            </p>
          )}
          {rejoinNote !== null && <p role="alert">{rejoinNote}</p>}
        </section>
      )}
      {notice !== null && <p role="alert">{notice}</p>}
      <p role="toolbar" aria-label="Pen">
        {COLORS.map(([value, name]) => (
          <button
            key={value}
            type="button"
            aria-label={`Color ${name}`}
            aria-pressed={color === value}
            onClick={() => setColor(value)}
            style={{ background: value, width: 28, height: 28, border: color === value ? '3px solid #ffffff' : '1px solid #555', borderRadius: 14, verticalAlign: 'middle' }}
          />
        ))}{' '}
        <label>
          width{' '}
          <select value={width} onChange={(event) => setWidth(Number(event.target.value))}>
            {WIDTHS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>{' '}
        <button type="button" disabled={ownCount === 0} onClick={() => guarded(() => void undoOwnStroke(crdt, sync))}>
          Undo (bury my last stroke)
        </button>
      </p>
      <Board
        strokes={strokes}
        color={color}
        width={width}
        onStroke={(stroke: Stroke) => guarded(() => void addStroke(crdt, sync, stroke))}
        describedBy={summaryId}
      />
      <p>
        {/* the canvas's text summary (its aria-describedby): the same visible strokes the board draws */}
        <span id={summaryId}>strokes on the board: {strokes.length}</span>
        {strokes.length === 0 && ' (draw with the mouse or a finger; open this page in a second window to watch them sync)'}
      </p>
      <GraveyardPanel crdt={crdt} sync={sync} />
      <footer>
        <small>
          This tab is replica {crdt.replicaId}. Strokes appear in other windows when you lift the pen.{' '}
          <a href="control.html" target="_blank" rel="noopener noreferrer">
            Control page
          </a>
        </small>
      </footer>
    </main>
  );
}
