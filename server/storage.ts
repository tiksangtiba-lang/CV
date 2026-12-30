import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ActivityLog, DocumentRecord, UserProfile } from '../src/types/cvforge.ts';
import { createSampleDocuments, DEMO_SAMPLE_PROFILE, EMPTY_PROFILE } from '../src/data/defaultProfile.ts';
import { hashPassword, sanitizeCsvCell } from './security.ts';

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface StorageTestResult {
  ok: boolean;
  mode: 'sheets' | 'memory';
  message: string;
  sheetTabs?: string[];
}

export interface StorageAdapter {
  mode: 'sheets' | 'memory';
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(user: StoredUser): Promise<StoredUser>;
  updateUserPassword(id: string, passwordHash: string): Promise<void>;
  updateUserName(id: string, fullName: string): Promise<StoredUser | null>;

  getProfile(userId: string): Promise<UserProfile>;
  saveProfile(userId: string, profile: UserProfile): Promise<UserProfile>;

  listDocuments(userId: string): Promise<DocumentRecord[]>;
  getDocument(userId: string, docId: string): Promise<DocumentRecord | null>;
  saveDocument(doc: DocumentRecord): Promise<DocumentRecord>;
  deleteDocument(userId: string, docId: string): Promise<boolean>;

  listActivity(userId: string): Promise<ActivityLog[]>;
  logActivity(entry: ActivityLog): Promise<void>;
  testConnection(): Promise<StorageTestResult>;
}

interface PersistedLocalStore {
  users: StoredUser[];
  profiles: Record<string, UserProfile>;
  documents: DocumentRecord[];
  activity: Record<string, ActivityLog[]>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'cvforge-store.json');

// ---------------------------------------------------------------------------
// Local File-Backed Storage Adapter (Survives Server Restarts)
// Automatically used when Google Sheets env vars are not yet configured.
// Falls back to RAM gracefully if running on a read-only filesystem.
// ---------------------------------------------------------------------------
class LocalStorageAdapter implements StorageAdapter {
  mode: 'memory' = 'memory';
  private users = new Map<string, StoredUser>();
  private profiles = new Map<string, UserProfile>();
  private documents = new Map<string, DocumentRecord>();
  private activity = new Map<string, ActivityLog[]>();
  private canPersistToDisk = true;

  constructor() {
    this.loadFromDisk();
    this.ensureDemoWorkspace();
  }

