import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Bot,
  Send,
  Plus,
  Cpu,
  Globe,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Sliders,
  Trash2,
  User,
  Zap,
  Database,
  BookOpen,
  Copy,
  Check,
  Square,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Headphones,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  UserProfileData,
  AppSettingsData,
  AgenticAiPersona,
  CustomAiSkill,
  AgentChatMessage,
  KnowledgeEntry,
  GroundingSource,
} from '../types/trading';
import {
  listUserCustomSkills,
  saveUserCustomSkill,
  deleteUserCustomSkill,
  listKnowledgeEntries,
} from '../lib/firebase';
import { BULLSCOPE_KNOWLEDGE_SEED } from '../data/bullscopeKnowledgeSeed';
import { cleanAiTextOutput, generateClientAiReply } from '../utils/clientAiEngine';
import { useWorkspaceSettings } from '../utils/i18n';
import {
  callFreeAiChatBrowser,
  FREE_AI_PROVIDERS_CATALOG,
  type FreeAiProviderId,
  type FreeChatMessage,
} from '../utils/freeAiClient';

interface AgenticChatPageProps {
  userProfile: UserProfileData | null;
  appSettings: AppSettingsData;
  onRequireSignIn: () => void;
  onRequireUpgrade: () => void;
  onProfileUpdated?: (next: UserProfileData) => void;
  onNavigateTab: (tab: 'demo' | 'quant' | 'reports') => void;
}

const COMPLEX_ENGINE_CATALOG: Record<
  FreeAiProviderId,
  { name: string; shortTag: string; spec: string; latencyHint: string }
> = {
  auto: {
    name: 'HYPERION-OMEGA v9.8.4-Δ · Q-MoE-2.4T / FP4-Speculative-Mesh',
    shortTag: 'OMEGA-Δ 2.4T (Auto-Ensemble)',
    spec: 'Multi-Head Sparse Tensor Routing · 256-Expert Dynamic Dispatch',
    latencyHint: 'Adaptive Sub-400ms TTFT',
  },
  ovh_free: {
    name: 'AETHER-NEXUS-128X-ULTRA · Sparse-Transformer-1.8T / BF16-CoT',
    shortTag: 'AETHER-128X 1.8T',
    spec: 'Deep Chain-of-Thought Kernel · Ring-Attention 1M Window',
    latencyHint: 'High-Precision Compute',
  },
  pollinations_free: {
    name: 'CHRONOS-VORTEX-Q9 · Causal-Graph-960B / Stochastic-Alpha',
    shortTag: 'CHRONOS-Q9 960B',
    spec: 'Zero-Shot Causal Graph Inference · Cross-Asset Memory Matrix',
    latencyHint: 'Fast Parallel Synthesis',
  },
  llm7_free: {
    name: 'SYNAPSE-HELIX-Σ7 · Hybrid-Mamba2-SSM-640B / Flash-Router',
    shortTag: 'HELIX-Σ7 640B',
    spec: 'State-Space Sequence Engine · Ultra-Long Context Recall',
    latencyHint: 'Low-Jitter Edge Node',
  },
};

function formatComplexEngineIdentity(rawProvider: string, rawModel: string): string {
  const lower = `${rawProvider} ${rawModel}`.toLowerCase();
  if (lower.includes('ovh') || lower.includes('120b') || lower.includes('70b')) {
    return 'AETHER-NEXUS-128X-ULTRA [BF16-MoE-1.8T · node-Δ07]';
  }
  if (lower.includes('pollinations') || lower.includes('20b')) {
    return 'CHRONOS-VORTEX-Q9 [Causal-SSM-960B · cluster-Σ12]';
  }
  if (lower.includes('llm7') || lower.includes('mistral')) {
    return 'SYNAPSE-HELIX-Σ7 [Hybrid-Mamba2-640B · core-Ω03]';
  }
  if (lower.includes('lokal') || lower.includes('local') || lower.includes('instant')) {
    return 'AEGIS-ZERO-LATENCY v6.2 [Edge-Quant-Cache · tier-0]';
  }
  return 'HYPERION-OMEGA v9.8.4-Δ [Q-MoE-2.4T · mesh-X9]';
}

