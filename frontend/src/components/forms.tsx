import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import type {
  Claim,
  ClaimPayload,
  Finding,
  Investigation,
  Source,
  SourceKind,
  SourcePayload,
  Verification,
  VerificationPayload,
} from '../types';
import { FINDING_META, SOURCE_KINDS } from '../lib/claims';
import { todayISO, truncate, yearOf } from '../lib/format';
import { Modal } from './Modal';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function RequiredTag() {
  return <em className="field-tag">Required</em>;
}

/* ------------------------------------------------------------------ */
/* New dossier                                                         */
/* ------------------------------------------------------------------ */

interface DossierFormModalProps {
  onClose: () => void;
  onCreated: (investigation: Investigation) => Promise<void> | void;
}

export function DossierFormModal({ onClose, onCreated }: DossierFormModalProps) {
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const investigation = await api.createInvestigation({ title, question, description });
      await onCreated(investigation);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow="New dossier"
      title="Start a new trail"
      description="A dossier holds the sources, citation links, claims and checks for one question."
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-fields" disabled={saving}>
          <label className="field">
            <span className="field-label">
              Dossier title <RequiredTag />
            </span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              placeholder="e.g. The 21-day habit rule"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Research question</span>
            <input
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={500}
              placeholder="What do you want to find out?"
            />
          </label>
          <label className="field">
            <span className="field-label">Scope or context</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Optional. Note the scope, time period or limits of this trail."
            />
          </label>
        </fieldset>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create dossier'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Add / edit source                                                   */
/* ------------------------------------------------------------------ */

interface SourceFormModalProps {
  investigationId: string;
  source?: Source;
  onClose: () => void;
  onSaved: (source: Source, mode: 'create' | 'edit') => Promise<void> | void;
}

export function SourceFormModal({ investigationId, source, onClose, onSaved }: SourceFormModalProps) {
  const isEdit = Boolean(source);
  const [title, setTitle] = useState(source?.title ?? '');
  const [url, setUrl] = useState(source?.url ?? '');
  const [publisher, setPublisher] = useState(source?.publisher ?? '');
  const [author, setAuthor] = useState(source?.author ?? '');
  const [kind, setKind] = useState<SourceKind>(source?.kind ?? 'article');
  const [publishedOn, setPublishedOn] = useState(source?.published_on ?? '');
  const [accessedOn, setAccessedOn] = useState(source?.accessed_on ?? todayISO());
  const [notes, setNotes] = useState(source?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: SourcePayload = {
        title,
        url,
        publisher,
        author,
        published_on: publishedOn,
        accessed_on: accessedOn,
        kind,
        notes,
      };
      const saved =
        isEdit && source
          ? await api.updateSource(source.id, payload)
          : await api.createSource(investigationId, payload);
      await onSaved(saved, isEdit ? 'edit' : 'create');
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow={isEdit ? 'Edit source' : 'Add source'}
      title={isEdit ? 'Update this source' : 'Add a source to the trail'}
      description="Paste the link and add a few notes about what the page says and where it sits in the chain."
      size="lg"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-fields" disabled={saving}>
          <label className="field">
            <span className="field-label">
              Source title <RequiredTag />
            </span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              placeholder="The headline or document name"
              data-autofocus
              required
            />
          </label>

          <label className="field">
            <span className="field-label">
              Source link <RequiredTag />
            </span>
            <input
              type="text"
              inputMode="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              maxLength={2000}
              placeholder="https://example.org/article"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
            <span className="field-hint">
              <ShieldCheck size={13} />
              The link is stored as text and never opened by SourceTrail. Do not paste private, signed or
              password-protected links.
            </span>
          </label>

          <div className="form-grid-2">
            <label className="field">
              <span className="field-label">Publisher</span>
              <input
                type="text"
                value={publisher}
                onChange={(event) => setPublisher(event.target.value)}
                maxLength={120}
                placeholder="Outlet, journal or archive"
              />
            </label>
            <label className="field">
              <span className="field-label">Author or desk</span>
              <input
                type="text"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                maxLength={160}
                placeholder="Who wrote it?"
              />
            </label>
          </div>

          <div className="form-grid-3">
            <label className="field">
              <span className="field-label">Source type</span>
              <select value={kind} onChange={(event) => setKind(event.target.value as SourceKind)}>
                {SOURCE_KINDS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Published</span>
              <input
                type="date"
                value={publishedOn}
                onChange={(event) => setPublishedOn(event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Accessed</span>
              <input
                type="date"
                value={accessedOn}
                onChange={(event) => setAccessedOn(event.target.value)}
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Your notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={5000}
              rows={4}
              placeholder="What does this page claim? What does it cite? What seems missing?"
            />
          </label>
        </fieldset>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add source'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Add citation link                                                   */
/* ------------------------------------------------------------------ */

interface CitationFormModalProps {
  investigationId: string;
  sources: Source[];
  defaultFromId?: string;
  onClose: () => void;
  onSaved: (mode: 'create') => Promise<void> | void;
}

function sourceOption(source: Source): string {
  return `${truncate(source.title, 54)} (${yearOf(source.published_on)})`;
}

export function CitationFormModal({
  investigationId,
  sources,
  defaultFromId,
  onClose,
  onSaved,
}: CitationFormModalProps) {
  const validDefaultFrom = defaultFromId && sources.some((source) => source.id === defaultFromId) ? defaultFromId : '';
  const initialFrom = validDefaultFrom || sources[sources.length - 1]?.id || '';
  const initialTo =
    sources.length === 2 ? sources.find((source) => source.id !== initialFrom)?.id ?? '' : '';

  const [fromId, setFromId] = useState(initialFrom);
  const [toId, setToId] = useState(initialTo);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromSource = sources.find((source) => source.id === fromId);
  const toSource = sources.find((source) => source.id === toId);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!fromId || !toId) {
      setError('Choose both a citing source and a cited source.');
      return;
    }
    if (fromId === toId) {
      setError('A source cannot cite itself. Choose two different sources.');
      return;
    }
    setSaving(true);
    try {
      await api.createCitation(investigationId, { from_source_id: fromId, to_source_id: toId, note });
      await onSaved('create');
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow="Add citation link"
      title="Connect a source to what it cites"
      description="Direction matters. The citing source should be the page that mentions, quotes or links to the other source."
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-fields" disabled={saving}>
          <div className="link-builder">
            <label className="field">
              <span className="field-label">
                Citing source <em className="field-tag">From</em>
              </span>
              <select
                value={fromId}
                onChange={(event) => setFromId(event.target.value)}
                data-autofocus
              >
                <option value="" disabled>
                  Choose a source…
                </option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {sourceOption(source)}
                  </option>
                ))}
              </select>
              <span className="field-hint">The page that points to the other source.</span>
            </label>

            <div className="link-direction" aria-hidden="true">
              <span />
              <ArrowDown size={17} />
              <span />
            </div>

            <label className="field">
              <span className="field-label">
                Cited source <em className="field-tag">To</em>
              </span>
              <select value={toId} onChange={(event) => setToId(event.target.value)}>
                <option value="" disabled>
                  Choose a source…
                </option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {sourceOption(source)}
                  </option>
                ))}
              </select>
              <span className="field-hint">The page being referenced, quoted or relied on.</span>
            </label>
          </div>

          {fromSource && toSource && fromId !== toId ? (
            <div className="link-preview" aria-live="polite">
              <span className="link-preview-label">Link preview</span>
              <p>
                <strong>{truncate(fromSource.title, 46)}</strong>
                <ArrowRight size={14} aria-hidden="true" />
                <span>cites</span>
                <ArrowRight size={14} aria-hidden="true" />
                <strong>{truncate(toSource.title, 46)}</strong>
              </p>
            </div>
          ) : null}

          <label className="field">
            <span className="field-label">Link note</span>
            <input
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              placeholder="Optional. Where is the citation, and what does it say?"
            />
          </label>
        </fieldset>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Adding…' : 'Add citation link'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Add / edit claim                                                    */
/* ------------------------------------------------------------------ */

interface ClaimFormModalProps {
  investigationId: string;
  sources: Source[];
  claim?: Claim;
  defaultSourceId?: string;
  onClose: () => void;
  onSaved: (claim: Claim, mode: 'create' | 'edit') => Promise<void> | void;
}

export function ClaimFormModal({
  investigationId,
  sources,
  claim,
  defaultSourceId,
  onClose,
  onSaved,
}: ClaimFormModalProps) {
  const isEdit = Boolean(claim);
  const preferredSource =
    defaultSourceId && sources.some((source) => source.id === defaultSourceId)
      ? defaultSourceId
      : sources[0]?.id ?? '';

  const [sourceId, setSourceId] = useState(claim?.source_id ?? preferredSource);
  const [text, setText] = useState(claim?.text ?? '');
  const [quote, setQuote] = useState(claim?.quote ?? '');
  const [locator, setLocator] = useState(claim?.locator ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: ClaimPayload = { source_id: sourceId, text, quote, locator };
      const saved =
        isEdit && claim
          ? await api.updateClaim(claim.id, payload)
          : await api.createClaim(investigationId, payload);
      await onSaved(saved, isEdit ? 'edit' : 'create');
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow={isEdit ? 'Edit claim' : 'Add claim'}
      title={isEdit ? 'Update this claim' : 'Record what a source says'}
      description="Claims are statements found in a source. They start as “Not checked”. Verification happens in the next step."
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-fields" disabled={saving}>
          <label className="field">
            <span className="field-label">
              Claim <RequiredTag />
            </span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="e.g. The study proved that habits take exactly 21 days."
              data-autofocus
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Direct quotation</span>
            <textarea
              value={quote}
              onChange={(event) => setQuote(event.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Optional. Copy the exact words if the source uses them."
            />
          </label>

          <div className="form-grid-2">
            <label className="field">
              <span className="field-label">
                Found in <RequiredTag />
              </span>
              <select value={sourceId} onChange={(event) => setSourceId(event.target.value)}>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {sourceOption(source)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Location in source</span>
              <input
                type="text"
                value={locator}
                onChange={(event) => setLocator(event.target.value)}
                maxLength={160}
                placeholder="e.g. Paragraph 2"
              />
            </label>
          </div>
        </fieldset>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save claim' : 'Add claim'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Add verification note                                               */
/* ------------------------------------------------------------------ */

interface VerificationFormModalProps {
  investigationId: string;
  claims: Claim[];
  sources: Source[];
  defaultClaimId?: string;
  onClose: () => void;
  onSaved: (verification: Verification) => Promise<void> | void;
}

const FINDING_ICONS: Record<Finding, typeof CircleCheck> = {
  supports: CircleCheck,
  contradicts: AlertTriangle,
  unclear: CircleHelp,
};

export function VerificationFormModal({
  investigationId,
  claims,
  sources,
  defaultClaimId,
  onClose,
  onSaved,
}: VerificationFormModalProps) {
  const initialClaimId =
    defaultClaimId && claims.some((claim) => claim.id === defaultClaimId)
      ? defaultClaimId
      : claims[0]?.id ?? '';

  const [claimId, setClaimId] = useState(initialClaimId);
  const [evidenceSourceId, setEvidenceSourceId] = useState('');
  const [finding, setFinding] = useState<Finding | ''>('');
  const [note, setNote] = useState('');
  const [checkedOn, setCheckedOn] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!claimId) {
      setError('Choose the claim you checked.');
      return;
    }
    if (!finding) {
      setError('Choose what your check found: supports, contradicts, or adds context.');
      return;
    }
    setSaving(true);
    try {
      const payload: VerificationPayload = {
        claim_id: claimId,
        evidence_source_id: evidenceSourceId || null,
        finding,
        note,
        checked_on: checkedOn,
      };
      const saved = await api.createVerification(investigationId, payload);
      await onSaved(saved);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow="Add verification note"
      title="Record what your check found"
      description="Compare the claim with evidence. Describe what matched, what differed, and where you looked."
      size="lg"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-fields" disabled={saving}>
          <label className="field">
            <span className="field-label">
              Claim under review <RequiredTag />
            </span>
            <select
              value={claimId}
              onChange={(event) => setClaimId(event.target.value)}
              data-autofocus
            >
              <option value="" disabled>
                Choose a claim…
              </option>
              {claims.map((claim) => {
                const claimSource = sources.find((source) => source.id === claim.source_id);
                return (
                  <option key={claim.id} value={claim.id}>
                    “{truncate(claim.text, 62)}” — {claimSource ? truncate(claimSource.publisher || claimSource.title, 28) : 'Unknown source'}
                  </option>
                );
              })}
            </select>
          </label>

          <div className="field">
            <span className="field-label" id="finding-label">
              What did your check find? <RequiredTag />
            </span>
            <div className="finding-options" role="radiogroup" aria-labelledby="finding-label">
              {(['supports', 'contradicts', 'unclear'] as Finding[]).map((value) => {
                const meta = FINDING_META[value];
                const Icon = FINDING_ICONS[value];
                return (
                  <label
                    key={value}
                    className={`finding-option finding-${value}${finding === value ? ' is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="finding"
                      value={value}
                      checked={finding === value}
                      onChange={() => setFinding(value)}
                      className="sr-only"
                    />
                    <span className="finding-icon">
                      <Icon size={19} />
                    </span>
                    <span className="finding-copy">
                      <strong>{meta.optionLabel}</strong>
                      <small>{meta.summary}</small>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="field">
            <span className="field-label">
              Your verification note <RequiredTag />
            </span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="What did you compare? Which parts matched or differed? What remains unclear?"
              required
            />
          </label>

          <div className="form-grid-2">
            <label className="field">
              <span className="field-label">Evidence source</span>
              <select value={evidenceSourceId} onChange={(event) => setEvidenceSourceId(event.target.value)}>
                <option value="">No evidence source linked (note only)</option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {sourceOption(source)}
                  </option>
                ))}
              </select>
              <span className="field-hint">Optional. Link the source you compared against the claim.</span>
            </label>
            <label className="field">
              <span className="field-label">Checked on</span>
              <input type="date" value={checkedOn} onChange={(event) => setCheckedOn(event.target.value)} />
            </label>
          </div>

          <p className="form-hint form-hint-block">
            <Info size={14} />
            This record is your manual comparison. It does not certify the claim or give it a truth score.
          </p>
        </fieldset>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save verification note'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
