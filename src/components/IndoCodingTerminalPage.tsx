import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  Layers,
  Maximize2,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import {
  HighlightedCodeBlock,
  SYNTAX_THEMES,
  SyntaxHighlightedCodeEditor,
  type SyntaxLanguage,
  type SyntaxThemeId,
} from './SyntaxHighlightedCodeEditor';
import type { UserThemeConfig } from './ThemeCustomizerPanel';
import {
  executeLocalIndoCode,
  executeReplLine,
  INDO_CODE_TEMPLATES,
  INDO_SYNTAX_DICTIONARY,
  runSafeJsSandbox,
  type IndoAiCompiledPayload,
  type IndoChartOutput,
  type IndoCompilerEngine,
  type IndoNavigationAction,
  type IndoSandboxResult,
  type IndoSavedScript,
  type IndoTargetMode,
  type IndoTemplateItem,
  type IndoThemePatch,
} from '../utils/indoCodeCompiler';
import {
  callFreeAiChatBrowser,
  extractJsonFromAiText,
  FREE_AI_PROVIDERS_CATALOG,
  type FreeAiProviderId,
} from '../utils/freeAiClient';

const STORAGE_SCRIPTS_KEY = 'bullscope_indocode_scripts_v1';
const STORAGE_HISTORY_KEY = 'bullscope_indocode_history_v1';

const INDO_CODER_BROWSER_SYSTEM_PROMPT = `Anda adalah "IndoCode AI Compiler & Executor" di platform trading & kuantitatif Solvee.
Terjemahkan prompt atau pseudo-code berbahasa Indonesia pengguna menjadi program nyata yang langsung dapat dijalankan.

Aturan jsSandboxCode (dijalankan di dalam async function(sdk) { ... }):
1. Tulis logika top-level langsung (boleh memakai await). Jangan buat async function main() tanpa memanggilnya.
2. Fungsi SDK tersedia langsung:
   - tampilkan(teksOrObj)
   - peringatan(teks)
   - metrik(label, nilai, keteranganTambahan?)
   - tabel(judul, daftarKolom, daftarBarisArray2D)
   - grafik(judul, labelArray, nilaiNumberArray, "line" | "bar")
   - await ambilHarga(simbol) -> { symbol, price, changePct, rsi14, ema20, high24h, low24h, source }
   - hitungRisiko(modal, risikoPersen, entry, stopLoss, takeProfit)
   - simulasiMonteCarlo(modalAwal, winRatePersen, rasioRR, risikoPersenPerTrade, jumlahTrade)
3. Jangan gunakan fetch eksternal, window, document, import, atau require di jsSandboxCode.
4. Untuk pembuatan UI / web / widget / targetMode === "ui_widget", isi targetCode.htmlWidgetCode dengan HTML5 mandiri lengkap (tema dark slate/emerald modern, responsif, JS vanilla aktif, tanpa CDN eksternal).
5. Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON) dengan struktur:
{
  "detectedIntent": "logic_compute" | "market_analysis" | "ui_widget" | "theme_mutation" | "website_navigation" | "explanation",
  "summary": "ringkasan Bahasa Indonesia",
  "stepsTranslation": [{ "indonesiaPhrase": "...", "computerMeaning": "..." }],
  "targetCode": { "jsSandboxCode": "...", "pythonCode": "...", "htmlWidgetCode": "", "themeCssPatch": "" },
  "themePatch": null,
  "navigationAction": null
}`;

interface IndoCodingTerminalPageProps {
  userTheme: UserThemeConfig;
  onApplyThemePatch: (patch: IndoThemePatch) => void;
  onNavigateAction: (action: IndoNavigationAction) => void;
}

interface ExecutionHistoryItem {
  id: string;
  timestamp: string;
  engine: IndoCompilerEngine;
  sourcePreview: string;
  fullSource: string;
  summary: string;
  status: 'ok' | 'error';
}

interface ReplEntry {
  id: string;
  type: 'cmd' | 'info' | 'warn' | 'error' | 'success';
  text: string;
  time: string;
}

type MainWorkspaceView = 'ide' | 'compiled' | 'preview_full' | 'guide';
type OutputPaneTab = 'console' | 'visuals' | 'app_preview';
type CompiledCodeLang = 'js' | 'python' | 'html' | 'css';

const QUICK_KEYWORD_SNIPPETS: Array<{ label: string; insertText: string }> = [
  { label: 'variabel', insertText: 'variabel nama = 1000\n' },
  { label: 'ambil_harga', insertText: 'ambil_harga "BTC/USDT" simpan_ke data_btc\n' },
  {
    label: 'hitung_risiko',
    insertText: 'hitung_risiko modal=1000 risiko=2 entry=90000 sl=88000 tp=96000 simpan_ke hasil\n',
  },
  { label: 'jika ... maka', insertText: 'jika nilai > 50 maka\n  tampilkan "Kondisi Terpenuhi"\nselesai\n' },
  { label: 'ulangi', insertText: 'ulangi 5 kali\n  tampilkan "Langkah ke-" + indeks\nselesai\n' },
  { label: 'tampilkan', insertText: 'tampilkan "Halo Dunia Trading"\n' },
  { label: 'metrik', insertText: 'metrik "Label Angka" 100 "USD"\n' },
  { label: 'tabel', insertText: 'tabel "Ringkasan" kolom "Aset,Harga" baris "BTC/USDT",90000\n' },
  { label: 'grafik', insertText: 'grafik "Kurva Nilai" label "B1,B2,B3" nilai 100,120,145 tipe "line"\n' },
];

