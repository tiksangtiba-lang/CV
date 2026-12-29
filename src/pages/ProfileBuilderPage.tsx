import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Button, ImproveAiButton, Input, Textarea } from '../components/ui/Primitives';
import { PasFotoUploader } from '../components/ui/PasFotoUploader';
import { processImageFile } from '../lib/image';
import type { EducationEntry, ProjectEntry, UserProfile, WorkExperienceEntry } from '../types/cvforge';

function csvToList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProfileBuilderPage() {
  const { profile, saveProfile, language, toast, t } = useApp();
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [aiField, setAiField] = useState<string | null>(null);
  const [validationError, setValidationError] = useState('');

  // Raw comma-separated skill inputs for smooth typing
  const [skillText, setSkillText] = useState({
    technical: profile.skills.technical.join(', '),
    soft: profile.skills.soft.join(', '),
    languages: profile.skills.languages.join(', '),
    certifications: profile.skills.certifications.join(', '),
  });

  useEffect(() => {
    setDraft(profile);
    setSkillText({
      technical: profile.skills.technical.join(', '),
      soft: profile.skills.soft.join(', '),
      languages: profile.skills.languages.join(', '),
      certifications: profile.skills.certifications.join(', '),
    });
  }, [profile]);

  const steps = [
    t('stepPersonal'),
    t('stepEducation'),
    t('stepExperience'),
    t('stepSkills'),
    t('stepProjects'),
    t('stepAdditional'),
  ];

  const buildNormalizedProfile = (): UserProfile => ({
    ...draft,
    skills: {
      technical: csvToList(skillText.technical),
      soft: csvToList(skillText.soft),
      languages: csvToList(skillText.languages),
      certifications: csvToList(skillText.certifications),
    },
  });

  const handleSave = async () => {
    const next = buildNormalizedProfile();
    if (!next.personal.fullName.trim()) {
      setValidationError('Full name is required before saving.');
      setStep(0);
      return;
    }
    setValidationError('');
    setSaving(true);
    try {
      await saveProfile(next);
      toast('Profile progress saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImprove = async (
    key: string,
    text: string,
    fieldType: 'summary' | 'experience' | 'achievements' | 'project' | 'education',
    onApply: (improved: string) => void,
    context?: string,
  ) => {
    if (!text.trim() || text.trim().length < 5) {
      toast('Enter a few words first so AI can improve it accurately.', 'info');
      return;
    }
    setAiField(key);
    try {
      const res = await api.improveText({
        text,
        fieldType,
        context,
        targetRole: draft.personal.professionalTitle,
        language,
      });
      onApply(res.improvedText);
      toast('Text refined with AI.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI improvement failed.', 'error');
    } finally {
      setAiField(null);
    }
  };

  const updateEdu = (idx: number, patch: Partial<EducationEntry>) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.map((e, i) => (i === idx ? { ...e, ...patch } : e)),
    }));
  };

  const updateExp = (idx: number, patch: Partial<WorkExperienceEntry>) => {
    setDraft((prev) => ({
      ...prev,
      experience: prev.experience.map((e, i) => (i === idx ? { ...e, ...patch } : e)),
    }));
  };

  const updateProj = (idx: number, patch: Partial<ProjectEntry>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const handlePhotoUpload = async (file: File | undefined, onDone: (dataUrl: string) => void) => {
    if (!file) return;
    try {
      const url = await processImageFile(file, { maxWidth: 960, maxHeight: 720 });
      onDone(url);
      toast(language === 'id' ? 'Gambar berhasil diunggah.' : 'Image uploaded.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invalid image.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{t('dashProfile')}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Save your master career information once and generate CVs, portfolios, and cover letters from it.
          </p>
        </div>
        <Button onClick={handleSave} loading={saving}>
          {saving ? t('saving') : t('save')} Progress
        </Button>
      </div>

      {/* Progress Stepper */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
          <span>
            Step {step + 1} of {steps.length} — <strong className="text-slate-900 dark:text-white">{steps[step]}</strong>
          </span>
          <span className="tabular-nums">{Math.round(((step + 1) / steps.length) * 100)}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
          <div
            className="h-full rounded-full bg-[#1e2a5a] dark:bg-indigo-500 transition-all duration-200"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {steps.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors text-left truncate ${
                idx === step
                  ? 'bg-indigo-50 text-[#1e2a5a] dark:bg-indigo-950/70 dark:text-indigo-200'
                  : idx < step
                  ? 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <span className="font-mono tabular-nums shrink-0">
                {idx < step ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : `${idx + 1}.`}
              </span>
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {validationError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {validationError}
        </p>
      )}

      {/* Step Content Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900 space-y-6">
        {step === 0 && (
          <>
            <PasFotoUploader
              photo={draft.personal.profilePhoto}
              shape={draft.personal.photoShape || '3x4'}
              bg={draft.personal.photoBg || ''}
              showPhoto={draft.personal.showPhoto !== false}
              language={language}
              onChange={(patch) =>
                setDraft((prev) => ({ ...prev, personal: { ...prev.personal, ...patch } }))
              }
              onSuccess={(msg) => toast(msg, 'success')}
              onError={(msg) => toast(msg, 'error')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full name *"
                value={draft.personal.fullName}
                onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, fullName: e.target.value } })}
                placeholder="e.g. Nadia Pratama"
              />
              <Input
                label="Professional title"
                value={draft.personal.professionalTitle}
                onChange={(e) =>
                  setDraft({ ...draft, personal: { ...draft.personal, professionalTitle: e.target.value } })
                }
                placeholder="e.g. Senior Product Manager"
              />
              <Input
                label="Email address"
                type="email"
                value={draft.personal.email}
                onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, email: e.target.value } })}
              />
              <Input
                label="Phone number"
                value={draft.personal.phone}
                onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, phone: e.target.value } })}
              />
              <Input
                label="Location"
                value={draft.personal.location}
                onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, location: e.target.value } })}
                placeholder="City, Country"
              />
              <Input
                label="LinkedIn URL"
                value={draft.personal.linkedinUrl}
                onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, linkedinUrl: e.target.value } })}
                placeholder="https://linkedin.com/in/..."
              />
              <div className="sm:col-span-2">
                <Input
                  label="Personal website / GitHub"
                  value={draft.personal.websiteUrl}
                  onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, websiteUrl: e.target.value } })}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <Textarea
              label="Professional summary"
              rows={4}
              value={draft.personal.summary}
              onChange={(e) => setDraft({ ...draft, personal: { ...draft.personal, summary: e.target.value } })}
              placeholder="Write a concise overview of your background, focus areas, and strengths..."
              action={
                <ImproveAiButton
                  loading={aiField === 'summary'}
                  label={t('improveWithAi')}
                  onClick={() =>
                    handleImprove('summary', draft.personal.summary, 'summary', (improvedText) =>
                      setDraft((prev) => ({ ...prev, personal: { ...prev.personal, summary: improvedText } })),
                    )
                  }
                />
              }
            />
          </>
        )}

        {step === 1 && (
          <div className="space-y-6">
            {draft.education.map((edu, idx) => (
              <div key={edu.id} className="space-y-4 border-b border-slate-100 pb-6 last:border-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Education {idx + 1}</h3>
                  {draft.education.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, education: prev.education.filter((_, i) => i !== idx) }))
                      }
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Institution name" value={edu.institution} onChange={(e) => updateEdu(idx, { institution: e.target.value })} />
                  <Input label="Degree" value={edu.degree} onChange={(e) => updateEdu(idx, { degree: e.target.value })} placeholder="e.g. Bachelor of Science" />
                  <Input label="Field of study" value={edu.fieldOfStudy} onChange={(e) => updateEdu(idx, { fieldOfStudy: e.target.value })} />
                  <Input label="GPA (optional)" value={edu.gpa} onChange={(e) => updateEdu(idx, { gpa: e.target.value })} />
                  <Input label="Start date" value={edu.startDate} onChange={(e) => updateEdu(idx, { startDate: e.target.value })} placeholder="2018" />
                  <Input label="Graduation date" value={edu.endDate} onChange={(e) => updateEdu(idx, { endDate: e.target.value })} placeholder="2022" />
                </div>
                <Textarea
                  label="Description"
                  rows={2}
                  value={edu.description}
                  onChange={(e) => updateEdu(idx, { description: e.target.value })}
                  action={
                    <ImproveAiButton
                      loading={aiField === `edu-${edu.id}`}
                      label={t('improveWithAi')}
                      onClick={() =>
                        handleImprove(
                          `edu-${edu.id}`,
                          edu.description,
                          'education',
                          (improvedText) => updateEdu(idx, { description: improvedText }),
                          `${edu.degree} in ${edu.fieldOfStudy} at ${edu.institution}`,
                        )
                      }
                    />
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  education: [
                    ...prev.education,
                    { id: `edu-${Date.now()}`, institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', gpa: '', description: '' },
                  ],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add education
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            {draft.experience.map((exp, idx) => (
              <div key={exp.id} className="space-y-4 border-b border-slate-100 pb-6 last:border-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Experience {idx + 1}</h3>
                  {draft.experience.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, experience: prev.experience.filter((_, i) => i !== idx) }))
                      }
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Company name" value={exp.company} onChange={(e) => updateExp(idx, { company: e.target.value })} />
                  <Input label="Job title" value={exp.jobTitle} onChange={(e) => updateExp(idx, { jobTitle: e.target.value })} />
                  <Input label="Employment type" value={exp.employmentType} onChange={(e) => updateExp(idx, { employmentType: e.target.value })} placeholder="Full-time, Contract, Internship" />
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exp.isCurrent}
                        onChange={(e) => updateExp(idx, { isCurrent: e.target.checked, endDate: e.target.checked ? '' : exp.endDate })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      I currently work here
                    </label>
                  </div>
                  <Input label="Start date" value={exp.startDate} onChange={(e) => updateExp(idx, { startDate: e.target.value })} placeholder="Jan 2022" />
                  {!exp.isCurrent && (
                    <Input label="End date" value={exp.endDate} onChange={(e) => updateExp(idx, { endDate: e.target.value })} placeholder="Dec 2024" />
                  )}
                </div>

                <Textarea
                  label="Responsibilities (one per line)"
                  rows={3}
                  value={exp.responsibilities}
                  onChange={(e) => updateExp(idx, { responsibilities: e.target.value })}
                  action={
                    <ImproveAiButton
                      loading={aiField === `exp-r-${exp.id}`}
                      label={t('improveWithAi')}
                      onClick={() =>
                        handleImprove(
                          `exp-r-${exp.id}`,
                          exp.responsibilities,
                          'experience',
                          (improvedText) => updateExp(idx, { responsibilities: improvedText }),
                          `${exp.jobTitle} at ${exp.company}`,
                        )
                      }
                    />
                  }
                />

                <Textarea
                  label="Achievements (one per line — only factual results)"
                  rows={3}
                  value={exp.achievements}
                  onChange={(e) => updateExp(idx, { achievements: e.target.value })}
                  action={
                    <ImproveAiButton
                      loading={aiField === `exp-a-${exp.id}`}
                      label={t('improveWithAi')}
                      onClick={() =>
                        handleImprove(
                          `exp-a-${exp.id}`,
                          exp.achievements,
                          'achievements',
                          (improvedText) => updateExp(idx, { achievements: improvedText }),
                          `${exp.jobTitle} at ${exp.company}`,
                        )
                      }
                    />
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  experience: [
                    ...prev.experience,
                    { id: `exp-${Date.now()}`, company: '', jobTitle: '', employmentType: 'Full-time', startDate: '', endDate: '', isCurrent: false, responsibilities: '', achievements: '' },
                  ],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add experience
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Separate items with commas.</p>
            <Textarea
              label="Technical skills"
              rows={2}
              value={skillText.technical}
              onChange={(e) => setSkillText({ ...skillText, technical: e.target.value })}
              placeholder="React, TypeScript, SQL, Figma, Financial Modeling"
            />
            <Textarea
              label="Soft skills"
              rows={2}
              value={skillText.soft}
              onChange={(e) => setSkillText({ ...skillText, soft: e.target.value })}
              placeholder="Communication, Project Planning, Mentoring"
            />
            <Input
              label="Language proficiency"
              value={skillText.languages}
              onChange={(e) => setSkillText({ ...skillText, languages: e.target.value })}
              placeholder="Indonesian (Native), English (Fluent)"
            />
            <Textarea
              label="Certifications"
              rows={2}
              value={skillText.certifications}
              onChange={(e) => setSkillText({ ...skillText, certifications: e.target.value })}
              placeholder="Certified Scrum Product Owner (CSPO)"
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            {draft.projects.map((proj, idx) => (
              <div key={proj.id} className="space-y-4 border-b border-slate-100 pb-6 last:border-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Project {idx + 1}</h3>
                  {draft.projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, projects: prev.projects.filter((_, i) => i !== idx) }))
                      }
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Project name" value={proj.name} onChange={(e) => updateProj(idx, { name: e.target.value })} />
                  <Input label="Your role" value={proj.role} onChange={(e) => updateProj(idx, { role: e.target.value })} />
                  <Input label="Technologies / tools used" value={proj.technologies} onChange={(e) => updateProj(idx, { technologies: e.target.value })} />
                  <Input label="Project URL" value={proj.url} onChange={(e) => updateProj(idx, { url: e.target.value })} placeholder="https://..." />
                </div>
                <Textarea
                  label="Project description"
                  rows={3}
                  value={proj.description}
                  onChange={(e) => updateProj(idx, { description: e.target.value })}
                  action={
                    <ImproveAiButton
                      loading={aiField === `proj-${proj.id}`}
                      label={t('improveWithAi')}
                      onClick={() =>
                        handleImprove(
                          `proj-${proj.id}`,
                          proj.description,
                          'project',
                          (improvedText) => updateProj(idx, { description: improvedText }),
                          proj.name,
                        )
                      }
                    />
                  }
                />
                <div className="flex items-center gap-3">
                  {proj.imageUrl && (
                    <img
                      src={proj.imageUrl}
                      alt={proj.name || 'Project preview'}
                      referrerPolicy="no-referrer"
                      className="h-12 w-16 rounded object-cover border border-slate-200 dark:border-slate-700"
                    />
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Upload className="h-3.5 w-3.5" />
                    {proj.imageUrl ? 'Replace project image' : 'Upload project image (for portfolio)'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => handlePhotoUpload(e.target.files?.[0], (url) => updateProj(idx, { imageUrl: url }))}
                    />
                  </label>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  projects: [...prev.projects, { id: `proj-${Date.now()}`, name: '', role: '', description: '', technologies: '', url: '' }],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add project
            </Button>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <Textarea label="Awards & honors" rows={2} value={draft.additional.awards} onChange={(e) => setDraft({ ...draft, additional: { ...draft.additional, awards: e.target.value } })} />
            <Textarea label="Volunteer experience" rows={2} value={draft.additional.volunteer} onChange={(e) => setDraft({ ...draft, additional: { ...draft.additional, volunteer: e.target.value } })} />
            <Textarea label="Publications" rows={2} value={draft.additional.publications} onChange={(e) => setDraft({ ...draft, additional: { ...draft.additional, publications: e.target.value } })} />
            <Input label="Interests" value={draft.additional.interests} onChange={(e) => setDraft({ ...draft, additional: { ...draft.additional, interests: e.target.value } })} />
            <Input label="References (optional)" value={draft.additional.references} onChange={(e) => setDraft({ ...draft, additional: { ...draft.additional, references: e.target.value } })} placeholder="Available upon request" />
          </div>
        )}

        {/* Navigation footer */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
          <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            {t('previous')}
          </Button>
          <div className="flex items-center gap-2">
            {step < steps.length - 1 ? (
              <Button onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}>
                {t('next')}
              </Button>
            ) : (
              <Button onClick={handleSave} loading={saving}>
                Save Profile
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
