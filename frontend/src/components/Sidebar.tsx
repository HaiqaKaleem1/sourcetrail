import { FileText, LockKeyhole, Plus } from 'lucide-react';
import type { InvestigationSummary } from '../types';
import { BrandMark } from './Brand';

interface SidebarProps {
  summaries: InvestigationSummary[];
  activeId: string | null;
  onSelect: (investigationId: string) => void;
  onNew: () => void;
}

export function Sidebar({ summaries, activeId, onSelect, onNew }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-block">
        <BrandMark size={38} />
        <div>
          <p className="brand-name">SourceTrail</p>
          <p className="brand-tagline">Citation-chain mapper</p>
        </div>
      </div>

      <div className="sidebar-section-head">
        <span>Dossiers</span>
        <span className="sidebar-count">{summaries.length}</span>
      </div>

      <nav className="dossier-list" aria-label="Dossiers">
        {summaries.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              className={`dossier-item${isActive ? ' is-active' : ''}`}
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="dossier-icon" aria-hidden="true">
                <FileText size={15} />
              </span>
              <span className="dossier-copy">
                <span className="dossier-title">{item.title}</span>
                <span className="dossier-meta">
                  {item.source_count} {item.source_count === 1 ? 'source' : 'sources'} · {item.claim_count}{' '}
                  {item.claim_count === 1 ? 'claim' : 'claims'}
                </span>
              </span>
            </button>
          );
        })}
        <button type="button" className="new-dossier-btn" onClick={onNew}>
          <Plus size={16} />
          New dossier
        </button>
      </nav>

      <div className="sidebar-spacer" />

      <div className="privacy-card">
        <div className="privacy-head">
          <LockKeyhole size={15} />
          <span>Private by default</span>
        </div>
        <p>Your notes stay in this local workspace. Links are stored as text and never fetched.</p>
      </div>
      <p className="sidebar-foot">No accounts · No tracking · No auto-verdicts</p>
    </aside>
  );
}
