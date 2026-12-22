import type { Finding, SourceKind, Verification } from '../types';

export interface KindMeta {
  value: SourceKind;
  label: string;
  shortLabel: string;
  color: string;
  soft: string;
}

export const SOURCE_KINDS: KindMeta[] = [
  { value: 'article', label: 'Article', shortLabel: 'ARTICLE', color: '#B54B2B', soft: '#F5E3DC' },
  { value: 'study', label: 'Study', shortLabel: 'STUDY', color: '#22605B', soft: '#DFECE8' },
  { value: 'press_release', label: 'Press release', shortLabel: 'PRESS RELEASE', color: '#A8721F', soft: '#F4E8D2' },
  { value: 'correction', label: 'Correction', shortLabel: 'CORRECTION', color: '#B54B2B', soft: '#EDE3EB' },
  { value: 'dataset', label: 'Data / archive', shortLabel: 'DATA / ARCHIVE', color: '#46617B', soft: '#E1E9F0' },
  { value: 'other', label: 'Other', shortLabel: 'OTHER', color: '#6B6A63', soft: '#EAE7DF' },
];

export const KIND_BY_VALUE: Record<SourceKind, KindMeta> = Object.fromEntries(
  SOURCE_KINDS.map((kind) => [kind.value, kind]),
) as Record<SourceKind, KindMeta>;

export interface FindingMeta {
  value: Finding;
  optionLabel: string;
  badgeLabel: string;
  summary: string;
}

export const FINDING_META: Record<Finding, FindingMeta> = {
  supports: {
    value: 'supports',
    optionLabel: 'Supports the claim',
    badgeLabel: 'Evidence supports',
    summary: 'A note says the evidence matches this wording.',
  },
  contradicts: {
    value: 'contradicts',
    optionLabel: 'Contradicts the claim',
    badgeLabel: 'Evidence contradicts',
    summary: 'A note says the evidence conflicts with this wording.',
  },
  unclear: {
    value: 'unclear',
    optionLabel: 'Adds context / unclear',
    badgeLabel: 'Context / unclear',
    summary: 'A note adds context but does not settle the claim.',
  },
};

export type SignalTone = 'neutral' | 'support' | 'contradiction' | 'context';

export interface ClaimSignal {
  tone: SignalTone;
  label: string;
  description: string;
  noteCount: number;
}

/**
 * Summarize the manual verification notes attached to a claim.
 *
 * This is a reading aid, not a truth score. A contradicting note takes visual
 * priority so conflicting evidence is not hidden by supporting notes.
 */
export function deriveClaimSignal(claimId: string, verifications: Verification[]): ClaimSignal {
  const notes = verifications.filter((note) => note.claim_id === claimId);
  if (notes.length === 0) {
    return {
      tone: 'neutral',
      label: 'Not checked',
      description: 'No verification note has been added yet.',
      noteCount: 0,
    };
  }

  const supports = notes.filter((note) => note.finding === 'supports').length;
  const contradicts = notes.filter((note) => note.finding === 'contradicts').length;
  const unclear = notes.filter((note) => note.finding === 'unclear').length;
  const parts: string[] = [];
  if (contradicts) parts.push(`${contradicts} contradicting`);
  if (supports) parts.push(`${supports} supporting`);
  if (unclear) parts.push(`${unclear} context / unclear`);
  const plural = notes.length === 1 ? 'note' : 'notes';
  const summary = `${parts.join(' · ')} ${plural} recorded. This label only summarizes your notes.`;

  if (contradicts > 0) {
    return { tone: 'contradiction', label: 'Contradictory evidence', description: summary, noteCount: notes.length };
  }
  if (supports > 0) {
    return { tone: 'support', label: 'Supporting evidence noted', description: summary, noteCount: notes.length };
  }
  return { tone: 'context', label: 'Context only', description: summary, noteCount: notes.length };
}
