import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_SECTION_ORDER, TEMPLATES } from '../data/templates';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { TemplateThumbnail } from '../components/documents/TemplateThumbnail';
import { Button } from '../components/ui/Primitives';
import type { DocumentType, TemplateDefinition } from '../types/cvforge';

export function TemplatesPage() {
  const [filter, setFilter] = useState<'all' | DocumentType>('all');
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const { profile, language, setDocuments, toast } = useApp();
  const navigate = useNavigate();

  const items = filter === 'all' ? TEMPLATES : TEMPLATES.filter((tpl) => tpl.category === filter);

  const handleUseTemplate = async (tpl: TemplateDefinition) => {
    setCreatingId(tpl.id);
    try {
      const baseName = profile.personal.fullName || 'My';
      const label = tpl.category === 'cover_letter' ? 'Cover Letter' : tpl.category === 'portfolio' ? 'Portfolio' : 'CV';
      const res = await api.createDocument({
        name: `${baseName} — ${tpl.name} ${label}`,
        type: tpl.category,
        templateId: tpl.id,
        language,
        themeColor: tpl.defaultColor,
        fontFamily: tpl.defaultFont,
        spacing: 'balanced',
        sectionOrder: DEFAULT_SECTION_ORDER[tpl.category],
        hiddenSections: [],
        content: {
          profile,
          portfolio:
            tpl.category === 'portfolio'
              ? {
                  headline: profile.personal.professionalTitle || 'Portfolio & Selected Work',
                  subheadline: profile.personal.summary || '',
                  aboutMe: profile.personal.summary || '',
                  ctaLabel: 'Contact Me',
                  availability: '',
                  accentTheme: tpl.defaultColor,
                }
              : undefined,
          coverLetter:
            tpl.category === 'cover_letter'
              ? {
                  applicantName: profile.personal.fullName,
                  targetCompany: '',
                  jobPosition: '',
                  hiringManager: '',
                  jobDescription: '',
                  relevantExperience: profile.experience
                    .map((e) => `${e.jobTitle} at ${e.company}`)
                    .filter((s) => s.trim() !== 'at')
                    .join('; '),
                  keySkills: profile.skills.technical.join(', '),
                  tone: 'professional',
                  language,
                  date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
                  openingParagraph: '',
                  experienceParagraph: '',
                  alignmentParagraph: '',
                  closingParagraph: '',
                }
              : undefined,
        },
      });
      setDocuments((prev) => [res.document, ...prev]);
      toast(`Created document with ${tpl.name}.`, 'success');
      navigate(`/dashboard/editor/${res.document.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create document.', 'error');
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Template Library</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            15 templates across CV, portfolio, and cover letter formats. You can switch templates inside the editor without losing text.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800 self-start">
          {(
            [
              ['all', 'All (15)'],
              ['cv', 'CV (7)'],
              ['portfolio', 'Portfolio (5)'],
              ['cover_letter', 'Cover Letter (3)'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setFilter(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === val
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((tpl) => (
          <article
            key={tpl.id}
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col dark:border-slate-800 dark:bg-slate-900"
          >
            <TemplateThumbnail template={tpl} />
            <div className="mt-4 flex-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {tpl.category === 'cover_letter' ? 'Cover Letter' : tpl.category === 'portfolio' ? 'Portfolio' : 'CV / Resume'}
              </p>
              <h2 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{tpl.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {language === 'id' ? tpl.descriptionId : tpl.description}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={creatingId === tpl.id}
              className="mt-4 w-full"
              onClick={() => handleUseTemplate(tpl)}
            >
              Select Template
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}
