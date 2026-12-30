import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../lib/api';
import { TRANSLATIONS } from '../i18n/translations';
import { EMPTY_PROFILE } from '../data/defaultProfile';
import type { ActivityLog, AppLanguage, AuthUser, DocumentRecord, UserProfile } from '../types/cvforge';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'error';
}

interface AppContextValue {
  user: AuthUser | null;
  storageMode: 'sheets' | 'memory';
  sessionPersistent: boolean;
  aiConfigured: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: string) => string;

  profile: UserProfile;
  documents: DocumentRecord[];
  activity: ActivityLog[];
  isLoadingData: boolean;
  isRestoringAuth: boolean;

  setSession: (token: string, user: AuthUser) => Promise<void>;
  updateUser: (user: AuthUser) => void;
  logout: () => void;
  refreshWorkspace: () => Promise<void>;
  saveProfile: (next: UserProfile) => Promise<void>;
  setDocuments: React.Dispatch<React.SetStateAction<DocumentRecord[]>>;

  toast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  printDocument: DocumentRecord | null;
  setPrintDocument: (doc: DocumentRecord | null) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [storageMode, setStorageMode] = useState<'sheets' | 'memory'>('memory');
  const [sessionPersistent, setSessionPersistent] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('cvforge_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      return localStorage.getItem('cvforge_lang') === 'id' ? 'id' : 'en';
    } catch {
      return 'en';
    }
  });

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isRestoringAuth, setIsRestoringAuth] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [printDocument, setPrintDocument] = useState<DocumentRecord | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('cvforge_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    api
      .status()
      .then((res) => {
        setStorageMode(res.storageMode);
        setSessionPersistent(Boolean(res.sessionPersistent));
        setAiConfigured(res.aiConfigured);
      })
      .catch(() => {
        // leave defaults
      });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('cvforge_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: string) => TRANSLATIONS[language][key] || TRANSLATIONS.en[key] || key,
    [language],
  );

  const toast = useCallback((message: string, variant: 'info' | 'success' | 'error' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [profileRes, docsRes, actRes] = await Promise.all([
        api.getProfile(),
        api.listDocuments(),
        api.listActivity(),
      ]);
      setProfile(profileRes.profile);
      setDocuments(docsRes.documents);
      setActivity(actRes.activity);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to sync workspace data.', 'error');
    } finally {
      setIsLoadingData(false);
    }
  }, [toast]);

  const setSession = useCallback(
    async (token: string, nextUser: AuthUser) => {
      setAuthToken(token);
      setUser(nextUser);
      setStorageMode(nextUser.storageMode);
      await refreshWorkspace();
    },
    [refreshWorkspace],
  );

  const updateUser = useCallback((nextUser: AuthUser) => {
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setProfile(EMPTY_PROFILE);
    setDocuments([]);
    setActivity([]);
    void api.logout().catch(() => {
      // ignore logout cleanup errors
    });
  }, []);

  const saveProfile = useCallback(
    async (next: UserProfile) => {
      const res = await api.saveProfile(next);
      setProfile(res.profile);
    },
    [],
  );

  // Restore saved 7-day HttpOnly cookie session (or in-memory Bearer token) on reload
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setStorageMode(res.user.storageMode);
        return refreshWorkspace();
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setIsRestoringAuth(false);
      });
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  return (
    <AppContext.Provider
      value={{
        user,
        storageMode,
        sessionPersistent,
        aiConfigured,
        theme,
        toggleTheme,
        language,
        setLanguage,
        t,
        profile,
        documents,
        activity,
        isLoadingData,
        isRestoringAuth,
        setSession,
        updateUser,
        logout,
        refreshWorkspace,
        saveProfile,
        setDocuments,
        toast,
        printDocument,
        setPrintDocument,
      }}
    >
      {children}
      {/* Toast Notification Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-lg transition-all ${
              item.variant === 'error'
                ? 'border-red-200 bg-white text-red-900 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-200'
                : item.variant === 'success'
                ? 'border-emerald-200 bg-white text-emerald-900 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-emerald-200'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="leading-snug">{item.message}</span>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== item.id))}
                className="text-xs font-medium opacity-60 hover:opacity-100 shrink-0"
                aria-label="Dismiss notification"
              >
                Close
              </button>
            </div>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
