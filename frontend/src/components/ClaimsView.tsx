import { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  CircleDot,
  CircleHelp,
  Info,
  ListChecks,
  Pencil,
  Plus,
  Quote,
  Scale,
  Trash2,
} from 'lucide-react';
import type { Bundle, Claim, Finding, Verification } from '../types';
import { FINDING_META, KIND_BY_VALUE, deriveClaimSignal, type SignalTone } from '../lib/claims';
import { formatDate, truncate } from '../lib/format';

interface ClaimsViewProps {
  bundle: Bundle;
  highlightClaimId: string | null;
  onAddClaim: () => void;
  onAddSource: () => void;
  onEditClaim: (claim: Claim) => void;
  onDeleteClaim: (claim: Claim) => void;
  onAddVerification: (claimId?: string) => void;
  onDeleteVerification: (verification: Verification) => void;
  onInspectSource: (sourceId: string) => void;
}

const SIGNAL_ICONS: Record<SignalTone, typeof CircleCheck> = {
  neutral: CircleDot,
  support: CircleCheck,
  contradiction: AlertTriangle,
  context: CircleHelp,
};

const FINDING_ICONS: Record<Finding, typeof CircleCheck> = {
  supports: CircleCheck,
  contradicts: AlertTriangle,
  unclear: CircleHelp,
};