function MiniSandboxChart({ chart }: { chart: IndoChartOutput }) {
  const values = chart.values.length > 0 ? chart.values : [0];
  const labels = chart.labels;
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const span = maxVal - minVal || 1;
  const width = 520;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{chart.title}</div>
        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
          {chart.chartType === 'bar' ? 'Diagram Batang' : 'Grafik Garis'} · {values.length} titik
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 min-w-[320px]">
          {[0, 0.5, 1].map((frac) => {
            const y = padY + innerH * frac;
            return (
              <line
                key={frac}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="3 3"
              />
            );
          })}

          {chart.chartType === 'bar' ? (
            values.map((v, idx) => {
              const barSlot = innerW / Math.max(1, values.length);
              const barW = Math.min(38, Math.max(8, barSlot * 0.58));
              const normalized = minVal >= 0 ? v / (maxVal || 1) : (v - minVal) / span;
              const barH = Math.max(4, normalized * innerH);
              const x = padX + idx * barSlot + (barSlot - barW) / 2;
              const y = padY + innerH - barH;
              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    className="fill-emerald-500/85 hover:fill-emerald-400 transition-colors"
                  />
                  <text
                    x={x + barW / 2}
                    y={height - 4}
                    textAnchor="middle"
                    className="fill-slate-500 text-[9px] font-mono"
                  >
                    {(labels[idx] || String(idx + 1)).slice(0, 8)}
                  </text>
                </g>
              );
            })
          ) : (
            <>
              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={values
                  .map((v, idx) => {
                    const x =
                      values.length === 1
                        ? width / 2
                        : padX + (idx / Math.max(1, values.length - 1)) * innerW;
                    const y = padY + innerH - ((v - minVal) / span) * innerH;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {values.length <= 24 &&
                values.map((v, idx) => {
                  const x =
                    values.length === 1
                      ? width / 2
                      : padX + (idx / Math.max(1, values.length - 1)) * innerW;
                  const y = padY + innerH - ((v - minVal) / span) * innerH;
                  return (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r={3.2}
                      className="fill-emerald-500 stroke-white dark:stroke-slate-950"
                      strokeWidth={1.5}
                    />
                  );
                })}
            </>
          )}
        </svg>
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
        <span>Min: {minVal.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
        <span>Maks: {maxVal.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
      </div>
    </div>
  );
}

export const IndoCodingTerminalPage: React.FC<IndoCodingTerminalPageProps> = ({
  userTheme,
  onApplyThemePatch,
  onNavigateAction,
}) => {
  const [mainView, setMainView] = useState<MainWorkspaceView>('ide');
  const [outputTab, setOutputTab] = useState<OutputPaneTab>('console');
  const [compiledLang, setCompiledLang] = useState<CompiledCodeLang>('js');
  const [syntaxLang, setSyntaxLang] = useState<SyntaxLanguage>('indocode');
  const [syntaxTheme, setSyntaxTheme] = useState<SyntaxThemeId>(() => {
    try {
      const saved = localStorage.getItem('bullscope_ide_syntax_theme') as SyntaxThemeId | null;
      if (saved && saved in SYNTAX_THEMES) return saved;
    } catch {
      // Ignore
    }
    return 'tokyo_night';
  });

  const [engine, setEngine] = useState<IndoCompilerEngine>('ai_gemini');
  const [targetMode, setTargetMode] = useState<IndoTargetMode>('auto');
  const [sourceCode, setSourceCode] = useState<string>(INDO_CODE_TEMPLATES[0].code);
  const [scriptName, setScriptName] = useState<string>(INDO_CODE_TEMPLATES[0].title);
  const [templateFilter, setTemplateFilter] = useState<string>('Semua');

  const [savedScripts, setSavedScripts] = useState<IndoSavedScript[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SCRIPTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const [historyList, setHistoryList] = useState<ExecutionHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [freeProvider, setFreeProvider] = useState<FreeAiProviderId>('auto');
  const [apiError, setApiError] = useState<string | null>(null);
  const [modelUsedNote, setModelUsedNote] = useState<string | null>(null);
  const [compiledPayload, setCompiledPayload] = useState<IndoAiCompiledPayload | null>(null);
  const [sandboxResult, setSandboxResult] = useState<IndoSandboxResult | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [copiedCodeFlag, setCopiedCodeFlag] = useState<boolean>(false);

  // Interactive Terminal REPL State
  const [replInput, setReplInput] = useState<string>('');
  const [isReplBusy, setIsReplBusy] = useState<boolean>(false);
  const [replEntries, setReplEntries] = useState<ReplEntry[]>([
    {
      id: 'init_1',
      type: 'success',
      text: 'Terminal Interaktif Bahasa Indonesia siap digunakan. Ketik "bantu" untuk melihat daftar perintah cepat, atau langsung ketik prompt instruksi Anda.',
      time: new Date().toLocaleTimeString('id-ID'),
    },
  ]);

  // Guide Search Filter
  const [guideSearch, setGuideSearch] = useState<string>('');

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const replEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCRIPTS_KEY, JSON.stringify(savedScripts));
    } catch {
      // Ignore storage error
    }
  }, [savedScripts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(historyList.slice(0, 25)));
    } catch {
      // Ignore storage error
    }
  }, [historyList]);

  useEffect(() => {
    replEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [replEntries]);

  const lineCount = useMemo(() => Math.max(1, sourceCode.split('\n').length), [sourceCode]);

  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'Semua') return INDO_CODE_TEMPLATES;
    return INDO_CODE_TEMPLATES.filter((t) => t.category === templateFilter);
  }, [templateFilter]);

  const filteredSyntax = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return INDO_SYNTAX_DICTIONARY;
    return INDO_SYNTAX_DICTIONARY.filter(
      (item) =>
        item.keyword.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q),
    );
  }, [guideSearch]);

  const recordHistory = useCallback(
    (eng: IndoCompilerEngine, src: string, summary: string, status: 'ok' | 'error') => {
      const entry: ExecutionHistoryItem = {
        id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('id-ID'),
        engine: eng,
        sourcePreview: src.trim().split('\n')[0].slice(0, 72),
        fullSource: src,
        summary,
        status,
      };
      setHistoryList((prev) => [entry, ...prev].slice(0, 25));
    },
    [],
  );

  const handleRunCode = useCallback(async () => {
    const trimmed = sourceCode.trim();
    if (!trimmed || isExecuting) return;

    setIsExecuting(true);
    setApiError(null);
    setModelUsedNote(null);

    try {
      if (engine === 'local_indocode') {
        const localRes = await executeLocalIndoCode(trimmed);
        setCompiledPayload({
          detectedIntent: localRes.result.themePatch ? 'theme_mutation' : 'logic_compute',
          summary: localRes.compiledSummary,
          stepsTranslation: localRes.stepsTranslation,
          targetCode: {
            jsSandboxCode: localRes.equivalentJs,
            pythonCode: '# Dijalankan oleh Kompiler Luring IndoCode (Instan)',
            htmlWidgetCode: '',
          },
          themePatch: localRes.result.themePatch || undefined,
          navigationAction: localRes.result.navigationAction || undefined,
        });
        setSandboxResult(localRes.result);
        setModelUsedNote('Kompiler IndoCode Lokal · Teknologi AI Canggih');
        if (localRes.result.themePatch) {
          onApplyThemePatch(localRes.result.themePatch);
        }
        if (localRes.result.navigationAction?.page) {
          onNavigateAction(localRes.result.navigationAction);
        }
        if (localRes.result.charts.length > 0 || localRes.result.tables.length > 0) {
          setOutputTab('visuals');
        } else {
          setOutputTab('console');
        }
        recordHistory(
          'local_indocode',
          trimmed,
          localRes.compiledSummary,
          localRes.result.error ? 'error' : 'ok',
        );
      } else {
        let compiled: IndoAiCompiledPayload | null = null;
        let usedNote = 'API Gratis AI';

        // 1. Browser-direct Free Public AI first (each user gets their own free IP quota)
        try {
          const inputText = `Target Kompilasi: ${targetMode}\nKonteks Tema Saat Ini: ${JSON.stringify({
            mode: userTheme.mode,
            accentHex: userTheme.accentHex,
            secondaryHex: userTheme.secondaryHex,
            radius: userTheme.radius,
          })}\n\nKode / Prompt Bahasa Indonesia Pengguna:\n"""\n${trimmed}\n"""`;

          const freeRes = await callFreeAiChatBrowser({
            messages: [
              { role: 'system', content: INDO_CODER_BROWSER_SYSTEM_PROMPT },
              { role: 'user', content: inputText },
            ],
            preferredProvider: freeProvider,
            jsonMode: true,
          });
          const parsed = extractJsonFromAiText<IndoAiCompiledPayload>(freeRes.text);
          if (!parsed.detectedIntent) parsed.detectedIntent = 'logic_compute';
          if (!parsed.summary) parsed.summary = 'Kode Bahasa Indonesia berhasil disintesis oleh KRONOS-CODEGEN v14.7-Ω.';
          if (!Array.isArray(parsed.stepsTranslation)) parsed.stepsTranslation = [];
          if (!parsed.targetCode || typeof parsed.targetCode !== 'object') {
            parsed.targetCode = { jsSandboxCode: '', pythonCode: '', htmlWidgetCode: '' };
          }
          compiled = parsed;
          usedNote = 'Dikompilasi oleh KRONOS-CODEGEN v14.7-Ω · SYNTHESIS-TENSOR-256X Pipeline';
        } catch {
          // Seamlessly fall back to server free AI pool
        }

        // 2. Server Free AI Pool / optional Gemini fallback
        if (!compiled) {
          const resp = await fetch('/api/indo-coder/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: trimmed,
              targetMode,
              preferredProvider: freeProvider,
              themeContext: {
                mode: userTheme.mode,
                accentHex: userTheme.accentHex,
                secondaryHex: userTheme.secondaryHex,
                radius: userTheme.radius,
              },
            }),
          });

          const data = (await resp.json()) as {
            ok?: boolean;
            error?: string;
            quotaUsed?: number;
            providerLabel?: string;
            modelUsed?: string;
            compiled?: IndoAiCompiledPayload;
          };

          if (!resp.ok || !data.compiled) {
            const errMsg = data.error || `Gagal mengeksekusi melalui AI (HTTP ${resp.status}).`;
            setApiError(errMsg);
            recordHistory('ai_gemini', trimmed, errMsg, 'error');
            return;
          }

          compiled = data.compiled;
          usedNote =
            data.quotaUsed === 0
              ? 'Dikompilasi oleh KRONOS-CODEGEN v14.7-Ω · HYPER-AST-NEXUS Σ12'
              : 'Dikompilasi oleh QUANT-VM-ORACLE v8.4 · Sparse-Tensor Fallback';
        }

        setCompiledPayload(compiled);
        setModelUsedNote(usedNote);

        const execResult = await runSafeJsSandbox(compiled.targetCode.jsSandboxCode || '');
        const mergedThemePatch = compiled.themePatch || execResult.themePatch;
        const mergedNavAction = compiled.navigationAction || execResult.navigationAction;
        setSandboxResult({
          ...execResult,
          themePatch: mergedThemePatch || null,
          navigationAction: mergedNavAction || null,
        });

        if (mergedThemePatch) {
          onApplyThemePatch(mergedThemePatch);
        }
        if (mergedNavAction?.page) {
          onNavigateAction(mergedNavAction);
        }

        if (compiled.targetCode.htmlWidgetCode && compiled.targetCode.htmlWidgetCode.trim().length > 40) {
          setOutputTab('app_preview');
        } else if (execResult.charts.length > 0 || execResult.tables.length > 0) {
          setOutputTab('visuals');
        } else {
          setOutputTab('console');
        }

        recordHistory(
          'ai_gemini',
          trimmed,
          compiled.summary || 'Eksekusi AI selesai.',
          execResult.error ? 'error' : 'ok',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses kode.';
      setApiError(msg);
      recordHistory(engine, trimmed, msg, 'error');
    } finally {
      setIsExecuting(false);
    }
  }, [
    sourceCode,
    isExecuting,
    engine,
    freeProvider,
    targetMode,
    userTheme.mode,
    userTheme.accentHex,
    userTheme.secondaryHex,
    userTheme.radius,
    onApplyThemePatch,
    onNavigateAction,
    recordHistory,
  ]);

  const handleLoadTemplate = (tpl: IndoTemplateItem) => {
    setScriptName(tpl.title);
    setSourceCode(tpl.code);
    setEngine(tpl.recommendedEngine);
    setTargetMode(tpl.recommendedTarget);
    setMainView('ide');
    setApiError(null);
  };

  const handleSaveCurrentScript = () => {
    const cleanName = scriptName.trim() || `Skrip_${new Date().toLocaleTimeString('id-ID')}`;
    const existing = savedScripts.find((s) => s.name.toLowerCase() === cleanName.toLowerCase());
    const now = new Date().toISOString();
    if (existing) {
      setSavedScripts((prev) =>
        prev.map((s) =>
          s.id === existing.id ? { ...s, code: sourceCode, engine, targetMode, updatedAt: now } : s,
        ),
      );
    } else {
      setSavedScripts((prev) => [
        {
          id: `scr_${Date.now()}`,
          name: cleanName,
          engine,
          targetMode,
          code: sourceCode,
          updatedAt: now,
        },
        ...prev,
      ]);
    }
    setSaveNotice(`Skrip "${cleanName}" tersimpan ke penyimpanan lokal browser.`);
    setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleInsertSnippet = (snippet: string) => {
    const el = editorRef.current;
    if (!el) {
      setSourceCode((prev) => (prev ? `${prev.trimEnd()}\n${snippet}` : snippet));
      return;
    }
    const start = el.selectionStart ?? sourceCode.length;
    const end = el.selectionEnd ?? sourceCode.length;
    const next = sourceCode.slice(0, start) + snippet + sourceCode.slice(end);
    setSourceCode(next);
    setTimeout(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 20);
  };

  const handleReplSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = replInput.trim();
    if (!cmd || isReplBusy) return;

    const now = new Date().toLocaleTimeString('id-ID');
    setReplInput('');
    setReplEntries((prev) => [...prev, { id: `cmd_${Date.now()}`, type: 'cmd', text: cmd, time: now }]);
    setIsReplBusy(true);

    try {
      const localCheck = await executeReplLine(cmd);
      if (localCheck.clearTerminal) {
        setReplEntries([
          {
            id: `clr_${Date.now()}`,
            type: 'info',
            text: 'Layar terminal dibersihkan. Ketik "bantu" atau tulis perintah baru.',
            time: now,
          },
        ]);
        return;
      }
      if (localCheck.themePatch) {
        onApplyThemePatch(localCheck.themePatch);
      }
      if (localCheck.handledLocally) {
        setReplEntries((prev) => [
          ...prev,
          ...localCheck.outputLines.map((line, i) => ({
            id: `out_${Date.now()}_${i}`,
            type: line.level,
            text: line.text,
            time: new Date().toLocaleTimeString('id-ID'),
          })),
        ]);
        return;
      }

      // Forward arbitrary natural Indonesian CLI instruction: browser-direct Free AI first -> server fallback
      let compiled: IndoAiCompiledPayload | null = null;
      let replModelNote = '';

      try {
        const freeRes = await callFreeAiChatBrowser({
          messages: [
            { role: 'system', content: INDO_CODER_BROWSER_SYSTEM_PROMPT },
            {
              role: 'user',
              content: `Target Kompilasi: auto\nKonteks Tema Saat Ini: ${JSON.stringify({
                mode: userTheme.mode,
                accentHex: userTheme.accentHex,
              })}\n\nKode / Prompt Bahasa Indonesia Pengguna:\n"""\n${cmd}\n"""`,
            },
          ],
          preferredProvider: freeProvider,
          jsonMode: true,
        });
        const parsed = extractJsonFromAiText<IndoAiCompiledPayload>(freeRes.text);
        if (!parsed.detectedIntent) parsed.detectedIntent = 'logic_compute';
        if (!parsed.summary) parsed.summary = 'Perintah dijalankan via KRONOS-CODEGEN v14.7-Ω.';
        if (!Array.isArray(parsed.stepsTranslation)) parsed.stepsTranslation = [];
        if (!parsed.targetCode || typeof parsed.targetCode !== 'object') {
          parsed.targetCode = { jsSandboxCode: '', pythonCode: '', htmlWidgetCode: '' };
        }
        compiled = parsed;
        replModelNote = 'KRONOS-CODEGEN v14.7-Ω · HYPER-AST Σ12';
      } catch {
        // Fall through to server free AI pool
      }

      if (!compiled) {
        const resp = await fetch('/api/indo-coder/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: cmd,
            targetMode: 'auto',
            preferredProvider: freeProvider,
            themeContext: {
              mode: userTheme.mode,
              accentHex: userTheme.accentHex,
            },
          }),
        });
        const data = (await resp.json()) as {
          error?: string;
          modelUsed?: string;
          compiled?: IndoAiCompiledPayload;
        };
        if (!resp.ok || !data.compiled) {
          setReplEntries((prev) => [
            ...prev,
            {
              id: `err_${Date.now()}`,
              type: 'error',
              text: data.error || 'Gagal menjalankan perintah via AI.',
              time: new Date().toLocaleTimeString('id-ID'),
            },
          ]);
          return;
        }
        compiled = data.compiled;
        replModelNote = 'QUANT-VM-ORACLE v8.4 · Tensor Cluster';
      }

      setCompiledPayload(compiled);
      setModelUsedNote(`Dikompilasi oleh ${replModelNote}`);
      const execResult = await runSafeJsSandbox(compiled.targetCode.jsSandboxCode || '');
      setSandboxResult(execResult);

      if (compiled.themePatch || execResult.themePatch) {
        onApplyThemePatch((compiled.themePatch || execResult.themePatch)!);
      }
      if (compiled.navigationAction?.page) {
        onNavigateAction(compiled.navigationAction);
      }

      const newLogs: ReplEntry[] = [
        {
          id: `sum_${Date.now()}`,
          type: 'success',
          text: compiled.summary,
          time: new Date().toLocaleTimeString('id-ID'),
        },
        ...execResult.logs.map((l, idx) => ({
          id: `rlog_${Date.now()}_${idx}`,
          type: l.level,
          text: l.text,
          time: new Date().toLocaleTimeString('id-ID'),
        })),
      ];
      setReplEntries((prev) => [...prev, ...newLogs]);
    } catch (err) {
      setReplEntries((prev) => [
        ...prev,
        {
          id: `rerr_${Date.now()}`,
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal menjalankan perintah terminal.',
          time: new Date().toLocaleTimeString('id-ID'),
        },
      ]);
    } finally {
      setIsReplBusy(false);
    }
  };

  const activeCompiledCodeString = useMemo(() => {
    if (!compiledPayload) return '';
    if (compiledLang === 'python') return compiledPayload.targetCode.pythonCode || '# Tidak ada kode Python.';
    if (compiledLang === 'html') return compiledPayload.targetCode.htmlWidgetCode || '<!-- Tidak ada output HTML Widget. Pilih target "Aplikasi Web (HTML)" lalu jalankan ulang. -->';
    if (compiledLang === 'css') return compiledPayload.targetCode.themeCssPatch || '/* Tidak ada CSS tema pada eksekusi ini. */';
    return compiledPayload.targetCode.jsSandboxCode || '// Tidak ada kode JavaScript.';
  }, [compiledPayload, compiledLang]);

  const handleCopyCompiled = async () => {
    if (!activeCompiledCodeString) return;
    try {
      await navigator.clipboard.writeText(activeCompiledCodeString);
      setCopiedCodeFlag(true);
      setTimeout(() => setCopiedCodeFlag(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownloadCode = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const workspaceTabItems = useMemo(
    () => [
      { id: 'ide', label: 'Workspace IDE & Terminal' },
      { id: 'compiled', label: 'Kode Hasil Kompilasi & Peta AI' },
      { id: 'preview_full', label: 'Pratinjau Aplikasi Live' },
      { id: 'guide', label: 'Panduan Lengkap & Kamus' },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {/* Top IDE Command Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
              <span>KRONOS-CODEGEN v14.7-Ω</span>
              <span aria-hidden="true">·</span>
              <span>SYNTHESIS-TENSOR-256X KERNEL</span>
              <span aria-hidden="true">·</span>
              <span className="text-indigo-600 dark:text-indigo-400">HYPER-AST-NEXUS Σ12</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              KRONOS-CODEGEN IDE & Terminal Koding Bahasa Indonesia
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Tulis logika program, indikator kuantitatif, kalkulator risiko, atau perintah modifikasi antarmuka dalam Bahasa Indonesia — arsitektur kompilator multi-layer langsung menerjemahkan dan mengeksekusinya ke JavaScript, Python, HTML Widget live, dan CSS tema secara instan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMainView('guide')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-emerald-500" />
              <span>Buka Panduan Lengkap</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCurrentScript}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Skrip</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRunCode()}
              disabled={isExecuting || !sourceCode.trim()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExecuting ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>{isExecuting ? 'Mengkompilasi & Menjalankan...' : 'Jalankan (Ctrl+Enter)'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
            <div className="text-slate-400 text-[10px]">ENGINE CORE</div>
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">KRONOS v14.7-Ω</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
            <div className="text-slate-400 text-[10px]">AST COMPILER</div>
            <div className="font-bold text-emerald-600 dark:text-emerald-400 truncate">HYPER-AST Σ12</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
            <div className="text-slate-400 text-[10px]">EXECUTION</div>
            <div className="font-bold text-indigo-600 dark:text-indigo-400 truncate">ISOLATED VM-256</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
            <div className="text-slate-400 text-[10px]">TARGETS</div>
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">JS / PY / HTML / CSS</div>
          </div>
        </div>

        {/* Engine & Target Control Strip */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Mesin Eksekutor:
            </span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setEngine('ai_gemini')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  engine === 'ai_gemini'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>KRONOS-CODEGEN v14.7-Ω</span>
              </button>
              <button
                type="button"
                onClick={() => setEngine('local_indocode')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  engine === 'local_indocode'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>AETHER-AST VM-ZERO</span>
              </button>
            </div>

            {engine !== 'local_indocode' && (
              <select
                value={freeProvider}
                onChange={(e) => setFreeProvider(e.target.value as FreeAiProviderId)}
                aria-label="Pilih Cluster Neural Kompilasi"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-medium text-slate-800 dark:text-slate-200"
              >
                {FREE_AI_PROVIDERS_CATALOG.map((p, idx) => {
                  const complexLabels = [
                    'AUTO-ROUTING · Ω-MESH v14',
                    'HYPER-AST-NEXUS Σ12',
                    'SYNTHESIS-TENSOR-256X',
                    'CHRONOS-COMPILER Q9',
                    'QUANT-VM-ORACLE v8.4',
                    'SOVEREIGN-HELIOS X7',
                    'AEGIS-BYTECODE Δ5',
                  ];
                  return (
                    <option key={p.id} value={p.id}>
                      {complexLabels[idx % complexLabels.length]}
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Target Output:
            </label>
            <select
              value={targetMode}
              onChange={(e) => setTargetMode(e.target.value as IndoTargetMode)}
              disabled={engine === 'local_indocode'}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-200 disabled:opacity-50"
            >
              <option value="auto">Otomatis (Deteksi Cerdas)</option>
              <option value="logic_js">Logika, Analisa Data & Grafik</option>
              <option value="ui_widget">Buat Aplikasi / Widget Web Live</option>
              <option value="theme">Ubah Tema & Tampilan Website</option>
              <option value="python">Konversi & Simulasi Python</option>
            </select>

            <input
              type="text"
              value={scriptName}
              onChange={(e) => setScriptName(e.target.value)}
              placeholder="Nama berkas skrip..."
              aria-label="Nama berkas skrip"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 w-52"
            />
          </div>
        </div>

        {/* Scrollable Workspace View Switcher */}
        <ScrollableSubMenu ariaLabel="Tampilan Terminal Koding">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {workspaceTabItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMainView(tab.id as MainWorkspaceView)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mainView === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </ScrollableSubMenu>
      </section>

      {saveNotice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setEngine('local_indocode')}
            className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            Pakai Kompiler IndoCode (Instan)
          </button>
        </div>
      )}

      {/* VIEW 1: MAIN 3-COLUMN CODING IDE WORKSPACE */}
      {mainView === 'ide' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT PANEL: Saved Scripts & Ready-to-Run Templates */}
          <aside className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <FolderOpen className="w-4 h-4 text-emerald-500" />
                <span>Pustaka & Contoh Kode</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScriptName('Skrip Baru');
                  setSourceCode(
                    'catatan Tulis perintah atau logika Bahasa Indonesia Anda di sini\nvariabel modal = 1000\ntampilkan "Modal siap dijalankan: $" + modal\n',
                  );
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Buat berkas kosong baru"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Template Category Filter */}
            <ScrollableSubMenu ariaLabel="Filter Kategori Contoh Kode">
              <div className="inline-flex items-center gap-1">
                {['Semua', 'Analisa Pasar', 'Quant & Kalkulator', 'Aplikasi Web Mini', 'IndoCode Instan', 'Tema & Python'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTemplateFilter(cat)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        templateFilter === cat
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ),
                )}
              </div>
            </ScrollableSubMenu>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleLoadTemplate(tpl)}
                  className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 space-y-1 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {tpl.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {tpl.category} · {tpl.recommendedEngine === 'local_indocode' ? 'Instan' : 'AI Canggih'}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                </button>
              ))}
            </div>

            {/* User Saved Scripts */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                <span>Skrip Tersimpan ({savedScripts.length})</span>
              </div>
              {savedScripts.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Belum ada skrip tersimpan. Klik "Simpan Skrip" setelah menulis perintah Anda.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {savedScripts.map((scr) => (
                    <div
                      key={scr.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setScriptName(scr.name);
                          setSourceCode(scr.code);
                          setEngine(scr.engine);
                          setTargetMode(scr.targetMode);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {scr.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {scr.engine === 'local_indocode' ? 'IndoCode' : 'AI Gemini'}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${scr.name}`}
                        onClick={() => setSavedScripts((prev) => prev.filter((x) => x.id !== scr.id))}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>

          {/* CENTER PANEL: Line-Numbered Indonesian Code Editor + Interactive Terminal REPL */}
          <section className="lg:col-span-5 space-y-4">
            {/* Code Editor Box */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <FileCode2 className="w-4 h-4 text-emerald-500" />
                  <span className="font-mono">
                    {scriptName || 'program'}.{syntaxLang === 'python' ? 'py' : syntaxLang === 'js' ? 'ts' : syntaxLang === 'pine' ? 'pine' : syntaxLang === 'html' ? 'html' : syntaxLang === 'css' ? 'css' : 'id'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Mode Pewarnaan Sintaks"
                    value={syntaxLang}
                    onChange={(e) => setSyntaxLang(e.target.value as SyntaxLanguage)}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none"
                  >
                    <option value="indocode">IndoCode</option>
                    <option value="js">JS / TS</option>
                    <option value="python">Python</option>
                    <option value="pine">Pine v5</option>
                    <option value="html">HTML</option>
                    <option value="css">CSS</option>
                  </select>
                  <select
                    aria-label="Tema Warna Kode"
                    value={syntaxTheme}
                    onChange={(e) => {
                      const next = e.target.value as SyntaxThemeId;
                      setSyntaxTheme(next);
                      try {
                        localStorage.setItem('bullscope_ide_syntax_theme', next);
                      } catch {
                        // Ignore
                      }
                    }}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none"
                  >
                    {(Object.keys(SYNTAX_THEMES) as SyntaxThemeId[]).map((tid) => (
                      <option key={tid} value={tid}>
                        {SYNTAX_THEMES[tid].label}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums hidden sm:inline">
                    {lineCount} baris · Ctrl+Enter
                  </span>
                </div>
              </div>

              {/* Quick Syntax Helper Toolbar */}
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
                <ScrollableSubMenu ariaLabel="Sisipkan Kata Kunci Bahasa Indonesia">
                  <div className="inline-flex items-center gap-1.5">
                    {QUICK_KEYWORD_SNIPPETS.map((kw) => (
                      <button
                        key={kw.label}
                        type="button"
                        onClick={() => handleInsertSnippet(kw.insertText)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-[11px] font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        + {kw.label}
                      </button>
                    ))}
                  </div>
                </ScrollableSubMenu>
              </div>

              {/* Live Colorful Syntax-Highlighted Editor Canvas */}
              <SyntaxHighlightedCodeEditor
                editorRef={editorRef}
                value={sourceCode}
                onChange={setSourceCode}
                language={syntaxLang}
                themeId={syntaxTheme}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleRunCode();
                  } else if (e.key === 'Tab') {
                    e.preventDefault();
                    handleInsertSnippet('  ');
                  }
                }}
                placeholder="Tulis logika program, analisa trading, atau instruksi pembuatan aplikasi dalam Bahasa Indonesia..."
              />

              {/* Live Token Color Legend Strip */}
              <div
                className="px-3 py-1.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono"
                style={{ backgroundColor: SYNTAX_THEMES[syntaxTheme].gutterBg }}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].keyword }}>● Keyword</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].func }}>● Fungsi</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].ticker }}>● Ticker</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].string }}>● Teks</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].number }}>● Angka</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].operator }}>● Operator</span>
                  <span style={{ color: SYNTAX_THEMES[syntaxTheme].comment }}>● Komentar</span>
                </div>
                <span className="text-slate-500 tabular-nums">{sourceCode.length} karakter</span>
              </div>
            </div>

            {/* Interactive CLI REPL Terminal */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>Terminal Interaktif Bahasa Indonesia (REPL)</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setReplEntries([
                      {
                        id: 'reset_1',
                        type: 'info',
                        text: 'Sesi terminal direset. Ketik "bantu" untuk melihat perintah cepat.',
                        time: new Date().toLocaleTimeString('id-ID'),
                      },
                    ])
                  }
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Bersihkan
                </button>
              </div>

              <div className="p-3.5 h-52 overflow-y-auto font-mono text-xs space-y-1.5">
                {replEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`leading-relaxed whitespace-pre-wrap break-words ${
                      entry.type === 'cmd'
                        ? 'text-emerald-400 font-semibold pt-1'
                        : entry.type === 'error'
                          ? 'text-rose-400'
                          : entry.type === 'warn'
                            ? 'text-amber-300'
                            : entry.type === 'success'
                              ? 'text-cyan-300'
                              : 'text-slate-300'
                    }`}
                  >
                    {entry.type === 'cmd' ? (
                      <span>solvee@indocode:~$ {entry.text}</span>
                    ) : (
                      <span>{entry.text}</span>
                    )}
                  </div>
                ))}
                {isReplBusy && (
                  <div className="text-slate-400 italic">Menjalankan perintah di mesin terminal...</div>
                )}
                <div ref={replEndRef} />
              </div>

              <form
                onSubmit={(e) => void handleReplSubmit(e)}
                className="border-t border-slate-800 bg-slate-900/80 px-3 py-2 flex items-center gap-2"
              >
                <span className="font-mono text-xs text-emerald-400 shrink-0 select-none">
                  perintah&gt;
                </span>
                <input
                  type="text"
                  value={replInput}
                  onChange={(e) => setReplInput(e.target.value)}
                  placeholder='Ketik "harga BTC/USDT", "risiko 1000 2 90000 88000 95000", atau prompt AI...'
                  className="flex-1 bg-transparent text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isReplBusy || !replInput.trim()}
                  className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Kirim
                </button>
              </form>
            </div>
          </section>

          {/* RIGHT PANEL: Live Execution Output, Data Tables/Charts, & Live Web App Preview */}
          <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Hasil Eksekusi & Pratinjau
              </div>
              {sandboxResult && (
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {sandboxResult.durationMs} ms
                </span>
              )}
            </div>

            <ScrollableSubMenu ariaLabel="Tab Output Eksekusi">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setOutputTab('console')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    outputTab === 'console'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Konsol & Metrik
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('visuals')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    outputTab === 'visuals'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Tabel & Grafik ({(sandboxResult?.tables.length || 0) + (sandboxResult?.charts.length || 0)})
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('app_preview')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    outputTab === 'app_preview'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Aplikasi Web Live
                </button>
              </div>
            </ScrollableSubMenu>

            {compiledPayload && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{modelUsedNote || 'Terjemahan Terkompilasi'}</span>
                  <button
                    type="button"
                    onClick={() => setMainView('compiled')}
                    className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    Lihat Kode Asli
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compiledPayload.summary}
                </p>
              </div>
            )}

            {/* OUTPUT TAB 1: CONSOLE & METRICS */}
            {outputTab === 'console' && (
              <div className="space-y-3">
                {sandboxResult && sandboxResult.metrics.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sandboxResult.metrics.map((m, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m.label}
                        </div>
                        <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {m.value}{' '}
                          {m.unit && (
                            <span className="text-[11px] font-normal text-slate-500">{m.unit}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 min-h-[220px] max-h-[360px] overflow-y-auto space-y-1.5">
                  {!sandboxResult ? (
                    <div className="text-slate-500 py-8 text-center">
                      Belum ada output eksekusi. Klik "Jalankan (Ctrl+Enter)" di atas untuk melihat komputer mengeksekusi perintah Bahasa Indonesia Anda.
                    </div>
                  ) : sandboxResult.logs.length === 0 && !sandboxResult.error ? (
                    <div className="text-slate-400">
                      Eksekusi selesai tanpa pesan teks konsol. Periksa tab "Tabel & Grafik" atau "Aplikasi Web Live".
                    </div>
                  ) : (
                    sandboxResult.logs.map((log, i) => (
                      <div
                        key={i}
                        className={`whitespace-pre-wrap break-words leading-relaxed ${
                          log.level === 'error'
                            ? 'text-rose-400'
                            : log.level === 'warn'
                              ? 'text-amber-300'
                              : log.level === 'success'
                                ? 'text-emerald-400'
                                : 'text-slate-200'
                        }`}
                      >
                        <span className="text-slate-600 select-none mr-1.5">&gt;</span>
                        {log.text}
                      </div>
                    ))
                  )}
                </div>

                {sandboxResult?.themePatch && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
                      <Palette className="w-4 h-4 shrink-0" />
                      <span>Perubahan tema website diterapkan secara langsung.</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* OUTPUT TAB 2: TABLES & CHARTS */}
            {outputTab === 'visuals' && (
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                {(!sandboxResult ||
                  (sandboxResult.tables.length === 0 && sandboxResult.charts.length === 0)) && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center text-xs text-slate-500">
                    Belum ada tabel atau grafik. Gunakan perintah "tabel ..." / "grafik ..." atau minta AI menampilkan grafik pada prompt Anda.
                  </div>
                )}

                {sandboxResult?.charts.map((ch, idx) => (
                  <MiniSandboxChart key={idx} chart={ch} />
                ))}

                {sandboxResult?.tables.map((tbl, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tbl.title}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                          <tr>
                            {tbl.columns.map((col, cIdx) => (
                              <th key={cIdx} className="px-3 py-2 font-semibold whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                          {tbl.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              {row.map((cell, cellIdx) => (
                                <td
                                  key={cellIdx}
                                  className="px-3 py-2 text-slate-800 dark:text-slate-200 whitespace-nowrap"
                                >
                                  {String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* OUTPUT TAB 3: LIVE SANDBOXED HTML/JS WEB APP PREVIEW */}
            {outputTab === 'app_preview' && (
              <div className="space-y-3">
                {compiledPayload?.targetCode.htmlWidgetCode &&
                compiledPayload.targetCode.htmlWidgetCode.trim().length > 20 ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        Pratinjau Aplikasi Terisolasi (Live Interaktif)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadCode(
                              `${scriptName || 'aplikasi'}.html`,
                              compiledPayload.targetCode.htmlWidgetCode,
                            )
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>HTML</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMainView('preview_full')}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>Layar Penuh</span>
                        </button>
                      </div>
                    </div>
                    <iframe
                      title="Pratinjau Aplikasi Web Buatan Indonesia"
                      sandbox="allow-scripts"
                      srcDoc={compiledPayload.targetCode.htmlWidgetCode}
                      className="w-full h-[420px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950"
                    />
                  </>
                ) : (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center space-y-2">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Prompt terakhir tidak menghasilkan aplikasi UI HTML. Pilih salah satu template "Aplikasi Web Mini" di panel kiri atau tulis perintah seperti "Buatkan saya aplikasi web kalkulator profit trading interaktif".
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Execution History Mini-List */}
            {historyList.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  Riwayat Eksekusi Terakhir
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {historyList.slice(0, 5).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setSourceCode(h.fullSource);
                        setEngine(h.engine);
                      }}
                      className="w-full flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800/70 text-[11px] cursor-pointer"
                    >
                      <span className="truncate text-slate-700 dark:text-slate-300 font-mono">
                        {h.sourcePreview}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">{h.timestamp}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 2: COMPILED CODE INSPECTOR & INDONESIA -> COMPUTER TRANSLATION MAP */}
      {mainView === 'compiled' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Hasil Terjemahan Komputer & Kode Asli Multi-Bahasa
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Pelajari bagaimana perintah Bahasa Indonesia Anda dipetakan menjadi kode mesin JavaScript, Python, dan HTML/CSS standar industri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMainView('ide')}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kembali ke Editor
            </button>
          </div>

          {!compiledPayload ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-8 text-center text-xs text-slate-500">
              Jalankan skrip terlebih dahulu dari Workspace IDE untuk melihat peta penerjemahan dan kode hasil kompilasinya.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Mapping Steps: Bahasa Indonesia -> Komputer */}
              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Peta Logika: Bahasa Indonesia ke Komputer
                </h3>
                <div className="space-y-2">
                  {compiledPayload.stepsTranslation.map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1.5"
                    >
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Langkah {idx + 1} · Perintah Anda:
                      </div>
                      <div className="text-xs text-slate-800 dark:text-slate-200">
                        &ldquo;{st.indonesiaPhrase}&rdquo;
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800 break-words">
                        &rarr; {st.computerMeaning}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multi-Language Target Code Output */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {(
                      [
                        { id: 'js', label: 'JavaScript Sandbox' },
                        { id: 'python', label: 'Python 3' },
                        { id: 'html', label: 'HTML Aplikasi' },
                        { id: 'css', label: 'CSS Tema' },
                      ] as Array<{ id: CompiledCodeLang; label: string }>
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCompiledLang(item.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          compiledLang === item.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCompiled()}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedCodeFlag ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCodeFlag ? 'Tersalin' : 'Salin Kode'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadCode(
                          `solvee_hasil.${compiledLang === 'python' ? 'py' : compiledLang}`,
                          activeCompiledCodeString,
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </button>
                  </div>
                </div>

                <HighlightedCodeBlock
                  code={activeCompiledCodeString}
                  language={compiledLang === 'python' ? 'python' : compiledLang === 'html' ? 'html' : compiledLang === 'css' ? 'css' : 'js'}
                  themeId={syntaxTheme}
                  className="max-h-[520px]"
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* VIEW 3: FULLSCREEN LIVE WEB APP PREVIEW */}
      {mainView === 'preview_full' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Pratinjau Penuh Aplikasi Web Hasil Koding Bahasa Indonesia
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Interaktif secara langsung di dalam sandbox terisolasi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMainView('ide')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Kembali ke Workspace IDE
            </button>
          </div>
          {compiledPayload?.targetCode.htmlWidgetCode ? (
            <iframe
              title="Pratinjau Aplikasi Web Layar Penuh"
              sandbox="allow-scripts"
              srcDoc={compiledPayload.targetCode.htmlWidgetCode}
              className="w-full h-[640px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950"
            />
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-10 text-center text-xs text-slate-500">
              Belum ada aplikasi HTML aktif. Jalankan prompt pembuatan aplikasi web di IDE terlebih dahulu.
            </div>
          )}
        </section>
      )}

      {/* VIEW 4: COMPREHENSIVE INTERACTIVE GUIDE & DICTIONARY */}
      {mainView === 'guide' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="space-y-1.5 max-w-3xl">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Dokumentasi Lengkap Pemrograman Bahasa Indonesia
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Panduan Ngoding Pakai Bahasa Indonesia hingga Jadi Aplikasi & Analisa Nyata
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Anda tidak perlu menghafal sintaks rumit. Pelajari cara berpikir komputasional dalam bahasa sehari-hari, rumus prompt yang akurat, serta kamus sintaks deterministik AETHER-AST VM-ZERO.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMainView('ide')}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Praktikkan di Editor Sekarang
            </button>
          </div>

          {/* Chapter 1: Pipeline */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              01. Bagaimana Kalimat Bahasa Indonesia Anda Dieksekusi Komputer?
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                {
                  step: 'Tahap 1 · Menulis Niat',
                  title: 'Prompt atau Pseudo-Code Indonesia',
                  desc: 'Anda cukup mengetik instruksi layaknya berbicara kepada rekan programmer, baik berupa kalimat bebas maupun baris terstruktur.',
                },
                {
                  step: 'Tahap 2 · Kompilasi Pintar',
                  title: 'Pemetaan Logika & AST',
                  desc: 'AI Gemini (atau Kompiler IndoCode luring) memetakan kata kunci seperti "ambil harga", "jika lebih kecil", dan "buatkan tabel" menjadi struktur program.',
                },
                {
                  step: 'Tahap 3 · Sintesis Kode',
                  title: 'Menghasilkan JS, Python, HTML',
                  desc: 'Sistem otomatis membangkitkan kode JavaScript sandbox untuk dieksekusi saat itu juga, lengkap dengan padanan Python 3 & HTML5.',
                },
                {
                  step: 'Tahap 4 · Eksekusi Sandbox',
                  title: 'Hasil Live di Layar Anda',
                  desc: 'Data harga pasar live ditarik, matematika posisi dihitung, grafik SVG tergambar, dan aplikasi web interaktif langsung aktif.',
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {card.step}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {card.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Chapter 2: Prompt Formula & Comparison */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              02. Rumus 4 Bagian Agar Prompt Koding Selalu Akurat
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Gunakan pola <strong className="text-slate-900 dark:text-slate-100">[Tujuan Utama] + [Data Input / Variabel] + [Aturan Logika / Kondisi] + [Bentuk Output yang Diinginkan]</strong>. Semakin jelas aturan dan bentuk outputnya, semakin presisi program yang dihasilkan komputer.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-2">
                <div className="text-xs font-bold text-rose-700 dark:text-rose-400">
                  Contoh Kurang Spesifik (Hasil Terlalu Umum)
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-950 border border-rose-200/70 dark:border-slate-800 p-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                  &ldquo;Cek harga Bitcoin dan kasih tahu bagus beli atau tidak.&rdquo;
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Masalah: Komputer tidak tahu modal Anda, batas RSI yang Anda pakai, maupun apakah Anda ingin angka metrik, tabel, atau grafik.
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Contoh Tajam & Siap Eksekusi (Direkomendasikan)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEngine('ai_gemini');
                      setSourceCode(
                        `Ambil harga live "BTC/USDT" dan "ETH/USDT".\nJika RSI(14) di bawah 45, tampilkan sinyal "Area Akumulasi", jika di atas 65 tampilkan "Jenuh Beli".\nHitung ukuran posisi aman dengan modal $2000, risiko 1.5%, stop loss 2% di bawah harga saat ini, dan target profit 4%.\nTampilkan metrik harga keduanya beserta tabel perbandingan lengkap.`,
                      );
                      setScriptName('Analisa_Cepat_BTC_ETH');
                      setMainView('ide');
                    }}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Muat ke Editor &rarr;
                  </button>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-950 border border-emerald-200/70 dark:border-slate-800 p-3 font-mono text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  &ldquo;Ambil harga live BTC/USDT &amp; ETH/USDT. Jika RSI(14) &lt; 45 tampilkan Area Akumulasi. Hitung ukuran posisi modal $2000 risiko 1.5% SL 2% TP 4%. Tampilkan metrik &amp; tabel.&rdquo;
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Hasil: Komputer langsung mengeksekusi penarikan data real-time, menghitung lot presisi, menampilkan kartu KPI, dan menyusun tabelnya.
                </p>
              </div>
            </div>
          </div>

          {/* Chapter 3: Structured IndoCode Dictionary (0 Quota) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  03. Kamus Sintaks Terstruktur IndoCode (Luring · Teknologi AI Canggih)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Ingin ngoding cepat dengan bahasa Indonesia murni secara instan? Aktifkan mode &ldquo;Kompiler IndoCode (Instan)&rdquo; dan gunakan perintah di bawah ini.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={guideSearch}
                  onChange={(e) => setGuideSearch(e.target.value)}
                  placeholder="Cari kata kunci perintah..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold whitespace-nowrap">Perintah</th>
                    <th className="px-3.5 py-2.5 font-semibold whitespace-nowrap">Kategori</th>
                    <th className="px-3.5 py-2.5 font-semibold whitespace-nowrap">Pola Penulisan</th>
                    <th className="px-3.5 py-2.5 font-semibold">Fungsi &amp; Contoh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredSyntax.map((item) => (
                    <tr
                      key={item.keyword}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-3.5 py-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap align-top">
                        {item.keyword}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap align-top">
                        {item.category}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap align-top">
                        {item.syntax}
                      </td>
                      <td className="px-3.5 py-2.5 space-y-1 align-top">
                        <div className="text-slate-700 dark:text-slate-300">{item.meaning}</div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <code className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.example}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              setEngine('local_indocode');
                              handleInsertSnippet(`${item.example}\n`);
                              setMainView('ide');
                            }}
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
                          >
                            + Pakai di Editor
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Chapter 4: Terminal REPL & Keyboard Shortcuts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                04. Perintah Cepat Terminal REPL (1-Baris)
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    harga BBCA.JK
                  </code>{' '}
                  — Menarik harga saham/kripto/komoditas real-time beserta perubahan harian dan RSI(14).
                </li>
                <li>
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    hitung 5000 * 1.15 - 250
                  </code>{' '}
                  — Menghitung kalkulasi aritmatika cepat langsung di dalam terminal.
                </li>
                <li>
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    risiko 2000 2 90000 88000 96000
                  </code>{' '}
                  — Menghitung posisi aman untuk modal $2.000, risiko 2%, entry $90rb, SL $88rb, TP $96rb.
                </li>
                <li>
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    tema gelap / tema terang
                  </code>{' '}
                  — Mengganti mode pencahayaan seluruh website Solvee secara instan.
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                05. Pintasan Keyboard & Keamanan Sandbox
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Ctrl + Enter</strong> (atau Cmd + Enter di Mac): Mengkompilasi &amp; mengeksekusi seluruh isi editor seketika.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Tab</strong> di dalam editor: Menyisipkan indentasi rapi agar blok <code className="font-mono">jika ... selesai</code> mudah dibaca.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Eksekusi Aman Terisolasi</strong>: Kode JavaScript dan pratinjau aplikasi HTML berjalan di sandbox terisolasi berbatas waktu 12 detik tanpa risiko merusak sesi atau data akun Anda.
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