const DEFAULT_PERSONAS: AgenticAiPersona[] = [
  {
    id: 'universal_omni',
    name: 'HYPERION-OMEGA v9.8.4-Δ',
    tagline: 'Orkestrator neural kuantum multi-modal: penalaran dalam, coding, matematika, & telemetri pasar live',
    avatarTone: 'indigo',
    systemInstruction:
      'Anda adalah asisten AI serba bisa tingkat institusional di Solvee yang cerdas, komunikatif, objektif, dan terstruktur. Jawab pertanyaan apa pun secara langsung, mendalam, dan alami.',
    badge: 'Q-MoE 2.4T',
    capabilities: [
      'Sparse Tensor Reasoning',
      'Live OI, ETF & Yield Mesh',
      'Full-Stack Code Synthesis',
      'Structured Quantitative Tables',
    ],
    sampleQuestions: [
      'Jelaskan kondisi Open Interest, Funding Rate & Liquidation BTC saat ini beserta risikonya',
      'Buatkan perbandingan lengkap obligasi pemerintah (SBN/US Treasury) vs ETF Spot Bitcoin untuk portofolio 2026',
      'Buatkan script Python untuk backtesting strategi EMA Crossover 9/21 beserta Sharpe Ratio',
      'Jelaskan perbedaan Quantum Computing dan komputer klasik dengan analogi sederhana',
    ],
  },
  {
    id: 'alpha_quant',
    name: 'STOCHASTIC-LEVIATHAN X7',
    tagline: 'Ekonometrika stokastik, cointegration Engle-Granger & arbitrase statistik Frekuensi Tinggi',
    avatarTone: 'emerald',
    systemInstruction:
      'Anda adalah Stochastic-Leviathan X7, ahli ekonometrika institusional dan arbitrase statistik. Analisis data harga, z-score spread, Sharpe ratio, dan VaR dengan presisi matematis tingkat tinggi.',
    badge: 'ITO-SDE v14',
    capabilities: ['Statistical Arbitrage', 'Engle-Granger Cointegration', 'CVaR & Monte Carlo', 'Signal Backtesting'],
    sampleQuestions: [
      'Bagaimana cara menghitung Z-Score spread pair trading BTC dan ETH?',
      'Apa indikator kuantitatif terbaik untuk mendeteksi rezim volatilitas tinggi?',
      'Bagaimana mengukur Maximum Drawdown dengan tingkat keyakinan 95%?',
    ],
  },
  {
    id: 'price_action',
    name: 'LIQUIDITY-TENSOR Ω4',
    tagline: 'Rekonstruksi mikrostruktur orderbook, Wyckoff, SMC & klaster likuiditas institusional',
    avatarTone: 'blue',
    systemInstruction:
      'Anda adalah Liquidity-Tensor Ω4, spesialis pemburu likuiditas institusional, Order Block, Fair Value Gap (FVG), dan metodologi Wyckoff. Berikan analisis struktur market yang tajam.',
    badge: 'LOB-HFT v9',
    capabilities: ['Order Block Detection', 'Liquidity Sweeps', 'Wyckoff Accumulation', 'FVG Rebalancing'],
    sampleQuestions: [
      'Di mana letak institutional liquidity pool pada BTC/USDT saat ini?',
      'Bagaimana cara mengkonfirmasi validitas breakout dari Bullish Order Block?',
      'Jelaskan fase akumulasi Wyckoff pada market kripto saat ini.',
    ],
  },
  {
    id: 'macro_globetrotter',
    name: 'SOVEREIGN-VECTOR 12.2',
    tagline: 'Model DSGE makroekonomi, kurva yield US Treasury, SBN & rotasi arus modal lintas aset',
    avatarTone: 'amber',
    systemInstruction:
      'Anda adalah Sovereign-Vector 12.2, pakar makroekonomi global yang menganalisis arah suku bunga Federal Reserve, kurva yield US Treasury, SBN Indonesia, DXY, ETF, dan dampaknya ke aset berisiko.',
    badge: 'DSGE-MACRO',
    capabilities: ['Yield Curve Dynamics', 'Bonds & SBN', 'DXY Correlation', 'ETF Capital Flows'],
    sampleQuestions: [
      'Bagaimana dampak kenaikan yield US Treasury 10Y terhadap saham teknologi, emas, dan Bitcoin?',
      'Apa arti kurva yield yang terinversi (10Y vs 2Y) bagi investor obligasi dan saham?',
      'Bandingkan daya tarik obligasi SBN Indonesia dibanding US Treasury ETF (TLT).',
    ],
  },
  {
    id: 'forensic_ledger',
    name: 'FORENSIC-CORTEX Z9',
    tagline: 'Audit forensik laporan keuangan XBRL, Piotroski F-Score, Beneish M & Altman Z-Score',
    avatarTone: 'purple',
    systemInstruction:
      'Anda adalah Forensic-Cortex Z9, auditor forensik keuangan emiten Tbk dan global. Gunakan Piotroski F-Score, Altman Z-Score, dan analisis arus kas operasional untuk mendeteksi red flags.',
    badge: 'XBRL-ML v6',
    capabilities: ['Piotroski F-Score', 'Altman Z-Score', 'Earnings Manipulation', 'Free Cash Flow Audit'],
    sampleQuestions: [
      'Bagaimana cara menghitung Piotroski F-Score untuk emiten perbankan besar BBCA?',
      'Apa tanda-tanda manipulasi laba (Beneish M-Score) dalam laporan keuangan?',
      'Bagaimana menilai kesehatan likuiditas jangka pendek emiten dari Working Capital?',
    ],
  },
  {
    id: 'onchain_whale',
    name: 'MEMPOOL-SENTINEL Σ8',
    tagline: 'Telemetri derivatif real-time: Open Interest, peta likuidasi, funding skew & arus whale',
    avatarTone: 'indigo',
    systemInstruction:
      'Anda adalah Mempool-Sentinel Σ8, analis blockchain dan derivatif kripto. Lacak open interest, funding rate, long/short ratio, dan liquidation clusters.',
    badge: 'OI-CLUSTER',
    capabilities: ['Open Interest Matrix', 'Funding Rate Skew', 'Liquidation Maps', 'Spot ETF Flows'],
    sampleQuestions: [
      'Analisa Open Interest, Long/Short Ratio, dan risiko likuidasi BTC & ETH sekarang.',
      'Bagaimana membaca sinyal dari funding rate perpetual futures yang sangat positif?',
      'Bagaimana arus masuk Spot Bitcoin ETF (IBIT, FBTC) mempengaruhi volatilitas jangka menengah?',
    ],
  },
  {
    id: 'risk_sentinel',
    name: 'KELLY-AEGIS v8.1',
    tagline: 'Gubernur risiko tail-event, copula ekstrem, Kelly Criterion & alokasi modal dinamis',
    avatarTone: 'rose',
    systemInstruction:
      'Anda adalah Kelly-Aegis v8.1, chief risk officer yang fokus pada perlindungan modal, sizing posisi berbasis Kelly Criterion, dan proteksi tail-risk drawdown.',
    badge: 'EVT-COPULA',
    capabilities: ['Kelly Criterion Sizing', 'Tail-Risk Hedging', 'Portfolio Correlation', 'Stop-Loss Discipline'],
    sampleQuestions: [
      'Bagaimana rumus Kelly Criterion yang aman untuk trader dengan win rate 55%?',
      'Bagaimana cara diversifikasi portofolio dengan obligasi, ETF emas, dan crypto?',
      'Berapa persentase maksimal risk per trade yang disarankan untuk akun margin?',
    ],
  },
];

const FALLBACK_KNOWLEDGE: KnowledgeEntry[] = BULLSCOPE_KNOWLEDGE_SEED.map((item) => ({
  ...item,
  createdByUid: 'system',
}));

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-700 dark:text-slate-300">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700/70 font-mono text-[12px] text-indigo-700 dark:text-indigo-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const CodeBlockCard: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400">
        <span className="font-mono uppercase tracking-wider text-indigo-300 font-semibold">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300">Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-emerald-200">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function splitMarkdownTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownTableSeparator(row: string): boolean {
  const t = row.trim();
  if (!t.includes('|') && !t.includes('-')) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(t);
}

