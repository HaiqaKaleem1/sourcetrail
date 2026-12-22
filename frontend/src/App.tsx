import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  CircleCheck,
  Download,
  Link2,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  Network,
  Newspaper,
  Plus,
  X,
} from 'lucide-react';
import { api } from './api';
import type {
  Bundle,
  Citation,
  Claim,
  Investigation,
  InvestigationSummary,
  Source,
  TabId,
  Verification,
} from './types';
import { truncate } from './lib/format';
import { BrandMark } from './components/Brand';
import { ClaimsView } from './components/ClaimsView';
import { ConfirmDialog } from './components/Modal';
import { MapView } from './components/MapView';
import { Sidebar } from './components/Sidebar';
import { SourceDrawer } from './components/SourceDrawer';
import { SourcesView } from './components/SourcesView';
import {
  CitationFormModal,
  ClaimFormModal,
  DossierFormModal,
  SourceFormModal,
  VerificationFormModal,
} from './components/forms';

const STORAGE_KEY = 'sourcetrail.active-dossier';
const TAB_ORDER: TabId[] = ['map', 'sources', 'claims'];

type ModalState =
  | { type: 'new-dossier' }
  | { type: 'source'; source?: Source }
  | { type: 'citation'; fromId?: string }
  | { type: 'claim'; claim?: Claim; sourceId?: string }
  | { type: 'verification'; claimId?: string }
  | null;

