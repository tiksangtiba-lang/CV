import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Globe, Mail, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { DEFAULT_SECTION_ORDER, TEMPLATES } from '../data/templates';
import { Button, Input, Textarea } from '../components/ui/Primitives';
import type { AppLanguage, CoverLetterTone, DocumentType } from '../types/cvforge';

export function CreateDocumentPage() {
  const [params] = useSearchParams();
  const initial = (params.get('type') as DocumentType) || 'cv';
  const validInitial: DocumentType = ['cv', 'portfolio', 'cover_letter'].includes(initial) ? initial : 'cv';

  const { profile, language: uiLang, setDocuments, toast } = useApp();
  const navigate = useNavigate();

  const [docType, setDocType] = useState<DocumentType>(validInitial);
  const [docLang, setDocLang] = useState<AppLanguage>(uiLang);
  const [docName, setDocName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    TEMPLATES.find((t) => t.category === validInitial)?.id || 'cv-modern-professional',
  );
  const [useAi, setUseAi] = useState(true);
  const [creating, setCreating] = useState(false);

  // CV fields
  const [targetRole, setTargetRole] = useState(profile.personal.professionalTitle || '');
  const [jobDescription, setJobDescription] = useState('');

  // Portfolio fields
  const [portfolioPurpose, setPortfolioPurpose] = useState('Job applications & freelance inquiries');

  // Cover letter fields
  const [clForm, setClForm] = useState({
    applicantName: profile.personal.fullName || '',
    targetCompany: '',
    jobPosition: '',
    hiringManager: '',
    jobDescription: '',
    relevantExperience: profile.experience
      .filter((e) => e.company || e.jobTitle)
      .map((e) => `${e.jobTitle} at ${e.company}: ${e.responsibilities.split('\n')[0] || e.achievements.split('\n')[0] || ''}`)
      .join('\n'),
    keySkills: [...profile.skills.technical, ...profile.skills.soft].slice(0, 8).join(', '),
    tone: 'professional' as CoverLetterTone,
  });

  const matchingTemplates = TEMPLATES.filter((tpl) => tpl.category === docType);

  const handleTypeSwitch = (nextType: DocumentType) => {
    setDocType(nextType);
    const first = TEMPLATES.find((t) => t.category === nextType);
    if (first) setSelectedTemplateId(first.id);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const tpl = TEMPLATES.find((t) => t.id === selectedTemplateId) || matchingTemplates[0];
      let contentProfile = structuredClone(profile);
      let atsKeywords: string[] = [];
      let clarificationNotes: string[] = [];
      let portfolioData;
      let coverLetterData;

      if (docType === 'cv' && useAi && targetRole.trim()) {
        try {
          const aiRes = await api.generateCv({
            profile: contentProfile,
            targetRole: targetRole.trim(),
            jobDescription: jobDescription.trim(),
            language: docLang,
          });
          contentProfile = {
            ...contentProfile,
            personal: { ...contentProfile.personal, summary: aiRes.summary || contentProfile.personal.summary },
            experience: contentProfile.experience.map((exp) => {
              const hit = aiRes.experienceUpdates.find((u) => u.id === exp.id);
              return hit
                ? {
                    ...exp,
                    responsibilities: hit.responsibilities || exp.responsibilities,
                    achievements: hit.achievements || exp.achievements,
                  }
                : exp;
            }),
            skills: {
              technical: aiRes.organizedSkills.technical.length ? aiRes.organizedSkills.technical : contentProfile.skills.technical,
              soft: aiRes.organizedSkills.soft.length ? aiRes.organizedSkills.soft : contentProfile.skills.soft,
              languages: aiRes.organizedSkills.languages.length ? aiRes.organizedSkills.languages : contentProfile.skills.languages,
              certifications: aiRes.organizedSkills.certifications.length
                ? aiRes.organizedSkills.certifications
                : contentProfile.skills.certifications,
            },
          };
          atsKeywords = aiRes.atsKeywords || [];
          clarificationNotes = aiRes.clarificationNotes || [];
        } catch (aiErr) {
          toast(
            `${aiErr instanceof Error ? aiErr.message : 'AI skipped'} — created editable draft from your profile.`,
            'error',
          );
        }
      }

      if (docType === 'portfolio') {
        if (useAi) {
          try {
            const aiPf = await api.generatePortfolio({
              profile: contentProfile,
              purpose: portfolioPurpose,
              language: docLang,
            });
            portfolioData = {
              headline: aiPf.headline,
              subheadline: aiPf.subheadline,
              aboutMe: aiPf.aboutMe,
              availability: aiPf.availability,
              ctaLabel: docLang === 'id' ? 'Hubungi Saya' : 'Get in touch',
              accentTheme: tpl.defaultColor,
            };
          } catch (aiErr) {
            toast(`${aiErr instanceof Error ? aiErr.message : 'AI skipped'} — using profile copy.`, 'error');
          }
        }
        if (!portfolioData) {
          portfolioData = {
            headline: contentProfile.personal.professionalTitle || 'Portfolio & Selected Work',
            subheadline: contentProfile.personal.summary || '',
            aboutMe: contentProfile.personal.summary || '',
            availability: '',
            ctaLabel: docLang === 'id' ? 'Hubungi Saya' : 'Get in touch',
            accentTheme: tpl.defaultColor,
          };
        }
      }

      if (docType === 'cover_letter') {
        if (!clForm.targetCompany.trim() || !clForm.jobPosition.trim()) {
          toast('Please enter the target company and job position.', 'error');
          setCreating(false);
          return;
        }
        let body = {
          openingParagraph: '',
          experienceParagraph: '',
          alignmentParagraph: '',
          closingParagraph: '',
        };
        if (useAi) {
          if (clForm.jobDescription.trim().length < 10 || clForm.relevantExperience.trim().length < 5) {
            toast('Add a brief job description and relevant experience for AI generation.', 'error');
            setCreating(false);
            return;
          }
          try {
            body = await api.generateCoverLetter({
              applicantName: clForm.applicantName || contentProfile.personal.fullName || 'Applicant',
              targetCompany: clForm.targetCompany,
              jobPosition: clForm.jobPosition,
              hiringManager: clForm.hiringManager,
              jobDescription: clForm.jobDescription,
              relevantExperience: clForm.relevantExperience,
              keySkills: clForm.keySkills || 'Communication',
              tone: clForm.tone,
              language: docLang,
            });
          } catch (aiErr) {
            toast(
              `${aiErr instanceof Error ? aiErr.message : 'AI skipped'} — draf surat lamaran kosong tetap dibuka agar bisa Anda edit.`,
              'error',
            );
          }
        }
        coverLetterData = {
          ...clForm,
          applicantName: clForm.applicantName || contentProfile.personal.fullName || 'Applicant',
          language: docLang,
          date: new Date().toLocaleDateString(docLang === 'id' ? 'id-ID' : 'en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          ...body,
        };
      }

      const defaultName =
        docType === 'cv'
          ? `${contentProfile.personal.fullName || 'Untitled'} — ${targetRole || 'CV'}`
          : docType === 'portfolio'
          ? `${contentProfile.personal.fullName || 'Untitled'} — Portfolio`
          : `${clForm.targetCompany} — ${clForm.jobPosition} Cover Letter`;

      const res = await api.createDocument({
        name: docName.trim() || defaultName,
        type: docType,
        templateId: tpl.id,
        language: docLang,
        themeColor: tpl.defaultColor,
        fontFamily: tpl.defaultFont,
        spacing: 'balanced',
        sectionOrder: DEFAULT_SECTION_ORDER[docType],
        hiddenSections: [],
        content: {
          profile: contentProfile,
          targetRole: targetRole || undefined,
          jobDescription: jobDescription || undefined,
          atsKeywords,
          clarificationNotes,
          portfolio: portfolioData,
          coverLetter: coverLetterData,
        },
      });

      setDocuments((prev) => [res.document, ...prev]);
      toast('Document ready in the live editor.', 'success');
      navigate(`/dashboard/editor/${res.document.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create document.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Create New Document</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose a document type, select a template, and optionally generate tailored prose with AI strictly grounded in your facts.
        </p>
      </div>

      {/* Type Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(
          [
            { id: 'cv', title: 'CV / Resume', desc: 'A4 resume with ATS optimization', icon: FileText },
            { id: 'portfolio', title: 'Portfolio', desc: 'Visual showcase of projects & bio', icon: Globe },
            { id: 'cover_letter', title: 'Cover Letter', desc: 'Role-matched letter in 5 tones', icon: Mail },
          ] as const
        ).map(({ id, title, desc, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleTypeSwitch(id)}
            className={`rounded-xl border p-5 text-left transition-colors ${
              docType === id
                ? 'border-[#1e2a5a] bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/50'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <Icon className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{desc}</p>
          </button>
        ))}
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Document name (optional)"
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            placeholder="Auto-generated if left blank"
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Writing language</label>
            <select
              value={docLang}
              onChange={(e) => setDocLang(e.target.value as AppLanguage)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Starting template</label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {matchingTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} — {docLang === 'id' ? tpl.descriptionId : tpl.description}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Specific Inputs */}
        {docType === 'cv' && (
          <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            <Input
              label="Target job position"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Product Manager"
            />
            <Textarea
              label="Target job description (optional — used for keyword suggestions)"
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the role description here to tailor phrasing and suggest ATS keywords..."
            />
          </div>
        )}

        {docType === 'portfolio' && (
          <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            <Input
              label="Portfolio purpose / audience"
              value={portfolioPurpose}
              onChange={(e) => setPortfolioPurpose(e.target.value)}
              placeholder="e.g. Product design hiring managers, freelance consulting clients"
            />
          </div>
        )}

        {docType === 'cover_letter' && (
          <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Applicant name *"
                required
                value={clForm.applicantName}
                onChange={(e) => setClForm({ ...clForm, applicantName: e.target.value })}
              />
              <Input
                label="Target company *"
                required
                value={clForm.targetCompany}
                onChange={(e) => setClForm({ ...clForm, targetCompany: e.target.value })}
                placeholder="e.g. Nusantara Cloud"
              />
              <Input
                label="Job position *"
                required
                value={clForm.jobPosition}
                onChange={(e) => setClForm({ ...clForm, jobPosition: e.target.value })}
                placeholder="e.g. Lead Product Manager"
              />
              <Input
                label="Hiring manager name (optional)"
                value={clForm.hiringManager}
                onChange={(e) => setClForm({ ...clForm, hiringManager: e.target.value })}
                placeholder="Leave blank for Hiring Team"
              />
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Writing tone</label>
                <div className="flex flex-wrap gap-1.5">
                  {(['professional', 'formal', 'confident', 'friendly', 'concise'] as CoverLetterTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setClForm({ ...clForm, tone })}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        clForm.tone === tone
                          ? 'border-[#1e2a5a] bg-indigo-50 text-[#1e2a5a] dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <Textarea
              label="Job description *"
              required={useAi}
              rows={3}
              value={clForm.jobDescription}
              onChange={(e) => setClForm({ ...clForm, jobDescription: e.target.value })}
              placeholder="Paste the job posting requirements..."
            />
            <Textarea
              label="Relevant work experience *"
              required={useAi}
              rows={3}
              value={clForm.relevantExperience}
              onChange={(e) => setClForm({ ...clForm, relevantExperience: e.target.value })}
            />
            <Input
              label="Key skills *"
              required={useAi}
              value={clForm.keySkills}
              onChange={(e) => setClForm({ ...clForm, keySkills: e.target.value })}
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useAi}
              onChange={(e) => setUseAi(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Draft &amp; optimize content with AI (never invents experience or numbers)</span>
          </label>
          <Button type="submit" loading={creating}>
            {useAi ? 'Generate & Open Editor' : 'Create & Open Editor'}
          </Button>
        </div>
      </form>
    </div>
  );
}
