import { useEffect, useState } from 'react';
import type { CRDT } from '@bones/kernel';
import { panelModel } from '@bones/app-kit';
import type { PanelModel, Sync } from '@bones/app-kit';
import type { Stroke } from './model';
import { buryAll, scribble, SCRIBBLE_COUNT } from './scribble';

/**
 * The Graveyard panel: the Cursed Checklist's panel (copied, not shared: see shared/README.md),
 * with Scribble and Bury all in place of Stress. The numbers come from the shared `panelModel`.
 */
function usePanel(crdt: CRDT<Stroke>, sync: Sync): PanelModel {
  const [model, setModel] = useState(() => panelModel(crdt, sync.getStats()));
  useEffect(() => {
    const refresh = (): void => setModel(panelModel(crdt, sync.getStats()));
    crdt.on('sequenceChanged', refresh);
    crdt.on('membershipChanged', refresh);
    crdt.on('gcEvent', refresh);
    const unsubscribe = sync.subscribe(refresh);
    refresh();
    return () => {
      crdt.off('sequenceChanged', refresh);
      crdt.off('membershipChanged', refresh);
      crdt.off('gcEvent', refresh);
      unsubscribe();
    };
  }, [crdt, sync]);
  return model;
}

const formatVV = (vv: Array<[string, number]>): string =>
  vv.length === 0 ? 'nothing is stable yet' : vv.map(([id, seq]) => `${id}:${seq}`).join(', ');

export function GraveyardPanel({ crdt, sync }: { crdt: CRDT<Stroke>; sync: Sync }) {
  const model = usePanel(crdt, sync);
  const [firstBytes] = useState(model.bytesReclaimed); // no highlight on page load
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runScribble(): Promise<void> {
    setBusy(true);
    try {
      const result = await scribble(crdt, sync, Math.random, (done) => setNote(`Scribbling: ${done} of ${SCRIBBLE_COUNT} strokes...`));
      setNote(
        result.refused
          ? `Stopped after ${result.done} strokes: this tab was exorcised.`
          : `Added ${result.done} strokes. Press Bury all to send them to the Graveyard.`
      );
    } finally {
      setBusy(false);
    }
  }
  function runBuryAll(): void {
    const result = buryAll(crdt, sync);
    setNote(result.refused ? `Stopped after ${result.done} buried: this tab was exorcised.` : `Buried ${result.done} strokes.`);
  }

  return (
    <section aria-label="Graveyard">
      <h2>Graveyard</h2>
      {!model.coordinated && (
        <p>
          No control page is running, so nothing here can be reclaimed. Open the control page in another window;
          every tab that says hello joins it.
        </p>
      )}
      <dl>
        <dt>tombstones (structure kept)</dt>
        <dd className="story">{model.tombstones}</dd>
        <dt>payloads reclaimed</dt>
        <dd>
          {model.payloadsReclaimed} of {model.tombstones}
        </dd>
        <dt>estimated payload bytes reclaimed</dt>
        {/* a new key remounts the value, which replays the short highlight (theme.css), only once it has changed */}
        <dd key={model.bytesReclaimed} className={model.bytesReclaimed === firstBytes ? 'story' : 'story flash'}>
          {model.bytesReclaimed}
        </dd>
        <dt>stable frontier</dt>
        <dd className="story">
          <code>{formatVV(model.frontier)}</code>
        </dd>
        <dt>epoch</dt>
        <dd>{model.epoch}</dd>
        <dt>members</dt>
        <dd>{model.members.map((id) => <code key={id}>{id} </code>)}</dd>
        <dt>evicted</dt>
        <dd>
          {model.evicted.length === 0
            ? 'none'
            : model.evicted.map((e) => (
                <span key={e.id}>
                  <code>{e.id}</code> (its first {e.cutoff} operations are kept){' '}
                </span>
              ))}
        </dd>
      </dl>

      {model.refused.map((r) => (
        <p key={r.author} role="alert">
          Refused {r.count} operation{r.count === 1 ? '' : 's'} from <code>{r.author}</code>: it was exorcised, and
          what it wrote beyond its cutoff is rejected.
        </p>
      ))}

      <p>
        <button type="button" onClick={() => (model.paused ? sync.resume() : sync.pause())}>
          {model.paused ? 'Resume' : 'Stall this tab'}
        </button>{' '}
        <button type="button" disabled={busy} onClick={() => void runScribble()}>
          Scribble ({SCRIBBLE_COUNT} strokes)
        </button>{' '}
        <button type="button" disabled={busy} onClick={runBuryAll}>
          Bury all
        </button>
      </p>
      {model.paused && (
        <p>
          This tab is stalled: it sends and hears nothing. {model.unsent} local edit{model.unsent === 1 ? '' : 's'} not
          sent yet.
        </p>
      )}
      {note !== null && <p>{note}</p>}
    </section>
  );
}
