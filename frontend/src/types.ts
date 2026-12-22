export type SourceKind = 'article' | 'study' | 'press_release' | 'correction' | 'dataset' | 'other';
export type Finding = 'supports' | 'contradicts' | 'unclear';
export type TabId = 'map' | 'sources' | 'claims';

export interface Investigation {
  id: string;
  title: string;
  question: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface InvestigationSummary extends Investigation {
  source_count: number;
  citation_count: number;
  claim_count: number;
  verification_count: number;
}

export interface Source {
  id: string;
  investigation_id: string;
  title: string;
  url: string;
  publisher: string;
  author: string;
  published_on: string | null;
  accessed_on: string | null;
  kind: SourceKind;
  notes: string;
  created_at: string;
}

export interface Citation {
  id: string;
  investigation_id: string;
  from_source_id: string;
  to_source_id: string;
  note: string;
  created_at: string;
}

export interface Claim {
  id: string;
  investigation_id: string;
  source_id: string;
  text: string;
  quote: string;
  locator: string;
  created_at: string;
}

export interface Verification {
  id: string;
  investigation_id: string;
  claim_id: string;
  evidence_source_id: string | null;
  finding: Finding;
  note: string;
  checked_on: string | null;
  created_at: string;
}

export interface OriginalSourceCandidate {
  source_id: string;
  reasons: string[];
}

export interface Bundle {
  investigation: Investigation;
  sources: Source[];
  citations: Citation[];
  claims: Claim[];
  verifications: Verification[];
  derived: {
    original_source_candidates: OriginalSourceCandidate[];
  };
}

/* Request payloads */

export interface InvestigationPayload {
  title: string;
  question: string;
  description: string;
}

export interface SourcePayload {
  title: string;
  url: string;
  publisher: string;
  author: string;
  published_on: string;
  accessed_on: string;
  kind: SourceKind;
  notes: string;
}

export interface CitationPayload {
  from_source_id: string;
  to_source_id: string;
  note: string;
}

export interface ClaimPayload {
  source_id: string;
  text: string;
  quote: string;
  locator: string;
}

export interface VerificationPayload {
  claim_id: string;
  evidence_source_id: string | null;
  finding: Finding;
  note: string;
  checked_on: string;
}
