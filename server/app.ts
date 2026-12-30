import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { getStorage } from './storage.ts';
import {
  clearSessionCookie,
  createRateLimiter,
  hashPassword,
  isAllowedOrigin,
  isSafeUrl,
  isSessionSecretPersistent,
  parseCookieValue,
  safeErrorMessage,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  type TokenPayload,
} from './security.ts';
import {
  generateCoverLetter,
  generateCvOptimization,
  generatePortfolioCopy,
  improveTextField,
} from './gemini.ts';
import type { DocumentRecord } from '../src/types/cvforge.ts';

declare global {
  namespace Express {
    interface Request {
      auth?: TokenPayload;
    }
  }
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z.string().min(8).max(128),
});

const improveSchema = z.object({
  text: z.string().trim().min(5).max(5000),
  fieldType: z.enum(['summary', 'experience', 'achievements', 'project', 'education', 'general']),
  context: z.string().max(400).optional(),
  targetRole: z.string().max(180).optional(),
  language: z.enum(['en', 'id']).default('en'),
});

const coverLetterAiSchema = z.object({
  applicantName: z.string().trim().min(1).max(160),
  targetCompany: z.string().trim().min(1).max(160),
  jobPosition: z.string().trim().min(1).max(160),
  hiringManager: z.string().max(160).optional(),
  jobDescription: z.string().trim().min(10).max(6000),
  relevantExperience: z.string().trim().min(5).max(4000),
  keySkills: z.string().trim().min(2).max(1000),
  tone: z.enum(['professional', 'formal', 'confident', 'friendly', 'concise']).default('professional'),
  language: z.enum(['en', 'id']).default('en'),
});

const profileSafeSchema = z.object({
  personal: z.object({
    fullName: z.string().max(160),
    professionalTitle: z.string().max(160),
    email: z.string().max(180),
    phone: z.string().max(60),
    location: z.string().max(160),
    linkedinUrl: z.string().max(500).refine(isSafeUrl, 'Invalid LinkedIn URL'),
    websiteUrl: z.string().max(500).refine(isSafeUrl, 'Invalid Website URL'),
    profilePhoto: z.string().max(4_000_000).refine(isSafeUrl, 'Invalid image source'),
    photoShape: z.enum(['3x4', 'square', 'circle']).optional(),
    photoBg: z.string().max(20).optional(),
    showPhoto: z.boolean().optional(),
    summary: z.string().max(4000),
  }),
  education: z.array(z.any()).max(20),
  experience: z.array(z.any()).max(30),
  skills: z.object({
    technical: z.array(z.string().max(80)).max(60),
    soft: z.array(z.string().max(80)).max(40),
    languages: z.array(z.string().max(80)).max(30),
    certifications: z.array(z.string().max(160)).max(40),
  }),
  projects: z.array(z.any()).max(25),
  additional: z.object({
    awards: z.string().max(3000),
    volunteer: z.string().max(3000),
    publications: z.string().max(3000),
    interests: z.string().max(1500),
    references: z.string().max(2000),
  }),
});

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  const cookieToken = !bearerToken ? parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME) : null;
  const token = bearerToken || cookieToken || '';

  if (!token) {
    return res.status(401).json({ error: 'Sesi Anda belum aktif. Silakan masuk kembali.' });
  }

  // Verify Origin for state-changing requests authenticated via cookie
  if (!bearerToken && cookieToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!isAllowedOrigin(req)) {
      return res.status(403).json({ error: 'Permintaan lintas domain tidak diizinkan.' });
    }
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    if (cookieToken) clearSessionCookie(res);
    return res.status(401).json({
      error: 'Sesi login telah berakhir atau server baru dimulai ulang. Silakan masuk kembali.',
    });
  }
  req.auth = payload;
  return next();
}

