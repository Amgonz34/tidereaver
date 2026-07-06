/**
 * The branching map, drawn LEFT → RIGHT: you start at the left and sail toward Thorn on the right.
 * Each act-row is a vertical column; SVG paths connect every node to the nodes it leads to, so the
 * routes are explicit. The current node's outgoing paths animate gold (where you can go next), the
 * route you've already sailed is green, and everything else is faint.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { DESIGNED_ACTS, DEV_UNLOCK_ALL } from '@/config/constants';
import { actName, availableNext, type NodeType, type RunState } from '@/core/run';
import { RunHud } from './parts';

const ICON: Record<NodeType, string> = {
  skirmish: '⚔', bounty: '☠', event: '?', island: '⛰', port: '⚓', reckoning: '♛',
};
const LABEL: Record<NodeType, string> = {
  skirmish: 'Skirmish', bounty: 'Bounty', event: 'Event', island: 'Island', port: 'Port', reckoning: 'Reckoning',
};

interface Pt { x: number; y: number }
interface Edge { fromId: string; toId: string; from: Pt; to: Pt }

export function MapScreen({ run, onChoose, onDevJump }: { run: RunState; onChoose: (id: string) => void; onDevJump?: (act: number) => void }) {
  const reachable = new Set(availableNext(run.map, run.nodeId));
  const colsRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [edges, setEdges] = useState<Edge[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const measure = useCallback(() => {
    const cols = colsRef.current;
    if (!cols) return;
    const base = cols.getBoundingClientRect();
    const center = (id: string): Pt | null => {
      const el = nodeRefs.current[id];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
    };
    const out: Edge[] = [];
    for (const [id, node] of Object.entries(run.map.nodes)) {
      const from = center(id);
      if (!from) continue;
      for (const nid of node.next) {
        const to = center(nid);
        if (to) out.push({ fromId: id, toId: nid, from, to });
      }
    }
    setEdges(out);
    setSize({ w: cols.scrollWidth, h: cols.offsetHeight });
  }, [run.map, run.nodeId]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const pathD = (e: Edge): string => {
    const mx = (e.from.x + e.to.x) / 2; // horizontal S-curve between the two columns
    return `M ${e.from.x} ${e.from.y} C ${mx} ${e.from.y}, ${mx} ${e.to.y}, ${e.to.x} ${e.to.y}`;
  };
  const edgeClass = (e: Edge): string => {
    if (e.fromId === run.nodeId && reachable.has(e.toId)) return 'mapedge mapedge--active'; // your open routes
    if (run.cleared.includes(e.fromId) && run.cleared.includes(e.toId)) return 'mapedge mapedge--travelled';
    return 'mapedge';
  };

  return (
    <div className="run-screen map">
      <RunHud run={run} />
      <h2 className="run-title">Act {run.act} · {actName(run.act)}</h2>
      <p className="map__hint">Chart your course — gold routes are open to you →</p>
      {DEV_UNLOCK_ALL && onDevJump && (
        <div className="map__dev" title="Dev only — jump to an act for playtesting">
          <span>DEV ▸ jump to act:</span>
          {Array.from({ length: DESIGNED_ACTS }, (_, i) => i + 1).map((a) => (
            <button key={a} type="button" className="btn btn--sm" disabled={a === run.act} onClick={() => onDevJump(a)}>
              {a}
            </button>
          ))}
        </div>
      )}
      <div className="mapboard">
        <div className="mapcols" ref={colsRef}>
          <svg className="mapedges" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden>
            {edges.map((e, i) => (
              <path key={i} className={edgeClass(e)} d={pathD(e)} />
            ))}
          </svg>
          {run.map.rows.map((rowIds, colIdx) => (
            <div className="mapcol" key={colIdx}>
              {rowIds.map((id) => {
                const node = run.map.nodes[id];
                if (!node) return null;
                const isReachable = reachable.has(id);
                const cls = [
                  'mapnode',
                  `mapnode--${node.type}`,
                  node.blackMarket ? 'mapnode--blackmarket' : '',
                  isReachable ? 'mapnode--reachable' : '',
                  run.cleared.includes(id) ? 'mapnode--cleared' : '',
                  run.nodeId === id ? 'mapnode--current' : '',
                ].filter(Boolean).join(' ');
                return (
                  <button
                    key={id}
                    ref={(el) => { nodeRefs.current[id] = el; }}
                    type="button"
                    className={cls}
                    onClick={isReachable ? () => onChoose(id) : undefined}
                    disabled={!isReachable}
                    title={node.blackMarket ? 'Black Market' : LABEL[node.type]}
                  >
                    <span className="mapnode__icon">{node.blackMarket ? '✦' : ICON[node.type]}</span>
                    <span className="mapnode__label">{node.blackMarket ? 'Black Market' : LABEL[node.type]}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
