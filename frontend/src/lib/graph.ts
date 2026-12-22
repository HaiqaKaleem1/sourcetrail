import type { SourceKind } from '../types';
import { formatMonthYear, truncate } from './format';
import { KIND_BY_VALUE } from './claims';

export const NODE_WIDTH = 166;
export const NODE_HEIGHT = 90;
const COLUMN_GAP = 46;
const ROW_GAP = 28;
const PAD_X = 28;
const PAD_TOP = 58;
const PAD_BOTTOM = 36;

export interface GraphSource {
  id: string;
  title: string;
  publisher: string;
  published_on: string | null;
  kind: SourceKind;
}

export interface GraphCitation {
  id: string;
  from_source_id: string;
  to_source_id: string;
}

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  column: number;
  row: number;
  titleLines: string[];
  publisherLine: string;
  kindLabel: string;
  kindColor: string;
  dateLabel: string;
}

export interface LayoutEdge {
  id: string;
  from: string;
  to: string;
  path: string;
  sameColumn: boolean;
}

export interface GraphLayout {
  nodes: Record<string, LayoutNode>;
  nodeIds: string[];
  edges: LayoutEdge[];
  width: number;
  height: number;
  columnCount: number;
}

/**
 * Break a title into a few short SVG lines. Long single words are split so
 * user-submitted titles cannot overflow a node.
 */
export function wrapTitle(text: string, maxChars: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return ['Untitled'];

  const words: string[] = [];
  for (const word of clean.split(' ')) {
    if (word.length <= maxChars) {
      words.push(word);
    } else {
      for (let index = 0; index < word.length; index += maxChars) {
        words.push(word.slice(index, index + maxChars));
      }
    }
  }

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
  return kept;
}

function stronglyConnectedComponents(ids: string[], adjacency: Map<string, string[]>): string[][] {
  let nextIndex = 0;
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const components: string[][] = [];

  const visit = (node: string): void => {
    index.set(node, nextIndex);
    low.set(node, nextIndex);
    nextIndex += 1;
    stack.push(node);
    onStack.add(node);

    for (const target of adjacency.get(node) ?? []) {
      if (!index.has(target)) {
        visit(target);
        low.set(node, Math.min(low.get(node) as number, low.get(target) as number));
      } else if (onStack.has(target)) {
        low.set(node, Math.min(low.get(node) as number, index.get(target) as number));
      }
    }

    if (low.get(node) === index.get(node)) {
      const component: string[] = [];
      while (stack.length > 0) {
        const member = stack.pop() as string;
        onStack.delete(member);
        component.push(member);
        if (member === node) break;
      }
      components.push(component);
    }
  };

  for (const id of ids) {
    if (!index.has(id)) visit(id);
  }
  return components;
}

/**
 * Lay out a citation graph from roots (sources that cite nothing else) toward
 * derivative sources. Cycles are collapsed into one column, so arbitrary
 * user-entered graphs still render.
 */