interface ConfirmState {
  eyebrow: string;
  title: string;
  message: string;
  confirmLabel: string;
  run: () => Promise<void>;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export default function App() {
  const [summaries, setSummaries] = useState<InvestigationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('map');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [highlightClaimId, setHighlightClaimId] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalState>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [exporting, setExporting] = useState(false);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  /* Initial list load */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api.listInvestigations();
        if (cancelled) return;
        setSummaries(list);
        let stored: string | null = null;
        try {
          stored = window.localStorage.getItem(STORAGE_KEY);
        } catch {
          stored = null;
        }
        const nextId = list.find((item) => item.id === stored)?.id ?? list[0]?.id ?? null;
        setActiveId(nextId);
        if (!nextId) {
          setInitializing(false);
        }
      } catch (caught) {
        if (cancelled) return;
        setLoadError(messageOf(caught));
        setInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* Bundle load when the active dossier changes */
  useEffect(() => {
    if (!activeId) {
      setBundle(null);
      setBundleLoading(false);
      return;
    }
    let cancelled = false;
    setBundleLoading(true);
    setLoadError(null);
    api
      .getBundle(activeId)
      .then((data) => {
        if (cancelled) return;
        setBundle(data);
        setBundleLoading(false);
        setInitializing(false);
      })
      .catch((caught) => {
        if (cancelled) return;
        setLoadError(messageOf(caught));
        setBundleLoading(false);
        setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshAll = useCallback(async (investigationId: string) => {
    const [list, fresh] = await Promise.all([
      api.listInvestigations(),
      api.getBundle(investigationId),
    ]);
    setSummaries(list);
    setBundle(fresh);
    setSelectedSourceId((current) =>
      current && fresh.sources.some((source) => source.id === current) ? current : null,
    );
  }, []);

  const activeBundle = bundle && activeId && bundle.investigation.id === activeId ? bundle : null;
  const selectedSource =
    activeBundle?.sources.find((source) => source.id === selectedSourceId) ?? null;
  const selectedCandidate = selectedSource
    ? activeBundle?.derived.original_source_candidates.find(
        (candidate) => candidate.source_id === selectedSource.id,
      )
    : undefined;

  const closeModal = () => setModal(null);

  const selectDossier = (investigationId: string) => {
    if (investigationId === activeId) return;
    setModal(null);
    setConfirm(null);
    setSelectedSourceId(null);
    setHighlightClaimId(null);
    setTab('map');
    setBundle(null);
    setLoadError(null);
    setBundleLoading(true);
    setActiveId(investigationId);
    try {
      window.localStorage.setItem(STORAGE_KEY, investigationId);
    } catch {
      // Local storage can be unavailable in locked-down browsers. The app still works.
    }
  };

  const selectTab = (next: TabId) => {
    setTab(next);
    if (next !== 'map') setSelectedSourceId(null);
    if (next !== 'claims') setHighlightClaimId(null);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: TabId) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const currentIndex = TAB_ORDER.indexOf(current);
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = TAB_ORDER[(currentIndex + step + TAB_ORDER.length) % TAB_ORDER.length];
    selectTab(next);
    window.requestAnimationFrame(() => document.getElementById(`tab-${next}`)?.focus());
  };

  const inspectSource = (sourceId: string) => {
    setTab('map');
    setHighlightClaimId(null);
    setSelectedSourceId(sourceId);
  };

  const openClaim = (claimId: string) => {
    setSelectedSourceId(null);
    setTab('claims');
    setHighlightClaimId(claimId);
  };

  /* ---------------------------------------------------------------- */
  /* Mutations                                                         */
  /* ---------------------------------------------------------------- */

  const handleDossierCreated = async (investigation: Investigation) => {
    const list = await api.listInvestigations();
    setSummaries(list);
    setModal(null);
    setSelectedSourceId(null);
    setHighlightClaimId(null);
    setTab('map');
    setBundle(null);
    setLoadError(null);
    setBundleLoading(true);
    setActiveId(investigation.id);
    try {
      window.localStorage.setItem(STORAGE_KEY, investigation.id);
    } catch {
      // Ignore storage failures.
    }
    showToast('Dossier created. Add its first source.');
  };

  const handleSourceSaved = async (source: Source, mode: 'create' | 'edit') => {
    await refreshAll(source.investigation_id);
    setModal(null);
    showToast(mode === 'edit' ? 'Source updated.' : 'Source added.');
  };

  const handleCitationSaved = async () => {
    if (!activeBundle) return;
    await refreshAll(activeBundle.investigation.id);
    setModal(null);
    showToast('Citation link added.');
  };

  const handleClaimSaved = async (claim: Claim, mode: 'create' | 'edit') => {
    if (!activeBundle) return;
    await refreshAll(activeBundle.investigation.id);
    setModal(null);
    setHighlightClaimId(claim.id);
    showToast(mode === 'edit' ? 'Claim updated.' : 'Claim added. It starts as “Not checked”.');
  };

  const handleVerificationSaved = async (verification: Verification) => {
    if (!activeBundle) return;
    await refreshAll(activeBundle.investigation.id);
    setModal(null);
    setHighlightClaimId(verification.claim_id);
    showToast('Verification note saved.');
  };

  const askDeleteSource = (source: Source) => {
    const linkedClaims = activeBundle?.claims.filter((claim) => claim.source_id === source.id) ?? [];
    const claimIds = new Set(linkedClaims.map((claim) => claim.id));
    const linkedNotes =
      activeBundle?.verifications.filter((verification) => claimIds.has(verification.claim_id)) ?? [];
    const parts: string[] = [];
    if (linkedClaims.length > 0) {
      parts.push(`It also removes ${plural(linkedClaims.length, 'claim')} from this source`);
      if (linkedNotes.length > 0) {
        parts.push(`and ${plural(linkedNotes.length, 'verification note')} attached to ${linkedClaims.length === 1 ? 'it' : 'them'}`);
      }
    }
    const claimSentence = parts.length > 0 ? `${parts.join(' ')}. ` : '';
    setConfirmError(null);
    setConfirm({
      eyebrow: 'Delete source',
      title: 'Delete this source?',
      message: `This removes “${truncate(source.title, 58)}” from the dossier, along with its citation links. ${claimSentence}Verification notes that only used it as evidence stay, but lose the evidence link. This cannot be undone.`,
      confirmLabel: 'Delete source',
      run: async () => {
        await api.deleteSource(source.id);
        await refreshAll(source.investigation_id);
        if (selectedSourceId === source.id) setSelectedSourceId(null);
        showToast('Source deleted.');
      },
    });
  };

  const askDeleteCitation = (citation: Citation) => {
    const from = activeBundle?.sources.find((source) => source.id === citation.from_source_id);
    const to = activeBundle?.sources.find((source) => source.id === citation.to_source_id);
    setConfirmError(null);
    setConfirm({
      eyebrow: 'Remove citation link',
      title: 'Remove this link?',
      message: `The arrow from “${truncate(from?.title ?? 'Citing source', 44)}” to “${truncate(to?.title ?? 'Cited source', 44)}” will be removed. Both sources stay in the dossier.`,
      confirmLabel: 'Remove link',
      run: async () => {
        await api.deleteCitation(citation.id);
        await refreshAll(citation.investigation_id);
        showToast('Citation link removed.');
      },
    });
  };

  const askDeleteClaim = (claim: Claim) => {
    const noteCount =
      activeBundle?.verifications.filter((verification) => verification.claim_id === claim.id).length ?? 0;
    const noteSentence =
      noteCount > 0 ? `, along with ${plural(noteCount, 'verification note')} attached to it` : '';
    setConfirmError(null);
    setConfirm({
      eyebrow: 'Delete claim',
      title: 'Delete this claim?',
      message: `“${truncate(claim.text, 94)}” will be removed${noteSentence}. This cannot be undone.`,
      confirmLabel: 'Delete claim',
      run: async () => {
        await api.deleteClaim(claim.id);
        await refreshAll(claim.investigation_id);
        setHighlightClaimId((current) => (current === claim.id ? null : current));
        showToast('Claim deleted.');
      },
    });
  };

  const askDeleteVerification = (verification: Verification) => {
    setConfirmError(null);
    setConfirm({
      eyebrow: 'Delete verification note',
      title: 'Delete this verification note?',
      message:
        'The note will be removed from the claim. The claim stays in the dossier, and its evidence label will update from your remaining notes.',
      confirmLabel: 'Delete note',
      run: async () => {
        await api.deleteVerification(verification.id);
        await refreshAll(verification.investigation_id);
        showToast('Verification note deleted.');
      },
    });
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await confirm.run();
      setConfirm(null);
    } catch (caught) {
      setConfirmError(messageOf(caught));
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleExport = async () => {
    if (!activeBundle) return;
    setExporting(true);
    try {
      await api.exportGraph(
        activeBundle.investigation.id,
        `sourcetrail-citation-graph-${activeBundle.investigation.id}.json`,
      );
      showToast('Citation graph exported as JSON.');
    } catch (caught) {
      showToast(messageOf(caught), 'error');
    } finally {
      setExporting(false);
    }
  };

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  if (initializing) {
    return (
      <div className="boot-screen">
        <BrandMark size={46} />
        <p className="eyebrow">SourceTrail</p>
        <h1>Opening your workspace</h1>
        <p className="boot-copy">
          <LoaderCircle size={16} className="spin" aria-hidden="true" />
          Loading your local dossiers…
        </p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        summaries={summaries}
        activeId={activeId}
        onSelect={selectDossier}
        onNew={() => setModal({ type: 'new-dossier' })}
      />

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-crumb">
            <span className="crumb-root">Dossiers</span>
            <ChevronRight size={13} aria-hidden="true" />
            <span className="crumb-current">
              {activeBundle ? activeBundle.investigation.title : 'Workspace'}
            </span>
          </div>
          <div className="topbar-actions">
            <span className="local-pill">
              <LockKeyhole size={13} aria-hidden="true" />
              Local workspace
            </span>
            <button
              type="button"
              className="btn btn-ink btn-sm"
              onClick={handleExport}
              disabled={!activeBundle || exporting}
              title="Download sources, citation links, claims and checks as a JSON citation graph"
            >
              {exporting ? (
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
              ) : (
                <Download size={16} aria-hidden="true" />
              )}
              {exporting ? 'Exporting…' : 'Export graph'}
            </button>
          </div>
        </header>

        <main className="workspace">
          {loadError && !activeBundle ? (
            <section className="state-panel">
              <span className="panel-empty-icon">
                <AlertTriangle size={24} aria-hidden="true" />
              </span>
              <p className="eyebrow">Connection problem</p>
              <h1>Cannot open the workspace</h1>
              <p>{loadError}</p>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                Try again
              </button>
            </section>
          ) : !activeId ? (
            <section className="state-panel">
              <span className="panel-empty-icon">
                <Network size={24} aria-hidden="true" />
              </span>
              <p className="eyebrow">No dossiers</p>
              <h1>Start your first trail</h1>
              <p>Create a dossier to collect sources, draw citation links and check a claim.</p>
              <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'new-dossier' })}>
                <Plus size={17} />
                New dossier
              </button>
            </section>
          ) : bundleLoading && !activeBundle ? (
            <div className="workspace-loading" role="status">
              <LoaderCircle size={22} className="spin" aria-hidden="true" />
              Loading dossier…
            </div>
          ) : activeBundle ? (
            <>
              <section className="hero" aria-labelledby="dossier-title">
                <div className="hero-copy">
                  <div className="hero-eyebrows">
                    <span className="eyebrow">Dossier</span>
                    {activeBundle.investigation.id === 'sample-21-days' ? (
                      <>
                        <span className="eyebrow-sep" aria-hidden="true">
                          /
                        </span>
                        <span className="hero-sample">Sample dossier · all sources are fictional</span>
                      </>
                    ) : null}
                  </div>
                  <h1 id="dossier-title">{activeBundle.investigation.title}</h1>
                  {activeBundle.investigation.question ? (
                    <p className="hero-question">{activeBundle.investigation.question}</p>
                  ) : (
                    <p className="hero-question hero-question-muted">
                      No research question yet. Add sources and follow the chain.
                    </p>
                  )}
                  {activeBundle.investigation.description ? (
                    <p className="hero-description">{activeBundle.investigation.description}</p>
                  ) : null}
                </div>

                <dl className="hero-stats">
                  <div>
                    <dt>Sources</dt>
                    <dd>{activeBundle.sources.length}</dd>
                  </div>
                  <div>
                    <dt>Citation links</dt>
                    <dd>{activeBundle.citations.length}</dd>
                  </div>
                  <div>
                    <dt>Claims</dt>
                    <dd>{activeBundle.claims.length}</dd>
                  </div>
                  <div>
                    <dt>Checks</dt>
                    <dd>{activeBundle.verifications.length}</dd>
                  </div>
                </dl>
              </section>

              <div className="tabs-row">
                <div className="tabs" role="tablist" aria-label="Dossier views">
                  <button
                    type="button"
                    role="tab"
                    id="tab-map"
                    aria-selected={tab === 'map'}
                    aria-controls="panel-map"
                    tabIndex={tab === 'map' ? 0 : -1}
                    className={`tab-button${tab === 'map' ? ' is-active' : ''}`}
                    onClick={() => selectTab('map')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'map')}
                  >
                    <Network size={16} aria-hidden="true" />
                    Citation map
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-sources"
                    aria-selected={tab === 'sources'}
                    aria-controls="panel-sources"
                    tabIndex={tab === 'sources' ? 0 : -1}
                    className={`tab-button${tab === 'sources' ? ' is-active' : ''}`}
                    onClick={() => selectTab('sources')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'sources')}
                  >
                    <Newspaper size={16} aria-hidden="true" />
                    Sources
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-claims"
                    aria-selected={tab === 'claims'}
                    aria-controls="panel-claims"
                    tabIndex={tab === 'claims' ? 0 : -1}
                    className={`tab-button${tab === 'claims' ? ' is-active' : ''}`}
                    onClick={() => selectTab('claims')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'claims')}
                  >
                    <ListChecks size={16} aria-hidden="true" />
                    Claims &amp; checks
                  </button>
                </div>

                <div className="tab-actions">
                  {tab === 'map' ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setModal({ type: 'citation' })}
                        disabled={activeBundle.sources.length < 2}
                        title={
                          activeBundle.sources.length < 2
                            ? 'Add at least two sources before linking them'
                            : 'Connect a citing source to the source it cites'
                        }
                      >
                        <Link2 size={15} aria-hidden="true" />
                        Add citation
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setModal({ type: 'source' })}
                      >
                        <Plus size={16} aria-hidden="true" />
                        Add source
                      </button>
                    </>
                  ) : null}
                  {tab === 'sources' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setModal({ type: 'source' })}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Add source
                    </button>
                  ) : null}
                  {tab === 'claims' ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setModal({ type: 'claim' })}
                        disabled={activeBundle.sources.length === 0}
                        title={
                          activeBundle.sources.length === 0
                            ? 'Add a source before recording a claim'
                            : 'Record a statement from a source'
                        }
                      >
                        <Plus size={15} aria-hidden="true" />
                        Add claim
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setModal({ type: 'verification' })}
                        disabled={activeBundle.claims.length === 0}
                        title={
                          activeBundle.claims.length === 0
                            ? 'Add a claim before adding a verification note'
                            : 'Record what your check found'
                        }
                      >
                        <CircleCheck size={15} aria-hidden="true" />
                        Add verification note
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              <div
                id={`panel-${tab}`}
                role="tabpanel"
                aria-labelledby={`tab-${tab}`}
                className="tab-panel"
              >
                {tab === 'map' ? (
                  <MapView
                    bundle={activeBundle}
                    selectedSourceId={selectedSourceId}
                    onSelectSource={setSelectedSourceId}
                    onAddSource={() => setModal({ type: 'source' })}
                    onOpenClaim={openClaim}
                  />
                ) : null}

                {tab === 'sources' ? (
                  <SourcesView
                    bundle={activeBundle}
                    onAddSource={() => setModal({ type: 'source' })}
                    onEditSource={(source) => setModal({ type: 'source', source })}
                    onDeleteSource={askDeleteSource}
                    onInspectSource={inspectSource}
                  />
                ) : null}

                {tab === 'claims' ? (
                  <ClaimsView
                    bundle={activeBundle}
                    highlightClaimId={highlightClaimId}
                    onAddClaim={() => setModal({ type: 'claim', sourceId: selectedSourceId ?? undefined })}
                    onAddSource={() => setModal({ type: 'source' })}
                    onEditClaim={(claim) => setModal({ type: 'claim', claim })}
                    onDeleteClaim={askDeleteClaim}
                    onAddVerification={(claimId) => setModal({ type: 'verification', claimId })}
                    onDeleteVerification={askDeleteVerification}
                    onInspectSource={inspectSource}
                  />
                ) : null}
              </div>
            </>
          ) : null}
        </main>

        <footer className="app-footer">
          <span>SourceTrail</span>
          <span>A manual research notebook. No accounts, no tracking, no automatic verdicts.</span>
        </footer>
      </div>

      {selectedSource && activeBundle ? (
        <SourceDrawer
          source={selectedSource}
          sources={activeBundle.sources}
          citations={activeBundle.citations}
          claims={activeBundle.claims}
          verifications={activeBundle.verifications}
          candidate={selectedCandidate}
          onClose={() => setSelectedSourceId(null)}
          onSelectSource={setSelectedSourceId}
          onEdit={() => setModal({ type: 'source', source: selectedSource })}
          onDelete={() => askDeleteSource(selectedSource)}
          onAddCitation={() => setModal({ type: 'citation', fromId: selectedSource.id })}
          onRemoveCitation={askDeleteCitation}
          onViewClaim={openClaim}
        />
      ) : null}

      {modal?.type === 'new-dossier' ? (
        <DossierFormModal onClose={closeModal} onCreated={handleDossierCreated} />
      ) : null}

      {modal?.type === 'source' && activeBundle ? (
        <SourceFormModal
          key={modal.source?.id ?? 'new-source'}
          investigationId={activeBundle.investigation.id}
          source={modal.source}
          onClose={closeModal}
          onSaved={handleSourceSaved}
        />
      ) : null}

      {modal?.type === 'citation' && activeBundle ? (
        <CitationFormModal
          key={modal.fromId ?? 'any-source'}
          investigationId={activeBundle.investigation.id}
          sources={activeBundle.sources}
          defaultFromId={modal.fromId ?? selectedSourceId ?? undefined}
          onClose={closeModal}
          onSaved={handleCitationSaved}
        />
      ) : null}

      {modal?.type === 'claim' && activeBundle ? (
        <ClaimFormModal
          key={modal.claim?.id ?? 'new-claim'}
          investigationId={activeBundle.investigation.id}
          sources={activeBundle.sources}
          claim={modal.claim}
          defaultSourceId={modal.sourceId ?? selectedSourceId ?? undefined}
          onClose={closeModal}
          onSaved={handleClaimSaved}
        />
      ) : null}

      {modal?.type === 'verification' && activeBundle ? (
        <VerificationFormModal
          key={modal.claimId ?? 'any-claim'}
          investigationId={activeBundle.investigation.id}
          claims={activeBundle.claims}
          sources={activeBundle.sources}
          defaultClaimId={modal.claimId}
          onClose={closeModal}
          onSaved={handleVerificationSaved}
        />
      ) : null}

      {confirm ? (
        <ConfirmDialog
          eyebrow={confirm.eyebrow}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          busy={confirmBusy}
          error={confirmError}
          onCancel={() => {
            if (confirmBusy) return;
            setConfirm(null);
            setConfirmError(null);
          }}
          onConfirm={runConfirm}
        />
      ) : null}

      {toast ? (
        <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite" key={toast.id}>
          {toast.tone === 'error' ? (
            <AlertTriangle size={17} aria-hidden="true" />
          ) : (
            <Check size={17} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
