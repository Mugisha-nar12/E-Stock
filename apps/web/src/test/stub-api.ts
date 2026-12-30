import type { ApiErrorCode, ApiErrorDetail, CurrentSession, Role } from '@e-stock/contracts';
import { vi } from 'vitest';

type Answer = () => Response | Promise<Response>;

export function apiError(code: ApiErrorCode, status: number, details?: ApiErrorDetail[]): Response {
  return Response.json({ error: { code, message: code, details, requestId: 'test' } }, { status });
}

export function createSession(role: Role = 'OWNER'): CurrentSession {
  const company = { id: '01900000-0000-7000-8000-000000000001', name: 'Kigali Traders', role };
  return {
    user: {
      id: '01900000-0000-7000-8000-000000000002',
      fullName: 'Aline Uwase',
      email: 'aline@example.test',
    },
    activeCompany: { ...company, currency: 'RWF', timeZone: 'Africa/Kigali' },
    companies: [company],
  };
}

/** Answers requests by method and path, such as `GET /auth/session`. Change `answers` at any time. */
export function stubApi(answers: Record<string, Answer>) {
  const fetchMock = vi.fn((path: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${path.replace('/api', '')}`;
    const answer = answers[key];
    if (!answer) {
      throw new Error(`The test has no answer for ${key}.`);
    }
    return Promise.resolve(answer());
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
