/**
 * Branching node map (§9), Slay-the-Spire style: rows of nodes with forward edges, converging on a
 * single boss (Reckoning). The player enters at a row-0 node and follows edges row by row.
 *
 * Node types (§9): Skirmish, Bounty (elite), Event, Deserted Island, Port, Reckoning (boss).
 * (Spec note: the spec offers Bounty as a choice *at a Port*; here it's a map node — a deliberate
 * simplification for the slice, flagged for later.)
 */
import type { Rng } from '@/core/rng';

export type NodeType = 'skirmish' | 'bounty' | 'event' | 'island' | 'port' | 'reckoning';

export interface MapNode {
  id: string;
  type: NodeType;
  row: number;
  col: number;
  /** Reachable node ids in the next row. */
  next: string[];
  /** Port flavor (§9): a Black Market offers rarer/pricier goods. Only set on `port` nodes. */
  blackMarket?: boolean;
}

export interface GameMap {
  nodes: Record<string, MapNode>;
  rows: string[][];
  bossId: string;
}

const ACT1_CONTENT_ROWS = 7;
const MAX_PORTS = 2;

function pickTargets(rng: Rng, node: MapNode, curLen: number, next: string[], nodes: Record<string, MapNode>): string[] {
  const pos = curLen <= 1 ? 0.5 : node.col / (curLen - 1);
  const colPos = (id: string) => (next.length <= 1 ? 0.5 : (nodes[id]?.col ?? 0) / (next.length - 1));
  const sorted = [...next].sort((a, b) => Math.abs(colPos(a) - pos) - Math.abs(colPos(b) - pos));
  const out: string[] = sorted[0] ? [sorted[0]] : [];
  if (sorted[1] && rng.next() < 0.45) out.push(sorted[1]);
  return out;
}

function assignTypes(rng: Rng, rows: string[][], nodes: Record<string, MapNode>): void {
  const lastContentRow = rows.length - 2; // exclude the boss row
  const portStart = Math.max(1, Math.floor(lastContentRow * 0.5)); // ports only from the middle onward
  let ports = 0;
  for (let r = 1; r <= lastContentRow; r++) {
    for (const id of rows[r] ?? []) {
      const roll = rng.next();
      let type: NodeType;
      if (roll < 0.5) type = 'skirmish';
      else if (roll < 0.65) type = 'event';
      else if (roll < 0.8) type = 'island';
      else if (roll < 0.9) type = 'bounty';
      else type = 'port';
      // Ports cluster toward the middle-to-end of the route; early rows can't be ports.
      if (type === 'port' && (ports >= MAX_PORTS || r < portStart)) type = 'skirmish';
      if (type === 'port') ports += 1;
      const node = nodes[id];
      if (node) {
        node.type = type;
        // Black Market: a minority of ports (§9) — rarer, pricier, better goods.
        if (type === 'port' && rng.next() < 0.35) node.blackMarket = true;
      }
    }
  }
  if (ports === 0) {
    // Guarantee at least one port, placed in the back half of the route.
    const r = rng.int(portStart, lastContentRow);
    const row = rows[r] ?? [];
    const id = row[rng.int(0, Math.max(0, row.length - 1))];
    const node = id ? nodes[id] : undefined;
    if (node) node.type = 'port';
  }
}

export function generateMap(rng: Rng): GameMap {
  const nodes: Record<string, MapNode> = {};
  const rows: string[][] = [];

  for (let r = 0; r < ACT1_CONTENT_ROWS; r++) {
    const count = r === 0 ? rng.int(2, 3) : rng.int(2, 4);
    const rowIds: string[] = [];
    for (let c = 0; c < count; c++) {
      const id = `n${r}_${c}`;
      nodes[id] = { id, type: 'skirmish', row: r, col: c, next: [] };
      rowIds.push(id);
    }
    rows.push(rowIds);
  }

  const bossId = 'boss';
  nodes[bossId] = { id: bossId, type: 'reckoning', row: ACT1_CONTENT_ROWS, col: 0, next: [] };
  rows.push([bossId]);

  for (let r = 0; r < rows.length - 1; r++) {
    const cur = rows[r] ?? [];
    const nxt = rows[r + 1] ?? [];
    for (const id of cur) {
      const node = nodes[id];
      if (node) node.next = pickTargets(rng, node, cur.length, nxt, nodes);
    }
    // Guarantee every next-row node is reachable.
    for (const nid of nxt) {
      if (!cur.some((id) => nodes[id]?.next.includes(nid))) {
        const from = nodes[cur[rng.int(0, Math.max(0, cur.length - 1))] ?? ''];
        if (from && !from.next.includes(nid)) from.next.push(nid);
      }
    }
  }

  assignTypes(rng, rows, nodes);
  return { nodes, rows, bossId };
}

/** Node ids the player may move to next. `null` = at the start (choose any row-0 node). */
export function availableNext(map: GameMap, fromNodeId: string | null): string[] {
  if (fromNodeId === null) return map.rows[0] ?? [];
  return map.nodes[fromNodeId]?.next ?? [];
}