export function ClaimsView({
  bundle,
  highlightClaimId,
  onAddClaim,
  onAddSource,
  onEditClaim,
  onDeleteClaim,
  onAddVerification,
  onDeleteVerification,
  onInspectSource,
}: ClaimsViewProps) {
  const sourceById = useMemo(
    () => new Map(bundle.sources.map((source) => [source.id, source])),
    [bundle.sources],
  );
  const claimById = useMemo(() => new Map(bundle.claims.map((claim) => [claim.id, claim])), [bundle.claims]);

  useEffect(() => {
    if (!highlightClaimId) return;
    const target = document.getElementById(`claim-card-${highlightClaimId}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightClaimId]);

  const signals = useMemo(
    () => new Map(bundle.claims.map((claim) => [claim.id, deriveClaimSignal(claim.id, bundle.verifications)])),
    [bundle.claims, bundle.verifications],
  );

  const tally = useMemo(() => {
    const counts: Record<SignalTone, number> = { neutral: 0, support: 0, contradiction: 0, context: 0 };
    for (const signal of signals.values()) counts[signal.tone] += 1;
    return counts;
  }, [signals]);

  const scrollToClaim = (claimId: string) => {
    document.getElementById(`claim-card-${claimId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const claimIndexById = new Map(bundle.claims.map((claim, index) => [claim.id, index]));

  return (
    <div className="claims-view">
      <section className="claims-guide" aria-label="How claims and verification notes differ">
        <div className="claims-guide-main">
          <span className="claims-guide-icon">
            <Scale size={21} aria-hidden="true" />
          </span>
          <div>
            <h2>Claims are not checks.</h2>
            <p>
              A <strong>claim</strong> is what a source says. A <strong>verification note</strong> records
              what you found when you compared that claim with evidence. SourceTrail never decides what is
              true.
            </p>
          </div>
        </div>
        <dl className="claims-tally" aria-label="Claim signal summary">
          <div>
            <dt>Claims</dt>
            <dd>{bundle.claims.length}</dd>
          </div>
          <div>
            <dt>Not checked</dt>
            <dd>{tally.neutral}</dd>
          </div>
          <div>
            <dt>Contradictory</dt>
            <dd className={tally.contradiction > 0 ? 'tally-rust' : undefined}>{tally.contradiction}</dd>
          </div>
          <div>
            <dt>Supporting</dt>
            <dd className={tally.support > 0 ? 'tally-teal' : undefined}>{tally.support}</dd>
          </div>
        </dl>
      </section>

      <div className="claims-layout">
        <section className="claims-panel" aria-labelledby="claims-heading">
          <header className="panel-head">
            <div>
              <p className="eyebrow">Step 01 · Claims</p>
              <h2 id="claims-heading">
                Claims in sources <span className="count-pill">{bundle.claims.length}</span>
              </h2>
              <p className="panel-sub">What each source states. Every new claim starts as “Not checked”.</p>
            </div>
          </header>

          {bundle.claims.length === 0 ? (
            <div className="panel-empty">
              <span className="panel-empty-icon">
                <ListChecks size={23} aria-hidden="true" />
              </span>
              <h3>No claims recorded yet</h3>
              <p>
                {bundle.sources.length > 0
                  ? 'Write down one statement a source makes. You can check it later.'
                  : 'Add a source first. Claims always belong to a source.'}
              </p>
              {bundle.sources.length > 0 ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onAddClaim}>
                  <Plus size={15} />
                  Add the first claim
                </button>
              ) : (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onAddSource}>
                  <Plus size={15} />
                  Add a source
                </button>
              )}
            </div>
          ) : (
            <div className="claim-list">
              {bundle.claims.map((claim, index) => {
                const source = sourceById.get(claim.source_id);
                const signal = signals.get(claim.id) ?? deriveClaimSignal(claim.id, []);
                const SignalIcon = SIGNAL_ICONS[signal.tone];
                if (!source) return null;
                const kind = KIND_BY_VALUE[source.kind];
                return (
                  <article
                    key={claim.id}
                    id={`claim-card-${claim.id}`}
                    className={`claim-card tone-${signal.tone}${highlightClaimId === claim.id ? ' is-highlighted' : ''}`}
                  >
                    <div className="claim-top">
                      <span className={`signal-badge tone-${signal.tone}`}>
                        <SignalIcon size={14} aria-hidden="true" />
                        {signal.label}
                      </span>
                      <span className="claim-number">Claim {String(index + 1).padStart(2, '0')}</span>
                    </div>

                    <p className="claim-text">{claim.text}</p>

                    {claim.quote ? (
                      <blockquote className="claim-quote">
                        <Quote size={15} aria-hidden="true" />
                        <div>
                          <p>“{claim.quote}”</p>
                          {claim.locator ? <cite>{claim.locator}</cite> : null}
                        </div>
                      </blockquote>
                    ) : null}
                    {!claim.quote && claim.locator ? (
                      <p className="claim-locator">Found in {claim.locator}</p>
                    ) : null}

                    <div className="claim-foot">
                      <button
                        type="button"
                        className="source-ref"
                        onClick={() => onInspectSource(source.id)}
                        title="Inspect this source on the map"
                      >
                        <span className="kind-dot" style={{ backgroundColor: kind.color }} />
                        <span>{truncate(source.publisher || source.title, 42)}</span>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </button>
                      <div className="claim-actions">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => onAddVerification(claim.id)}
                        >
                          <Plus size={14} />
                          Add verification note
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          aria-label={`Edit claim: ${truncate(claim.text, 48)}`}
                          title="Edit claim"
                          onClick={() => onEditClaim(claim)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm danger-hover"
                          aria-label={`Delete claim: ${truncate(claim.text, 48)}`}
                          title="Delete claim"
                          onClick={() => onDeleteClaim(claim)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {signal.noteCount > 0 ? (
                      <p className="claim-signal-detail">
                        <Info size={13} aria-hidden="true" />
                        {signal.description}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="checks-panel" aria-labelledby="checks-heading">
          <header className="panel-head">
            <div>
              <p className="eyebrow">Step 02 · Verification</p>
              <h2 id="checks-heading">
                Verification notes <span className="count-pill">{bundle.verifications.length}</span>
              </h2>
              <p className="panel-sub">What you found when you checked a claim against evidence.</p>
            </div>
          </header>

          {bundle.verifications.length === 0 ? (
            <div className="panel-empty">
              <span className="panel-empty-icon">
                <CircleCheck size={23} aria-hidden="true" />
              </span>
              <h3>No verification notes yet</h3>
              <p>
                {bundle.claims.length > 0
                  ? 'Add a note when you compare a claim with a source. Record what matched and what differed.'
                  : 'Add a claim first. Verification notes always attach to a claim.'}
              </p>
              {bundle.claims.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onAddVerification()}
                >
                  <Plus size={15} />
                  Add the first note
                </button>
              ) : null}
            </div>
          ) : (
            <div className="verification-list">
              {bundle.verifications.map((verification) => {
                const claim = claimById.get(verification.claim_id);
                const evidence = verification.evidence_source_id
                  ? sourceById.get(verification.evidence_source_id)
                  : undefined;
                const meta = FINDING_META[verification.finding];
                const FindingIcon = FINDING_ICONS[verification.finding];
                const evidenceKind = evidence ? KIND_BY_VALUE[evidence.kind] : undefined;
                const claimNumber = claim ? (claimIndexById.get(claim.id) ?? 0) + 1 : 0;

                return (
                  <article
                    key={verification.id}
                    className={`verification-card finding-${verification.finding}`}
                  >
                    <div className="verification-top">
                      <span className={`finding-badge finding-${verification.finding}`}>
                        <FindingIcon size={14} aria-hidden="true" />
                        {meta.badgeLabel}
                      </span>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm danger-hover"
                        aria-label="Delete verification note"
                        title="Delete verification note"
                        onClick={() => onDeleteVerification(verification)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {claim ? (
                      <button
                        type="button"
                        className="verification-claim"
                        onClick={() => scrollToClaim(claim.id)}
                        title="Show this claim"
                      >
                        <span className="verification-claim-label">
                          On claim {String(claimNumber).padStart(2, '0')}
                        </span>
                        <span>“{truncate(claim.text, 104)}”</span>
                      </button>
                    ) : null}

                    <p className="verification-note">{verification.note}</p>

                    <div className="verification-foot">
                      {evidence && evidenceKind ? (
                        <button
                          type="button"
                          className="evidence-chip"
                          onClick={() => onInspectSource(evidence.id)}
                          title="Inspect evidence source on the map"
                        >
                          <span className="kind-dot" style={{ backgroundColor: evidenceKind.color }} />
                          <span>{truncate(evidence.publisher || evidence.title, 32)}</span>
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="evidence-none">
                          <Info size={13} aria-hidden="true" />
                          No evidence source linked
                        </span>
                      )}
                      <span className="verification-date">
                        <CalendarDays size={13} aria-hidden="true" />
                        {verification.checked_on ? formatDate(verification.checked_on) : 'Date not noted'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="checks-note">
            <Info size={16} aria-hidden="true" />
            <p>
              <strong>No automatic verdicts.</strong> A finding says how one note relates to one claim. A
              “Supports” or “Contradicts” label only repeats what you recorded.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
