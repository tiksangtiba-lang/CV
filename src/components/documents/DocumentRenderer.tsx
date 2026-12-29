import React from 'react';
import { getTemplateById } from '../../data/templates';
import { safeHref } from '../../lib/pdf';
import { getPhotoDimensionsCss } from '../../lib/image';
import type { DocumentRecord, FontChoice, SpacingChoice } from '../../types/cvforge';
import { ExternalLink, Globe, Linkedin, Mail, MapPin, Phone } from 'lucide-react';

const FONT_STACK: Record<FontChoice, string> = {
  jakarta: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  dm: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
  lora: '"Lora", ui-serif, Georgia, serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

const SPACING_GAP: Record<SpacingChoice, { section: string; pad: string; line: string }> = {
  compact: { section: 'space-y-3.5', pad: 'p-8', line: 'leading-snug' },
  balanced: { section: 'space-y-5', pad: 'p-10', line: 'leading-relaxed' },
  relaxed: { section: 'space-y-7', pad: 'p-12', line: 'leading-relaxed' },
};

function toBullets(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export function DocumentRenderer({ document: doc }: { document: DocumentRecord }) {
  const template = getTemplateById(doc.templateId);
  const accent = doc.themeColor || template.defaultColor;
  const fontFamily = FONT_STACK[doc.fontFamily || template.defaultFont];
  const space = SPACING_GAP[doc.spacing || 'balanced'];
  const isId = doc.language === 'id';

  if (doc.type === 'cover_letter') {
    return <CoverLetterRenderer doc={doc} accent={accent} fontFamily={fontFamily} space={space} isId={isId} layout={template.layout} />;
  }
  if (doc.type === 'portfolio') {
    return <PortfolioRenderer doc={doc} accent={accent} fontFamily={fontFamily} space={space} isId={isId} layout={template.layout} />;
  }
  return <CvRenderer doc={doc} accent={accent} fontFamily={fontFamily} space={space} isId={isId} layout={template.layout} />;
}

// ---------------------------------------------------------------------------
// CV / Resume A4 Renderer (Supports all 7 CV template layouts)
// ---------------------------------------------------------------------------
function CvRenderer({
  doc,
  accent,
  fontFamily,
  space,
  isId,
  layout,
}: {
  doc: DocumentRecord;
  accent: string;
  fontFamily: string;
  space: { section: string; pad: string; line: string };
  isId: boolean;
  layout: string;
}) {
  const { profile } = doc.content;
  const { personal, education, experience, skills, projects, additional } = profile;
  const hidden = new Set(doc.hiddenSections || []);
  const order = doc.sectionOrder.length > 0 ? doc.sectionOrder : ['summary', 'experience', 'education', 'skills', 'projects', 'additional'];

  const labels = isId
    ? {
        summary: 'Ringkasan Profesional',
        experience: 'Pengalaman Kerja',
        education: 'Pendidikan',
        skills: 'Keahlian & Sertifikasi',
        projects: 'Proyek',
        additional: 'Informasi Tambahan',
        tech: 'Teknis',
        soft: 'Non-Teknis',
        lang: 'Bahasa',
        certs: 'Sertifikasi',
        present: 'Sekarang',
        awards: 'Penghargaan',
        volunteer: 'Pengalaman Relawan',
        publications: 'Publikasi',
        interests: 'Minat',
        references: 'Referensi',
      }
    : {
        summary: 'Professional Summary',
        experience: 'Work Experience',
        education: 'Education',
        skills: 'Skills & Certifications',
        projects: 'Projects',
        additional: 'Additional Information',
        tech: 'Technical',
        soft: 'Soft Skills',
        lang: 'Languages',
        certs: 'Certifications',
        present: 'Present',
        awards: 'Awards',
        volunteer: 'Volunteer',
        publications: 'Publications',
        interests: 'Interests',
        references: 'References',
      };

  const renderSection = (sectionKey: string) => {
    if (hidden.has(sectionKey)) return null;

    const headingCls =
      layout === 'ats'
        ? 'text-xs font-bold uppercase tracking-wider border-b border-slate-900 pb-1 mb-2.5 text-slate-900'
        : layout === 'minimal'
        ? 'text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 mb-2.5'
        : 'text-xs font-bold uppercase tracking-[0.12em] pb-1 mb-2.5 border-b';

    const headingStyle = layout === 'ats' || layout === 'minimal' ? undefined : { color: accent, borderColor: `${accent}33` };

    if (sectionKey === 'summary' && personal.summary?.trim()) {
      return (
        <section key="summary" className="print-avoid-break">
          <h2 className={headingCls} style={headingStyle}>
            {labels.summary}
          </h2>
          <p className={`text-[11.5px] text-slate-700 whitespace-pre-line ${space.line}`}>{personal.summary}</p>
        </section>
      );
    }

    if (sectionKey === 'experience' && experience.some((e) => e.company || e.jobTitle)) {
      return (
        <section key="experience">
          <h2 className={headingCls} style={headingStyle}>
            {labels.experience}
          </h2>
          <div className="space-y-3.5">
            {experience
              .filter((e) => e.company || e.jobTitle)
              .map((exp) => {
                const respBullets = toBullets(exp.responsibilities);
                const achBullets = toBullets(exp.achievements);
                return (
                  <div key={exp.id} className="print-avoid-break">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-[12.5px] font-semibold text-slate-900">{exp.jobTitle || 'Role'}</h3>
                        <p className="text-[11.5px] font-medium" style={{ color: layout === 'ats' ? '#334155' : accent }}>
                          {exp.company}
                          {exp.employmentType ? ` · ${exp.employmentType}` : ''}
                        </p>
                      </div>
                      <span className="text-[10.5px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                        {exp.startDate} — {exp.isCurrent ? labels.present : exp.endDate}
                      </span>
                    </div>
                    {(respBullets.length > 0 || achBullets.length > 0) && (
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-700 leading-relaxed">
                        {respBullets.map((b, i) => (
                          <li key={`r-${i}`}>{b}</li>
                        ))}
                        {achBullets.map((b, i) => (
                          <li key={`a-${i}`} className="font-medium text-slate-800">
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      );
    }

    if (sectionKey === 'education' && education.some((e) => e.institution || e.degree)) {
      return (
        <section key="education" className="print-avoid-break">
          <h2 className={headingCls} style={headingStyle}>
            {labels.education}
          </h2>
          <div className="space-y-2.5">
            {education
              .filter((e) => e.institution || e.degree)
              .map((edu) => (
                <div key={edu.id}>
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <h3 className="text-[12px] font-semibold text-slate-900">
                        {edu.degree}
                        {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''}
                      </h3>
                      <p className="text-[11px] text-slate-600">{edu.institution}</p>
                    </div>
                    <span className="text-[10.5px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {edu.startDate}
                      {edu.endDate ? ` — ${edu.endDate}` : ''}
                    </span>
                  </div>
                  {(edu.gpa || edu.description) && (
                    <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                      {edu.gpa ? `GPA: ${edu.gpa}` : ''}
                      {edu.gpa && edu.description ? ' · ' : ''}
                      {edu.description}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </section>
      );
    }

    if (
      sectionKey === 'skills' &&
      (skills.technical.length || skills.soft.length || skills.languages.length || skills.certifications.length)
    ) {
      return (
        <section key="skills" className="print-avoid-break">
          <h2 className={headingCls} style={headingStyle}>
            {labels.skills}
          </h2>
          <div className="space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
            {skills.technical.length > 0 && (
              <p>
                <span className="font-semibold text-slate-900">{labels.tech}: </span>
                {skills.technical.join(', ')}
              </p>
            )}
            {skills.soft.length > 0 && (
              <p>
                <span className="font-semibold text-slate-900">{labels.soft}: </span>
                {skills.soft.join(', ')}
              </p>
            )}
            {skills.languages.length > 0 && (
              <p>
                <span className="font-semibold text-slate-900">{labels.lang}: </span>
                {skills.languages.join(', ')}
              </p>
            )}
            {skills.certifications.length > 0 && (
              <p>
                <span className="font-semibold text-slate-900">{labels.certs}: </span>
                {skills.certifications.join(', ')}
              </p>
            )}
          </div>
        </section>
      );
    }

    if (sectionKey === 'projects' && projects.some((p) => p.name)) {
      return (
        <section key="projects" className="print-avoid-break">
          <h2 className={headingCls} style={headingStyle}>
            {labels.projects}
          </h2>
          <div className="space-y-2.5">
            {projects
              .filter((p) => p.name)
              .map((proj) => (
                <div key={proj.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[12px] font-semibold text-slate-900">
                      {proj.name}
                      {proj.role && <span className="font-normal text-slate-500"> · {proj.role}</span>}
                    </h3>
                    {safeHref(proj.url) && (
                      <a
                        href={safeHref(proj.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10.5px] underline text-slate-500 truncate max-w-[180px]"
                      >
                        Link
                      </a>
                    )}
                  </div>
                  {proj.description && <p className="mt-0.5 text-[11px] text-slate-700 leading-relaxed">{proj.description}</p>}
                  {proj.technologies && (
                    <p className="mt-0.5 text-[10.5px] text-slate-500">{proj.technologies}</p>
                  )}
                </div>
              ))}
          </div>
        </section>
      );
    }

    if (
      sectionKey === 'additional' &&
      (additional.awards || additional.volunteer || additional.publications || additional.interests || additional.references)
    ) {
      return (
        <section key="additional" className="print-avoid-break">
          <h2 className={headingCls} style={headingStyle}>
            {labels.additional}
          </h2>
          <div className="space-y-1 text-[11px] text-slate-700 leading-relaxed">
            {additional.awards && (
              <p>
                <span className="font-semibold text-slate-900">{labels.awards}: </span>
                {additional.awards}
              </p>
            )}
            {additional.volunteer && (
              <p>
                <span className="font-semibold text-slate-900">{labels.volunteer}: </span>
                {additional.volunteer}
              </p>
            )}
            {additional.publications && (
              <p>
                <span className="font-semibold text-slate-900">{labels.publications}: </span>
                {additional.publications}
              </p>
            )}
            {additional.interests && (
              <p>
                <span className="font-semibold text-slate-900">{labels.interests}: </span>
                {additional.interests}
              </p>
            )}
            {additional.references && (
              <p>
                <span className="font-semibold text-slate-900">{labels.references}: </span>
                {additional.references}
              </p>
            )}
          </div>
        </section>
      );
    }

    return null;
  };

  const contactItems = [
    personal.email,
    personal.phone,
    personal.location,
    personal.linkedinUrl ? personal.linkedinUrl.replace(/^https?:\/\//, '') : '',
    personal.websiteUrl ? personal.websiteUrl.replace(/^https?:\/\//, '') : '',
  ].filter(Boolean);

  // Two-column sidebar / creative template layout
  if (layout === 'sidebar' || layout === 'creative') {
    const isCreative = layout === 'creative';
    const sideBg = isCreative ? `${accent}10` : '#f8fafc';
    const mainSections = order.filter((k) => !['skills', 'education', 'additional'].includes(k));
    const sideSections = order.filter((k) => ['skills', 'education', 'additional'].includes(k));

    return (
      <div
        className="a4-page bg-white text-slate-900 w-full min-h-[1123px] shadow-md border border-slate-200 overflow-hidden"
        style={{ fontFamily }}
      >
        <div
          className="px-9 py-7 text-white flex items-center justify-between gap-6"
          style={{ backgroundColor: accent }}
        >
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold tracking-tight leading-tight">
              {personal.fullName || 'Your Name'}
            </h1>
            <p className="mt-1 text-sm text-white/85">{personal.professionalTitle || 'Professional Title'}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/80">
              {contactItems.map((item, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span aria-hidden="true">·</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
          {personal.profilePhoto && personal.showPhoto !== false && (
            <div
              className={`${getPhotoDimensionsCss(personal.photoShape || '3x4', 'md')} overflow-hidden border-2 border-white/30 shrink-0`}
              style={personal.photoBg ? { backgroundColor: personal.photoBg } : undefined}
            >
              <img
                src={personal.profilePhoto}
                alt={personal.fullName || 'Pas foto'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-12 min-h-[920px]">
          <div className={`col-span-8 p-8 ${space.section}`}>{mainSections.map(renderSection)}</div>
          <aside className={`col-span-4 p-7 border-l border-slate-100 ${space.section}`} style={{ backgroundColor: sideBg }}>
            {sideSections.map(renderSection)}
          </aside>
        </div>
      </div>
    );
  }

  // Academic / Executive / Corporate / Minimal / ATS Single-column A4
  return (
    <div
      className={`a4-page bg-white text-slate-900 w-full min-h-[1123px] shadow-md border border-slate-200 ${space.pad}`}
      style={{ fontFamily }}
    >
      <header
        className={`mb-6 pb-5 ${
          layout === 'executive'
            ? 'border-b-2 text-center'
            : layout === 'ats'
            ? 'border-b border-slate-900'
            : 'border-b border-slate-200'
        }`}
        style={layout === 'executive' ? { borderColor: accent } : undefined}
      >
        <div className={`flex ${layout === 'executive' ? 'flex-col items-center' : 'items-center justify-between'} gap-4`}>
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-slate-900 leading-tight">
              {personal.fullName || 'Your Name'}
            </h1>
            <p className="mt-1 text-sm font-medium" style={{ color: layout === 'ats' ? '#334155' : accent }}>
              {personal.professionalTitle || 'Professional Title'}
            </p>
            <div
              className={`mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 ${
                layout === 'executive' ? 'justify-center' : ''
              }`}
            >
              {contactItems.map((item, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span aria-hidden="true">·</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
          {personal.profilePhoto && personal.showPhoto !== false && layout !== 'ats' && (
            <div
              className={`${getPhotoDimensionsCss(personal.photoShape || '3x4', 'md')} overflow-hidden border border-slate-200 shrink-0 ${
                layout === 'executive' ? 'order-first mb-1' : ''
              }`}
              style={personal.photoBg ? { backgroundColor: personal.photoBg } : undefined}
            >
              <img
                src={personal.profilePhoto}
                alt={personal.fullName || 'Pas foto'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          )}
        </div>
      </header>

      <div className={space.section}>{order.map(renderSection)}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cover Letter A4 Renderer (Supports all 3 Cover Letter templates)
// ---------------------------------------------------------------------------
function CoverLetterRenderer({
  doc,
  accent,
  fontFamily,
  space,
  isId,
  layout,
}: {
  doc: DocumentRecord;
  accent: string;
  fontFamily: string;
  space: { section: string; pad: string; line: string };
  isId: boolean;
  layout: string;
}) {
  const { profile, coverLetter } = doc.content;
  const { personal } = profile;
  const cl = coverLetter;

  const salutation = cl?.hiringManager?.trim()
    ? isId
      ? `Kepada Yth. ${cl.hiringManager},`
      : `Dear ${cl.hiringManager},`
    : isId
    ? 'Kepada Yth. Tim Rekrutmen,'
    : 'Dear Hiring Manager,';

  const signOff = isId ? 'Hormat saya,' : 'Sincerely,';

  return (
    <div
      className={`a4-page bg-white text-slate-900 w-full min-h-[1123px] shadow-md border border-slate-200 ${space.pad} flex flex-col`}
      style={{ fontFamily }}
    >
      <header
        className={`pb-6 mb-8 ${layout === 'executive' ? 'border-b-2' : 'border-b border-slate-200'}`}
        style={layout === 'executive' ? { borderColor: accent } : undefined}
      >
        <h1 className="text-[26px] font-bold tracking-tight" style={{ color: layout === 'minimal' ? '#0f172a' : accent }}>
          {cl?.applicantName || personal.fullName || 'Applicant Name'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{personal.professionalTitle}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
          {[personal.email, personal.phone, personal.location].filter(Boolean).map((item, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span aria-hidden="true">·</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </div>
      </header>

      <div className="mb-7 space-y-1 text-[12px] text-slate-700">
        <p className="text-slate-500 mb-4">{cl?.date || new Date().toLocaleDateString()}</p>
        <p className="font-semibold text-slate-900">{cl?.hiringManager || (isId ? 'Tim Rekrutmen' : 'Hiring Team')}</p>
        <p>{cl?.targetCompany || 'Target Company'}</p>
        {cl?.jobPosition && (
          <p className="mt-2 font-medium" style={{ color: accent }}>
            {isId ? `Perihal: Lamaran ${cl.jobPosition}` : `Re: Application for ${cl.jobPosition}`}
          </p>
        )}
      </div>

      <article className={`flex-1 space-y-4 text-[12.5px] text-slate-800 ${space.line}`}>
        <p className="font-medium">{salutation}</p>
        {cl?.openingParagraph && <p>{cl.openingParagraph}</p>}
        {cl?.experienceParagraph && <p>{cl.experienceParagraph}</p>}
        {cl?.alignmentParagraph && <p>{cl.alignmentParagraph}</p>}
        {cl?.closingParagraph && <p>{cl.closingParagraph}</p>}
      </article>

      <footer className="mt-10 pt-4 print-avoid-break">
        <p className="text-[12.5px] text-slate-700">{signOff}</p>
        <p className="mt-8 text-[14px] font-semibold text-slate-900">
          {cl?.applicantName || personal.fullName || 'Applicant Name'}
        </p>
        {personal.email && <p className="text-[11px] text-slate-500">{personal.email}</p>}
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Personal Portfolio Renderer (Supports all 5 Portfolio templates)
// ---------------------------------------------------------------------------
function PortfolioRenderer({
  doc,
  accent,
  fontFamily,
  space,
  isId,
  layout,
}: {
  doc: DocumentRecord;
  accent: string;
  fontFamily: string;
  space: { section: string; pad: string; line: string };
  isId: boolean;
  layout: string;
}) {
  const { profile, portfolio } = doc.content;
  const { personal, skills, experience, projects, education } = profile;
  const hidden = new Set(doc.hiddenSections || []);
  const isDarkHero = layout === 'sidebar';

  const t = isId
    ? {
        about: 'Tentang Saya',
        skills: 'Keahlian',
        projects: 'Proyek Pilihan',
        experience: 'Pengalaman',
        education: 'Pendidikan',
        contact: 'Kontak',
      }
    : {
        about: 'About Me',
        skills: 'Core Skills',
        projects: 'Featured Projects',
        experience: 'Experience',
        education: 'Education',
        contact: 'Contact',
      };

  return (
    <div
      className="a4-page bg-white text-slate-900 w-full shadow-md border border-slate-200 overflow-hidden"
      style={{ fontFamily }}
    >
      {/* Hero */}
      {!hidden.has('hero') && (
        <section
          className={`px-9 py-10 sm:px-12 sm:py-12 ${isDarkHero ? 'bg-slate-950 text-white' : 'border-b border-slate-200'}`}
          style={!isDarkHero ? { backgroundColor: `${accent}08` } : undefined}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="max-w-xl">
              <p
                className="text-xs font-medium mb-3"
                style={{ color: isDarkHero ? '#a5b4fc' : accent }}
              >
                {personal.fullName || 'Your Name'} · {personal.professionalTitle || 'Professional'}
                {portfolio?.availability ? ` · ${portfolio.availability}` : ''}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">
                {portfolio?.headline || personal.professionalTitle || 'Crafting clear, impactful work.'}
              </h1>
              <p className={`mt-3 text-sm leading-relaxed ${isDarkHero ? 'text-slate-300' : 'text-slate-600'}`}>
                {portfolio?.subheadline || personal.summary}
              </p>
            </div>
            {personal.profilePhoto && personal.showPhoto !== false && (
              <div
                className={`${getPhotoDimensionsCss(personal.photoShape || '3x4', 'lg')} overflow-hidden border border-slate-200/40 shrink-0`}
                style={personal.photoBg ? { backgroundColor: personal.photoBg } : undefined}
              >
                <img
                  src={personal.profilePhoto}
                  alt={personal.fullName || 'Pas foto'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            )}
          </div>
        </section>
      )}

      <div className={`px-9 py-8 sm:px-12 sm:py-10 ${space.section}`}>
        {/* About */}
        {!hidden.has('about') && (portfolio?.aboutMe || personal.summary) && (
          <section className="print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-2.5" style={{ color: accent }}>
              {t.about}
            </h2>
            <p className={`text-sm text-slate-700 max-w-2xl ${space.line}`}>{portfolio?.aboutMe || personal.summary}</p>
          </section>
        )}

        {/* Skills */}
        {!hidden.has('skills') && (skills.technical.length > 0 || skills.soft.length > 0) && (
          <section className="print-avoid-break border-t border-slate-100 pt-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-3" style={{ color: accent }}>
              {t.skills}
            </h2>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-700">
              {[...skills.technical, ...skills.soft].map((skill, i) => (
                <span key={i} className="font-medium text-slate-800">
                  {skill}
                  {i < skills.technical.length + skills.soft.length - 1 ? <span className="ml-4 text-slate-300">/</span> : null}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Projects */}
        {!hidden.has('projects') && projects.some((p) => p.name) && (
          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-4" style={{ color: accent }}>
              {t.projects}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {projects
                .filter((p) => p.name)
                .map((proj) => (
                  <article key={proj.id} className="print-avoid-break rounded-xl border border-slate-200 overflow-hidden bg-white">
                    {proj.imageUrl ? (
                      <img
                        src={proj.imageUrl}
                        alt={proj.name}
                        referrerPolicy="no-referrer"
                        className="h-36 w-full object-cover border-b border-slate-100"
                      />
                    ) : (
                      <div
                        className="h-24 w-full flex items-end p-4 border-b border-slate-100"
                        style={{ background: `linear-gradient(135deg, ${accent}14, ${accent}06)` }}
                      >
                        <span className="text-xs font-medium" style={{ color: accent }}>
                          {proj.technologies || 'Selected Work'}
                        </span>
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{proj.name}</h3>
                          {proj.role && <p className="text-xs text-slate-500 mt-0.5">{proj.role}</p>}
                        </div>
                        {safeHref(proj.url) && (
                          <a
                            href={safeHref(proj.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-slate-800"
                            aria-label="Open project"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      {proj.description && <p className="mt-2 text-xs text-slate-600 leading-relaxed">{proj.description}</p>}
                      {proj.technologies && proj.imageUrl && (
                        <p className="mt-2 text-[11px] text-slate-400">{proj.technologies}</p>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          </section>
        )}

        {/* Experience */}
        {!hidden.has('experience') && experience.some((e) => e.company || e.jobTitle) && (
          <section className="border-t border-slate-100 pt-6 print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-3" style={{ color: accent }}>
              {t.experience}
            </h2>
            <div className="space-y-3">
              {experience
                .filter((e) => e.company || e.jobTitle)
                .map((exp) => (
                  <div key={exp.id} className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-2.5 last:border-0">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{exp.jobTitle}</p>
                      <p className="text-xs text-slate-600">{exp.company}</p>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {exp.startDate} — {exp.isCurrent ? (isId ? 'Sekarang' : 'Present') : exp.endDate}
                    </span>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* Education */}
        {!hidden.has('education') && education.some((e) => e.institution || e.degree) && (
          <section className="border-t border-slate-100 pt-6 print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-3" style={{ color: accent }}>
              {t.education}
            </h2>
            <div className="space-y-2">
              {education
                .filter((e) => e.institution || e.degree)
                .map((edu) => (
                  <div key={edu.id} className="flex items-baseline justify-between gap-4 text-xs">
                    <span className="font-medium text-slate-800">
                      {edu.degree}
                      {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''} — {edu.institution}
                    </span>
                    <span className="text-slate-500 tabular-nums shrink-0">{edu.endDate}</span>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* Contact */}
        {!hidden.has('contact') && (
          <footer className="border-t border-slate-200 pt-6 print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] mb-3" style={{ color: accent }}>
              {t.contact}
            </h2>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
              {personal.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {personal.email}
                </span>
              )}
              {personal.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {personal.phone}
                </span>
              )}
              {personal.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {personal.location}
                </span>
              )}
              {safeHref(personal.linkedinUrl) && (
                <a
                  href={safeHref(personal.linkedinUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 underline"
                >
                  <Linkedin className="h-3.5 w-3.5 text-slate-400" />
                  LinkedIn
                </a>
              )}
              {safeHref(personal.websiteUrl) && (
                <a
                  href={safeHref(personal.websiteUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 underline"
                >
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  Website
                </a>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
