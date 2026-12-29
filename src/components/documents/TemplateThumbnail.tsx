import type { TemplateDefinition } from '../../types/cvforge';

export function TemplateThumbnail({ template }: { template: TemplateDefinition }) {
  const accent = template.defaultColor;

  if (template.category === 'cover_letter') {
    return (
      <div className="aspect-[210/250] w-full rounded-lg border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between overflow-hidden dark:border-slate-700">
        <div>
          <div className="h-2.5 w-24 rounded-sm" style={{ backgroundColor: accent }} />
          <div className="mt-1.5 h-1.5 w-32 rounded-sm bg-slate-200" />
          <div className="mt-3 h-px w-full bg-slate-200" />
          <div className="mt-4 space-y-1.5">
            <div className="h-1.5 w-16 rounded-sm bg-slate-300" />
            <div className="h-1.5 w-24 rounded-sm bg-slate-200" />
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="h-1.5 w-full rounded-sm bg-slate-200" />
            <div className="h-1.5 w-11/12 rounded-sm bg-slate-200" />
            <div className="h-1.5 w-4/5 rounded-sm bg-slate-200" />
            <div className="h-1.5 w-full rounded-sm bg-slate-200 mt-3" />
            <div className="h-1.5 w-10/12 rounded-sm bg-slate-200" />
          </div>
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-12 rounded-sm bg-slate-300" />
          <div className="h-2 w-20 rounded-sm" style={{ backgroundColor: accent }} />
        </div>
      </div>
    );
  }

  if (template.category === 'portfolio') {
    return (
      <div className="aspect-[210/250] w-full rounded-lg border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col dark:border-slate-700">
        <div
          className="p-4 text-white"
          style={{
            backgroundColor: template.layout === 'sidebar' ? '#0f172a' : `${accent}14`,
            color: template.layout === 'sidebar' ? '#fff' : accent,
          }}
        >
          <div className="h-1.5 w-14 rounded-sm opacity-60" style={{ backgroundColor: 'currentColor' }} />
          <div className="mt-2 h-2.5 w-28 rounded-sm" style={{ backgroundColor: 'currentColor' }} />
          <div className="mt-1.5 h-1.5 w-20 rounded-sm opacity-50" style={{ backgroundColor: 'currentColor' }} />
        </div>
        <div className="p-3.5 grid grid-cols-2 gap-2 flex-1">
          <div className="rounded border border-slate-200 bg-slate-50 p-2">
            <div className="h-8 rounded-sm mb-2" style={{ backgroundColor: `${accent}20` }} />
            <div className="h-1.5 w-3/4 rounded-sm bg-slate-300" />
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2">
            <div className="h-8 rounded-sm mb-2 bg-slate-200" />
            <div className="h-1.5 w-2/3 rounded-sm bg-slate-300" />
          </div>
          <div className="col-span-2 pt-1 space-y-1.5">
            <div className="h-1.5 w-full rounded-sm bg-slate-200" />
            <div className="h-1.5 w-5/6 rounded-sm bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  // CV thumbnail variants
  if (template.layout === 'sidebar' || template.layout === 'creative') {
    return (
      <div className="aspect-[210/250] w-full rounded-lg border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col dark:border-slate-700">
        <div className="px-3.5 py-3" style={{ backgroundColor: accent }}>
          <div className="h-2.5 w-20 rounded-sm bg-white/95" />
          <div className="mt-1 h-1.5 w-14 rounded-sm bg-white/60" />
        </div>
        <div className="flex-1 grid grid-cols-12">
          <div className="col-span-8 p-3 space-y-2">
            <div className="h-1.5 w-12 rounded-sm" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
            <div className="h-1.5 w-14 rounded-sm mt-2" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
          </div>
          <div
            className="col-span-4 p-2.5 space-y-2 border-l border-slate-100"
            style={{ backgroundColor: template.layout === 'creative' ? `${accent}10` : '#f8fafc' }}
          >
            <div className="h-1.5 w-10 rounded-sm bg-slate-400" />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="aspect-[210/250] w-full rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-3 overflow-hidden dark:border-slate-700">
      <div className={template.layout === 'executive' ? 'text-center flex flex-col items-center' : ''}>
        <div className="h-2.5 w-24 rounded-sm" style={{ backgroundColor: template.layout === 'ats' ? '#0f172a' : accent }} />
        <div className="mt-1 h-1.5 w-16 rounded-sm bg-slate-300" />
      </div>
      <div className="h-px w-full" style={{ backgroundColor: template.layout === 'executive' ? accent : '#e2e8f0' }} />
      <div className="space-y-1.5">
        <div className="h-1.5 w-14 rounded-sm" style={{ backgroundColor: template.layout === 'minimal' ? '#94a3b8' : accent }} />
        <div className="h-1 w-full rounded-sm bg-slate-200" />
        <div className="h-1 w-11/12 rounded-sm bg-slate-200" />
      </div>
      <div className="space-y-1.5">
        <div className="h-1.5 w-16 rounded-sm" style={{ backgroundColor: template.layout === 'minimal' ? '#94a3b8' : accent }} />
        <div className="h-1 w-full rounded-sm bg-slate-200" />
        <div className="h-1 w-10/12 rounded-sm bg-slate-200" />
        <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
      </div>
      <div className="space-y-1.5">
        <div className="h-1.5 w-12 rounded-sm" style={{ backgroundColor: template.layout === 'minimal' ? '#94a3b8' : accent }} />
        <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
      </div>
    </div>
  );
}
