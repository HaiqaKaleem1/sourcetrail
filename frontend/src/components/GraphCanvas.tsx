import { useMemo, type KeyboardEvent } from 'react';
import type { Bundle } from '../types';
import { layoutCitationGraph } from '../lib/graph';

interface GraphCanvasProps {
  bundle: Bundle;
  selectedId: string | null;
  onSelect: (sourceId: string) => void;
}

export function GraphCanvas({ bundle, selectedId, onSelect }: GraphCanvasProps) {
  const layout = useMemo(
    () => layoutCitationGraph(bundle.sources, bundle.citations),
    [bundle.sources, bundle.citations],
  );

  const sourceById = useMemo(
    () => new Map(bundle.sources.map((source) => [source.id, source])),
    [bundle.sources],
  );

  if (bundle.sources.length === 0) return null;

  const activeId = selectedId && layout.nodes[selectedId] ? selectedId : null;
  const neighborIds = new Set<string>();
  if (activeId) {
    for (const edge of layout.edges) {
      if (edge.from === activeId) neighborIds.add(edge.to);
      if (edge.to === activeId) neighborIds.add(edge.from);
    }
  }

  const stageMinWidth = Math.min(layout.width, Math.max(900, Math.round(layout.width * 0.82)));

  const onNodeKeyDown = (event: KeyboardEvent<SVGGElement>, sourceId: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(sourceId);
    }
  };

  return (
    <div
      className="graph-scroll"
      role="region"
      aria-label="Citation map. Scroll sideways if the map is wider than the screen."
      tabIndex={0}
    >
      <div className="graph-stage" style={{ minWidth: stageMinWidth, maxWidth: layout.width }}>
        <svg
          className="graph-svg"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="group"
          aria-label="Citation graph. Arrows point from the citing source to the source it cites."
        >
          <defs>
            <marker
              id="st-arrow"
              viewBox="0 0 8 8"
              refX="7.6"
              refY="4"
              markerWidth="8"
              markerHeight="8"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M 0.4 0.7 L 7.8 4 L 0.4 7.3 Z" fill="#9C9281" />
            </marker>
            <marker
              id="st-arrow-active"
              viewBox="0 0 8 8"
              refX="7.6"
              refY="4"
              markerWidth="9"
              markerHeight="9"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M 0.4 0.7 L 7.8 4 L 0.4 7.3 Z" fill="#B54B2B" />
            </marker>
          </defs>

          <text x={28} y={22} className="graph-axis-label">
            ORIGIN SIDE
          </text>
          <text x={layout.width - 28} y={22} textAnchor="end" className="graph-axis-label">
            LATER IN THE CHAIN
          </text>
          <line
            x1={28}
            x2={layout.width - 28}
            y1={34}
            y2={34}
            stroke="#DCD4C5"
            strokeWidth="1"
            strokeDasharray="2 6"
            strokeLinecap="round"
          />

          <g aria-hidden="true">
            {layout.edges.map((edge) => {
              const isActive = Boolean(activeId) && (edge.from === activeId || edge.to === activeId);
              const isDimmed = Boolean(activeId) && !isActive;
              return (
                <path
                  key={edge.id}
                  d={edge.path}
                  className={`graph-edge${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                  markerEnd={`url(#${isActive ? 'st-arrow-active' : 'st-arrow'})`}
                />
              );
            })}
          </g>

          <g>
            {layout.nodeIds.map((sourceId) => {
              const node = layout.nodes[sourceId];
              const source = sourceById.get(sourceId);
              if (!node || !source) return null;
              const isSelected = activeId === sourceId;
              const isNeighbor = neighborIds.has(sourceId);
              const isDimmed = Boolean(activeId) && !isSelected && !isNeighbor;
              return (
                <g
                  key={sourceId}
                  className={[
                    'graph-node',
                    isSelected ? 'is-selected' : '',
                    isNeighbor ? 'is-neighbor' : '',
                    isDimmed ? 'is-dimmed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  transform={`translate(${node.x} ${node.y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${node.kindLabel}: ${source.title}. Published ${node.dateLabel}. Select to inspect this source.`}
                  onClick={() => onSelect(sourceId)}
                  onKeyDown={(event) => onNodeKeyDown(event, sourceId)}
                >
                  <title>{source.title}</title>
                  <rect
                    className="graph-node-focus"
                    x={-5}
                    y={-5}
                    width={node.width + 10}
                    height={node.height + 10}
                    rx={17}
                  />
                  <rect className="graph-node-bg" width={node.width} height={node.height} rx={13} />
                  <rect x={14} y={-2} width={28} height={4.5} rx={2.25} fill={node.kindColor} />
                  <circle cx={17} cy={19} r={3.1} fill={node.kindColor} />
                  <text x={25} y={22} className="graph-node-kind">
                    {node.kindLabel}
                  </text>
                  <text x={node.width - 12} y={22} textAnchor="end" className="graph-node-date">
                    {node.dateLabel}
                  </text>
                  {node.titleLines.map((line, index) => (
                    <text key={`${sourceId}-line-${index}`} x={11} y={45 + index * 16.5} className="graph-node-title">
                      {line}
                    </text>
                  ))}
                  <text x={11} y={78} className="graph-node-publisher">
                    {node.publisherLine}
                  </text>
                </g>
              );
            })}
          </g>

          {activeId ? (
            <g className="graph-edge-overlay-layer" aria-hidden="true">
              {layout.edges
                .filter((edge) => edge.from === activeId || edge.to === activeId)
                .map((edge) => (
                  <path
                    key={`overlay-${edge.id}`}
                    d={edge.path}
                    className="graph-edge is-active graph-edge-overlay"
                    markerEnd="url(#st-arrow-active)"
                  />
                ))}
            </g>
          ) : null}
        </svg>
      </div>
    </div>
  );
}
