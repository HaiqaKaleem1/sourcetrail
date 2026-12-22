import { useMemo, useState } from 'react';
import { ArrowUpRight, Newspaper, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Bundle, Source, SourceKind } from '../types';
import { KIND_BY_VALUE, SOURCE_KINDS } from '../lib/claims';
import { formatDate, truncate } from '../lib/format';

interface SourcesViewProps {
  bundle: Bundle;
  onAddSource: () => void;
  onEditSource: (source: Source) => void;
  onDeleteSource: (source: Source) => void;
  onInspectSource: (sourceId: string) => void;
}

type KindFilter = SourceKind | 'all';

export function SourcesView({
  bundle,
  onAddSource,
  onEditSource,
  onDeleteSource,
  onInspectSource,
}: SourcesViewProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const outgoingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const citation of bundle.citations) {
      counts.set(citation.from_source_id, (counts.get(citation.from_source_id) ?? 0) + 1);
    }
    return counts;
  }, [bundle.citations]);

  const incomingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const citation of bundle.citations) {
      counts.set(citation.to_source_id, (counts.get(citation.to_source_id) ?? 0) + 1);
    }
    return counts;
  }, [bundle.citations]);

  const kindCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const source of bundle.sources) counts.set(source.kind, (counts.get(source.kind) ?? 0) + 1);
    return counts;
  }, [bundle.sources]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = bundle.sources.filter((source) => {
    if (kindFilter !== 'all' && source.kind !== kindFilter) return false;
    if (!normalizedQuery) return true;
    return [source.title, source.publisher, source.author, source.notes, source.url]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });

  const hasFilters = query.trim().length > 0 || kindFilter !== 'all';

  if (bundle.sources.length === 0) {
    return (
      <div className="table-card">
        <div className="table-empty">
          <span className="panel-empty-icon">
            <Newspaper size={24} aria-hidden="true" />
          </span>
          <p className="eyebrow">Sources</p>
          <h2>No sources yet</h2>
          <p>
            Add a link to the article where the claim appears. Notes and dates help you remember what you
            read and when.
          </p>
          <button type="button" className="btn btn-primary" onClick={onAddSource}>
            <Plus size={17} />
            Add the first source
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="table-card" aria-labelledby="sources-heading">
      <div className="table-toolbar">
        <label className="search-box">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search sources</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, publishers, notes or links"
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          ) : null}
        </label>
        <div className="filter-chips" role="group" aria-label="Filter sources by type">
          <button
            type="button"
            className={`filter-chip${kindFilter === 'all' ? ' is-active' : ''}`}
            aria-pressed={kindFilter === 'all'}
            onClick={() => setKindFilter('all')}
          >
            All <span>{bundle.sources.length}</span>
          </button>
          {SOURCE_KINDS.filter((kind) => (kindCounts.get(kind.value) ?? 0) > 0).map((kind) => (
            <button
              key={kind.value}
              type="button"
              className={`filter-chip${kindFilter === kind.value ? ' is-active' : ''}`}
              aria-pressed={kindFilter === kind.value}
              onClick={() => setKindFilter(kind.value)}
            >
              {kind.label} <span>{kindCounts.get(kind.value)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="table-meta-row">
        <h2 id="sources-heading" className="sr-only">
          Sources in this dossier
        </h2>
        <p>
          Showing {filtered.length} of {bundle.sources.length}{' '}
          {bundle.sources.length === 1 ? 'source' : 'sources'}
        </p>
        {hasFilters ? (
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setQuery('');
              setKindFilter('all');
            }}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="table-empty table-empty-compact">
          <span className="panel-empty-icon">
            <Search size={22} aria-hidden="true" />
          </span>
          <h3>No sources match these filters</h3>
          <p>Try a different word or clear the type filter.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setKindFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="sources-table">
            <caption className="sr-only">Sources in this dossier, with type, date and citation counts</caption>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Type</th>
                <th scope="col">Published</th>
                <th scope="col">In the graph</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((source) => {
                const kind = KIND_BY_VALUE[source.kind];
                const outgoing = outgoingCounts.get(source.id) ?? 0;
                const incoming = incomingCounts.get(source.id) ?? 0;
                return (
                  <tr key={source.id}>
                    <td className="source-cell">
                      <div className="source-title-row">
                        <span className="kind-dot" style={{ backgroundColor: kind.color }} />
                        <button
                          type="button"
                          className="source-title-link"
                          onClick={() => onInspectSource(source.id)}
                          title="Inspect this source on the map"
                        >
                          {source.title}
                        </button>
                      </div>
                      <p className="source-sub">
                        {source.publisher || 'Publisher not noted'}
                        {source.author ? ` · ${source.author}` : ''}
                      </p>
                      {source.notes ? <p className="source-snippet">{truncate(source.notes, 118)}</p> : null}
                    </td>
                    <td data-label="Type">
                      <span
                        className="kind-badge"
                        style={{ backgroundColor: kind.soft, color: kind.color }}
                      >
                        {kind.label}
                      </span>
                    </td>
                    <td data-label="Published">
                      <span className="date-cell">{formatDate(source.published_on)}</span>
                    </td>
                    <td data-label="In the graph">
                      <span className="link-counts">
                        cites {outgoing} · cited by {incoming}
                      </span>
                    </td>
                    <td className="row-actions-cell">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          aria-label={`Inspect ${source.title} on the map`}
                          title="Inspect on map"
                          onClick={() => onInspectSource(source.id)}
                        >
                          <ArrowUpRight size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          aria-label={`Edit ${source.title}`}
                          title="Edit source"
                          onClick={() => onEditSource(source)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm danger-hover"
                          aria-label={`Delete ${source.title}`}
                          title="Delete source"
                          onClick={() => onDeleteSource(source)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
