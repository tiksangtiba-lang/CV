import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  FileDown,
  FileText,
  Globe,
  LayoutTemplate,
  Mail,
  Moon,
  Sparkles,
  Sun,
  UserCircle2,
} from 'lucide-react';
import { TEMPLATES } from '../data/templates';
import { TemplateThumbnail } from '../components/documents/TemplateThumbnail';
import { Button, Modal } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import type { DocumentType } from '../types/cvforge';

const HERO_IMAGE = '/src/assets/images/hero_cvforge_workspace_1798552938321.jpg';

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Raka Mahendra',
    role: 'Product Designer',
    company: 'Sinar Studio (Sample)',
    quote:
      'Turning three years of project notes into a clean two-column A4 resume and matching portfolio took one afternoon instead of a full weekend.',
  },
  {
    name: 'Clara Tanoto',
    role: 'Operations Analyst',
    company: 'Meridian Logistics (Sample)',
    quote:
      'The AI writing tool kept every fact accurate and refused to make up metrics I did not provide. My cover letters finally sound like me.',
  },
  {
    name: 'Dimas Wijaya',
    role: 'Frontend Engineer',
    company: 'Karsa Systems (Sample)',
    quote:
      'Switching between the ATS-friendly CV and the developer portfolio without retyping any experience details saved hours during job applications.',
  },
];

