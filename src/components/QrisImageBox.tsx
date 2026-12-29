import React, { useState } from 'react';
import { QrCode, X, ZoomIn } from 'lucide-react';
import { sanitizeQrImageUrl } from '../lib/firebase';

interface QrisImageBoxProps {
  url?: string;
  label?: string;
  accountHolder?: string;
  compact?: boolean;
}

export const QrisImageBox: React.FC<QrisImageBoxProps> = ({
  url,
  label = 'Kode QRIS',
  accountHolder,
  compact = false,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const safeUrl = sanitizeQrImageUrl(url);
  if (!safeUrl) return null;

  if (loadFailed) {
    return (
      <div className="rounded-lg border border-amber-300/60 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
        <QrCode className="w-4 h-4 shrink-0" />
        <span>Gambar QRIS belum dapat dimuat. Pastikan file gambar masih tersedia.</span>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="group relative rounded-lg bg-white p-2 border border-slate-200 shadow-xs cursor-pointer overflow-hidden"
          title="Klik untuk memperbesar QRIS"
        >
          <img
            src={safeUrl}
            alt={label}
            onError={() => setLoadFailed(true)}
            className={`object-contain mx-auto ${compact ? 'max-h-36 max-w-36' : 'max-h-56 max-w-56'}`}
          />
          <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity">
            <ZoomIn className="w-3 h-3" />
            <span>Perbesar</span>
          </span>
        </button>
        <div className="text-center space-y-0.5">
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1">
            <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Pindai {label} via e-wallet / m-banking</span>
          </div>
          {accountHolder && (
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Merchant: {accountHolder}
            </div>
          )}
        </div>
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Perbesar ${label}`}
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative max-w-sm w-full rounded-2xl bg-white p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span>{label}</span>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                aria-label="Tutup tampilan perbesar QRIS"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-center">
              <img
                src={safeUrl}
                alt={label}
                className="w-full max-h-[65vh] object-contain"
              />
            </div>
            {accountHolder && (
              <p className="text-center text-xs text-slate-600">
                a.n. <strong className="text-slate-900">{accountHolder}</strong>
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};
