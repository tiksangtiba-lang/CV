import React, { useRef, useState } from 'react';
import { Camera, Eye, EyeOff, Trash2, Upload } from 'lucide-react';
import { getPhotoDimensionsCss, PAS_FOTO_BACKDROPS, processImageFile } from '../../lib/image';
import type { AppLanguage, PhotoShape } from '../../types/cvforge';

interface PasFotoUploaderProps {
  photo: string;
  shape?: PhotoShape;
  bg?: string;
  showPhoto?: boolean;
  language: AppLanguage;
  compact?: boolean;
  onChange: (patch: {
    profilePhoto?: string;
    photoShape?: PhotoShape;
    photoBg?: string;
    showPhoto?: boolean;
  }) => void;
  onError?: (msg: string) => void;
  onSuccess?: (msg: string) => void;
}

export function PasFotoUploader({
  photo,
  shape = '3x4',
  bg = '',
  showPhoto = true,
  language,
  compact = false,
  onChange,
  onError,
  onSuccess,
}: PasFotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const isId = language === 'id';

  const handleFile = async (file?: File) => {
    if (!file) return;
    setProcessing(true);
    try {
      const processed = await processImageFile(file, {
        maxWidth: 640,
        maxHeight: 850,
        keepTransparency: file.type === 'image/png',
      });
      onChange({ profilePhoto: processed, showPhoto: true, photoShape: shape });
      onSuccess?.(isId ? 'Pas foto berhasil ditambahkan.' : 'Photo uploaded successfully.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : isId ? 'Gagal memproses foto.' : 'Could not process image.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/30 ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        {/* Live Pas Foto Preview Frame */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          aria-label={isId ? 'Unggah pas foto' : 'Upload portrait photo'}
          style={bg ? { backgroundColor: bg } : undefined}
          className={`relative shrink-0 overflow-hidden cursor-pointer border transition-colors flex items-center justify-center ${getPhotoDimensionsCss(
            shape,
            compact ? 'sm' : 'md',
          )} ${
            dragging
              ? 'border-indigo-500 ring-2 ring-indigo-500/30'
              : photo
              ? 'border-slate-300 dark:border-slate-600'
              : 'border-dashed border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900 hover:border-indigo-400'
          }`}
        >
          {photo ? (
            <img
              src={photo}
              alt={isId ? 'Pratinjau pas foto' : 'Portrait photo preview'}
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover object-top ${!showPhoto ? 'opacity-35 grayscale' : ''}`}
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-2 text-center text-slate-400">
              <Camera className="h-5 w-5 mb-1" />
              <span className="text-[10px] leading-tight">{isId ? 'Pas Foto' : 'Add Photo'}</span>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {isId ? 'Pas Foto (Opsional)' : 'Portrait / ID Photo (Optional)'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isId
                  ? 'Mendukung rasio 3×4, PNG/JPG/WebP. Otomatis disesuaikan untuk PDF.'
                  : 'Supports 3×4 ID portrait ratio, PNG/JPG/WebP. Auto-sized for PDF.'}
              </p>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {processing
                  ? isId
                    ? 'Memproses...'
                    : 'Processing...'
                  : photo
                  ? isId
                    ? 'Ganti Pas Foto'
                    : 'Replace Photo'
                  : isId
                  ? 'Unggah Pas Foto'
                  : 'Upload Photo'}
              </span>
            </button>

            {photo && (
              <>
                <button
                  type="button"
                  onClick={() => onChange({ showPhoto: !showPhoto })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  title={showPhoto ? (isId ? 'Sembunyikan di dokumen' : 'Hide in document') : isId ? 'Tampilkan di dokumen' : 'Show in document'}
                >
                  {showPhoto ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{showPhoto ? (isId ? 'Tampil' : 'Visible') : isId ? 'Tersembunyi' : 'Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ profilePhoto: '' })}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isId ? 'Hapus' : 'Remove'}</span>
                </button>
              </>
            )}
          </div>

          {photo && (
            <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
              {/* Frame Shape */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{isId ? 'Bingkai:' : 'Frame:'}</span>
                <div className="inline-flex rounded-md bg-slate-200/70 p-0.5 dark:bg-slate-800">
                  {(
                    [
                      ['3x4', '3×4'],
                      ['square', isId ? 'Kotak' : '1:1'],
                      ['circle', isId ? 'Bulat' : 'Round'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChange({ photoShape: val })}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        shape === val
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Backdrop Tint (great for PNG pas foto) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{isId ? 'Latar:' : 'Bg:'}</span>
                <div className="flex items-center gap-1">
                  {PAS_FOTO_BACKDROPS.map((item) => (
                    <button
                      key={item.id || 'orig'}
                      type="button"
                      title={isId ? item.labelId : item.label}
                      onClick={() => onChange({ photoBg: item.id })}
                      className={`h-5 w-5 rounded border transition-transform ${
                        bg === item.id
                          ? 'border-indigo-600 ring-1 ring-indigo-500 scale-110'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={
                        item.id
                          ? { backgroundColor: item.color }
                          : {
                              backgroundImage:
                                'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                              backgroundSize: '8px 8px',
                              backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                            }
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