export function layoutCitationGraph(sources: GraphSource[], citations: GraphCitation[]): GraphLayout {
  if (sources.length === 0) {
    return { nodes: {}, nodeIds: [], edges: [], width: 640, height: 360, columnCount: 0 };
  }

  const byId = new Map(sources.map((source) => [source.id, source]));
  const ids = sources.map((source) => source.id);
  const adjacency = new Map<string, string[]>(ids.map((id) => [id, []]));
  const uniqueEdges: GraphCitation[] = [];
  const seenEdges = new Set<string>();

  for (const citation of citations) {
    if (
      citation.from_source_id === citation.to_source_id ||
      !byId.has(citation.from_source_id) ||
      !byId.has(citation.to_source_id)
    ) {
      continue;
    }
    const key = `${citation.from_source_id}->${citation.to_source_id}`;
    if (seenEdges.has(key)) continue;
    seenEdges.add(key);
    adjacency.get(citation.from_source_id)?.push(citation.to_source_id);
    uniqueEdges.push(citation);
  }

  const components = stronglyConnectedComponents(ids, adjacency);
  const componentOf = new Map<string, number>();
  components.forEach((component, componentIndex) => {
    for (const id of component) componentOf.set(id, componentIndex);
  });

  const componentOutgoing = new Map<number, Set<number>>();
  components.forEach((_, componentIndex) => componentOutgoing.set(componentIndex, new Set()));
  for (const edge of uniqueEdges) {
    const fromComponent = componentOf.get(edge.from_source_id) as number;
    const toComponent = componentOf.get(edge.to_source_id) as number;
    if (fromComponent !== toComponent) {
      componentOutgoing.get(fromComponent)?.add(toComponent);
    }
  }

  const layerMemo = new Map<number, number>();
  const layerOfComponent = (componentIndex: number): number => {
    const memo = layerMemo.get(componentIndex);
    if (memo !== undefined) return memo;
    const targets = [...(componentOutgoing.get(componentIndex) ?? [])];
    const layer = targets.length === 0 ? 0 : 1 + Math.max(...targets.map(layerOfComponent));
    layerMemo.set(componentIndex, layer);
    return layer;
  };

  const layerOfId = new Map<string, number>();
  for (const id of ids) {
    layerOfId.set(id, layerOfComponent(componentOf.get(id) as number));
  }
  const maxLayer = Math.max(...layerOfId.values());
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);

  const dateKey = (id: string): string => byId.get(id)?.published_on ?? '9999-12-31';
  const titleKey = (id: string): string => (byId.get(id)?.title ?? '').toLowerCase();
  const sortedIds = [...ids].sort(
    (left, right) => dateKey(left).localeCompare(dateKey(right)) || titleKey(left).localeCompare(titleKey(right)),
  );

  for (const id of sortedIds) {
    layers[layerOfId.get(id) as number].push(id);
  }

  // Forward barycenter pass: order newer sources by where they point.
  const rowOf = new Map<string, number>();
  layers[0].forEach((id, row) => rowOf.set(id, row));

  for (let layerIndex = 1; layerIndex <= maxLayer; layerIndex += 1) {
    const layer = layers[layerIndex];
    const originalOrder = new Map(layer.map((id, position) => [id, position]));

    layer.sort((left, right) => {
      const barycenter = (id: string): number => {
        const targets = (adjacency.get(id) ?? [])
          .map((target) => rowOf.get(target))
          .filter((row): row is number => row !== undefined);
        if (targets.length === 0) return originalOrder.get(id) as number;
        return targets.reduce((sum, row) => sum + row, 0) / targets.length;
      };
      return (
        barycenter(left) - barycenter(right) ||
        (originalOrder.get(left) as number) - (originalOrder.get(right) as number)
      );
    });
    layer.forEach((id, row) => rowOf.set(id, row));
  }

  const columnCount = maxLayer + 1;
  const maxRows = Math.max(...layers.map((layer) => layer.length));
  const widestColumnHeight = maxRows * NODE_HEIGHT + Math.max(0, maxRows - 1) * ROW_GAP;
  const width = PAD_X * 2 + columnCount * NODE_WIDTH + Math.max(0, columnCount - 1) * COLUMN_GAP;
  const height = PAD_TOP + widestColumnHeight + PAD_BOTTOM;

  const nodes: Record<string, LayoutNode> = {};
  const nodeIds: string[] = [];
  layers.forEach((layer, column) => {
    const columnHeight = layer.length * NODE_HEIGHT + Math.max(0, layer.length - 1) * ROW_GAP;
    const startY = PAD_TOP + (widestColumnHeight - columnHeight) / 2;
    layer.forEach((id, row) => {
      const source = byId.get(id) as GraphSource;
      const meta = KIND_BY_VALUE[source.kind];
      nodes[id] = {
        id,
        x: PAD_X + column * (NODE_WIDTH + COLUMN_GAP),
        y: startY + row * (NODE_HEIGHT + ROW_GAP),
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        column,
        row,
        titleLines: wrapTitle(source.title, 21, 2),
        publisherLine: truncate(source.publisher || 'Publisher not noted', 25),
        kindLabel: meta.shortLabel,
        kindColor: meta.color,
        dateLabel: formatMonthYear(source.published_on),
      };
      nodeIds.push(id);
    });
  });

  const edges: LayoutEdge[] = uniqueEdges.map((citation) => {
    const fromNode = nodes[citation.from_source_id];
    const toNode = nodes[citation.to_source_id];
    const sameColumn = fromNode.column === toNode.column;
    const fromY = fromNode.y + fromNode.height / 2;
    const toY = toNode.y + toNode.height / 2;

    let path: string;
    if (sameColumn) {
      const bulge = 34 + Math.min(70, Math.abs(toY - fromY) * 0.2);
      path = [
        `M ${fromNode.x} ${fromY}`,
        `C ${fromNode.x - bulge} ${fromY}, ${toNode.x - bulge} ${toY}, ${toNode.x} ${toY}`,
      ].join(' ');
    } else {
      const startX = fromNode.x;
      const endX = toNode.x + toNode.width;
      const span = Math.abs(startX - endX);
      const curve = Math.max(28, span * 0.42);
      const direction = startX >= endX ? 1 : -1;
      path = [
        `M ${startX} ${fromY}`,
        `C ${startX - direction * curve} ${fromY}, ${endX + direction * curve} ${toY}, ${endX} ${toY}`,
      ].join(' ');
    }

    return {
      id: citation.id,
      from: citation.from_source_id,
      to: citation.to_source_id,
      path,
      sameColumn,
    };
  });

  return { nodes, nodeIds, edges, width, height, columnCount };
}