  private loadFromDisk() {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw) as Partial<PersistedLocalStore>;
      if (Array.isArray(parsed.users)) {
        for (const u of parsed.users) {
          if (u && u.id && u.email && u.passwordHash) {
            this.users.set(u.id, u);
          }
        }
      }
      if (parsed.profiles && typeof parsed.profiles === 'object') {
        for (const [uid, prof] of Object.entries(parsed.profiles)) {
          this.profiles.set(uid, prof);
        }
      }
      if (Array.isArray(parsed.documents)) {
        for (const d of parsed.documents) {
          if (d && d.id && d.userId) {
            this.documents.set(d.id, d);
          }
        }
      }
      if (parsed.activity && typeof parsed.activity === 'object') {
        for (const [uid, logs] of Object.entries(parsed.activity)) {
          if (Array.isArray(logs)) this.activity.set(uid, logs);
        }
      }
    } catch {
      // If disk store is unreadable, start cleanly and keep operating
    }
  }

  private persistToDisk() {
    if (!this.canPersistToDisk) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const payload: PersistedLocalStore = {
        users: Array.from(this.users.values()),
        profiles: Object.fromEntries(this.profiles.entries()),
        documents: Array.from(this.documents.values()),
        activity: Object.fromEntries(this.activity.entries()),
      };
      const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpFile, STORE_FILE);
    } catch {
      // Read-only serverless environment (e.g. Vercel without Sheets) — continue in memory
      this.canPersistToDisk = false;
    }
  }

  private ensureDemoWorkspace() {
    const demoId = 'demo-user-cvforge';
    if (this.users.has(demoId)) return;
    const demoUser: StoredUser = {
      id: demoId,
      fullName: 'Nadia Pratama',
      email: 'demo@cvforge.local',
      // Demo account is accessed via the explicit /api/auth/demo button (no secret hardcoded)
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      createdAt: new Date().toISOString(),
      isDemo: true,
    };
    this.users.set(demoId, demoUser);
    this.profiles.set(demoId, structuredClone(DEMO_SAMPLE_PROFILE));
    const sampleDocs = createSampleDocuments(demoId);
    for (const d of sampleDocs) {
      this.documents.set(d.id, d);
    }
    this.activity.set(demoId, [
      {
        id: 'act-seed-1',
        userId: demoId,
        activityType: 'created_document',
        documentId: sampleDocs[0].id,
        documentName: sampleDocs[0].name,
        timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
      {
        id: 'act-seed-2',
        userId: demoId,
        activityType: 'updated_document',
        documentId: sampleDocs[2].id,
        documentName: sampleDocs[2].name,
        timestamp: new Date().toISOString(),
      },
    ]);
    this.persistToDisk();
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === normalized) return u;
    }
    return null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(user: StoredUser): Promise<StoredUser> {
    this.users.set(user.id, user);
    this.profiles.set(user.id, structuredClone(EMPTY_PROFILE));
    this.activity.set(user.id, []);
    this.persistToDisk();
    return user;
  }

  async updateUserPassword(id: string, passwordHash: string): Promise<void> {
    const user = this.users.get(id);
    if (user) {
      this.users.set(id, { ...user, passwordHash });
      this.persistToDisk();
    }
  }

  async updateUserName(id: string, fullName: string): Promise<StoredUser | null> {
    const user = this.users.get(id);
    if (!user) return null;
    const updated = { ...user, fullName };
    this.users.set(id, updated);
    this.persistToDisk();
    return updated;
  }

  async getProfile(userId: string): Promise<UserProfile> {
    return structuredClone(this.profiles.get(userId) ?? EMPTY_PROFILE);
  }

  async saveProfile(userId: string, profile: UserProfile): Promise<UserProfile> {
    this.profiles.set(userId, structuredClone(profile));
    this.persistToDisk();
    return structuredClone(profile);
  }

  async listDocuments(userId: string): Promise<DocumentRecord[]> {
    return Array.from(this.documents.values())
      .filter((d) => d.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((d) => structuredClone(d));
  }

  async getDocument(userId: string, docId: string): Promise<DocumentRecord | null> {
    const doc = this.documents.get(docId);
    if (!doc || doc.userId !== userId) return null;
    return structuredClone(doc);
  }

  async saveDocument(doc: DocumentRecord): Promise<DocumentRecord> {
    this.documents.set(doc.id, structuredClone(doc));
    this.persistToDisk();
    return structuredClone(doc);
  }

  async deleteDocument(userId: string, docId: string): Promise<boolean> {
    const doc = this.documents.get(docId);
    if (!doc || doc.userId !== userId) return false;
    this.documents.delete(docId);
    this.persistToDisk();
    return true;
  }

  async listActivity(userId: string): Promise<ActivityLog[]> {
    return structuredClone((this.activity.get(userId) ?? []).slice(0, 20));
  }

  async logActivity(entry: ActivityLog): Promise<void> {
    const existing = this.activity.get(entry.userId) ?? [];
    this.activity.set(entry.userId, [entry, ...existing].slice(0, 50));
    this.persistToDisk();
  }

  async testConnection(): Promise<StorageTestResult> {
    return {
      ok: true,
      mode: 'memory',
      message:
        'Saat ini menggunakan penyimpanan lokal sementara. Atur GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, dan GOOGLE_SHEET_ID di Settings → Secrets agar data permanen di Google Sheets.',
    };
  }
}

// ---------------------------------------------------------------------------
// Zero-Dependency Google Sheets API v4 Adapter (Service Account JWT RS256)
// ---------------------------------------------------------------------------
class GoogleSheetsAdapter implements StorageAdapter {
  mode: 'sheets' = 'sheets';
  private email: string;
  private privateKey: string;
  private sheetId: string;
  private accessToken: string | null = null;
  private tokenExp = 0;
  private initialized = false;
  private mediaCache = new Map<string, string>();
  private static readonly CHUNK_SIZE = 45_000;
  private static readonly MEDIA_PREFIX = 'media:';

  constructor(email: string, privateKey: string, sheetId: string) {
    this.email = email;
    this.privateKey = privateKey.replace(/\\n/g, '\n');
    this.sheetId = sheetId;
  }

