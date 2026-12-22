import { describe, expect, it } from 'vitest';
import type { SourceKind } from '../types';
import { layoutCitationGraph, wrapTitle, type GraphCitation, type GraphSource } from './graph';

function source(id: string, title: string, kind: SourceKind = 'article', published: string | null = '2026-01-01'): GraphSource {
  return { id, title, publisher: 'Example Press', published_on: published, kind };
}

function edge(id: string, from: string, to: string): GraphCitation {
  return { id, from_source_id: from, to_source_id: to };
}

describe('layoutCitationGraph', () => {
  it('handles an empty dossier', () => {
    const layout = layoutCitationGraph([], []);
    expect(layout.nodeIds).toEqual([]);
    expect(layout.edges).toEqual([]);
    expect(layout.columnCount).toBe(0);
  });

  it('places roots on the left and citing sources in later columns', () => {
    const layout = layoutCitationGraph(
      [
        source('root', 'Original study', 'study', '2014-01-01'),
        source('press', 'University release', 'press_release', '2026-09-01'),
        source('story', 'The rule, explained', 'article', '2026-09-14'),
      ],
      [edge('e1', 'press', 'root'), edge('e2', 'story', 'press')],
    );

    expect(layout.columnCount).toBe(3);
    expect(layout.nodes.root.column).toBe(0);
    expect(layout.nodes.press.column).toBe(1);
    expect(layout.nodes.story.column).toBe(2);
    expect(layout.nodes.root.x).toBeLessThan(layout.nodes.press.x);
    expect(layout.nodes.press.x).toBeLessThan(layout.nodes.story.x);
    expect(layout.edges).toHaveLength(2);
    expect(layout.edges.every((item) => item.path.startsWith('M '))).toBe(true);
  });

  it('stacks sources in the same column without overlap', () => {
    const layout = layoutCitationGraph(
      [
        source('root', 'Root archive', 'dataset', '2001-01-01'),
        source('a', 'First story', 'article', '2026-01-02'),
        source('b', 'Second story', 'article', '2026-01-03'),
      ],
      [edge('e1', 'a', 'root'), edge('e2', 'b', 'root')],
    );

    expect(layout.nodes.a.column).toBe(1);
    expect(layout.nodes.b.column).toBe(1);
    expect(layout.nodes.a.row).not.toBe(layout.nodes.b.row);
    const gap = Math.abs(layout.nodes.a.y - layout.nodes.b.y);
    expect(gap).toBeGreaterThanOrEqual(layout.nodes.a.height);
    expect(layout.height).toBeGreaterThanOrEqual(layout.nodes.b.y + layout.nodes.b.height);
  });

  it('handles a citation cycle without infinite recursion', () => {
    const layout = layoutCitationGraph(
      [source('a', 'Story A'), source('b', 'Story B'), source('c', 'Story C')],
      [edge('e1', 'a', 'b'), edge('e2', 'b', 'a'), edge('e3', 'a', 'c')],
    );

    expect(layout.nodeIds).toHaveLength(3);
    expect(layout.nodes.a.column).toBe(layout.nodes.b.column);
    expect(layout.nodes.c.column).toBeLessThan(layout.nodes.a.column);
    const cycleEdge = layout.edges.find((item) => item.id === 'e1');
    expect(cycleEdge?.sameColumn).toBe(true);
  });

  it('ignores unknown endpoints, duplicate links and self links', () => {
    const layout = layoutCitationGraph(
      [source('a', 'Story A'), source('b', 'Story B')],
      [edge('e1', 'a', 'b'), edge('e2', 'a', 'b'), edge('e3', 'a', 'missing'), edge('e4', 'a', 'a')],
    );
    expect(layout.edges).toHaveLength(1);
    expect(layout.edges[0].id).toBe('e1');
  });

  it('produces stable node order across repeated calls', () => {
    const sources = [
      source('z', 'Zeta', 'article', '2026-01-02'),
      source('a', 'Alpha', 'article', '2026-01-01'),
      source('root', 'Root', 'dataset', '2001-01-01'),
    ];
    const edges = [edge('e1', 'a', 'root'), edge('e2', 'z', 'root')];
    const first = layoutCitationGraph(sources, edges);
    const second = layoutCitationGraph(sources, edges);
    expect(first.nodeIds).toEqual(second.nodeIds);
    expect(first.edges.map((item) => item.path)).toEqual(second.edges.map((item) => item.path));
  });
});

describe('wrapTitle', () => {
  it('keeps short titles on one line', () => {
    expect(wrapTitle('The 21-day rule', 22, 2)).toEqual(['The 21-day rule']);
  });

  it('adds an ellipsis when a title needs more than two lines', () => {
    const lines = wrapTitle('A very long investigation into how a single number travelled across many articles and interviews', 22, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
  });

  it('splits a long unbroken word so it cannot overflow', () => {
    const lines = wrapTitle('Supercalifragilisticexpialidocious', 10, 2);
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.length <= 10)).toBe(true);
  });
});
