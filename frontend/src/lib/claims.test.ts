import { describe, expect, it } from 'vitest';
import type { Verification } from '../types';
import { deriveClaimSignal } from './claims';

function note(id: string, claimId: string, finding: Verification['finding']): Verification {
  return {
    id,
    investigation_id: 'inv',
    claim_id: claimId,
    evidence_source_id: null,
    finding,
    note: 'A manual note.',
    checked_on: '2026-12-20',
    created_at: '2026-12-20T10:00:00+00:00',
  };
}

describe('deriveClaimSignal', () => {
  it('reports an unchecked claim when there are no notes', () => {
    const signal = deriveClaimSignal('claim-1', []);
    expect(signal.tone).toBe('neutral');
    expect(signal.label).toBe('Not checked');
    expect(signal.noteCount).toBe(0);
  });

  it('ignores notes attached to other claims', () => {
    const signal = deriveClaimSignal('claim-1', [note('v1', 'claim-2', 'contradicts')]);
    expect(signal.label).toBe('Not checked');
  });

  it('labels supporting notes without claiming truth', () => {
    const signal = deriveClaimSignal('claim-1', [note('v1', 'claim-1', 'supports')]);
    expect(signal.tone).toBe('support');
    expect(signal.label).toBe('Supporting evidence noted');
    expect(signal.description).toContain('only summarizes your notes');
    expect(signal.description).not.toMatch(/\btrue\b/i);
  });

  it('gives contradicting notes priority over supporting ones', () => {
    const signal = deriveClaimSignal('claim-1', [
      note('v1', 'claim-1', 'supports'),
      note('v2', 'claim-1', 'contradicts'),
      note('v3', 'claim-1', 'contradicts'),
    ]);
    expect(signal.tone).toBe('contradiction');
    expect(signal.label).toBe('Contradictory evidence');
    expect(signal.noteCount).toBe(3);
    expect(signal.description).toContain('2 contradicting');
    expect(signal.description).toContain('1 supporting');
  });

  it('reports context only when no note supports or contradicts', () => {
    const signal = deriveClaimSignal('claim-1', [
      note('v1', 'claim-1', 'unclear'),
      note('v2', 'claim-1', 'unclear'),
    ]);
    expect(signal.tone).toBe('context');
    expect(signal.label).toBe('Context only');
    expect(signal.description).toContain('2 context / unclear notes');
  });
});
