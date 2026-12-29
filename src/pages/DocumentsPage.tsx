import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Download, FilePlus2, Pencil, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { getTemplateById } from '../data/templates';
import { exportDocumentToPdf } from '../lib/pdf';
import { TemplateThumbnail } from '../components/documents/TemplateThumbnail';
import { Button } from '../components/ui/Primitives';
import type { DocumentRecord, DocumentType } from '../types/cvforge';

export function DocumentsPage() {
  const { documents, setDocuments, isLoadingData, toast, language, t } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | DocumentType>('all');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    return documents.filter((doc) => {
      if (filter !== 'all' && doc.type !== filter) return false;
      if (search.trim() && !doc.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [documents, filter, search]);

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{t('dashDocuments')}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, duplicate, export, or continue editing your saved career documents.
          </p>
        </div>
        <Button onClick={() => navigate('/dashboard/create')}>
          <FilePlus2 className="h-4 w-4" />
          New Document
        </Button>
      </div>

      {/* Search + Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchDocuments')}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800 self-start">
          {(
            [
              ['all', t('allDocuments')],
              ['cv', 'CV'],
              ['portfolio', 'Portfolio'],
              ['cover_letter', 'Cover Letter'],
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

      {isLoadingData ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-xl border border-slate-200 bg-slate-100 animate-pulse dark:border-slate-800 dark:bg-slate-800/40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {documents.length === 0 ? t('noDocumentsTitle') : 'No matching documents'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {documents.length === 0 ? t('noDocumentsDesc') : 'Try clearing your search or selecting another document type.'}
          </p>
          <Button size="sm" className="mt-4" onClick={() => navigate('/dashboard/create')}>
            Create document
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((doc) => {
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
                    {tpl.name}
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
                      aria-label={`Download ${doc.name}`}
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
    </div>
  );
}