export function LandingPage() {
  const { user, theme, toggleTheme, language, setLanguage, t } = useApp();
  const navigate = useNavigate();
  const [templateTab, setTemplateTab] = useState<DocumentType>('cv');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const visibleTemplates = TEMPLATES.filter((item) => item.category === templateTab).slice(0, 4);

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0b1120]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#1e2a5a] dark:text-white whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            CVForge AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('navHome')}
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('navFeatures')}
            </a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('navTemplates')}
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('navPricing')}
            </a>
            <Link
              to={user ? '/dashboard' : '/auth'}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {user ? t('dashOverview') : t('navLogin')}
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Button size="sm" onClick={() => navigate(user ? '/dashboard' : '/auth?mode=register')}>
              {user ? 'Open Dashboard' : t('navGetStarted')}
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="home" className="mx-auto max-w-6xl px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300 mb-4">
                {t('tagline')}
              </p>
              <h1
                className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.5rem)' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="mt-6 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                {t('heroSubtitle')}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={() => navigate(user ? '/dashboard/create' : '/auth')}>
                  {t('heroPrimaryCta')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <a
                  href="#templates"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {t('heroSecondaryCta')}
                </a>
              </div>
              <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                15 curated templates · English &amp; Bahasa Indonesia · Vector A4 PDF export
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Printed A4 resume and cover letter laid neatly on a bright minimalist oak desk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover min-h-[300px] lg:min-h-[420px]"
                  />
                ) : (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-indigo-50 p-10 text-center dark:from-slate-900 dark:to-indigo-950">
                    <FileText className="h-10 w-10 text-[#1e2a5a] dark:text-indigo-300 mb-3" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      Live A4 Resume, Portfolio &amp; Cover Letter Studio
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Feature Showcase */}
        <section id="features" className="border-t border-slate-200/80 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Six focused tools for every stage of an application.
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Enter your career history once and reuse it cleanly across CVs, personal portfolios, and tailored cover letters.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
                <Sparkles className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">01. AI Resume Generator</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  Generate professional summaries, sharpen responsibility bullets, organize skills, and extract ATS keywords strictly from the experience you actually entered — with zero invented employers or metrics.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
                <Globe className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">02. Portfolio Builder</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Turn your profile and project screenshots into responsive personal portfolios with custom color themes.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
                <Mail className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">03. Cover Letter Generator</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Match a target job description in five tones — professional, formal, confident, friendly, or concise.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
                <UserCircle2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">04. Smart Writing Assistant</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Refine grammar and clarity inside every form field with one-click English or Bahasa Indonesia rewriting.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
                <LayoutTemplate className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">05. Professional Templates</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Switch between 15 structured templates across CV, portfolio, and cover letter formats without losing text.
                </p>
              </div>

              <div className="md:col-span-3 rounded-xl border border-slate-200 bg-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2.5 mb-2">
                    <FileDown className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">06. Instant Vector A4 PDF Export</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Export directly from the live A4 preview with consistent margins, multi-page breaks, selectable text, and automatic filenames like <span className="font-mono text-xs text-slate-800 dark:text-slate-200">FullName_CV.pdf</span>.
                  </p>
                </div>
                <Button variant="outline" onClick={() => navigate('/auth')}>
                  Try the Editor
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-xl mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">How It Works</h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300">From rough career notes to a finished PDF in five straightforward steps.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 border-t border-slate-200 pt-8 dark:border-slate-800">
            {[
              ['01', 'Enter your information', 'Complete the 6-step profile wizard covering education, roles, skills, and projects.'],
              ['02', 'Choose document type', 'Pick a CV, personal portfolio, or tailored cover letter.'],
              ['03', 'Generate with AI', 'Polish prose, align to a job description, and extract ATS keywords.'],
              ['04', 'Customize design', 'Switch templates, accent colors, fonts, spacing, and visible sections live.'],
              ['05', 'Download PDF', 'Save crisp A4 pages directly to your computer with proper naming.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="space-y-2">
                <p className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">{num}.</p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Template Preview Section */}
        <section id="templates" className="border-t border-slate-200/80 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Template Preview</h2>
                <p className="mt-2 text-slate-600 dark:text-slate-300">Clean, print-ready structures built for readability across industries.</p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800 self-start">
                {(
                  [
                    ['cv', 'CV Templates (7)'],
                    ['portfolio', 'Portfolios (5)'],
                    ['cover_letter', 'Cover Letters (3)'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setTemplateTab(value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      templateTab === value
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {visibleTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="group rounded-xl border border-slate-200 bg-white p-4 flex flex-col dark:border-slate-800 dark:bg-slate-900"
                >
                  <TemplateThumbnail template={tpl} />
                  <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">{tpl.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 flex-1">
                    {language === 'id' ? tpl.descriptionId : tpl.description}
                  </p>
                  <button
                    onClick={() => navigate('/auth')}
                    className="mt-4 text-left text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                  >
                    Use this template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials (Explicitly labeled sample/demo content) */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-10">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Early Reader Perspectives</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Sample / demo testimonials for preview</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-slate-200 pt-8 dark:border-slate-800">
            {SAMPLE_TESTIMONIALS.map((item) => (
              <blockquote key={item.name} className="flex flex-col justify-between gap-6">
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">“{item.quote}”</p>
                <footer>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.role} · {item.company}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t border-slate-200/80 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-4xl px-6">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Simple Pricing</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Billing checkout is not enabled yet. All core workspace features can be explored in Demo Mode today.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col justify-between dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Free</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">For individual job seekers starting out</p>
                  <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    $0 <span className="text-sm font-normal text-slate-500">/ month</span>
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Up to 5 saved documents</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />All 15 CV, Portfolio &amp; Letter templates</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />AI writing assistance (EN / ID)</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Vector A4 PDF export</li>
                  </ul>
                </div>
                <Button variant="outline" className="mt-8 w-full" onClick={() => navigate('/auth?mode=register')}>
                  Start Free
                </Button>
              </div>

              <div className="rounded-xl border border-[#1e2a5a]/30 bg-white p-8 flex flex-col justify-between dark:border-indigo-500/40 dark:bg-slate-900">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Pro (Planned)</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">For active candidates &amp; career coaches</p>
                  <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    $12 <span className="text-sm font-normal text-slate-500">/ month</span>
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Unlimited tailored CV &amp; cover letter versions</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Extended version history snapshots</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Dedicated database sync (PostgreSQL / Supabase)</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-indigo-600 shrink-0" />Custom hosted portfolio URLs</li>
                  </ul>
                </div>
                <Button className="mt-8 w-full" disabled>
                  Payment Not Configured
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-sm font-bold text-[#1e2a5a] dark:text-white">CVForge AI</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('tagline')} · contact@cvforge.example.com
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
            <button onClick={() => setLegalModal('privacy')} className="hover:text-slate-900 dark:hover:text-white">
              Privacy Policy
            </button>
            <button onClick={() => setLegalModal('terms')} className="hover:text-slate-900 dark:hover:text-white">
              Terms of Service
            </button>
            <button
              onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              {language === 'en' ? 'Bahasa Indonesia' : 'English'}
            </button>
            <button
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white"
              aria-label="Toggle light and dark theme"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
          </div>
        </div>
      </footer>

      <Modal
        open={legalModal === 'privacy'}
        title="Privacy Policy"
        onClose={() => setLegalModal(null)}
      >
        <p className="leading-relaxed">
          CVForge AI processes career details strictly to generate, edit, and export your documents. API keys and Google Sheets service account credentials remain server-side and are never transmitted to the browser. In Demo Mode, records are stored only in temporary server memory and clear when the server restarts.
        </p>
      </Modal>

      <Modal
        open={legalModal === 'terms'}
        title="Terms of Service"
        onClose={() => setLegalModal(null)}
      >
        <p className="leading-relaxed">
          You retain full ownership of all text and documents created inside CVForge AI. Always review AI-assisted drafts before submitting job applications to confirm complete accuracy. Paid subscriptions are not active in this build.
        </p>
      </Modal>
    </div>
  );
}
