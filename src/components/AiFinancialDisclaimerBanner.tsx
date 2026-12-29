import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useWorkspaceSettings } from '../utils/i18n';

interface AiFinancialDisclaimerBannerProps {
  onOpenRiskDisclosure?: () => void;
  className?: string;
  forceExpanded?: boolean;
}

const STORAGE_DISCLAIMER_KEY = 'bullscope_ai_financial_disclaimer_collapsed_v1';

export const AiFinancialDisclaimerBanner: React.FC<AiFinancialDisclaimerBannerProps> = ({
  onOpenRiskDisclosure,
  className = '',
  forceExpanded = false,
}) => {
  const { language } = useWorkspaceSettings();
  const isEn = language === 'en';

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (forceExpanded) return false;
    try {
      return localStorage.getItem(STORAGE_DISCLAIMER_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = (collapsed: boolean) => {
    setIsCollapsed(collapsed);
    try {
      localStorage.setItem(STORAGE_DISCLAIMER_KEY, collapsed ? 'true' : 'false');
    } catch {
      // Ignore localStorage quota errors
    }
  };

  if (isCollapsed && !forceExpanded) {
    return (
      <aside
        aria-label="AI Financial Disclaimer"
        className={`rounded-xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/40 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2.5 shadow-xs transition-all ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded-md bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5" />
          </span>
          <span className="font-bold text-amber-900 dark:text-amber-100 text-[11px] sm:text-xs shrink-0">
            {isEn ? 'AI Financial Disclaimer:' : 'Disclaimer Finansial Berbasis AI:'}
          </span>
          <p className="truncate text-[11px] text-amber-800/90 dark:text-amber-200/90">
            {isEn
              ? 'All financial information & education on this platform is AI-based and may contain inaccuracies. Always verify with certified sources.'
              : 'Seluruh informasi & edukasi keuangan di website ini berbasis AI dan dapat keliru. Selalu konfirmasi dengan sumber resmi yang terverifikasi.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium ml-auto">
          {onOpenRiskDisclosure && (
            <button
              type="button"
              onClick={onOpenRiskDisclosure}
              className="text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 underline underline-offset-2 transition-colors cursor-pointer"
            >
              {isEn ? 'Risk Disclosure' : 'Pengungkapan Risiko'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleToggleCollapse(false)}
            className="px-2 py-1 rounded-md bg-amber-200/80 hover:bg-amber-300 dark:bg-amber-900/60 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-100 font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
            title={isEn ? 'Expand disclaimer details' : 'Buka rincian lengkap disclaimer'}
          >
            <span>{isEn ? 'Read Details' : 'Buka Rincian'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="AI Financial and Educational Disclaimer"
      className={`rounded-xl border border-amber-300 dark:border-amber-700/80 bg-gradient-to-r from-amber-50/95 via-amber-50/70 to-orange-50/60 dark:from-amber-950/50 dark:via-slate-900 dark:to-amber-950/30 p-4 sm:p-5 shadow-sm text-xs space-y-3 relative overflow-hidden transition-all ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 dark:bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white font-mono text-[10px] font-bold tracking-wide uppercase shadow-2xs">
                {isEn ? 'AI Financial Notice' : 'Pemberitahuan Finansial AI'}
              </span>
              <span className="text-[11px] font-mono text-amber-800 dark:text-amber-300 font-semibold">
                {isEn
                  ? 'Financial Information & Education is AI-Assisted'
                  : 'Informasi & Edukasi Keuangan Berbasis Kecerdasan Buatan (AI)'}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-100 leading-snug">
              {isEn
                ? 'All Financial Information & Education on this Website is AI-Generated / AI-Assisted'
                : 'Informasi & Edukasi Keuangan di Website Ini Berbasis AI — Harap Selalu Konfirmasi Sumber Terverifikasi'}
            </h2>
          </div>
        </div>

        {!forceExpanded && (
          <button
            type="button"
            onClick={() => handleToggleCollapse(true)}
            className="p-1 rounded-md text-amber-700 dark:text-amber-400 hover:bg-amber-200/60 dark:hover:bg-amber-900/40 transition-colors shrink-0 cursor-pointer"
            title={isEn ? 'Minimize disclaimer banner' : 'Sembunyikan rincian banner'}
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="text-slate-700 dark:text-slate-300 leading-relaxed text-[11px] sm:text-xs pl-0 sm:pl-11 space-y-2">
        <p>
          {isEn ? (
            <>
              All market analysis, quantitative scans, algorithmic signals, news digests, risk calculators, and financial educational courses on this website are compiled and generated using <strong>Artificial Intelligence (AI)</strong> models. Due to inherent computational limitations, model boundaries, or historical market data latency, <strong>AI-generated outputs can be inaccurate, incomplete, or contain errors</strong>.
            </>
          ) : (
            <>
              Seluruh materi edukasi, artikel analitik, pemindaian pasar kuantitatif, rangkuman berita, sinyal, serta kalkulasi risiko di website ini disusun dengan dukungan <strong>Kecerdasan Buatan (Artificial Intelligence / AI)</strong>. Mengingat sifat algoritma probabilitas dan keterbatasan data historis pasar, <strong>informasi berbasis AI bisa saja memuat kekeliruan, bias, atau ketidaktepatan data</strong>.
            </>
          )}
        </p>

        <p className="font-medium text-amber-950 dark:text-amber-200">
          {isEn ? (
            <>
              <strong>Strictly Educational & Research Use:</strong> Nothing on this platform constitutes professional investment advice, financial planning, legal counsel, or a solicitation to buy or sell securities, cryptocurrencies, forex, or commodities. Always conduct your own independent research (<strong>DYOR</strong>) and <strong>confirm all information with licensed, accredited financial advisors and official verified regulatory sources</strong> before committing capital or executing any trades.
            </>
          ) : (
            <>
              <strong>Bukan Nasihat Finansial (Not Financial Advice):</strong> Konten di website ini murni bertujuan untuk simulasi riset dan edukasi trading. Jangan pernah mendasarkan keputusan finansial atau spekulasi modal secara tunggal pada analisis AI. <strong>Selalu lakukan riset mandiri secara komprehensif (DYOR) dan lakukan konfirmasi silang ke sumber resmi yang terverifikasi serta penasihat keuangan berlisensi</strong> sebelum mengambil keputusan investasi.
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-200/80 dark:border-amber-800/60 pl-0 sm:pl-11">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-amber-800 dark:text-amber-300">
          <span className="px-2 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/40 border border-amber-300/50 dark:border-amber-700/50">
            🤖 {isEn ? 'AI-Assisted Engine' : '100% Model AI & Kuantitatif'}
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/40 border border-amber-300/50 dark:border-amber-700/50">
            ⚖️ {isEn ? 'Not Financial Advice' : 'Bukan Nasihat Keuangan'}
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/40 border border-amber-300/50 dark:border-amber-700/50">
            🔍 {isEn ? 'Verify with Official Sources' : 'Wajib Verifikasi Sumber'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onOpenRiskDisclosure && (
            <button
              type="button"
              onClick={onOpenRiskDisclosure}
              className="px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-100 font-semibold text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{isEn ? 'Risk Disclosure Page' : 'Pengungkapan Risiko'}</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </button>
          )}
          {!forceExpanded && (
            <button
              type="button"
              onClick={() => handleToggleCollapse(true)}
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition-colors cursor-pointer shadow-xs"
            >
              {isEn ? 'I Understand (Minimize)' : 'Saya Paham & Mengerti'}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