export function createApiRouter() {
  const router = express.Router();
  const authLimiter = createRateLimiter(25, 60_000);
  const aiLimiter = createRateLimiter(20, 60_000);

  router.use(express.json({ limit: '5mb' }));

  // Public health & mode info (no secrets leaked)
  router.get('/status', (_req, res) => {
    const storage = getStorage();
    res.json({
      storageMode: storage.mode,
      sheetsConfigured: storage.mode === 'sheets',
      sessionPersistent: isSessionSecretPersistent(),
      demoAuthEnabled: true,
      aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim().replace(/^['"]|['"]$/g, '')),
    });
  });

  // Authenticated Google Sheets / storage connection check
  router.post('/storage/test', requireAuth, async (_req, res) => {
    try {
      const result = await getStorage().testConnection();
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        ok: false,
        mode: getStorage().mode,
        message: safeErrorMessage(error, 'Gagal menguji koneksi penyimpanan.'),
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Authentication
  // ---------------------------------------------------------------------------
  router.post('/auth/register', authLimiter, async (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      }
      const storage = getStorage();
      const existing = await storage.findUserByEmail(parsed.data.email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const userId = `usr-${crypto.randomUUID()}`;
      const created = await storage.createUser({
        id: userId,
        fullName: parsed.data.fullName,
        email: parsed.data.email.toLowerCase(),
        passwordHash: hashPassword(parsed.data.password),
        createdAt: new Date().toISOString(),
      });
      const token = signAuthToken({ userId: created.id, email: created.email });
      setSessionCookie(res, token);
      return res.status(201).json({
        token,
        user: {
          id: created.id,
          fullName: created.fullName,
          email: created.email,
          createdAt: created.createdAt,
          isDemo: false,
          storageMode: storage.mode,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Registration failed.') });
    }
  });

  router.post('/auth/login', authLimiter, async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide a valid email and password.' });
      }
      const storage = getStorage();
      const user = await storage.findUserByEmail(parsed.data.email);
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        return res.status(401).json({
          error:
            storage.mode === 'sheets'
              ? 'Email atau password tidak sesuai.'
              : 'Email atau password tidak sesuai. Pada mode sementara (Google Sheets belum dikonfigurasi), akun bisa terhapus saat server restart.',
        });
      }
      const token = signAuthToken({ userId: user.id, email: user.email, isDemo: user.isDemo });
      setSessionCookie(res, token);
      return res.json({
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          createdAt: user.createdAt,
          isDemo: Boolean(user.isDemo),
          storageMode: storage.mode,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Login failed.') });
    }
  });

  // Clearly labeled development/demo session entry (no hardcoded password in client or repo)
  router.post('/auth/demo', authLimiter, async (_req, res) => {
    try {
      const storage = getStorage();
      let demoUser = await storage.findUserByEmail('demo@cvforge.local');
      if (!demoUser) {
        demoUser = await storage.createUser({
          id: 'demo-user-cvforge',
          fullName: 'Nadia Pratama',
          email: 'demo@cvforge.local',
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          createdAt: new Date().toISOString(),
          isDemo: true,
        });
      }
      const token = signAuthToken({ userId: demoUser.id, email: demoUser.email, isDemo: true });
      setSessionCookie(res, token);
      return res.json({
        token,
        user: {
          id: demoUser.id,
          fullName: demoUser.fullName,
          email: demoUser.email,
          createdAt: demoUser.createdAt,
          isDemo: true,
          storageMode: storage.mode,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Unable to start demo session.') });
    }
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    return res.json({ ok: true });
  });

  router.post('/auth/recover', authLimiter, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    return res.json({
      message:
        'Password recovery email delivery requires an external SMTP/auth provider. In Demo Mode, sign in using the Demo Workspace or create a new account.',
    });
  });

  router.get('/auth/me', requireAuth, async (req, res) => {
    const storage = getStorage();
    const user = await storage.findUserById(req.auth!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    return res.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        createdAt: user.createdAt,
        isDemo: Boolean(user.isDemo),
        storageMode: storage.mode,
      },
    });
  });

  router.patch('/auth/account', requireAuth, async (req, res) => {
    try {
      const storage = getStorage();
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      if (!fullName || fullName.length < 2 || fullName.length > 120) {
        return res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      }
      const updated = await storage.updateUserName(req.auth!.userId, fullName);
      if (!updated) return res.status(404).json({ error: 'Account not found.' });
      return res.json({
        user: {
          id: updated.id,
          fullName: updated.fullName,
          email: updated.email,
          createdAt: updated.createdAt,
          isDemo: Boolean(updated.isDemo),
          storageMode: storage.mode,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not update account.') });
    }
  });

  router.post('/auth/password', requireAuth, async (req, res) => {
    try {
      const parsed = passwordUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password.' });
      }
      const storage = getStorage();
      const user = await storage.findUserById(req.auth!.userId);
      if (!user) return res.status(404).json({ error: 'Account not found.' });
      if (user.isDemo) {
        return res.status(400).json({ error: 'Password changes are disabled for the shared demo profile.' });
      }
      if (!parsed.data.currentPassword || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
      await storage.updateUserPassword(user.id, hashPassword(parsed.data.newPassword));
      return res.json({ message: 'Password updated successfully.' });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not update password.') });
    }
  });

  // ---------------------------------------------------------------------------
  // User Profile (Master Career Data)
  // ---------------------------------------------------------------------------
  router.get('/profile', requireAuth, async (req, res) => {
    try {
      const profile = await getStorage().getProfile(req.auth!.userId);
      return res.json({ profile });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not load profile.') });
    }
  });

  router.put('/profile', requireAuth, async (req, res) => {
    try {
      const parsed = profileSafeSchema.safeParse(req.body?.profile);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      }
      const storage = getStorage();
      const saved = await storage.saveProfile(req.auth!.userId, parsed.data as any);
      await storage.logActivity({
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        userId: req.auth!.userId,
        activityType: 'updated_profile',
        documentId: '',
        documentName: saved.personal.fullName || 'Career Profile',
        timestamp: new Date().toISOString(),
      });
      return res.json({ profile: saved });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not save profile.') });
    }
  });

  // ---------------------------------------------------------------------------
  // Documents CRUD (Strictly Owner-Scoped)
  // ---------------------------------------------------------------------------
  router.get('/documents', requireAuth, async (req, res) => {
    try {
      const documents = await getStorage().listDocuments(req.auth!.userId);
      return res.json({ documents });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not fetch documents.') });
    }
  });

  router.get('/documents/:id', requireAuth, async (req, res) => {
    try {
      const doc = await getStorage().getDocument(req.auth!.userId, req.params.id);
      if (!doc) return res.status(404).json({ error: 'Document not found.' });
      return res.json({ document: doc });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not load document.') });
    }
  });

  router.post('/documents', requireAuth, async (req, res) => {
    try {
      const body = req.body as Partial<DocumentRecord>;
      if (!body.name || !body.type || !['cv', 'portfolio', 'cover_letter'].includes(body.type)) {
        return res.status(400).json({ error: 'Valid document name and type are required.' });
      }
      const now = new Date().toISOString();
      const doc: DocumentRecord = {
        id: `doc-${crypto.randomUUID().slice(0, 12)}`,
        userId: req.auth!.userId,
        name: String(body.name).trim().slice(0, 180),
        type: body.type,
        templateId: String(body.templateId || 'cv-modern-professional').slice(0, 80),
        language: body.language === 'id' ? 'id' : 'en',
        themeColor: /^#[0-9a-fA-F]{6}$/.test(body.themeColor || '') ? body.themeColor! : '#1e2a5a',
        fontFamily: ['jakarta', 'dm', 'lora', 'mono'].includes(body.fontFamily || '')
          ? (body.fontFamily as DocumentRecord['fontFamily'])
          : 'jakarta',
        spacing: ['compact', 'balanced', 'relaxed'].includes(body.spacing || '')
          ? (body.spacing as DocumentRecord['spacing'])
          : 'balanced',
        sectionOrder: Array.isArray(body.sectionOrder) ? body.sectionOrder.map(String) : [],
        hiddenSections: Array.isArray(body.hiddenSections) ? body.hiddenSections.map(String) : [],
        content: body.content!,
        versions: [],
        createdAt: now,
        updatedAt: now,
      };
      const storage = getStorage();
      const saved = await storage.saveDocument(doc);
      await storage.logActivity({
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        userId: req.auth!.userId,
        activityType: 'created_document',
        documentId: saved.id,
        documentName: saved.name,
        timestamp: now,
      });
      return res.status(201).json({ document: saved });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not create document.') });
    }
  });

  router.put('/documents/:id', requireAuth, async (req, res) => {
    try {
      const storage = getStorage();
      const existing = await storage.getDocument(req.auth!.userId, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });
      const body = req.body as Partial<DocumentRecord>;
      const now = new Date().toISOString();

      const updated: DocumentRecord = {
        ...existing,
        name: body.name ? String(body.name).trim().slice(0, 180) : existing.name,
        templateId: body.templateId ? String(body.templateId).slice(0, 80) : existing.templateId,
        language: body.language === 'id' || body.language === 'en' ? body.language : existing.language,
        themeColor:
          body.themeColor && /^#[0-9a-fA-F]{6}$/.test(body.themeColor) ? body.themeColor : existing.themeColor,
        fontFamily:
          body.fontFamily && ['jakarta', 'dm', 'lora', 'mono'].includes(body.fontFamily)
            ? body.fontFamily
            : existing.fontFamily,
        spacing:
          body.spacing && ['compact', 'balanced', 'relaxed'].includes(body.spacing)
            ? body.spacing
            : existing.spacing,
        sectionOrder: Array.isArray(body.sectionOrder) ? body.sectionOrder.map(String) : existing.sectionOrder,
        hiddenSections: Array.isArray(body.hiddenSections)
          ? body.hiddenSections.map(String)
          : existing.hiddenSections,
        content: body.content ?? existing.content,
        versions: Array.isArray(body.versions) ? body.versions.slice(0, 10) : existing.versions,
        updatedAt: now,
      };

      const saved = await storage.saveDocument(updated);
      return res.json({ document: saved });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not save document.') });
    }
  });

  router.post('/documents/:id/duplicate', requireAuth, async (req, res) => {
    try {
      const storage = getStorage();
      const existing = await storage.getDocument(req.auth!.userId, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });
      const now = new Date().toISOString();
      const copy: DocumentRecord = {
        ...structuredClone(existing),
        id: `doc-${crypto.randomUUID().slice(0, 12)}`,
        name: `${existing.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      };
      const saved = await storage.saveDocument(copy);
      await storage.logActivity({
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        userId: req.auth!.userId,
        activityType: 'duplicated_document',
        documentId: saved.id,
        documentName: saved.name,
        timestamp: now,
      });
      return res.status(201).json({ document: saved });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not duplicate document.') });
    }
  });

  router.delete('/documents/:id', requireAuth, async (req, res) => {
    try {
      const storage = getStorage();
      const existing = await storage.getDocument(req.auth!.userId, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });
      await storage.deleteDocument(req.auth!.userId, req.params.id);
      await storage.logActivity({
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        userId: req.auth!.userId,
        activityType: 'deleted_document',
        documentId: existing.id,
        documentName: existing.name,
        timestamp: new Date().toISOString(),
      });
      return res.json({ deleted: true });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not delete document.') });
    }
  });

  router.get('/activity', requireAuth, async (req, res) => {
    try {
      const logs = await getStorage().listActivity(req.auth!.userId);
      return res.json({ activity: logs });
    } catch (error) {
      return res.status(500).json({ error: safeErrorMessage(error, 'Could not load activity.') });
    }
  });

  // ---------------------------------------------------------------------------
  // AI Generation Routes (Server-Side Gemini API)
  // ---------------------------------------------------------------------------
  router.post('/ai/improve', requireAuth, aiLimiter, async (req, res) => {
    try {
      const parsed = improveSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter text to improve.' });
      }
      const result = await improveTextField(parsed.data);
      return res.json(result);
    } catch (error) {
      return res.status(502).json({ error: safeErrorMessage(error, 'AI improvement request failed.') });
    }
  });

  router.post('/ai/generate-cv', requireAuth, aiLimiter, async (req, res) => {
    try {
      const profile = req.body?.profile;
      const targetRole = String(req.body?.targetRole || '').trim();
      const jobDescription = String(req.body?.jobDescription || '').trim();
      const language = req.body?.language === 'id' ? 'id' : 'en';
      if (!profile || !targetRole) {
        return res.status(400).json({ error: 'Please supply your profile data and target job role.' });
      }
      const result = await generateCvOptimization({ profile, targetRole, jobDescription, language });
      return res.json(result);
    } catch (error) {
      return res.status(502).json({ error: safeErrorMessage(error, 'AI CV generation failed.') });
    }
  });

  router.post('/ai/generate-cover-letter', requireAuth, aiLimiter, async (req, res) => {
    try {
      const parsed = coverLetterAiSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required fields.' });
      }
      const result = await generateCoverLetter(parsed.data);
      return res.json(result);
    } catch (error) {
      return res.status(502).json({ error: safeErrorMessage(error, 'AI cover letter generation failed.') });
    }
  });

  router.post('/ai/generate-portfolio', requireAuth, aiLimiter, async (req, res) => {
    try {
      const profile = req.body?.profile;
      const purpose = String(req.body?.purpose || '').trim();
      const language = req.body?.language === 'id' ? 'id' : 'en';
      if (!profile) {
        return res.status(400).json({ error: 'Profile data is required to generate portfolio copy.' });
      }
      const result = await generatePortfolioCopy({ profile, purpose, language });
      return res.json(result);
    } catch (error) {
      return res.status(502).json({ error: safeErrorMessage(error, 'AI portfolio generation failed.') });
    }
  });

  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    const fallback =
      status === 400
        ? 'Invalid request payload.'
        : status === 413
        ? 'Payload is too large. Please upload a smaller photo.'
        : 'Internal server error. Please try again.';
    return res.status(status).json({ error: safeErrorMessage(err, fallback) });
  });

  return router;
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use('/api', createApiRouter());
  return app;
}
