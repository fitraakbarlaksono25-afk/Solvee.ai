import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { CustomPageItem } from '../types/trading';

interface CustomPageViewProps {
  page: CustomPageItem;
  onBack: () => void;
}

export const CustomPageView: React.FC<CustomPageViewProps> = ({ page, onBack }) => {
  const blocks = page.content.split(/\n{2,}/);

  return (
    <article className="max-w-4xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <span>{page.category}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">/page/{page.slug}</span>
          {page.updatedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Diperbarui{' '}
                {new Date(page.updatedAt).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Pemindai</span>
        </button>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
          {page.title}
        </h1>
        {page.subtitle && (
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {page.subtitle}
          </p>
        )}
      </header>

      <div className="space-y-4 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
        {blocks.map((block, idx) => {
          const trimmed = block.trim();
          if (!trimmed) return null;

          if (trimmed.startsWith('## ')) {
            return (
              <h2
                key={idx}
                className="text-lg font-semibold text-slate-900 dark:text-slate-100 pt-2"
              >
                {trimmed.slice(3)}
              </h2>
            );
          }

          if (trimmed.startsWith('# ')) {
            return (
              <h2
                key={idx}
                className="text-xl font-bold text-slate-900 dark:text-slate-100 pt-2"
              >
                {trimmed.slice(2)}
              </h2>
            );
          }

          const lines = trimmed.split('\n');
          const isBulletList = lines.every((line) => line.trim().startsWith('- '));
          if (isBulletList) {
            return (
              <ul key={idx} className="list-disc pl-5 space-y-1.5">
                {lines.map((line, lIdx) => (
                  <li key={lIdx}>{line.trim().slice(2)}</li>
                ))}
              </ul>
            );
          }

          return (
            <p key={idx} className="whitespace-pre-line">
              {trimmed}
            </p>
          );
        })}
      </div>
    </article>
  );
};
