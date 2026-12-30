import type {
  ActivityLog,
  AppLanguage,
  AuthUser,
  CoverLetterTone,
  DocumentRecord,
  UserProfile,
} from '../types/cvforge';

// Hold optional Bearer token in JS memory only (primary persistence is the HttpOnly 7-day cookie)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : {};
  if (!res.ok) {
    if (data && typeof data.error === 'string' && data.error.trim()) {
      throw new Error(data.error);
    }
    throw new Error(
      res.status >= 500
        ? `Server error (${res.status}). Pastikan server API berjalan normal dan konfigurasi environment sudah benar.`
        : `Request failed (${res.status}).`,
    );
  }
  return data as T;
}

export const api = {
  status: () =>
    request<{
      storageMode: 'sheets' | 'memory';
      demoAuthEnabled: boolean;
      aiConfigured: boolean;
      sessionPersistent?: boolean;
      sheetsConfigured?: boolean;
    }>('/status'),

  testStorage: () =>
    request<{
      ok: boolean;
      mode: 'sheets' | 'memory';
      message: string;
      sheetTabs?: string[];
    }>('/storage/test', { method: 'POST' }),

  logout: () =>
    request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  register: (payload: { fullName: string; email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startDemo: () =>
    request<{ token: string; user: AuthUser }>('/auth/demo', {
      method: 'POST',
    }),

  recoverPassword: (email: string) =>
    request<{ message: string }>('/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  me: () => request<{ user: AuthUser }>('/auth/me'),

  updateAccount: (fullName: string) =>
    request<{ user: AuthUser }>('/auth/account', {
      method: 'PATCH',
      body: JSON.stringify({ fullName }),
    }),

  updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/auth/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProfile: () => request<{ profile: UserProfile }>('/profile'),

  saveProfile: (profile: UserProfile) =>
    request<{ profile: UserProfile }>('/profile', {
      method: 'PUT',
      body: JSON.stringify({ profile }),
    }),

  listDocuments: () => request<{ documents: DocumentRecord[] }>('/documents'),

  getDocument: (id: string) => request<{ document: DocumentRecord }>(`/documents/${encodeURIComponent(id)}`),

  createDocument: (doc: Partial<DocumentRecord>) =>
    request<{ document: DocumentRecord }>('/documents', {
      method: 'POST',
      body: JSON.stringify(doc),
    }),

  updateDocument: (id: string, doc: Partial<DocumentRecord>) =>
    request<{ document: DocumentRecord }>(`/documents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(doc),
    }),

  duplicateDocument: (id: string) =>
    request<{ document: DocumentRecord }>(`/documents/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    }),

  deleteDocument: (id: string) =>
    request<{ deleted: boolean }>(`/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listActivity: () => request<{ activity: ActivityLog[] }>('/activity'),

  improveText: (payload: {
    text: string;
    fieldType: 'summary' | 'experience' | 'achievements' | 'project' | 'education' | 'general';
    context?: string;
    targetRole?: string;
    language: AppLanguage;
  }) =>
    request<{ improvedText: string }>('/ai/improve', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateCv: (payload: {
    profile: UserProfile;
    targetRole: string;
    jobDescription?: string;
    language: AppLanguage;
  }) =>
    request<{
      summary: string;
      experienceUpdates: Array<{ id: string; responsibilities: string; achievements: string }>;
      organizedSkills: { technical: string[]; soft: string[]; languages: string[]; certifications: string[] };
      atsKeywords: string[];
      clarificationNotes: string[];
    }>('/ai/generate-cv', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateCoverLetter: (payload: {
    applicantName: string;
    targetCompany: string;
    jobPosition: string;
    hiringManager?: string;
    jobDescription: string;
    relevantExperience: string;
    keySkills: string;
    tone: CoverLetterTone;
    language: AppLanguage;
  }) =>
    request<{
      openingParagraph: string;
      experienceParagraph: string;
      alignmentParagraph: string;
      closingParagraph: string;
    }>('/ai/generate-cover-letter', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generatePortfolio: (payload: { profile: UserProfile; purpose?: string; language: AppLanguage }) =>
    request<{
      headline: string;
      subheadline: string;
      aboutMe: string;
      availability: string;
    }>('/ai/generate-portfolio', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
