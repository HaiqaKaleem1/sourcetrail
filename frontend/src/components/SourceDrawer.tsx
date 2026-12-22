import { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  Building2,
  Compass,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type {
  Citation,
  Claim,
  OriginalSourceCandidate,
  Source,
  Verification,
} from '../types';
import { KIND_BY_VALUE, deriveClaimSignal } from '../lib/claims';
import { formatDate, hostOf, truncate } from '../lib/format';

interface SourceDrawerProps {
  source: Source;
  sources: Source[];
  citations: Citation[];
  claims: Claim[];
  verifications: Verification[];
  candidate?: OriginalSourceCandidate;
  onClose: () => void;
  onSelectSource: (sourceId: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddCitation: () => void;
  onRemoveCitation: (citation: Citation) => void;
  onViewClaim: (claimId: string) => void;
}

function pathOf(url: string): string {
  try {
    const parsed = new URL(url);
    const path = `${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
    return path || '/';
  } catch {
    return '';
  }
}

export function SourceDrawer({
  source,
  sources,
  citations,
  claims,
  verifications,
  candidate,
  onClose,
  onSelectSource,
  onEdit,
  onDelete,
  onAddCitation,
  onRemoveCitation,
  onViewClaim,
}: SourceDrawerProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Keep the drawer open when a dialog (for example, a delete confirmation) sits above it.
        if (document.querySelector('.modal-backdrop')) return;
        event.preventDefault();
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.classList.add('drawer-open');
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('drawer-open');
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [source.id]);

  const kind = KIND_BY_VALUE[source.kind];
  const sourceById = new Map(sources.map((item) => [item.id, item]));
  const outgoing = citations.filter((citation) => citation.from_source_id === source.id);
  const incoming = citations.filter((citation) => citation.to_source_id === source.id);
  const sourceClaims = claims.filter((claim) => claim.source_id === source.id);

  return (
    <>
      <div className="drawer-backdrop" onMouseDown={onClose} aria-hidden="true" />
      <aside
        className="source-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-drawer-title"
      >
        <div className="drawer-top">
          <span className="eyebrow">Source details</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close source details"
            onClick={onClose}
            ref={closeButtonRef}
          >
            <X size={19} />
          </button>
        </div>

        <div className="drawer-scroll" ref={contentRef}>
          <div className="drawer-kind">
            <span className="kind-dot" style={{ backgroundColor: kind.color }} />
            <span>{kind.label}</span>
            <span aria-hidden="true">·</span>
            <span>{source.published_on ? formatDate(source.published_on) : 'Undated'}</span>
          </div>
          <h2 id="source-drawer-title" className="drawer-title">
            {source.title}
          </h2>

          <div className="drawer-meta">
            {source.publisher ? (
              <span>
                <Building2 size={14} aria-hidden="true" />
                {source.publisher}
              </span>
            ) : null}
            {source.author ? (
              <span>
                <UserRound size={14} aria-hidden="true" />
                {source.author}
              </span>
            ) : null}
          </div>

          <dl className="date-list">
            <div>
              <dt>Published</dt>
              <dd>{source.published_on ? formatDate(source.published_on) : 'Not noted'}</dd>
            </div>
            <div>
              <dt>Accessed</dt>
              <dd>{source.accessed_on ? formatDate(source.accessed_on) : 'Not noted'}</dd>
            </div>
          </dl>

          <section className="drawer-section">
            <h3 className="section-label">Saved link</h3>
            <a
              className="url-box"
              href={source.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              title={source.url}
            >
              <span className="url-box-text">
                <span className="url-host">{hostOf(source.url)}</span>
                <span className="url-path">{pathOf(source.url)}</span>
              </span>
              <ExternalLink size={16} aria-hidden="true" />
            </a>
            <p className="micro-note">Opens the link you saved in a new tab. SourceTrail never fetches it.</p>
          </section>

          <section className="drawer-section">
            <h3 className="section-label">Your notes</h3>
            {source.notes ? (
              <p className="drawer-notes">{source.notes}</p>
            ) : (
              <p className="drawer-empty-text">No notes yet. Edit the source to add what you found.</p>
            )}
          </section>

          {candidate ? (
            <aside className="candidate-callout">
              <div className="candidate-callout-head">
                <Compass size={16} aria-hidden="true" />
                <span>Original-source candidate</span>
              </div>
              <ul>
                {candidate.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p>A lead for reading first. Not proof of origin.</p>
            </aside>
          ) : null}

          <section className="drawer-section">
            <div className="section-head-row">
              <h3 className="section-label">
                Cites <span className="count-pill">{outgoing.length}</span>
              </h3>
              <button type="button" className="text-btn" onClick={onAddCitation}>
                <Plus size={14} />
                Add link
              </button>
            </div>
            {outgoing.length > 0 ? (
              <ul className="connection-list">
                {outgoing.map((citation) => {
                  const target = sourceById.get(citation.to_source_id);
                  if (!target) return null;
                  return (
                    <li key={citation.id} className="connection-item">
                      <div className="connection-main">
                        <button
                          type="button"
                          className="connection-link"
                          onClick={() => onSelectSource(target.id)}
                        >
                          {target.title}
                        </button>
                        <p className="connection-note">{citation.note || 'No link note.'}</p>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm danger-hover"
                        aria-label={`Remove citation to ${target.title}`}
                        title="Remove citation link"
                        onClick={() => onRemoveCitation(citation)}
                      >
                        <X size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="drawer-empty-text">
                No outgoing citations are recorded. That is why it appears as a candidate.
              </p>
            )}
          </section>

          <section className="drawer-section">
            <h3 className="section-label">
              Cited by <span className="count-pill">{incoming.length}</span>
            </h3>
            {incoming.length > 0 ? (
              <ul className="connection-list">
                {incoming.map((citation) => {
                  const citing = sourceById.get(citation.from_source_id);
                  if (!citing) return null;
                  return (
                    <li key={citation.id} className="connection-item">
                      <div className="connection-main">
                        <button
                          type="button"
                          className="connection-link"
                          onClick={() => onSelectSource(citing.id)}
                        >
                          {citing.title}
                        </button>
                        <p className="connection-note">{citation.note || 'No link note.'}</p>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm danger-hover"
                        aria-label={`Remove citation from ${citing.title}`}
                        title="Remove citation link"
                        onClick={() => onRemoveCitation(citation)}
                      >
                        <X size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="drawer-empty-text">No other source in this dossier cites it yet.</p>
            )}
          </section>

          <section className="drawer-section">
            <h3 className="section-label">
              Claims from this source <span className="count-pill">{sourceClaims.length}</span>
            </h3>
            {sourceClaims.length > 0 ? (
              <ul className="drawer-claims">
                {sourceClaims.map((claim) => {
                  const signal = deriveClaimSignal(claim.id, verifications);
                  return (
                    <li key={claim.id}>
                      <button type="button" className="drawer-claim" onClick={() => onViewClaim(claim.id)}>
                        <span className={`mini-signal tone-${signal.tone}`}>{signal.label}</span>
                        <span className="drawer-claim-text">{truncate(claim.text, 120)}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="drawer-empty-text">No claims recorded from this source.</p>
            )}
          </section>
        </div>

        <footer className="drawer-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}>
            <Pencil size={15} />
            Edit source
          </button>
          <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={onDelete}>
            <Trash2 size={15} />
            Delete source
          </button>
        </footer>
      </aside>
    </>
  );
}