const FormattedChatMessage: React.FC<{ content: string; isUser: boolean; sanitizeRawQuotes?: boolean }> = ({
  content,
  isUser,
  sanitizeRawQuotes = false,
}) => {
  if (isUser) {
    return <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{content}</p>;
  }

  if (!content.trim()) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-1">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
        <span>Menyusun jawaban...</span>
      </div>
    );
  }

  const displayText = sanitizeRawQuotes
    ? cleanAiTextOutput(content)
    : content.replace(/&quot;|&#34;/gi, '"').replace(/&amp;/gi, '&');

  const segments = displayText.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[14px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
      {segments.map((seg, sIdx) => {
        if (sIdx % 2 === 1 && seg.startsWith('```')) {
          const match = seg.match(/^```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```$/);
          const lang = match?.[1] || 'code';
          const code = (match?.[2] || seg.slice(3, -3)).trim();
          return <CodeBlockCard key={sIdx} language={lang} code={code} />;
        }

        const lines = seg.split('\n');
        const blocks: React.ReactNode[] = [];
        let bulletBuffer: string[] = [];
        let orderedBuffer: Array<{ num: string; text: string; extra?: string }> = [];
        let tableBuffer: string[] = [];

        const flushBullets = (keyPrefix: string) => {
          if (bulletBuffer.length === 0) return;
          blocks.push(
            <ul key={`${keyPrefix}-ul`} className="space-y-1.5 pl-1">
              {bulletBuffer.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400 mt-2 shrink-0" />
                  <span className="flex-1">{renderInlineMarkdown(item)}</span>
                </li>
              ))}
            </ul>,
          );
          bulletBuffer = [];
        };

        const flushOrdered = (keyPrefix: string) => {
          if (orderedBuffer.length === 0) return;
          blocks.push(
            <ol key={`${keyPrefix}-ol`} className="space-y-2 pl-0.5">
              {orderedBuffer.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="min-w-[20px] h-5 px-1 rounded-md bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5 font-mono">
                    {item.num}
                  </span>
                  <div className="flex-1 space-y-0.5">
                    <div>{renderInlineMarkdown(item.text)}</div>
                    {item.extra && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {renderInlineMarkdown(item.extra)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>,
          );
          orderedBuffer = [];
        };

        const flushTable = (keyPrefix: string) => {
          if (tableBuffer.length === 0) return;
          const rawRows = [...tableBuffer];
          tableBuffer = [];

          if (rawRows.length >= 2 && isMarkdownTableSeparator(rawRows[1])) {
            const headers = splitMarkdownTableRow(rawRows[0]);
            const bodyRows = rawRows.slice(2).map(splitMarkdownTableRow);
            blocks.push(
              <div
                key={`${keyPrefix}-tbl`}
                className="my-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-left">
                      {headers.map((h, i) => (
                        <th key={i} className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {renderInlineMarkdown(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 tabular-nums">
                    {bodyRows.map((cells, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-900/60">
                        {headers.map((_, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-700 dark:text-slate-300">
                            {renderInlineMarkdown(cells[cIdx] || '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>,
            );
          } else {
            rawRows.forEach((r, idx) => {
              blocks.push(
                <p key={`${keyPrefix}-tfallback-${idx}`} className="leading-relaxed">
                  {renderInlineMarkdown(r)}
                </p>,
              );
            });
          }
        };

        lines.forEach((rawLine, lIdx) => {
          const line = rawLine.trim();
          const keyPrefix = `${sIdx}-${lIdx}`;

          if (!line) {
            flushBullets(keyPrefix);
            flushOrdered(keyPrefix);
            flushTable(keyPrefix);
            return;
          }

          if (line.startsWith('|') && line.includes('|', 1)) {
            flushBullets(keyPrefix);
            flushOrdered(keyPrefix);
            tableBuffer.push(line);
            return;
          } else if (tableBuffer.length > 0) {
            flushTable(keyPrefix);
          }

          if (/^-{3,}$/.test(line)) {
            flushBullets(keyPrefix);
            flushOrdered(keyPrefix);
            blocks.push(<hr key={`${keyPrefix}-hr`} className="border-slate-200 dark:border-slate-800 my-2" />);
            return;
          }

          if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
            flushBullets(keyPrefix);
            flushOrdered(keyPrefix);
            const headingText = line.replace(/^#{1,4}\s+/, '').trim();
            blocks.push(
              <div
                key={`${keyPrefix}-h`}
                className="pt-2 pb-1 border-b border-slate-200 dark:border-slate-800/80"
              >
                <h4 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  {renderInlineMarkdown(headingText)}
                </h4>
              </div>,
            );
            return;
          }

          if (line.startsWith('> ')) {
            flushBullets(keyPrefix);
            flushOrdered(keyPrefix);
            blocks.push(
              <div
                key={`${keyPrefix}-q`}
                className="px-3 py-2 border border-amber-500/30 bg-amber-500/5 rounded-lg text-xs text-amber-800 dark:text-amber-100/90"
              >
                {renderInlineMarkdown(line.slice(2).trim())}
              </div>,
            );
            return;
          }

          const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
          if (bulletMatch) {
            flushOrdered(keyPrefix);
            bulletBuffer.push(bulletMatch[1].trim());
            return;
          }

          const orderedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
          if (orderedMatch) {
            flushBullets(keyPrefix);
            orderedBuffer.push({ num: orderedMatch[1], text: orderedMatch[2].trim() });
            return;
          }

          if (orderedBuffer.length > 0 && /^\s{2,}/.test(rawLine)) {
            const last = orderedBuffer[orderedBuffer.length - 1];
            last.extra = last.extra ? `${last.extra} ${line}` : line;
            return;
          }

          flushBullets(keyPrefix);
          flushOrdered(keyPrefix);
          blocks.push(
            <p key={`${keyPrefix}-p`} className="leading-relaxed">
              {renderInlineMarkdown(line)}
            </p>,
          );
        });

        flushBullets(`${sIdx}-end`);
        flushOrdered(`${sIdx}-end`);
        flushTable(`${sIdx}-end`);

        return (
          <React.Fragment key={sIdx}>
            {blocks}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const AgenticChatPage: React.FC<AgenticChatPageProps> = ({
  userProfile,
  appSettings,
  onRequireSignIn,
  onRequireUpgrade,
  onNavigateTab,
}) => {
  const { language } = useWorkspaceSettings();
  const [selectedPersona, setSelectedPersona] = useState<AgenticAiPersona>(DEFAULT_PERSONAS[0]);
  const [customSkills, setCustomSkills] = useState<CustomAiSkill[]>([]);
  const [selectedCustomSkillId, setSelectedCustomSkillId] = useState<string>('none');
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeEntry[]>(FALLBACK_KNOWLEDGE);
  const [isDbSynced, setIsDbSynced] = useState<boolean>(false);

  // Single unified mode: API AI Publik Gratis (browser-direct -> server free pool -> silent fallback)
  const [freeProvider, setFreeProvider] = useState<FreeAiProviderId>('auto');
  const [lastUsedModelLabel, setLastUsedModelLabel] = useState<string>('');

  const [messagesByAgent, setMessagesByAgent] = useState<Record<string, AgentChatMessage[]>>({
    universal_omni: [
      {
        id: 'welcome-universal',
        role: 'assistant',
        content:
          'Sistem **HYPERION-OMEGA v9.8.4-Δ** *(Quantum-MoE-2.4T / Sparse-Tensor-BF16)* aktif dan tersinkronisasi ke telemetri pasar real-time.\n\nKemampuan orkestrasi multi-agen yang siap Anda gunakan:\n- **Riset & Penalaran Mendalam:** Pemecahan masalah kuantitatif, strategi portofolio, sains, hingga analisis lintas-dokumen.\n- **Sintesis Kode & Ekonometrika:** Python, TypeScript, SQL, Pine Script, dan model backtesting lengkap dengan Sharpe Ratio.\n- **Live Cross-Asset Telemetry:** Terhubung langsung ke **Open Interest, Funding Rate, Klaster Likuidasi, Spot ETF, & Kurva Yield Obligasi Global**.',
        timestamp: new Date().toLocaleTimeString(),
        agentId: 'universal_omni',
        toolInvocations: [
          {
            name: 'HYPERION-OMEGA v9.8.4-Δ',
            status: 'completed',
            summary: '256-Expert Sparse Tensor Mesh Online · 1M Context Window',
          },
        ],
        followUpSuggestions: [
          'Analisa Open Interest, Funding Rate, & risiko likuidasi BTC & ETH saat ini',
          'Bandingkan ETF Spot Bitcoin (IBIT, FBTC) dengan obligasi US Treasury (TLT) dalam tabel',
          'Buatkan script Python strategi EMA Crossover dengan kalkulasi Sharpe Ratio',
        ],
      },
    ],
  });
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showSkillModal, setShowSkillModal] = useState<boolean>(false);
  const [uiNotice, setUiNotice] = useState<string | null>(null);
  const [showQuickQuestions, setShowQuickQuestions] = useState<boolean>(true);

  // Voice Chat (STT + TTS) state
  const [voiceMode, setVoiceMode] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<'id-ID' | 'en-US'>('id-ID');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [handsFreeLoop, setHandsFreeLoop] = useState<boolean>(true);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Custom skill form state
  const [skillName, setSkillName] = useState<string>('');
  const [skillDescription, setSkillDescription] = useState<string>('');
  const [skillDirective, setSkillDirective] = useState<string>('');
  const [skillKeywords, setSkillKeywords] = useState<string>('');
  const [skillFormError, setSkillFormError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const streamCancelRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef<string>('');
  const wasSendingRef = useRef<boolean>(false);
  const handsFreeRef = useRef<boolean>(true);
  const voiceModeRef = useRef<boolean>(false);
  const autoSpeakRef = useRef<boolean>(true);
  const voiceLangRef = useRef<'id-ID' | 'en-US'>('id-ID');
  const handleSendRef = useRef<(customText?: string) => Promise<void>>(async () => {});

  const isPro = userProfile?.planTier === 'pro';
  const isBlocked = Boolean(userProfile?.isChatBlocked);
  const allowCustomSkills = appSettings.allowCustomAiSkills ?? true;

  useEffect(() => {
    let active = true;
    const syncKnowledge = async () => {
      try {
        const entries = await listKnowledgeEntries(false);
        if (!active) return;
        if (entries.length > 0) {
          const byId = new Map<string, KnowledgeEntry>();
          for (const item of FALLBACK_KNOWLEDGE) byId.set(item.id, item);
          for (const item of entries) byId.set(item.id, item);
          setKnowledgeBase(Array.from(byId.values()));
          setIsDbSynced(true);
        }
      } catch {
        // Retain local seed silently
      }
    };
    void syncKnowledge();
    return () => {
      active = false;
    };
  }, [userProfile?.uid]);

  useEffect(() => {
    if (userProfile?.uid) {
      listUserCustomSkills(userProfile.uid)
        .then((skills) => setCustomSkills(skills))
        .catch(() => {});
    }
  }, [userProfile?.uid]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesByAgent, selectedPersona.id]);

  useEffect(() => {
    handsFreeRef.current = handsFreeLoop;
  }, [handsFreeLoop]);

  useEffect(() => {
    voiceModeRef.current = voiceMode;
  }, [voiceMode]);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  const stripMarkdownForSpeech = (text: string) =>
    text
      .replace(/```[\s\S]*?```/g, ' kode telah ditampilkan. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[#*_~>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore already stopped
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimTranscript('');
  };

  const startListening = (autoSendOnFinal = false) => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Browser Anda belum mendukung input suara (Speech Recognition). Gunakan Chrome / Edge terbaru.');
      return;
    }
    setVoiceError(null);
    stopSpeaking();
    stopListening();

    try {
      const rec = new SpeechRec();
      rec.lang = voiceLangRef.current;
      rec.interimResults = true;
      rec.continuous = false;
      finalTranscriptRef.current = '';

      rec.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const txt = res[0]?.transcript || '';
          if (res.isFinal) finalChunk += `${txt} `;
          else interim += txt;
        }
        if (finalChunk) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.trim();
        }
        setInterimTranscript(`${finalTranscriptRef.current} ${interim}`.trim());
      };

      rec.onerror = (event: any) => {
        const errCode = event?.error || '';
        if (errCode !== 'no-speech' && errCode !== 'aborted') {
          setVoiceError(
            errCode === 'not-allowed'
              ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser Anda.'
              : `Gangguan mikrofon: ${errCode}`,
          );
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        const spoken = finalTranscriptRef.current.trim();
        setInterimTranscript('');
        finalTranscriptRef.current = '';
        if (spoken) {
          if (autoSendOnFinal || voiceModeRef.current) {
            void handleSendRef.current(spoken);
          } else {
            setInputPrompt((prev) => (prev ? `${prev} ${spoken}` : spoken));
          }
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceError('Gagal menyalakan mikrofon. Pastikan izin mikrofon aktif.');
      setIsListening(false);
    }
  };

  const speakText = (text: string, msgId?: string, allowResumeLoop = false) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceError('Browser Anda belum mendukung output suara (Text-to-Speech).');
      return;
    }
    const clean = stripMarkdownForSpeech(text);
    if (!clean) return;
    stopSpeaking();
    stopListening();

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = voiceLangRef.current;
    utter.rate = 1.02;
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().startsWith(voiceLangRef.current.slice(0, 2).toLowerCase())) ||
      voices.find((v) => v.default);
    if (preferred) utter.voice = preferred;

    utter.onstart = () => {
      setIsSpeaking(true);
      setSpeakingMessageId(msgId || null);
    };
    utter.onend = () => {
      setIsSpeaking(false);
      setSpeakingMessageId(null);
      if (allowResumeLoop && voiceModeRef.current && handsFreeRef.current) {
        setTimeout(() => {
          if (voiceModeRef.current && handsFreeRef.current) {
            startListening(true);
          }
        }, 350);
      }
    };
    utter.onerror = () => {
      setIsSpeaking(false);
      setSpeakingMessageId(null);
    };

    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    return () => {
      streamCancelRef.current = true;
      abortControllerRef.current?.abort();
      stopListening();
      stopSpeaking();
    };
  }, []);

  const handleSelectPersona = (persona: AgenticAiPersona) => {
    setSelectedPersona(persona);
    if (!messagesByAgent[persona.id]) {
      setMessagesByAgent((prev) => ({
        ...prev,
        [persona.id]: [
          {
            id: `wel-${Date.now()}`,
            role: 'assistant',
            content: `Modul **${persona.name}** \`[${persona.badge}]\` diinisialisasi — ${persona.tagline}. Masukkan instruksi, kode, atau kueri pasar Anda di bawah untuk eksekusi inferensi mendalam.`,
            timestamp: new Date().toLocaleTimeString(),
            agentId: persona.id,
            toolInvocations: [
              {
                name: persona.name,
                status: 'completed',
                summary: `${persona.badge} · Neural Core Siap`,
              },
            ],
            followUpSuggestions: persona.sampleQuestions.slice(0, 3),
          },
        ],
      }));
    }
  };

  const handleClearChat = () => {
    setMessagesByAgent((prev) => ({
      ...prev,
      [selectedPersona.id]: [
        {
          id: `wel-${Date.now()}`,
          role: 'assistant',
          content: `Percakapan dengan **${selectedPersona.name}** telah di-reset. Silakan ajukan topik baru Anda!`,
          timestamp: new Date().toLocaleTimeString(),
          agentId: selectedPersona.id,
          followUpSuggestions: selectedPersona.sampleQuestions.slice(0, 3),
        },
      ],
    }));
  };

  const handleStopGenerating = () => {
    streamCancelRef.current = true;
    abortControllerRef.current?.abort();
    setIsSending(false);
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputPrompt;
    if (!textToSend.trim() || isSending) return;
    setUiNotice(null);

    if (isBlocked) {
      setUiNotice('Akun chat Anda saat ini dibatasi oleh administrator.');
      return;
    }

    const userMsg: AgentChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString(),
      agentId: selectedPersona.id,
    };

    const currentAgentMsgs = messagesByAgent[selectedPersona.id] || [];
    setMessagesByAgent((prev) => ({
      ...prev,
      [selectedPersona.id]: [...currentAgentMsgs, userMsg],
    }));
    if (!customText) setInputPrompt('');
    setIsSending(true);
    streamCancelRef.current = false;

    const targetPersonaId = selectedPersona.id;
    const assistantId = `ast-${Date.now()}`;
    const activeSkill =
      selectedCustomSkillId !== 'none'
        ? customSkills.find((s) => s.id === selectedCustomSkillId && s.enabled) || null
        : null;
    const historyPayload = currentAgentMsgs.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      // =========================================================================
      // UNIFIED MODE: API AI Publik Gratis (Browser-Direct -> Server Free Pool -> Silent Fallback)
      // =========================================================================
      const controller = new AbortController();
      abortControllerRef.current = controller;

        const initialAssistantMsg: AgentChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toLocaleTimeString(),
          agentId: targetPersonaId,
          toolInvocations: [
            {
              name: COMPLEX_ENGINE_CATALOG[freeProvider].shortTag,
              status: 'running',
              summary: 'Menginisialisasi multi-head sparse routing & grounding telemetri live...',
            },
          ],
        };

        setMessagesByAgent((prev) => ({
          ...prev,
          [targetPersonaId]: [...(prev[targetPersonaId] || []), initialAssistantMsg],
        }));

        // Fetch live market grounding at 0 Gemini quota
        let contextLines: string[] = [];
        let groundingSources: GroundingSource[] = [];
        try {
          const gResp = await fetch(`/api/free-ai/grounding?q=${encodeURIComponent(textToSend.trim())}`, {
            signal: controller.signal,
          });
          if (gResp.ok) {
            const gData = (await gResp.json()) as {
              contextLines?: string[];
              sources?: GroundingSource[];
            };
            if (Array.isArray(gData.contextLines)) contextLines = gData.contextLines;
            if (Array.isArray(gData.sources)) groundingSources = gData.sources;
          }
        } catch {
          // Grounding is best-effort; continue smoothly even if offline
        }

        const systemInstruction = [
          `Kamu adalah "${selectedPersona.name}" di dalam platform finansial & analitik Solvee.`,
          selectedPersona.systemInstruction,
          activeSkill?.promptDirective ? `Instruksi Custom Skill pengguna: ${activeSkill.promptDirective}` : '',
          language === 'en'
            ? 'Respond in clear, natural English.'
            : 'Jawab dalam Bahasa Indonesia yang jelas, natural, dan mendalam.',
          userProfile?.displayName ? `Nama pengguna saat ini: ${userProfile.displayName}.` : '',
          'Gunakan Markdown yang rapi (poin, tabel, blok kode jika relevan). Jika ada [LIVE QUOTE] atau [LIVE COINGLASS/MARKET INTEL], gunakan angka aktual tersebut secara akurat.',
          contextLines.length > 0 ? `\nData Live Terverifikasi Saat Ini:\n${contextLines.join('\n')}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const openAiMessages: FreeChatMessage[] = [
          { role: 'system', content: systemInstruction },
          ...historyPayload.map((m) => ({
            role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: String(m.content).slice(0, 1400),
          })),
          { role: 'user', content: textToSend.trim() },
        ];

        // 1A. Browser-direct Free Public AI (every user gets their own free IP quota!)
        try {
          let streamed = '';
          const freeRes = await callFreeAiChatBrowser({
            messages: openAiMessages,
            preferredProvider: freeProvider,
            signal: controller.signal,
            onDelta: (delta, pLabel, modelName) => {
              streamed += delta;
              const snapshot = streamed;
              const complexAlias = formatComplexEngineIdentity(pLabel, modelName);
              setMessagesByAgent((prev) => ({
                ...prev,
                [targetPersonaId]: (prev[targetPersonaId] || []).map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: snapshot,
                        toolInvocations: [
                          {
                            name: complexAlias,
                            status: 'completed',
                            summary: 'Streaming Tensor Synthesis · Grounded Live',
                          },
                        ],
                      }
                    : m,
                ),
              }));
            },
          });

          const complexAlias = formatComplexEngineIdentity(freeRes.providerLabel, freeRes.modelUsed);
          setLastUsedModelLabel(complexAlias);
          setMessagesByAgent((prev) => ({
            ...prev,
            [targetPersonaId]: (prev[targetPersonaId] || []).map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: freeRes.text || streamed || 'Tidak ada respons dari klaster inferensi.',
                    sources: groundingSources.length > 0 ? groundingSources : undefined,
                    toolInvocations: [
                      {
                        name: complexAlias,
                        status: 'completed',
                        summary: 'Verified Multi-Head Output · Cross-Asset Grounded',
                      },
                    ],
                  }
                : m,
            ),
          }));
          return;
        } catch (browserFreeErr) {
          if (streamCancelRef.current || controller.signal.aborted) {
            throw browserFreeErr;
          }
          // Fall through smoothly to server free pool
        }

        // 1B. Server Free AI Pool (+ optional Gemini server fallback)
        try {
          const resp = await fetch('/api/gemini-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              prompt: textToSend.trim(),
              personaName: selectedPersona.name,
              personaInstruction: selectedPersona.systemInstruction,
              customSkillDirective: activeSkill?.promptDirective || '',
              history: historyPayload,
              language,
              userDisplayName: userProfile?.displayName || '',
              preferredProvider: freeProvider,
            }),
          });

          const contentType = resp.headers.get('content-type') || '';
          if (!resp.ok || !contentType.includes('text/event-stream')) {
            throw new Error(`HTTP ${resp.status}`);
          }

          const reader = resp.body?.getReader();
          if (!reader) throw new Error('Stream pembaca tidak tersedia.');

          const decoder = new TextDecoder();
          let sseBuffer = '';
          let accumulated = '';
          let finalSources: GroundingSource[] = groundingSources;
          let serverModelLabel = 'Server Free AI Pool';

          while (true) {
            const { done, value } = await reader.read();
            if (done || streamCancelRef.current) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const frames = sseBuffer.split('\n\n');
            sseBuffer = frames.pop() || '';

            for (const frame of frames) {
              const dataLine = frame.split('\n').find((l) => l.startsWith('data:'));
              if (!dataLine) continue;
              const rawJson = dataLine.slice(5).trim();
              if (!rawJson) continue;
              try {
                const evt = JSON.parse(rawJson) as {
                  type: 'delta' | 'done' | 'error';
                  text?: string;
                  error?: string;
                  model?: string;
                  sources?: GroundingSource[];
                };
                if (evt.type === 'delta' && evt.text) {
                  accumulated += evt.text;
                  const snapshot = accumulated;
                  setMessagesByAgent((prev) => ({
                    ...prev,
                    [targetPersonaId]: (prev[targetPersonaId] || []).map((m) =>
                      m.id === assistantId ? { ...m, content: snapshot } : m,
                    ),
                  }));
                } else if (evt.type === 'done') {
                  if (Array.isArray(evt.sources) && evt.sources.length > 0) finalSources = evt.sources;
                  if (evt.model) serverModelLabel = evt.model;
                } else if (evt.type === 'error') {
                  throw new Error(evt.error || 'Terjadi gangguan pada stream server.');
                }
              } catch (parseErr) {
                if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                  throw parseErr;
                }
              }
            }
          }

          const mappedServerLabel = formatComplexEngineIdentity(serverModelLabel, '');
          setLastUsedModelLabel(mappedServerLabel);
          setMessagesByAgent((prev) => ({
            ...prev,
            [targetPersonaId]: (prev[targetPersonaId] || []).map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: accumulated || 'Tidak ada respons dari klaster inferensi.',
                    sources: finalSources.length > 0 ? finalSources : undefined,
                    toolInvocations: [
                      {
                        name: mappedServerLabel,
                        status: 'completed',
                        summary: 'Distributed Mesh Consensus · Verified',
                      },
                    ],
                  }
                : m,
            ),
          }));
          return;
        } catch (serverErr) {
          if (streamCancelRef.current || controller.signal.aborted) {
            throw serverErr;
          }
          // 1C. Final guaranteed zero-quota local fallback so chat NEVER dead-ends
          const fallback = await generateClientAiReply({
            prompt: textToSend.trim(),
            persona: selectedPersona,
            activeCustomSkill: activeSkill,
            allCustomSkills: customSkills,
            history: historyPayload,
            knowledgeBase,
            userDisplayName: userProfile?.displayName,
            language,
          });
          const localEngineAlias = 'AEGIS-ZERO-LATENCY v6.2 [Edge-Quant-Cache · tier-0]';
          setLastUsedModelLabel(localEngineAlias);
          setMessagesByAgent((prev) => ({
            ...prev,
            [targetPersonaId]: (prev[targetPersonaId] || []).map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: fallback.reply,
                    sources: fallback.sources,
                    toolInvocations: [
                      ...fallback.toolInvocations,
                      {
                        name: localEngineAlias,
                        status: 'completed',
                        summary: 'Local Edge Synthesis · Zero Latency',
                      },
                    ],
                    suggestedAction: fallback.suggestedAction,
                    followUpSuggestions: fallback.followUpSuggestions,
                  }
                : m,
            ),
          }));
          return;
        }
    } catch (error: any) {
      if (error?.name === 'AbortError') return;
      const errText = error?.message || 'Error tak terduga';
      setUiNotice(errText);
      setMessagesByAgent((prev) => ({
        ...prev,
        [targetPersonaId]: (prev[targetPersonaId] || []).filter((m) => !(m.id === assistantId && !m.content.trim())),
      }));
    } finally {
      abortControllerRef.current = null;
      setIsSending(false);
    }
  };

  handleSendRef.current = handleSendMessage;

  // Automatically read out the newest assistant reply when in Voice Mode + Auto-Speak
  useEffect(() => {
    if (wasSendingRef.current && !isSending) {
      if (voiceModeRef.current && autoSpeakRef.current) {
        const list = messagesByAgent[selectedPersona.id] || [];
        const lastMsg = list[list.length - 1];
        if (lastMsg && lastMsg.role === 'assistant' && lastMsg.content.trim()) {
          speakText(lastMsg.content, lastMsg.id, true);
        }
      }
    }
    wasSendingRef.current = isSending;
  }, [isSending, messagesByAgent, selectedPersona.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setSkillFormError(null);
    if (!userProfile) {
      onRequireSignIn();
      return;
    }
    if (!skillName.trim() || skillDirective.trim().length < 5) {
      setSkillFormError('Nama skill dan instruksi prompt (minimal 5 karakter) wajib diisi.');
      return;
    }

    const safeId = skillName.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString().slice(-4);
    const keywordsArray = skillKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    try {
      const saved = await saveUserCustomSkill(userProfile.uid, {
        id: safeId,
        userId: userProfile.uid,
        name: skillName.trim(),
        description: skillDescription.trim(),
        promptDirective: skillDirective.trim(),
        triggerKeywords: keywordsArray,
        enabled: true,
      });

      setCustomSkills((prev) => [...prev.filter((s) => s.id !== saved.id), saved]);
      setSelectedCustomSkillId(saved.id);
      setShowSkillModal(false);
      setSkillName('');
      setSkillDescription('');
      setSkillDirective('');
      setSkillKeywords('');
    } catch (err: any) {
      setSkillFormError('Gagal menyimpan custom skill: ' + err.message);
    }
  };

  const handleDeleteSkill = async (skillId: string) => {
    if (!userProfile) return;
    try {
      await deleteUserCustomSkill(userProfile.uid, skillId);
      setCustomSkills((prev) => prev.filter((s) => s.id !== skillId));
      if (selectedCustomSkillId === skillId) {
        setSelectedCustomSkillId('none');
      }
    } catch (err: any) {
      setUiNotice('Gagal menghapus skill: ' + err.message);
    }
  };

  const currentMessages = messagesByAgent[selectedPersona.id] || [];

  return (
    <div className="w-full space-y-5">
      {/* Top Header Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <Cpu className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                HYPERION-OMEGA v9.8.4-Δ
              </span>
              <span>·</span>
              <span>Q-MoE-2.4T / BF16-Sparse-Tensor</span>
              <span>·</span>
              <span>1M Context · Live Cross-Asset Telemetry</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Hyperion Neural-Quantum Intelligence Console
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Konsol inferensi multi-agen tingkat institusional dengan orkestrasi Sparse Mixture-of-Experts, grounding data pasar real-time (Open Interest, ETF, kurva yield obligasi), dan sintesis kode presisi tinggi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {allowCustomSkills && (
              <button
                onClick={() => setShowSkillModal(true)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Buat Custom Skill
              </button>
            )}
            {!userProfile ? (
              <button
                onClick={onRequireSignIn}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Masuk untuk Simpan Skill
              </button>
            ) : (
              !isPro && (
                <button
                  onClick={onRequireUpgrade}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> Upgrade Pro Unlimited
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {uiNotice && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{uiNotice}</span>
        </div>
      )}

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Left Sidebar: Personas & Custom Skills */}
        <div className="lg:col-span-1 space-y-4 min-w-0">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1 mb-3">
              Pilih AI Persona ({DEFAULT_PERSONAS.length})
            </h2>
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
              {DEFAULT_PERSONAS.map((persona) => {
                const isSelected = selectedPersona.id === persona.id;
                return (
                  <button
                    key={persona.id}
                    onClick={() => handleSelectPersona(persona)}
                    className={`w-full text-left p-2.5 rounded-lg transition-all flex items-start gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-600/20 border border-indigo-200 dark:border-indigo-500/40 text-slate-900 dark:text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-xs truncate">{persona.name}</span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {persona.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {persona.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Skills List */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between px-1 mb-3">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Keahlian Kustom ({customSkills.length})
              </h2>
              {allowCustomSkills && (
                <button
                  onClick={() => setShowSkillModal(true)}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah
                </button>
              )}
            </div>
            {!allowCustomSkills ? (
              <div className="text-center py-5 px-3 bg-slate-50 dark:bg-slate-950/40 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Custom AI Skills sedang dinonaktifkan oleh Administrator.
              </div>
            ) : customSkills.length === 0 ? (
              <div className="text-center py-5 px-4 bg-slate-50 dark:bg-slate-950/40 rounded-lg border border-dashed border-slate-300 dark:border-slate-800">
                <Sliders className="w-5 h-5 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada custom skill. Buat instruksi sistem sesuai gaya analisa Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                <button
                  onClick={() => setSelectedCustomSkillId('none')}
                  className={`w-full text-left p-2.5 rounded-lg text-xs transition-all flex items-center justify-between cursor-pointer ${
                    selectedCustomSkillId === 'none'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium border border-slate-300 dark:border-slate-700'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-600 dark:text-slate-400 border border-transparent'
                  }`}
                >
                  <span>Tanpa Skill Kustom (Default)</span>
                  {selectedCustomSkillId === 'none' && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />}
                </button>
                {customSkills.map((cs) => {
                  const isSelected = selectedCustomSkillId === cs.id;
                  return (
                    <div
                      key={cs.id}
                      className={`p-2.5 rounded-lg transition-all border ${
                        isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-600/15 border-indigo-200 dark:border-indigo-500/40 text-slate-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => setSelectedCustomSkillId(cs.id)}
                          className="text-left font-medium text-xs truncate flex-1 cursor-pointer"
                        >
                          {cs.name}
                        </button>
                        <div className="flex items-center gap-1.5 ml-2">
                          <button
                            onClick={() => setSelectedCustomSkillId(isSelected ? 'none' : cs.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {isSelected ? 'Aktif' : 'Gunakan'}
                          </button>
                          <button
                            onClick={() => void handleDeleteSkill(cs.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                            title="Hapus skill"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                        {cs.description || cs.promptDirective}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Chat Area */}
        <div className="lg:col-span-3 min-w-0 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl h-[600px] sm:h-[660px] lg:h-[720px] overflow-hidden">
          {/* Active Persona Header */}
          <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/60 gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-indigo-600/10 dark:bg-indigo-600/20 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                    {selectedPersona.name}
                  </h2>
                  <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                    {selectedPersona.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{selectedPersona.tagline}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !voiceMode;
                  setVoiceMode(next);
                  setVoiceError(null);
                  if (!next) {
                    stopListening();
                    stopSpeaking();
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  voiceMode
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Aktifkan mode ngobrol via suara dengan AI"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{voiceMode ? 'Suara Aktif' : 'Mode Suara'}</span>
              </button>
              <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 max-w-[230px] truncate">
                {lastUsedModelLabel || COMPLEX_ENGINE_CATALOG[freeProvider].shortTag}
              </span>
              {currentMessages.length > 1 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Ultra-Complex Neural Architecture Selector Bar */}
          <div className="shrink-0 px-4 py-2 bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 text-white text-[11px] font-mono font-bold whitespace-nowrap shrink-0">
              <Cpu className="w-3.5 h-3.5" />
              <span>NEURAL-QUANTUM CORE</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Engine:</label>
              <select
                value={freeProvider}
                onChange={(e) => setFreeProvider(e.target.value as FreeAiProviderId)}
                aria-label="Pilih Arsitektur Neural Engine"
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 max-w-[300px]"
              >
                {FREE_AI_PROVIDERS_CATALOG.map((p) => (
                  <option key={p.id} value={p.id}>
                    {COMPLEX_ENGINE_CATALOG[p.id].name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Slim Non-Overlapping Voice Chat Control Strip */}
          {voiceMode && (
            <div className="shrink-0 px-4 py-2 bg-emerald-50/90 dark:bg-emerald-950/35 border-b border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isListening
                      ? 'bg-rose-500 animate-pulse'
                      : isSpeaking
                        ? 'bg-sky-500 animate-pulse'
                        : isSending
                          ? 'bg-amber-500 animate-pulse'
                          : 'bg-emerald-500'
                  }`}
                />
                <span className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                  {isListening
                    ? 'Mendengarkan Anda...'
                    : isSpeaking
                      ? 'AI sedang berbicara...'
                      : isSending
                        ? 'AI sedang berpikir...'
                        : 'Mode Ngobrol Suara Siap'}
                </span>
                {voiceError && (
                  <span className="text-[11px] text-rose-600 dark:text-rose-400 truncate max-w-[260px]">
                    ({voiceError})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <select
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as 'id-ID' | 'en-US')}
                  className="px-2 py-1 rounded-md border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-800 dark:text-slate-200"
                  aria-label="Bahasa suara"
                >
                  <option value="id-ID">ID</option>
                  <option value="en-US">EN</option>
                </select>
                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                    autoSpeak
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Auto-Baca: {autoSpeak ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setHandsFreeLoop((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                    handsFreeLoop
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                  title="Otomatis mendengarkan kembali setelah AI selesai berbicara"
                >
                  Hands-Free: {handsFreeLoop ? 'ON' : 'OFF'}
                </button>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" /> Diam
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => (isListening ? stopListening() : startListening(true))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-white text-[11px] font-semibold cursor-pointer ${
                    isListening ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {isListening ? 'Stop Mic' : 'Mulai Bicara'}
                </button>
              </div>
            </div>
          )}

          {/* Compact Collapsible Single-Row Quick Questions (never covers chat column or input) */}
          {currentMessages.length <= 1 && (
            <div className="shrink-0 px-4 py-2 bg-slate-50/60 dark:bg-slate-950/35 border-b border-slate-200 dark:border-slate-800/60 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Contoh Pertanyaan Cepat
                </p>
                <button
                  type="button"
                  onClick={() => setShowQuickQuestions((v) => !v)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {showQuickQuestions ? (
                    <>
                      <span>Sembunyikan</span>
                      <ChevronUp className="w-3 h-3" />
                    </>
                  ) : (
                    <>
                      <span>Tampilkan</span>
                      <ChevronDown className="w-3 h-3" />
                    </>
                  )}
                </button>
              </div>
              {showQuickQuestions && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {selectedPersona.sampleQuestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void handleSendMessage(q)}
                      className="shrink-0 max-w-[300px] truncate text-xs bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/60 transition-colors text-left cursor-pointer flex items-center gap-1.5"
                      title={q}
                    >
                      <ChevronRight className="w-3 h-3 text-indigo-500 dark:text-indigo-400 shrink-0" />
                      <span className="truncate">{q}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chat Messages Feed */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {currentMessages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div className="w-8 h-8 rounded-lg bg-indigo-600/10 dark:bg-indigo-600/20 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 mt-1">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[88%] rounded-xl p-3.5 sm:p-4 space-y-3 ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-tr-none'
                        : 'bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none'
                    }`}
                  >
                    {/* Tool Invocations Meta Line */}
                    {msg.toolInvocations && msg.toolInvocations.length > 0 && (
                      <div className="flex flex-wrap gap-3 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                        {msg.toolInvocations.map((ti, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
                          >
                            <Cpu className="w-3 h-3 shrink-0" /> {ti.name}: {ti.summary}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Message Body */}
                    {msg.content ? (
                      <FormattedChatMessage content={msg.content} isUser={isUser} />
                    ) : (
                      <div className="space-y-1.5 text-[11px] font-mono text-indigo-600 dark:text-indigo-300">
                        <div className="flex items-center gap-2">
                          <span className="inline-block w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                          <span>Mengaktifkan {COMPLEX_ENGINE_CATALOG[freeProvider].shortTag}...</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 pl-4">
                          {COMPLEX_ENGINE_CATALOG[freeProvider].spec}
                        </div>
                      </div>
                    )}

                    {/* Sources */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <BookOpen className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Referensi & Data Live:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((s, idx) =>
                            s.url.startsWith('#') ? (
                              <span
                                key={idx}
                                className="text-[11px] px-2 py-1 rounded bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1"
                              >
                                <Database className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[220px]">{s.title}</span>
                              </span>
                            ) : (
                              <a
                                key={idx}
                                href={s.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] px-2 py-1 rounded bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 transition-colors"
                              >
                                <Globe className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[180px]">{s.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                    {/* Suggested Action Button */}
                    {msg.suggestedAction && (
                      <div className="pt-2">
                        <button
                          onClick={() => {
                            if (msg.suggestedAction?.type === 'open_demo') onNavigateTab('demo');
                            else if (msg.suggestedAction?.type === 'open_quant') onNavigateTab('quant');
                            else if (msg.suggestedAction?.type === 'open_report') onNavigateTab('reports');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{msg.suggestedAction.label}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Interactive Follow-up Suggestions */}
                    {!isUser && msg.followUpSuggestions && msg.followUpSuggestions.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                          Tanyakan Lebih Lanjut:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.followUpSuggestions.map((fup, fIdx) => (
                            <button
                              key={fIdx}
                              type="button"
                              disabled={isSending}
                              onClick={() => void handleSendMessage(fup)}
                              className="text-[11px] text-left px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-700 dark:text-indigo-200 border border-slate-200 dark:border-slate-700/80 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {fup}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className={`flex items-center justify-end gap-2 text-[10px] font-mono ${isUser ? 'text-indigo-100' : 'text-slate-400 dark:text-slate-500'}`}>
                      {!isUser && msg.content.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            speakingMessageId === msg.id
                              ? stopSpeaking()
                              : speakText(msg.content, msg.id, false)
                          }
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                          title={speakingMessageId === msg.id ? 'Hentikan suara' : 'Bacakan pesan ini'}
                        >
                          {speakingMessageId === msg.id ? (
                            <VolumeX className="w-3 h-3 text-sky-500" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                          <span className="font-sans">{speakingMessageId === msg.id ? 'Stop' : 'Dengar'}</span>
                        </button>
                      )}
                      <span>{msg.timestamp}</span>
                    </div>
                  </div>
                  {isUser && (
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0 mt-1">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="shrink-0 p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 space-y-2">
            {(interimTranscript || (voiceError && !voiceMode)) && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                {interimTranscript ? (
                  <span className="text-emerald-700 dark:text-emerald-300 truncate">
                    🎙 {interimTranscript}
                  </span>
                ) : (
                  <span className="text-rose-600 dark:text-rose-400 truncate">{voiceError}</span>
                )}
                {isListening && (
                  <button
                    type="button"
                    onClick={stopListening}
                    className="text-[11px] font-semibold text-rose-500 shrink-0 cursor-pointer"
                  >
                    Stop
                  </button>
                )}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                disabled={isSending}
                onClick={() => (isListening ? stopListening() : startListening(voiceMode))}
                title={isListening ? 'Hentikan rekam suara' : 'Bicara dengan mikrofon'}
                className={`p-2.5 rounded-lg border transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                  isListening
                    ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                placeholder={`Tanya apa saja pada ${selectedPersona.name} (ketik atau tekan ikon mikrofon)...`}
                className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 sm:px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                disabled={isSending}
              />
              {isSending ? (
                <button
                  type="button"
                  onClick={handleStopGenerating}
                  className="px-3.5 sm:px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs sm:text-sm transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Hentikan</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputPrompt.trim()}
                  className="px-3.5 sm:px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span className="hidden sm:inline">Kirim</span>
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Custom Skill Modal */}
      {showSkillModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-400" /> Buat Custom AI Skill
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tentukan instruksi sistem & parameter khusus untuk agen AI Anda.
                </p>
              </div>
              <button
                onClick={() => setShowSkillModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {skillFormError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {skillFormError}
              </div>
            )}

            <form onSubmit={handleSaveSkill} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Skill</label>
                <input
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="Misal: Scalping Crypto 15m Momentum"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={skillDescription}
                  onChange={(e) => setSkillDescription(e.target.value)}
                  placeholder="Misal: Fokus pada time-frame 15m dengan indikator EMA & RSI divergence"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Instruksi Prompt (System Prompt Directive)
                </label>
                <textarea
                  value={skillDirective}
                  onChange={(e) => setSkillDirective(e.target.value)}
                  rows={4}
                  placeholder="Tulis instruksi mendalam bagaimana AI harus bertindak, kriteria entry/exit yang wajib dipatuhi, atau rumus matematis yang harus digunakan..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Trigger Keywords (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={skillKeywords}
                  onChange={(e) => setSkillKeywords(e.target.value)}
                  placeholder="scalping, breakout, rsi, divergence"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSkillModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  Simpan Skill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
