import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Download, FilePlus2, FileText, Globe, Mail, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { getTemplateById } from '../data/templates';
import { exportDocumentToPdf } from '../lib/pdf';
import { TemplateThumbnail } from '../components/documents/TemplateThumbnail';
import { Button } from '../components/ui/Primitives';
import type { DocumentRecord } from '../types/cvforge';

export function DashboardOverview() {
  const { user, documents, setDocuments, activity, isLoadingData, toast, language, t } = useApp();
  const navigate = useNavigate();

  const cvCount = documents.filter((d) => d.type === 'cv').length;
  const portfolioCount = documents.filter((d) => d.type === 'portfolio').length;
  const letterCount = documents.filter((d) => d.type === 'cover_letter').length;
  const recentDocs = documents.slice(0, 3);

  const handleDuplicate = async (doc: DocumentRecord) => {
    try {
      const res = await api.duplicateDocument(doc.id);
      setDocuments((prev) => [res.document, ...prev]);
      toast(`Duplicated "${doc.name}".`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not duplicate document.', 'error');
    }
  };

  const handleDelete = async (doc: DocumentRecord) => {
    try {
      await api.deleteDocument(doc.id);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      toast(`Deleted "${doc.name}".`, 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete document.', 'error');
    }
  };

  const handleDownload = async (doc: DocumentRecord) => {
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
    }
  };

  return (
    <div className="space-y-10">
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome, {user?.fullName?.split(' ')[0] || 'there'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your resumes, personal portfolios, and job application letters in one workspace.
          </p>
        </div>
        <Button onClick={() => navigate('/dashboard/create')}>
          <FilePlus2 className="h-4 w-4" />
          New Document
        </Button>
      </div>

      {/* Tabular Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {[
          { label: 'Total documents', value: documents.length },
          { label: 'CVs & resumes', value: cvCount },
          { label: 'Portfolios', value: portfolioCount },
          { label: 'Cover letters', value: letterCount },
        ].map((stat) => (
          <div key={stat.label} className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {isLoadingData ? '—' : stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Quick Create Actions */}
      <section>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/dashboard/create?type=cv"
            className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
          >
            <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('createCv')}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Build an ATS-friendly A4 resume with AI optimization.</p>
          </Link>
          <Link
            to="/dashboard/create?type=portfolio"
            className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
          >
            <Globe className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('createPortfolio')}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Showcase projects, skills, and bio in a responsive layout.</p>
          </Link>
          <Link
            to="/dashboard/create?type=cover_letter"
            className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
          >
            <Mail className="h-5 w-5 text-indigo-600 dark:text-indigo-400 mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('createCoverLetter')}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Generate a role-matched letter in your chosen tone.</p>
          </Link>
        </div>
      </section>

      {/* Recently Edited Documents */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recently Edited</h2>
          <Link to="/dashboard/documents" className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300">
            View all documents
          </Link>
        </div>

        {isLoadingData ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-xl border border-slate-200 bg-slate-100/70 animate-pulse dark:border-slate-800 dark:bg-slate-800/40" />
            ))}
          </div>
        ) : recentDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('noDocumentsTitle')}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{t('noDocumentsDesc')}</p>
            <Button size="sm" className="mt-4" onClick={() => navigate('/dashboard/create')}>
              Create first document
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentDocs.map((doc) => {
              const tpl = getTemplateById(doc.templateId);
              return (
                <article
                  key={doc.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    onClick={() => navigate(`/dashboard/editor/${doc.id}`)}
                    className="block text-left transition-opacity hover:opacity-90"
                  >
                    <TemplateThumbnail template={tpl} />
                  </button>
                  <div className="mt-3.5 flex-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {doc.type === 'cover_letter' ? 'Cover Letter' : doc.type === 'portfolio' ? 'Portfolio' : 'CV'}
                      {' · '}
                      <span className="tabular-nums">{new Date(doc.updatedAt).toLocaleDateString()}</span>
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white truncate">{doc.name}</h3>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      onClick={() => navigate(`/dashboard/editor/${doc.id}`)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {t('edit')}
                    </button>
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <button
                        onClick={() => handleDuplicate(doc)}
                        title={t('duplicate')}
                        aria-label={`Duplicate ${doc.name}`}
                        className="p-1 rounded hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDownload(doc)}
                        title={t('downloadPdf')}
                        aria-label={`Download ${doc.name} as PDF`}
                        className="p-1 rounded hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(doc)}
                        title={t('delete')}
                        aria-label={`Delete ${doc.name}`}
                        className="p-1 rounded hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Activity */}
      {activity.length > 0 && (
        <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Recent Activity</h2>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
            {activity.slice(0, 6).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-slate-700 dark:text-slate-300 truncate">
                  {item.activityType.replace(/_/g, ' ')} — <span className="font-medium text-slate-900 dark:text-white">{item.documentName || 'Document'}</span>
                </span>
                <span className="text-slate-400 tabular-nums shrink-0">
                  {new Date(item.timestamp).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
