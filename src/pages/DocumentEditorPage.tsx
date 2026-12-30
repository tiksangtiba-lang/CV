import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  History,
  Save,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { DEFAULT_SECTION_ORDER, TEMPLATES, THEME_SWATCHES } from '../data/templates';
import { exportDocumentToPdf } from '../lib/pdf';
import { DocumentRenderer } from '../components/documents/DocumentRenderer';
import { Button, ImproveAiButton, Input, Modal, Textarea } from '../components/ui/Primitives';
import { PasFotoUploader } from '../components/ui/PasFotoUploader';
import type {
  AppLanguage,
  CoverLetterTone,
  DocumentRecord,
  FontChoice,
  SpacingChoice,
} from '../types/cvforge';

export function DocumentEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { documents, setDocuments, toast, language } = useApp();

  const [doc, setDocState] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [leftTab, setLeftTab] = useState<'content' | 'design' | 'ai'>('content');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error'>('idle');
  const [saveErrorMsg, setSaveErrorMsg] = useState('');
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Revision & queue refs prevent stale server responses from ever overwriting live typing
  const loadedDocIdRef = useRef<string | null>(null);
  const skipEffectDocRef = useRef<DocumentRecord | null>(null);
  const docRef = useRef<DocumentRecord | null>(null);
  const editRevisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const isSavingRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const queuedSnapshotRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  const setDoc = setDocState;

  // Hydrate strictly ONCE per document ID — never re-overwrite when global documents list updates
  useEffect(() => {
    if (!id) return;
    if (loadedDocIdRef.current === id) return;
    loadedDocIdRef.current = id;

    editRevisionRef.current = 0;
    savedRevisionRef.current = 0;
    queuedSaveRef.current = false;
    queuedSnapshotRef.current = false;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const cached = documentsRef.current.find((d) => d.id === id);
    if (cached) {
      const cloned = structuredClone(cached);
      docRef.current = cloned;
      skipEffectDocRef.current = cloned;
      setDocState(cloned);
      setLoading(false);
      setSaveState('saved');
      return;
    }

    let active = true;
    setLoading(true);
    api
      .getDocument(id)
      .then((res) => {
        if (!active) return;
        const cloned = structuredClone(res.document);
        docRef.current = cloned;
        skipEffectDocRef.current = cloned;
        setDocState(cloned);
        setSaveState('saved');
      })
      .catch((err) => {
        if (!active) return;
        toast(err instanceof Error ? err.message : 'Document not found.', 'error');
        navigate('/dashboard/documents');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, navigate, toast]);

  const flushSave = useCallback(
    async (opts: { addSnapshot?: boolean; notify?: boolean } = {}) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const current = docRef.current;
      if (!current) return;

      if (isSavingRef.current) {
        queuedSaveRef.current = true;
        if (opts.addSnapshot) queuedSnapshotRef.current = true;
        return;
      }

      const targetRevision = editRevisionRef.current;
      const shouldSnapshot = Boolean(opts.addSnapshot || queuedSnapshotRef.current);
      queuedSaveRef.current = false;
      queuedSnapshotRef.current = false;

      if (!shouldSnapshot && !opts.notify && targetRevision <= savedRevisionRef.current) {
        setSaveState('saved');
        return;
      }

      isSavingRef.current = true;
      setSaveState('saving');
      setSaveErrorMsg('');

      try {
        const snapshotVersions = shouldSnapshot
          ? [
              {
                id: `ver-${Date.now()}`,
                timestamp: new Date().toISOString(),
                label: `Snapshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                templateId: current.templateId,
                // Keep snapshot lightweight so Google Sheets rows never exceed cell limits
                content: {
                  ...structuredClone(current.content),
                  profile: {
                    ...structuredClone(current.content.profile),
                    personal: {
                      ...current.content.profile.personal,
                      profilePhoto: '',
                    },
                  },
                },
              },
              ...current.versions,
            ].slice(0, 6)
          : current.versions;

        const payload: DocumentRecord = {
          ...current,
          versions: snapshotVersions,
        };

        const res = await api.updateDocument(payload.id, payload);
        savedRevisionRef.current = Math.max(savedRevisionRef.current, targetRevision);

        // Update global list cleanly without ever replacing the editor's active draft
        setDocuments((prev) => prev.map((d) => (d.id === res.document.id ? res.document : d)));

        // If we added a snapshot, merge ONLY the versions array without touching live content
        if (shouldSnapshot) {
          setDocState((prev) => {
            if (!prev || prev.id !== res.document.id) return prev;
            const merged = { ...prev, versions: res.document.versions, updatedAt: res.document.updatedAt };
            docRef.current = merged;
            skipEffectDocRef.current = merged;
            return merged;
          });
        }

        if (opts.notify) {
          toast(
            shouldSnapshot
              ? language === 'id'
                ? 'Snapshot riwayat berhasil disimpan.'
                : 'Version snapshot saved.'
              : language === 'id'
              ? 'Perubahan CV berhasil disimpan.'
              : 'Changes saved.',
            'success',
          );
        }

        if (editRevisionRef.current === savedRevisionRef.current && !queuedSaveRef.current) {
          setSaveState('saved');
        } else {
          setSaveState('dirty');
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : language === 'id'
            ? 'Gagal menyimpan perubahan.'
            : 'Auto-save failed.';
        setSaveState('error');
        setSaveErrorMsg(msg);
        if (opts.notify) {
          toast(msg, 'error');
        }
      } finally {
        isSavingRef.current = false;
        if (queuedSaveRef.current || editRevisionRef.current > savedRevisionRef.current) {
          const nextSnap = queuedSnapshotRef.current;
          queuedSaveRef.current = false;
          queuedSnapshotRef.current = false;
          if (nextSnap || editRevisionRef.current > savedRevisionRef.current) {
            if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = window.setTimeout(() => {
              void flushSave({ addSnapshot: nextSnap });
            }, 350);
          }
        }
      }
    },
    [language, setDocuments, toast],
  );

  // Wrapper kept for snapshot button and history actions
  const persistDocument = useCallback(
    async (_target: DocumentRecord, addSnapshot = false) => {
      await flushSave({ addSnapshot, notify: true });
    },
    [flushSave],
  );

  // Track user edits purely outside React state updaters and schedule debounced autosave
  useEffect(() => {
    if (loading || !doc) return;
    if (skipEffectDocRef.current === doc) return;
    docRef.current = doc;
    editRevisionRef.current += 1;
    setSaveErrorMsg('');
    setSaveState((cur) => (cur === 'saving' ? 'saving' : 'dirty'));
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushSave();
    }, 850);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [doc, flushSave, loading]);

  // Flush unsaved edits when leaving the editor
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      const unsaved = docRef.current;
      if (unsaved && editRevisionRef.current > savedRevisionRef.current) {
        void api.updateDocument(unsaved.id, unsaved).catch(() => {
          // ignore unmount flush errors
        });
      }
    };
  }, []);

  // Warn user if reloading/closing tab while edits are unsaved
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSavingRef.current || editRevisionRef.current > savedRevisionRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  if (loading || !doc) {
    return (
      <div className="flex h-[calc(100vh-2rem)] items-center justify-center p-10 text-sm text-slate-500">
        {language === 'id' ? 'Memuat editor...' : 'Loading editor...'}
      </div>
    );
  }

  const compatibleTemplates = TEMPLATES.filter((t) => t.category === doc.type);
  const sectionOrder =
    doc.sectionOrder.length > 0 ? doc.sectionOrder : DEFAULT_SECTION_ORDER[doc.type];

  const moveSection = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= sectionOrder.length) return;
    const copy = [...sectionOrder];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    setDoc({ ...doc, sectionOrder: copy });
  };

  const toggleSection = (key: string) => {
    const hidden = new Set(doc.hiddenSections);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    setDoc({ ...doc, hiddenSections: Array.from(hidden) });
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = await exportDocumentToPdf(doc);
      toast(
        language === 'id' ? `PDF berhasil diunduh: ${fileName}` : `PDF downloaded: ${fileName}`,
        'success',
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : language === 'id'
          ? 'Gagal membuat file PDF.'
          : 'Could not generate PDF file.',
        'error',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopyCoverLetter = async () => {
    const cl = doc.content.coverLetter;
    if (!cl) return;
    const fullText = [
      cl.date,
      '',
      cl.hiringManager || 'Hiring Team',
      cl.targetCompany,
      cl.jobPosition ? `Re: ${cl.jobPosition}` : '',
      '',
      cl.openingParagraph,
      '',
      cl.experienceParagraph,
      '',
      cl.alignmentParagraph,
      '',
      cl.closingParagraph,
      '',
      cl.applicantName,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
    try {
      await navigator.clipboard.writeText(fullText);
      toast('Cover letter copied to clipboard.', 'success');
    } catch {
      toast('Could not access clipboard.', 'error');
    }
  };

  const handleImproveInline = async (
    key: string,
    text: string,
    fieldType: 'summary' | 'experience' | 'achievements' | 'project',
    onApply: (val: string) => void,
  ) => {
    if (!text.trim() || text.trim().length < 5) {
      toast('Add a little text first so AI can polish it.', 'info');
      return;
    }
    setAiBusy(key);
    try {
      const res = await api.improveText({
        text,
        fieldType,
        targetRole: doc.content.targetRole || doc.content.profile.personal.professionalTitle,
        language: doc.language,
      });
      onApply(res.improvedText);
      toast('Refined with AI.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI refinement failed.', 'error');
    } finally {
      setAiBusy(null);
    }
  };

  const handleRunCvAi = async () => {
    const targetRole = doc.content.targetRole || doc.content.profile.personal.professionalTitle;
    if (!targetRole?.trim()) {
      toast('Enter a target job role before optimizing.', 'error');
      return;
    }
    setAiBusy('cv-full');
    try {
      const res = await api.generateCv({
        profile: doc.content.profile,
        targetRole,
        jobDescription: doc.content.jobDescription,
        language: doc.language,
      });
      setDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          content: {
            ...prev.content,
            atsKeywords: res.atsKeywords,
            clarificationNotes: res.clarificationNotes,
            profile: {
              ...prev.content.profile,
              personal: {
                ...prev.content.profile.personal,
                summary: res.summary || prev.content.profile.personal.summary,
              },
              experience: prev.content.profile.experience.map((exp) => {
                const hit = res.experienceUpdates.find((u) => u.id === exp.id);
                return hit
                  ? {
                      ...exp,
                      responsibilities: hit.responsibilities || exp.responsibilities,
                      achievements: hit.achievements || exp.achievements,
                    }
                  : exp;
              }),
              skills: {
                technical: res.organizedSkills.technical.length
                  ? res.organizedSkills.technical
                  : prev.content.profile.skills.technical,
                soft: res.organizedSkills.soft.length ? res.organizedSkills.soft : prev.content.profile.skills.soft,
                languages: res.organizedSkills.languages.length
                  ? res.organizedSkills.languages
                  : prev.content.profile.skills.languages,
                certifications: res.organizedSkills.certifications.length
                  ? res.organizedSkills.certifications
                  : prev.content.profile.skills.certifications,
              },
            },
          },
        };
      });
      toast('CV optimized with ATS keywords.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI CV optimization failed.', 'error');
    } finally {
      setAiBusy(null);
    }
  };

  const handleRunPortfolioAi = async () => {
    setAiBusy('pf-full');
    try {
      const res = await api.generatePortfolio({
        profile: doc.content.profile,
        language: doc.language,
      });
      setDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          content: {
            ...prev.content,
            portfolio: {
              headline: res.headline,
              subheadline: res.subheadline,
              aboutMe: res.aboutMe,
              availability: res.availability,
              ctaLabel: prev.content.portfolio?.ctaLabel || 'Get in touch',
              accentTheme: prev.themeColor,
            },
          },
        };
      });
      toast('Portfolio copy regenerated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI portfolio generation failed.', 'error');
    } finally {
      setAiBusy(null);
    }
  };

  const handleRunCoverLetterAi = async () => {
    const cl = doc.content.coverLetter;
    if (!cl || !cl.targetCompany.trim() || !cl.jobPosition.trim()) {
      toast('Please fill target company and job position first.', 'error');
      return;
    }
    setAiBusy('cl-full');
    try {
      const res = await api.generateCoverLetter({
        applicantName: cl.applicantName || doc.content.profile.personal.fullName || 'Applicant',
        targetCompany: cl.targetCompany,
        jobPosition: cl.jobPosition,
        hiringManager: cl.hiringManager,
        jobDescription: cl.jobDescription || `Application for ${cl.jobPosition} at ${cl.targetCompany}`,
        relevantExperience: cl.relevantExperience || doc.content.profile.personal.summary || 'General experience',
        keySkills: cl.keySkills || doc.content.profile.skills.technical.join(', ') || 'Communication',
        tone: cl.tone,
        language: doc.language,
      });
      setDoc((prev) => {
        if (!prev || !prev.content.coverLetter) return prev;
        return {
          ...prev,
          content: {
            ...prev.content,
            coverLetter: { ...prev.content.coverLetter, ...res },
          },
        };
      });
      toast('Cover letter regenerated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI cover letter generation failed.', 'error');
    } finally {
      setAiBusy(null);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 dark:bg-[#0b1120]">
      {/* Editor Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2.5 shrink-0 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard/documents"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white shrink-0"
            aria-label="Back to documents"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <input
            value={doc.name}
            onChange={(e) => setDoc({ ...doc, name: e.target.value })}
            aria-label="Document title"
            className="min-w-0 w-40 sm:w-64 truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:outline-none dark:text-white dark:hover:border-slate-700 dark:focus:bg-slate-950"
          />
          {saveState === 'error' ? (
            <button
              type="button"
              onClick={() => void flushSave({ notify: true })}
              title={saveErrorMsg}
              className="hidden lg:inline text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0 dark:text-red-400"
            >
              {language === 'id' ? 'Gagal simpan — coba lagi' : 'Save failed — retry'}
            </button>
          ) : (
            <span className="hidden lg:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
              {saveState === 'saving'
                ? language === 'id'
                  ? 'Menyimpan...'
                  : 'Saving...'
                : saveState === 'dirty'
                ? language === 'id'
                  ? 'Belum disimpan'
                  : 'Unsaved changes'
                : saveState === 'saved'
                ? language === 'id'
                  ? 'Tersimpan'
                  : 'Saved'
                : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex md:hidden rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              onClick={() => setMobilePane('edit')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                mobilePane === 'edit' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-500'
              }`}
            >
              Edit
            </button>
            <button
              onClick={() => setMobilePane('preview')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                mobilePane === 'preview' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-500'
              }`}
            >
              Preview
            </button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            className="hidden sm:inline-flex"
            title={language === 'id' ? 'Riwayat versi' : 'Version history'}
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{language === 'id' ? 'Riwayat' : 'History'}</span>
          </Button>
          <Button
            variant={saveState === 'dirty' || saveState === 'error' ? 'secondary' : 'outline'}
            size="sm"
            loading={saveState === 'saving'}
            onClick={() => void flushSave({ notify: true })}
          >
            {saveState !== 'saving' &&
              (saveState === 'saved' ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />)}
            <span>{language === 'id' ? 'Simpan' : 'Save'}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void persistDocument(doc, true)}
            className="hidden md:inline-flex"
            title={language === 'id' ? 'Simpan cadangan versi ke riwayat' : 'Save a version snapshot'}
          >
            <span>Snapshot</span>
          </Button>
          <Button size="sm" loading={exportingPdf} onClick={handleDownloadPdf}>
            {!exportingPdf && <Download className="h-3.5 w-3.5" />}
            <span>{exportingPdf ? (language === 'id' ? 'Membuat PDF...' : 'Exporting...') : 'Download PDF'}</span>
          </Button>
        </div>
      </header>

      {/* Split Workspace */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Editing Panel */}
        <section
          className={`${
            mobilePane === 'edit' ? 'flex' : 'hidden'
          } md:flex w-full md:w-[420px] lg:w-[460px] shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900`}
        >
          {/* Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
            {(
              [
                ['content', 'Content'],
                ['design', 'Design'],
                ['ai', 'AI Tools'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setLeftTab(key)}
                className={`py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  leftTab === key
                    ? 'border-[#1e2a5a] text-[#1e2a5a] dark:border-indigo-400 dark:text-indigo-200'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto editor-scroll p-5 space-y-5">
            {leftTab === 'content' && doc.type === 'cv' && (
              <>
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Personal Details</h3>
                  <PasFotoUploader
                    compact
                    photo={doc.content.profile.personal.profilePhoto}
                    shape={doc.content.profile.personal.photoShape || '3x4'}
                    bg={doc.content.profile.personal.photoBg || ''}
                    showPhoto={doc.content.profile.personal.showPhoto !== false}
                    language={language}
                    onChange={(patch) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          profile: {
                            ...doc.content.profile,
                            personal: { ...doc.content.profile.personal, ...patch },
                          },
                        },
                      })
                    }
                    onSuccess={(msg) => toast(msg, 'success')}
                    onError={(msg) => toast(msg, 'error')}
                  />
                  <Input
                    label="Full name"
                    value={doc.content.profile.personal.fullName}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          profile: {
                            ...doc.content.profile,
                            personal: { ...doc.content.profile.personal, fullName: e.target.value },
                          },
                        },
                      })
                    }
                  />
                  <Input
                    label="Professional title"
                    value={doc.content.profile.personal.professionalTitle}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          profile: {
                            ...doc.content.profile,
                            personal: { ...doc.content.profile.personal, professionalTitle: e.target.value },
                          },
                        },
                      })
                    }
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Email"
                      value={doc.content.profile.personal.email}
                      onChange={(e) =>
                        setDoc({
                          ...doc,
                          content: {
                            ...doc.content,
                            profile: {
                              ...doc.content.profile,
                              personal: { ...doc.content.profile.personal, email: e.target.value },
                            },
                          },
                        })
                      }
                    />
                    <Input
                      label="Phone"
                      value={doc.content.profile.personal.phone}
                      onChange={(e) =>
                        setDoc({
                          ...doc,
                          content: {
                            ...doc.content,
                            profile: {
                              ...doc.content.profile,
                              personal: { ...doc.content.profile.personal, phone: e.target.value },
                            },
                          },
                        })
                      }
                    />
                  </div>
                  <Textarea
                    label="Professional summary"
                    rows={4}
                    value={doc.content.profile.personal.summary}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          profile: {
                            ...doc.content.profile,
                            personal: { ...doc.content.profile.personal, summary: e.target.value },
                          },
                        },
                      })
                    }
                    action={
                      <ImproveAiButton
                        loading={aiBusy === 'sum'}
                        onClick={() =>
                          handleImproveInline('sum', doc.content.profile.personal.summary, 'summary', (val) =>
                            setDoc((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    content: {
                                      ...prev.content,
                                      profile: {
                                        ...prev.content.profile,
                                        personal: { ...prev.content.profile.personal, summary: val },
                                      },
                                    },
                                  }
                                : prev,
                            ),
                          )
                        }
                      />
                    }
                  />
                </div>

                <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Experience</h3>
                  {doc.content.profile.experience.map((exp, idx) => (
                    <div key={exp.id} className="space-y-2.5 border-b border-slate-100 pb-4 last:border-0 dark:border-slate-800">
                      <Input
                        label="Job title"
                        value={exp.jobTitle}
                        onChange={(e) =>
                          setDoc({
                            ...doc,
                            content: {
                              ...doc.content,
                              profile: {
                                ...doc.content.profile,
                                experience: doc.content.profile.experience.map((x, i) =>
                                  i === idx ? { ...x, jobTitle: e.target.value } : x,
                                ),
                              },
                            },
                          })
                        }
                      />
                      <Input
                        label="Company"
                        value={exp.company}
                        onChange={(e) =>
                          setDoc({
                            ...doc,
                            content: {
                              ...doc.content,
                              profile: {
                                ...doc.content.profile,
                                experience: doc.content.profile.experience.map((x, i) =>
                                  i === idx ? { ...x, company: e.target.value } : x,
                                ),
                              },
                            },
                          })
                        }
                      />
                      <Textarea
                        label="Responsibilities"
                        rows={3}
                        value={exp.responsibilities}
                        onChange={(e) =>
                          setDoc({
                            ...doc,
                            content: {
                              ...doc.content,
                              profile: {
                                ...doc.content.profile,
                                experience: doc.content.profile.experience.map((x, i) =>
                                  i === idx ? { ...x, responsibilities: e.target.value } : x,
                                ),
                              },
                            },
                          })
                        }
                        action={
                          <ImproveAiButton
                            loading={aiBusy === `er-${exp.id}`}
                            onClick={() =>
                              handleImproveInline(`er-${exp.id}`, exp.responsibilities, 'experience', (val) =>
                                setDoc((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        content: {
                                          ...prev.content,
                                          profile: {
                                            ...prev.content.profile,
                                            experience: prev.content.profile.experience.map((x, i) =>
                                              i === idx ? { ...x, responsibilities: val } : x,
                                            ),
                                          },
                                        },
                                      }
                                    : prev,
                                ),
                              )
                            }
                          />
                        }
                      />
                      <Textarea
                        label="Achievements"
                        rows={2}
                        value={exp.achievements}
                        onChange={(e) =>
                          setDoc({
                            ...doc,
                            content: {
                              ...doc.content,
                              profile: {
                                ...doc.content.profile,
                                experience: doc.content.profile.experience.map((x, i) =>
                                  i === idx ? { ...x, achievements: e.target.value } : x,
                                ),
                              },
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Skills (comma-separated)</h3>
                  <Textarea
                    label="Technical skills"
                    rows={2}
                    value={doc.content.profile.skills.technical.join(', ')}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          profile: {
                            ...doc.content.profile,
                            skills: {
                              ...doc.content.profile.skills,
                              technical: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                            },
                          },
                        },
                      })
                    }
                  />
                </div>
              </>
            )}

            {leftTab === 'content' && doc.type === 'portfolio' && (
              <div className="space-y-4">
                <PasFotoUploader
                  compact
                  photo={doc.content.profile.personal.profilePhoto}
                  shape={doc.content.profile.personal.photoShape || '3x4'}
                  bg={doc.content.profile.personal.photoBg || ''}
                  showPhoto={doc.content.profile.personal.showPhoto !== false}
                  language={language}
                  onChange={(patch) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        profile: {
                          ...doc.content.profile,
                          personal: { ...doc.content.profile.personal, ...patch },
                        },
                      },
                    })
                  }
                  onSuccess={(msg) => toast(msg, 'success')}
                  onError={(msg) => toast(msg, 'error')}
                />
                <Input
                  label="Hero headline"
                  value={doc.content.portfolio?.headline || ''}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        portfolio: {
                          headline: e.target.value,
                          subheadline: doc.content.portfolio?.subheadline || '',
                          aboutMe: doc.content.portfolio?.aboutMe || '',
                          availability: doc.content.portfolio?.availability || '',
                          ctaLabel: doc.content.portfolio?.ctaLabel || 'Get in touch',
                          accentTheme: doc.themeColor,
                        },
                      },
                    })
                  }
                />
                <Textarea
                  label="Subheadline"
                  rows={2}
                  value={doc.content.portfolio?.subheadline || ''}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        portfolio: {
                          headline: doc.content.portfolio?.headline || '',
                          subheadline: e.target.value,
                          aboutMe: doc.content.portfolio?.aboutMe || '',
                          availability: doc.content.portfolio?.availability || '',
                          ctaLabel: doc.content.portfolio?.ctaLabel || 'Get in touch',
                          accentTheme: doc.themeColor,
                        },
                      },
                    })
                  }
                />
                <Textarea
                  label="About Me"
                  rows={5}
                  value={doc.content.portfolio?.aboutMe || ''}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        portfolio: {
                          headline: doc.content.portfolio?.headline || '',
                          subheadline: doc.content.portfolio?.subheadline || '',
                          aboutMe: e.target.value,
                          availability: doc.content.portfolio?.availability || '',
                          ctaLabel: doc.content.portfolio?.ctaLabel || 'Get in touch',
                          accentTheme: doc.themeColor,
                        },
                      },
                    })
                  }
                  action={
                    <ImproveAiButton
                      loading={aiBusy === 'pf-about'}
                      onClick={() =>
                        handleImproveInline('pf-about', doc.content.portfolio?.aboutMe || '', 'summary', (val) =>
                          setDoc((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  content: {
                                    ...prev.content,
                                    portfolio: {
                                      headline: prev.content.portfolio?.headline || '',
                                      subheadline: prev.content.portfolio?.subheadline || '',
                                      aboutMe: val,
                                      availability: prev.content.portfolio?.availability || '',
                                      ctaLabel: prev.content.portfolio?.ctaLabel || 'Get in touch',
                                      accentTheme: prev.themeColor,
                                    },
                                  },
                                }
                              : prev,
                          ),
                        )
                      }
                    />
                  }
                />
                <Input
                  label="Availability note"
                  value={doc.content.portfolio?.availability || ''}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        portfolio: {
                          headline: doc.content.portfolio?.headline || '',
                          subheadline: doc.content.portfolio?.subheadline || '',
                          aboutMe: doc.content.portfolio?.aboutMe || '',
                          availability: e.target.value,
                          ctaLabel: doc.content.portfolio?.ctaLabel || 'Get in touch',
                          accentTheme: doc.themeColor,
                        },
                      },
                    })
                  }
                />
              </div>
            )}

            {leftTab === 'content' && doc.type === 'cover_letter' && doc.content.coverLetter && (
              <div className="space-y-4">
                <div className="flex items-center justify-end">
                  <Button variant="outline" size="sm" onClick={handleCopyCoverLetter}>
                    <Copy className="h-3.5 w-3.5" />
                    Copy text
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Target company"
                    value={doc.content.coverLetter.targetCompany}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          coverLetter: { ...doc.content.coverLetter!, targetCompany: e.target.value },
                        },
                      })
                    }
                  />
                  <Input
                    label="Job position"
                    value={doc.content.coverLetter.jobPosition}
                    onChange={(e) =>
                      setDoc({
                        ...doc,
                        content: {
                          ...doc.content,
                          coverLetter: { ...doc.content.coverLetter!, jobPosition: e.target.value },
                        },
                      })
                    }
                  />
                </div>
                <Input
                  label="Hiring manager"
                  value={doc.content.coverLetter.hiringManager}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        coverLetter: { ...doc.content.coverLetter!, hiringManager: e.target.value },
                      },
                    })
                  }
                />
                <Textarea
                  label="Opening paragraph"
                  rows={4}
                  value={doc.content.coverLetter.openingParagraph}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        coverLetter: { ...doc.content.coverLetter!, openingParagraph: e.target.value },
                      },
                    })
                  }
                />
                <Textarea
                  label="Relevant experience paragraph"
                  rows={4}
                  value={doc.content.coverLetter.experienceParagraph}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        coverLetter: { ...doc.content.coverLetter!, experienceParagraph: e.target.value },
                      },
                    })
                  }
                />
                <Textarea
                  label="Role alignment paragraph"
                  rows={4}
                  value={doc.content.coverLetter.alignmentParagraph}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        coverLetter: { ...doc.content.coverLetter!, alignmentParagraph: e.target.value },
                      },
                    })
                  }
                />
                <Textarea
                  label="Closing paragraph"
                  rows={3}
                  value={doc.content.coverLetter.closingParagraph}
                  onChange={(e) =>
                    setDoc({
                      ...doc,
                      content: {
                        ...doc.content,
                        coverLetter: { ...doc.content.coverLetter!, closingParagraph: e.target.value },
                      },
                    })
                  }
                />
              </div>
            )}

            {leftTab === 'design' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Template (keeps all your text)
                  </label>
                  <select
                    value={doc.templateId}
                    onChange={(e) => setDoc({ ...doc, templateId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {compatibleTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Accent color</label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {THEME_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.value}
                        type="button"
                        onClick={() => setDoc({ ...doc, themeColor: swatch.value })}
                        title={swatch.label}
                        className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                          doc.themeColor === swatch.value ? 'border-slate-900 scale-105 dark:border-white' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: swatch.value }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom accent color"
                      value={doc.themeColor}
                      onChange={(e) => setDoc({ ...doc, themeColor: e.target.value })}
                      className="h-8 w-10 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Font style</label>
                    <select
                      value={doc.fontFamily}
                      onChange={(e) => setDoc({ ...doc, fontFamily: e.target.value as FontChoice })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="jakarta">Plus Jakarta Sans</option>
                      <option value="dm">DM Sans</option>
                      <option value="lora">Lora Serif</option>
                      <option value="mono">JetBrains Mono</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Spacing</label>
                    <select
                      value={doc.spacing}
                      onChange={(e) => setDoc({ ...doc, spacing: e.target.value as SpacingChoice })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="compact">Compact</option>
                      <option value="balanced">Balanced</option>
                      <option value="relaxed">Relaxed</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Document language</label>
                  <select
                    value={doc.language}
                    onChange={(e) => setDoc({ ...doc, language: e.target.value as AppLanguage })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="en">English</option>
                    <option value="id">Bahasa Indonesia</option>
                  </select>
                </div>

                {doc.type !== 'cover_letter' && (
                  <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Section order &amp; visibility</p>
                    <div className="space-y-1.5">
                      {sectionOrder.map((key, idx) => {
                        const isHidden = doc.hiddenSections.includes(key);
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                          >
                            <span className={`capitalize font-medium ${isHidden ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                              {key}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => moveSection(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
                                aria-label={`Move ${key} up`}
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => moveSection(idx, 1)}
                                disabled={idx === sectionOrder.length - 1}
                                className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
                                aria-label={`Move ${key} down`}
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => toggleSection(key)}
                                className="p-1 text-slate-500 hover:text-indigo-700 dark:hover:text-indigo-300"
                                aria-label={isHidden ? `Show ${key}` : `Hide ${key}`}
                              >
                                {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'ai' && (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  AI rewrites and optimizes strictly from facts you supplied. It never invents employers, certificates, or numerical results.
                </p>

                {doc.type === 'cv' && (
                  <>
                    <Input
                      label="Target job position"
                      value={doc.content.targetRole || ''}
                      onChange={(e) => setDoc({ ...doc, content: { ...doc.content, targetRole: e.target.value } })}
                    />
                    <Textarea
                      label="Job description (for ATS alignment)"
                      rows={4}
                      value={doc.content.jobDescription || ''}
                      onChange={(e) => setDoc({ ...doc, content: { ...doc.content, jobDescription: e.target.value } })}
                    />
                    <Button className="w-full" loading={aiBusy === 'cv-full'} onClick={handleRunCvAi}>
                      <Sparkles className="h-4 w-4" />
                      Optimize CV &amp; Extract ATS Keywords
                    </Button>

                    {(doc.content.atsKeywords?.length || 0) > 0 && (
                      <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Suggested ATS Keywords</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {doc.content.atsKeywords?.join(' · ')}
                        </p>
                      </div>
                    )}

                    {(doc.content.clarificationNotes?.length || 0) > 0 && (
                      <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-2">
                        <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Clarification suggestions</p>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                          {doc.content.clarificationNotes?.map((note, i) => (
                            <li key={i}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}

                {doc.type === 'portfolio' && (
                  <Button className="w-full" loading={aiBusy === 'pf-full'} onClick={handleRunPortfolioAi}>
                    <Sparkles className="h-4 w-4" />
                    Regenerate Portfolio Narrative
                  </Button>
                )}

                {doc.type === 'cover_letter' && doc.content.coverLetter && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Tone</label>
                      <select
                        value={doc.content.coverLetter.tone}
                        onChange={(e) =>
                          setDoc({
                            ...doc,
                            content: {
                              ...doc.content,
                              coverLetter: {
                                ...doc.content.coverLetter!,
                                tone: e.target.value as CoverLetterTone,
                              },
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="professional">Professional</option>
                        <option value="formal">Formal</option>
                        <option value="confident">Confident</option>
                        <option value="friendly">Friendly</option>
                        <option value="concise">Concise</option>
                      </select>
                    </div>
                    <Textarea
                      label="Job description"
                      rows={4}
                      value={doc.content.coverLetter.jobDescription}
                      onChange={(e) =>
                        setDoc({
                          ...doc,
                          content: {
                            ...doc.content,
                            coverLetter: { ...doc.content.coverLetter!, jobDescription: e.target.value },
                          },
                        })
                      }
                    />
                    <Button className="w-full" loading={aiBusy === 'cl-full'} onClick={handleRunCoverLetterAi}>
                      <Sparkles className="h-4 w-4" />
                      Regenerate Cover Letter
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Live A4 Preview Pane */}
        <section
          className={`${
            mobilePane === 'preview' ? 'flex' : 'hidden'
          } md:flex flex-1 min-w-0 overflow-y-auto editor-scroll justify-center items-start p-5 sm:p-8 lg:p-10`}
        >
          <div className="w-full max-w-[794px]">
            <DocumentRenderer document={doc} />
          </div>
        </section>
      </div>

      {/* Version History Modal */}
      <Modal open={historyOpen} title="Version History" onClose={() => setHistoryOpen(false)}>
        {doc.versions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No manual snapshots yet. Click <strong>Snapshot</strong> in the editor bar to save a restorable checkpoint.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {doc.versions.map((ver) => (
              <div key={ver.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{ver.label}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {new Date(ver.timestamp).toLocaleString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDoc({
                      ...doc,
                      templateId: ver.templateId,
                      content: structuredClone(ver.content),
                    });
                    setHistoryOpen(false);
                    toast(`Restored ${ver.label}.`, 'success');
                  }}
                >
                  Restore
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
