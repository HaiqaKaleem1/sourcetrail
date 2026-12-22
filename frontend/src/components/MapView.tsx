import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Compass,
  CornerDownRight,
  Plus,
  Scale,
} from 'lucide-react';
import type { Bundle } from '../types';
import { KIND_BY_VALUE, SOURCE_KINDS } from '../lib/claims';
import { formatDate, truncate, yearOf } from '../lib/format';
import { GraphCanvas } from './GraphCanvas';

interface MapViewProps {
  bundle: Bundle;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string) => void;
  onAddSource: () => void;
  onOpenClaim: (claimId: string) => void;
}

export function MapView({
  bundle,
  selectedSourceId,
  onSelectSource,
  onAddSource,
  onOpenClaim,
}: MapViewProps) {
  if (bundle.sources.length === 0) {
    return <EmptyMap onAddSource={onAddSource} />;
  }

  const sourceById = new Map(bundle.sources.map((source) => [source.id, source]));
  const candidates = bundle.derived.original_source_candidates
    .map((candidate) => ({ candidate, source: sourceById.get(candidate.source_id) }))
    .filter((item): item is { candidate: (typeof item)['candidate']; source: NonNullable<typeof item.source> } =>
      Boolean(item.source),
    );
  const contradictions = bundle.verifications
    .filter((verification) => verification.finding === 'contradicts')
    .map((verification) => ({
      verification,
      claim: bundle.claims.find((claim) => claim.id === verification.claim_id),
      evidence: verification.evidence_source_id
        ? sourceById.get(verification.evidence_source_id)
        : undefined,
    }));
  const usedKinds = SOURCE_KINDS.filter((kind) =>
    bundle.sources.some((source) => source.kind === kind.value),
  );

  return (
    <div className="map-view">
      <section className="graph-card" aria-labelledby="map-heading">
        <header className="graph-head">
          <div>
            <p className="eyebrow">Citation map</p>
            <h2 id="map-heading">Follow the idea back to its roots</h2>
          </div>
          <div className="graph-legend" aria-label="Source type colours">
            {usedKinds.map((kind) => (
              <span key={kind.value} className="legend-item">
                <span className="kind-dot" style={{ backgroundColor: kind.color }} />
                {kind.label}
              </span>
            ))}
          </div>
        </header>

        <GraphCanvas bundle={bundle} selectedId={selectedSourceId} onSelect={onSelectSource} />

        <footer className="graph-foot">
          <span className="graph-foot-item">
            <CornerDownRight size={15} aria-hidden="true" />
            Arrows point from the citing source to the source it cites.
          </span>
          <span className="graph-foot-item graph-foot-muted">
            {bundle.sources.length} {bundle.sources.length === 1 ? 'source' : 'sources'} ·{' '}
            {bundle.citations.length} {bundle.citations.length === 1 ? 'link' : 'links'} · Select a card to inspect
          </span>
        </footer>
      </section>

      <div className="overview-grid">
        <section className="overview-card" aria-labelledby="candidates-heading">
          <div className="overview-head">
            <span className="icon-chip icon-chip-rust">
              <Compass size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Start here</p>
              <h3 id="candidates-heading">Original-source candidates</h3>
            </div>
            <span className="count-pill">{candidates.length}</span>
          </div>
          <p className="overview-lede">
            Leads for reading first. A candidate is marked as a study or data source, or has no outgoing
            link in this dossier. It is not a verdict on origin.
          </p>

          {candidates.length > 0 ? (
            <ul className="candidate-list">
              {candidates.map(({ candidate, source }, index) => {
                const kind = KIND_BY_VALUE[source.kind];
                return (
                  <li key={source.id}>
                    <button
                      type="button"
                      className="candidate-row"
                      onClick={() => onSelectSource(source.id)}
                    >
                      <span className="candidate-index">{String(index + 1).padStart(2, '0')}</span>
                      <span className="candidate-body">
                        <span className="candidate-title">{source.title}</span>
                        <span className="candidate-meta">
                          <span className="kind-dot" style={{ backgroundColor: kind.color }} />
                          {yearOf(source.published_on)} · {source.publisher || kind.label}
                        </span>
                        <span className="candidate-reasons">
                          {candidate.reasons.map((reason) => (
                            <span key={reason}>{reason}</span>
                          ))}
                        </span>
                      </span>
                      <ArrowUpRight size={16} className="candidate-arrow" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="overview-empty">
              No candidates yet. Mark a source as a study or data source, or add one with no outgoing links.
            </p>
          )}
        </section>

        <section className="overview-card" aria-labelledby="contradictions-heading">
          <div className="overview-head">
            <span className="icon-chip icon-chip-rust">
              <AlertTriangle size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Open tensions</p>
              <h3 id="contradictions-heading">Contradictory evidence</h3>
            </div>
            <span className="count-pill count-pill-rust">{contradictions.length}</span>
          </div>
          <p className="overview-lede">
            Verification notes where your evidence conflicts with a source&rsquo;s wording.
          </p>

          {contradictions.length > 0 ? (
            <ul className="contradiction-list">
              {contradictions.map(({ verification, claim, evidence }) => (
                <li key={verification.id} className="contradiction-item">
                  <p className="contradiction-claim">
                    {claim ? <>On “{truncate(claim.text, 94)}”</> : 'On a claim under review'}
                  </p>
                  <p className="contradiction-note">{truncate(verification.note, 190)}</p>
                  <div className="contradiction-foot">
                    <span className="contradiction-source">
                      {evidence ? evidence.publisher || evidence.title : 'No evidence source linked'}
                      {verification.checked_on ? ` · ${formatDate(verification.checked_on)}` : ''}
                    </span>
                    {claim ? (
                      <button type="button" className="text-btn" onClick={() => onOpenClaim(claim.id)}>
                        Open claim
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="overview-empty">
              No contradicting notes recorded. Add a verification note when the evidence conflicts with a
              claim.
            </p>
          )}
        </section>

        <aside className="overview-card overview-card-dark" aria-labelledby="care-heading">
          <div className="care-icon">
            <Scale size={20} aria-hidden="true" />
          </div>
          <p className="eyebrow eyebrow-light">Read with care</p>
          <h3 id="care-heading">A map, not a verdict.</h3>
          <p className="care-lede">
            SourceTrail holds what you enter. It never fetches pages, guesses citations, or scores truth.
          </p>
          <div className="care-rule" />
          <ul className="care-list">
            <li>
              <span>Claims</span> are what a source says.
            </li>
            <li>
              <span>Notes</span> record what you found.
            </li>
            <li>
              <span>Candidates</span> are leads, not proof.
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

function EmptyMap({ onAddSource }: { onAddSource: () => void }) {
  return (
    <section className="graph-card empty-map" aria-labelledby="empty-map-heading">
      <svg className="empty-art" viewBox="0 0 330 108" role="img" aria-label="Three linked source cards">
        <path d="M96 54 H124" stroke="#B8AE9C" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round" />
        <path d="M207 54 H235" stroke="#B8AE9C" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round" />
        <path d="M124 48 L132 54 L124 60" fill="none" stroke="#B8AE9C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M235 48 L243 54 L235 60" fill="none" stroke="#B8AE9C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <g>
          <rect x="6" y="30" width="90" height="48" rx="10" fill="#FBF9F4" stroke="#D6CEBF" />
          <rect x="18" y="29" width="20" height="3.5" rx="1.75" fill="#B54B2B" />
          <text x="18" y="48" className="empty-art-kind">ARTICLE</text>
          <text x="18" y="64" className="empty-art-text">Where you saw it</text>
        </g>
        <g>
          <rect x="124" y="30" width="83" height="48" rx="10" fill="#E1ECE8" stroke="#B4CCC6" />
          <rect x="136" y="29" width="20" height="3.5" rx="1.75" fill="#22605B" />
          <text x="136" y="48" className="empty-art-kind">STUDY</text>
          <text x="136" y="64" className="empty-art-text">What it cites</text>
        </g>
        <g>
          <rect x="243" y="30" width="81" height="48" rx="10" fill="#F3E6DE" stroke="#DABBAE" />
          <rect x="255" y="29" width="20" height="3.5" rx="1.75" fill="#A8721F" />
          <text x="255" y="48" className="empty-art-kind">ARCHIVE</text>
          <text x="255" y="64" className="empty-art-text">Original lead</text>
        </g>
      </svg>
      <p className="eyebrow">A blank dossier</p>
      <h2 id="empty-map-heading">Start with the first source.</h2>
      <p className="empty-map-copy">
        Add the page where you found the claim. Then add what it cites and draw the link between them.
        SourceTrail keeps the trail in order so you can see where an idea travelled.
      </p>
      <button type="button" className="btn btn-primary" onClick={onAddSource}>
        <Plus size={17} />
        Add the first source
      </button>
      <ol className="empty-steps">
        <li>
          <span>01</span>Add a page
        </li>
        <li>
          <span>02</span>Connect citations
        </li>
        <li>
          <span>03</span>Check a claim
        </li>
      </ol>
    </section>
  );
}
