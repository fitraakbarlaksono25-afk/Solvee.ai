import React from 'react';
import { ArrowRight, Bot, X } from 'lucide-react';
import { useWorkspaceSettings } from '../utils/i18n';

export interface LiveThreadToastData {
  id: string;
  authorHandle: string;
  ticker: string;
  bias: string;
  title: string;
}

interface LiveThreadToastProps {
  toast: LiveThreadToastData | null;
  onOpenThread: () => void;
  onDismiss: () => void;
}

export const LiveThreadToast: React.FC<LiveThreadToastProps> = ({
  toast,
  onOpenThread,
  onDismiss,
}) => {
  const { language } = useWorkspaceSettings();
  if (!toast) return null;

  const isBear = toast.bias === 'BEARISH';
  const isBull = toast.bias === 'BULLISH';

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3.5 space-y-2.5 animate-in fade-in slide-in-from-bottom-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              {language === 'en' ? 'New Auto AI Thread' : 'Thread AI Baru (Otomatis)'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
              @{toast.authorHandle}
              {toast.ticker ? ` · ${toast.ticker}` : ''}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
        {toast.title}
      </p>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span
          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
            isBull
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : isBear
              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {toast.bias || 'NEUTRAL'}
        </span>
        <button
          type="button"
          onClick={onOpenThread}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <span>{language === 'en' ? 'Open Thread' : 'Buka Diskusi'}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