  private async getToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExp - 60_000) {
      return this.accessToken;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: this.email,
        scope: 'https://www.googleapis.com/auth/spreadsheets',
        aud: 'https://oauth2.googleapis.com/token',
        exp: nowSec + 3600,
        iat: nowSec,
      }),
    ).toString('base64url');

    const unsigned = `${header}.${claim}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = signer.sign(this.privateKey, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google OAuth token exchange failed (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in: number };
    this.accessToken = data.access_token;
    this.tokenExp = Date.now() + data.expires_in * 1000;
    return data.access_token;
  }

  private async sheetsRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await this.getToken();
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(this.sheetId)}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Google Sheets API error (${res.status}): ${text.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  }

  private async ensureSheets(): Promise<void> {
    if (this.initialized) return;
    const meta = await this.sheetsRequest<{ sheets: Array<{ properties: { title: string } }> }>('?fields=sheets.properties.title');
    const existing = new Set((meta.sheets || []).map((s) => s.properties.title));
    const requiredTabs: Array<{ title: string; headers: string[] }> = [
      { title: 'Users', headers: ['user_id', 'full_name', 'email', 'password_hash', 'created_at'] },
      {
        title: 'Documents',
        headers: [
          'document_id',
          'user_id',
          'document_name',
          'document_type',
          'template_id',
          'document_content',
          'language',
          'created_at',
          'updated_at',
        ],
      },
      {
        title: 'User Profiles',
        headers: [
          'profile_id',
          'user_id',
          'personal_information',
          'education',
          'experience',
          'skills',
          'projects',
          'certifications',
        ],
      },
      {
        title: 'Activity Logs',
        headers: ['activity_id', 'user_id', 'activity_type', 'document_id', 'document_name', 'timestamp'],
      },
      {
        title: 'Media',
        headers: ['media_id', 'user_id', 'chunk_index', 'chunk_data', 'updated_at'],
      },
    ];

    const missing = requiredTabs.filter((t) => !existing.has(t.title));
    if (missing.length > 0) {
      await this.sheetsRequest(':batchUpdate', {
        method: 'POST',
        body: JSON.stringify({
          requests: missing.map((t) => ({ addSheet: { properties: { title: t.title } } })),
        }),
      });
    }

    for (const tab of requiredTabs) {
      const check = await this.sheetsRequest<{ values?: string[][] }>(
        `/values/${encodeURIComponent(`'${tab.title}'!A1:Z1`)}`,
      );
      if (!check.values || check.values.length === 0 || check.values[0].length === 0) {
        await this.sheetsRequest(`/values/${encodeURIComponent(`'${tab.title}'!A1`)}?valueInputOption=RAW`, {
          method: 'PUT',
          body: JSON.stringify({ values: [tab.headers] }),
        });
      }
    }
    this.initialized = true;
  }

  private async readRows(tab: string): Promise<string[][]> {
    await this.ensureSheets();
    const res = await this.sheetsRequest<{ values?: string[][] }>(`/values/${encodeURIComponent(`'${tab}'!A2:Z2000`)}`);
    return res.values ?? [];
  }

  private async storeMediaIfDataUrl(userId: string, mediaKey: string, value: string): Promise<string> {
    if (!value || !value.startsWith('data:image/')) {
      return value || '';
    }
    const hash = crypto.createHash('sha256').update(value).digest('hex').slice(0, 12);
    const mediaId = `${mediaKey}-${hash}`;
    const ref = `${GoogleSheetsAdapter.MEDIA_PREFIX}${mediaId}`;

    // Skip uploading if identical hash is already cached in this instance
    if (this.mediaCache.get(mediaId) === value) {
      return ref;
    }

    const existingRows = await this.readRows('Media');
    const alreadyExists = existingRows.some((r) => r[0] === mediaId && r[1] === userId);
    if (alreadyExists) {
      this.mediaCache.set(mediaId, value);
      return ref;
    }

    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += GoogleSheetsAdapter.CHUNK_SIZE) {
      chunks.push(value.slice(i, i + GoogleSheetsAdapter.CHUNK_SIZE));
    }
    const now = new Date().toISOString();
    const values = chunks.map((chunk, idx) => [mediaId, userId, String(idx), chunk, now]);

    await this.sheetsRequest(`/values/${encodeURIComponent("'Media'!A:E")}:append?valueInputOption=RAW`, {
      method: 'POST',
      body: JSON.stringify({ values }),
    });
    this.mediaCache.set(mediaId, value);
    return ref;
  }

  private async resolveMediaRef(userId: string, value: string | undefined, mediaRows?: string[][]): Promise<string> {
    if (!value || !value.startsWith(GoogleSheetsAdapter.MEDIA_PREFIX)) {
      return value || '';
    }
    const mediaId = value.slice(GoogleSheetsAdapter.MEDIA_PREFIX.length);
    const cached = this.mediaCache.get(mediaId);
    if (cached) return cached;

    const rows = mediaRows ?? (await this.readRows('Media'));
    const matching = rows
      .filter((r) => r[0] === mediaId && r[1] === userId)
      .sort((a, b) => Number(a[2] || 0) - Number(b[2] || 0));
    if (matching.length === 0) return '';
    const joined = matching.map((r) => r[3] || '').join('');
    this.mediaCache.set(mediaId, joined);
    return joined;
  }

  async testConnection(): Promise<StorageTestResult> {
    try {
      await this.ensureSheets();
      const meta = await this.sheetsRequest<{ sheets: Array<{ properties: { title: string } }> }>(
        '?fields=sheets.properties.title',
      );
      const sheetTabs = (meta.sheets || []).map((s) => s.properties.title);
      return {
        ok: true,
        mode: 'sheets',
        message: 'Terhubung ke Google Sheets. Akun, profil, pas foto, dan dokumen tersimpan permanen.',
        sheetTabs,
      };
    } catch (err) {
      return {
        ok: false,
        mode: 'sheets',
        message: err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheets.',
      };
    }
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const rows = await this.readRows('Users');
    const normalized = email.trim().toLowerCase();
    for (const row of rows) {
      if ((row[2] || '').toLowerCase() === normalized) {
        return { id: row[0], fullName: row[1], email: row[2], passwordHash: row[3], createdAt: row[4] };
      }
    }
    return null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    const rows = await this.readRows('Users');
    for (const row of rows) {
      if (row[0] === id) {
        return { id: row[0], fullName: row[1], email: row[2], passwordHash: row[3], createdAt: row[4] };
      }
    }
    return null;
  }

  async createUser(user: StoredUser): Promise<StoredUser> {
    await this.ensureSheets();
    await this.sheetsRequest(`/values/${encodeURIComponent("'Users'!A:E")}:append?valueInputOption=RAW`, {
      method: 'POST',
      body: JSON.stringify({
        values: [[user.id, sanitizeCsvCell(user.fullName), sanitizeCsvCell(user.email), user.passwordHash, user.createdAt]],
      }),
    });
    return user;
  }

  async updateUserPassword(id: string, passwordHash: string): Promise<void> {
    const rows = await this.readRows('Users');
    const idx = rows.findIndex((r) => r[0] === id);
    if (idx === -1) return;
    const rowNumber = idx + 2;
    await this.sheetsRequest(`/values/${encodeURIComponent(`'Users'!D${rowNumber}`)}?valueInputOption=RAW`, {
      method: 'PUT',
      body: JSON.stringify({ values: [[passwordHash]] }),
    });
  }

  async updateUserName(id: string, fullName: string): Promise<StoredUser | null> {
    const rows = await this.readRows('Users');
    const idx = rows.findIndex((r) => r[0] === id);
    if (idx === -1) return null;
    const rowNumber = idx + 2;
    await this.sheetsRequest(`/values/${encodeURIComponent(`'Users'!B${rowNumber}`)}?valueInputOption=RAW`, {
      method: 'PUT',
      body: JSON.stringify({ values: [[sanitizeCsvCell(fullName)]] }),
    });
    const r = rows[idx];
    return { id: r[0], fullName, email: r[2], passwordHash: r[3], createdAt: r[4] };
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const rows = await this.readRows('User Profiles');
    const match = rows.find((r) => r[1] === userId);
    if (!match) return structuredClone(EMPTY_PROFILE);
    try {
      const personalExtra = JSON.parse(match[2] || '{}');
      const skills = JSON.parse(match[5] || '{}');
      const certs = JSON.parse(match[7] || '[]');
      const mergedPersonal = { ...EMPTY_PROFILE.personal, ...personalExtra.personal };
      mergedPersonal.profilePhoto = await this.resolveMediaRef(userId, mergedPersonal.profilePhoto);
      return {
        personal: mergedPersonal,
        education: JSON.parse(match[3] || '[]'),
        experience: JSON.parse(match[4] || '[]'),
        skills: {
          technical: skills.technical ?? [],
          soft: skills.soft ?? [],
          languages: skills.languages ?? [],
          certifications: Array.isArray(certs) ? certs : skills.certifications ?? [],
        },
        projects: JSON.parse(match[6] || '[]'),
        additional: personalExtra.additional ?? EMPTY_PROFILE.additional,
      };
    } catch {
      return structuredClone(EMPTY_PROFILE);
    }
  }

  async saveProfile(userId: string, profile: UserProfile): Promise<UserProfile> {
    const rows = await this.readRows('User Profiles');
    const idx = rows.findIndex((r) => r[1] === userId);
    const storedPhotoRef = await this.storeMediaIfDataUrl(
      userId,
      `prof-${userId.slice(0, 12)}`,
      profile.personal.profilePhoto,
    );
    const values = [
      `profile-${userId}`,
      userId,
      JSON.stringify({
        personal: { ...profile.personal, profilePhoto: storedPhotoRef },
        additional: profile.additional,
      }),
      JSON.stringify(profile.education),
      JSON.stringify(profile.experience),
      JSON.stringify(profile.skills),
      JSON.stringify(profile.projects),
      JSON.stringify(profile.skills.certifications),
    ];

    if (idx === -1) {
      await this.sheetsRequest(`/values/${encodeURIComponent("'User Profiles'!A:H")}:append?valueInputOption=RAW`, {
        method: 'POST',
        body: JSON.stringify({ values: [values] }),
      });
    } else {
      const rowNumber = idx + 2;
      await this.sheetsRequest(`/values/${encodeURIComponent(`'User Profiles'!A${rowNumber}:H${rowNumber}`)}?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values: [values] }),
      });
    }
    return profile;
  }

  private parseDocRow(row: string[]): DocumentRecord | null {
    try {
      const payload = JSON.parse(row[5] || '{}');
      return {
        id: row[0],
        userId: row[1],
        name: row[2],
        type: row[3] as DocumentRecord['type'],
        templateId: row[4],
        language: (row[6] as DocumentRecord['language']) || 'en',
        createdAt: row[7],
        updatedAt: row[8],
        themeColor: payload.themeColor || '#1e2a5a',
        fontFamily: payload.fontFamily || 'jakarta',
        spacing: payload.spacing || 'balanced',
        sectionOrder: payload.sectionOrder || [],
        hiddenSections: payload.hiddenSections || [],
        content: payload.content,
        versions: payload.versions || [],
      };
    } catch {
      return null;
    }
  }

  async listDocuments(userId: string): Promise<DocumentRecord[]> {
    const rows = await this.readRows('Documents');
    const parsed = rows
      .filter((r) => r[1] === userId)
      .map((r) => this.parseDocRow(r))
      .filter((d): d is DocumentRecord => d !== null);

    const needsMedia = parsed.some((d) =>
      d.content?.profile?.personal?.profilePhoto?.startsWith(GoogleSheetsAdapter.MEDIA_PREFIX),
    );
    const mediaRows = needsMedia ? await this.readRows('Media') : undefined;

    for (const d of parsed) {
      if (d.content?.profile?.personal?.profilePhoto?.startsWith(GoogleSheetsAdapter.MEDIA_PREFIX)) {
        d.content.profile.personal.profilePhoto = await this.resolveMediaRef(
          userId,
          d.content.profile.personal.profilePhoto,
          mediaRows,
        );
      }
    }

    return parsed.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async getDocument(userId: string, docId: string): Promise<DocumentRecord | null> {
    const rows = await this.readRows('Documents');
    const match = rows.find((r) => r[0] === docId && r[1] === userId);
    if (!match) return null;
    const doc = this.parseDocRow(match);
    if (!doc) return null;
    if (doc.content?.profile?.personal?.profilePhoto?.startsWith(GoogleSheetsAdapter.MEDIA_PREFIX)) {
      doc.content.profile.personal.profilePhoto = await this.resolveMediaRef(
        userId,
        doc.content.profile.personal.profilePhoto,
      );
    }
    return doc;
  }

  async saveDocument(doc: DocumentRecord): Promise<DocumentRecord> {
    const rows = await this.readRows('Documents');
    const idx = rows.findIndex((r) => r[0] === doc.id);
    if (idx !== -1 && rows[idx][1] !== doc.userId) {
      throw new Error('Unauthorized document access.');
    }

    const storedContent = structuredClone(doc.content);
    if (storedContent?.profile?.personal?.profilePhoto) {
      storedContent.profile.personal.profilePhoto = await this.storeMediaIfDataUrl(
        doc.userId,
        `doc-${doc.id}`,
        storedContent.profile.personal.profilePhoto,
      );
    }

    const compactVersions = (doc.versions || []).slice(0, 3).map((v) => ({
      ...v,
      content: v.content?.profile?.personal?.profilePhoto
        ? {
            ...v.content,
            profile: {
              ...v.content.profile,
              personal: { ...v.content.profile.personal, profilePhoto: '' },
            },
          }
        : v.content,
    }));

    const packed = JSON.stringify({
      themeColor: doc.themeColor,
      fontFamily: doc.fontFamily,
      spacing: doc.spacing,
      sectionOrder: doc.sectionOrder,
      hiddenSections: doc.hiddenSections,
      content: storedContent,
      versions: compactVersions,
    });
    const values = [
      doc.id,
      doc.userId,
      sanitizeCsvCell(doc.name),
      doc.type,
      doc.templateId,
      packed,
      doc.language,
      doc.createdAt,
      doc.updatedAt,
    ];

    if (idx === -1) {
      await this.sheetsRequest(`/values/${encodeURIComponent("'Documents'!A:I")}:append?valueInputOption=RAW`, {
        method: 'POST',
        body: JSON.stringify({ values: [values] }),
      });
    } else {
      const rowNumber = idx + 2;
      await this.sheetsRequest(`/values/${encodeURIComponent(`'Documents'!A${rowNumber}:I${rowNumber}`)}?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values: [values] }),
      });
    }
    return doc;
  }

  async deleteDocument(userId: string, docId: string): Promise<boolean> {
    const rows = await this.readRows('Documents');
    const idx = rows.findIndex((r) => r[0] === docId && r[1] === userId);
    if (idx === -1) return false;
    const meta = await this.sheetsRequest<{ sheets: Array<{ properties: { sheetId: number; title: string } }> }>(
      '?fields=sheets.properties',
    );
    const docsSheet = meta.sheets.find((s) => s.properties.title === 'Documents');
    if (!docsSheet) return false;
    await this.sheetsRequest(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: docsSheet.properties.sheetId,
                dimension: 'ROWS',
                startIndex: idx + 1,
                endIndex: idx + 2,
              },
            },
          },
        ],
      }),
    });
    return true;
  }

  async listActivity(userId: string): Promise<ActivityLog[]> {
    const rows = await this.readRows('Activity Logs');
    return rows
      .filter((r) => r[1] === userId)
      .map((r) => ({
        id: r[0],
        userId: r[1],
        activityType: r[2],
        documentId: r[3],
        documentName: r[4],
        timestamp: r[5],
      }))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 20);
  }

  async logActivity(entry: ActivityLog): Promise<void> {
    await this.ensureSheets();
    await this.sheetsRequest(`/values/${encodeURIComponent("'Activity Logs'!A:F")}:append?valueInputOption=RAW`, {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.userId,
            entry.activityType,
            entry.documentId,
            sanitizeCsvCell(entry.documentName || ''),
            entry.timestamp,
          ],
        ],
      }),
    });
  }
}

let cachedAdapter: StorageAdapter | null = null;

export function getStorage(): StorageAdapter {
  if (cachedAdapter) return cachedAdapter;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.trim();
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim();

  if (email && privateKey && sheetId) {
    cachedAdapter = new GoogleSheetsAdapter(email, privateKey, sheetId);
  } else {
    cachedAdapter = new LocalStorageAdapter();
  }
  return cachedAdapter;
}
