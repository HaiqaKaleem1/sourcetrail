import type {
  Bundle,
  Citation,
  CitationPayload,
  Claim,
  ClaimPayload,
  Investigation,
  InvestigationPayload,
  InvestigationSummary,
  Source,
  SourcePayload,
  Verification,
  VerificationPayload,
} from './types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail
        .map((item) => {
          if (item && typeof item === 'object' && 'msg' in item) {
            const message = String((item as { msg: unknown }).msg);
            return message.replace(/^Value error,\s*/i, '');
          }
          return String(item);
        })
        .join(' ');
    }
  } catch {
    // The response was not JSON. Fall through to a generic message.
  }
  return `Request failed (${response.status}). Please try again.`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: HeadersInit = init.body ? { 'Content-Type': 'application/json' } : {};
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Cannot reach the local SourceTrail server. Is it running?', 0);
  }
  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

export const api = {
  listInvestigations: () => request<InvestigationSummary[]>('/investigations'),
  getBundle: (investigationId: string) =>
    request<Bundle>(`/investigations/${encodeURIComponent(investigationId)}`),
  createInvestigation: (payload: InvestigationPayload) =>
    request<Investigation>('/investigations', json('POST', payload)),
  updateInvestigation: (investigationId: string, payload: InvestigationPayload) =>
    request<Investigation>(`/investigations/${encodeURIComponent(investigationId)}`, json('PATCH', payload)),
  deleteInvestigation: (investigationId: string) =>
    request<void>(`/investigations/${encodeURIComponent(investigationId)}`, { method: 'DELETE' }),

  createSource: (investigationId: string, payload: SourcePayload) =>
    request<Source>(`/investigations/${encodeURIComponent(investigationId)}/sources`, json('POST', payload)),
  updateSource: (sourceId: string, payload: SourcePayload) =>
    request<Source>(`/sources/${encodeURIComponent(sourceId)}`, json('PATCH', payload)),
  deleteSource: (sourceId: string) =>
    request<void>(`/sources/${encodeURIComponent(sourceId)}`, { method: 'DELETE' }),

  createCitation: (investigationId: string, payload: CitationPayload) =>
    request<Citation>(`/investigations/${encodeURIComponent(investigationId)}/citations`, json('POST', payload)),
  deleteCitation: (citationId: string) =>
    request<void>(`/citations/${encodeURIComponent(citationId)}`, { method: 'DELETE' }),

  createClaim: (investigationId: string, payload: ClaimPayload) =>
    request<Claim>(`/investigations/${encodeURIComponent(investigationId)}/claims`, json('POST', payload)),
  updateClaim: (claimId: string, payload: ClaimPayload) =>
    request<Claim>(`/claims/${encodeURIComponent(claimId)}`, json('PATCH', payload)),
  deleteClaim: (claimId: string) =>
    request<void>(`/claims/${encodeURIComponent(claimId)}`, { method: 'DELETE' }),

  createVerification: (investigationId: string, payload: VerificationPayload) =>
    request<Verification>(
      `/investigations/${encodeURIComponent(investigationId)}/verifications`,
      json('POST', payload),
    ),
  deleteVerification: (verificationId: string) =>
    request<void>(`/verifications/${encodeURIComponent(verificationId)}`, { method: 'DELETE' }),

  exportGraph: async (investigationId: string, fallbackName: string): Promise<void> => {
    let response: Response;
    try {
      response = await fetch(`/api/investigations/${encodeURIComponent(investigationId)}/export`);
    } catch {
      throw new ApiError('Cannot reach the local SourceTrail server. Is it running?', 0);
    }
    if (!response.ok) {
      throw new ApiError(await errorMessage(response), response.status);
    }
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] ?? fallbackName;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
