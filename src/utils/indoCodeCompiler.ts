export type IndoCompilerEngine = 'ai_gemini' | 'local_indocode';

export type IndoTargetMode = 'auto' | 'logic_js' | 'ui_widget' | 'theme' | 'python';

export interface IndoMetricOutput {
  label: string;
  value: string;
  unit?: string;
}

export interface IndoTableOutput {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface IndoChartOutput {
  title: string;
  labels: string[];
  values: number[];
  chartType: 'line' | 'bar';
}

export interface IndoThemePatch {
  mode?: 'dark' | 'light';
  accentHex?: string;
  secondaryHex?: string;
  cardRadiusPx?: number;
  note?: string;
}

export interface IndoNavigationAction {
  page?: string;
  ticker?: string;
}

export interface IndoSandboxResult {
  logs: Array<{ level: 'info' | 'warn' | 'error' | 'success'; text: string }>;
  metrics: IndoMetricOutput[];
  tables: IndoTableOutput[];
  charts: IndoChartOutput[];
  themePatch: IndoThemePatch | null;
  navigationAction: IndoNavigationAction | null;
  durationMs: number;
  error: string | null;
}

export interface IndoAiCompiledPayload {
  detectedIntent:
    | 'logic_compute'
    | 'market_analysis'
    | 'ui_widget'
    | 'theme_mutation'
    | 'website_navigation'
    | 'explanation';
  summary: string;
  stepsTranslation: Array<{
    indonesiaPhrase: string;
    computerMeaning: string;
  }>;
  targetCode: {
    jsSandboxCode: string;
    pythonCode: string;
    htmlWidgetCode: string;
    themeCssPatch?: string;
  };
  themePatch?: IndoThemePatch;
  navigationAction?: IndoNavigationAction;
}

export interface IndoTemplateItem {
  id: string;
  title: string;
  category: 'Analisa Pasar' | 'Quant & Kalkulator' | 'Aplikasi Web Mini' | 'IndoCode Instan' | 'Tema & Python';
  recommendedEngine: IndoCompilerEngine;
  recommendedTarget: IndoTargetMode;
  description: string;
  code: string;
}

export interface IndoSavedScript {
  id: string;
  name: string;
  engine: IndoCompilerEngine;
  targetMode: IndoTargetMode;
  code: string;
  updatedAt: string;
}

export interface MarketPriceQuote {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
  rsi14: number | null;
  ema20: number | null;
  high24h: number | null;
  low24h: number | null;
  currency: string;
  source: string;
}

export const INDO_CODE_TEMPLATES: IndoTemplateItem[] = [
  {
    id: 'ai_live_scan',
    title: 'Analisa Harga & RSI BTC, ETH, SOL Live',
    category: 'Analisa Pasar',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'logic_js',
    description: 'Mengambil harga real-time 3 kripto utama, mengevaluasi RSI, lalu membuat tabel & grafik perbandingan.',
    code: `Tolong ambil harga live dan RSI saat ini untuk aset "BTC/USDT", "ETH/USDT", dan "SOL/USDT".
Setelah datanya didapat:
1. Tampilkan pesan ringkasan aset mana yang paling kuat momentumnya.
2. Buat kartu metrik untuk masing-masing harga aset tersebut.
3. Buat tabel lengkap berisi kolom: Aset, Harga Live, Perubahan 24J, RSI(14), dan Sinyal Momentum.
4. Buat grafik batang perbandingan RSI(14) ketiga aset tersebut.`,
  },
  {
    id: 'ai_monte_carlo',
    title: 'Simulasi Pertumbuhan Modal 100 Trade (Monte Carlo)',
    category: 'Quant & Kalkulator',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'logic_js',
    description: 'Menghitung proyeksi ekspektasi profit, drawdown maksimal, dan grafik kurva ekuitas.',
    code: `Saya punya modal trading awal sebesar $2.500 dengan aturan disiplin:
- Risiko per posisi maksimal 1.5% dari modal
- Rata-rata Win Rate sistem 56%
- Risk to Reward Ratio (RR) minimal 1 : 2.2

Tolong jalankan simulasi Monte Carlo untuk 80 trade ke depan, lalu:
1. Tampilkan metrik Modal Median, Modal Terbaik, Modal Terburuk, dan Perkiraan Drawdown Maksimal.
2. Buat grafik garis kurva pertumbuhan saldo sepanjang 80 trade tersebut.
3. Jelaskan apakah sistem ini menguntungkan secara matematis.`,
  },
  {
    id: 'ai_widget_position_calc',
    title: 'Buat Aplikasi Web Kalkulator Position Sizing',
    category: 'Aplikasi Web Mini',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'ui_widget',
    description: 'Membangun aplikasi web interaktif lengkap dengan input modal, SL/TP, dan tombol hitung otomatis.',
    code: `Buatkan saya aplikasi web mini interaktif berupa "Kalkulator Position Sizing & Manajemen Risiko Trading".
Fitur yang harus langsung berfungsi saat dijalankan:
- Input Modal Akun (USD/IDR), Risiko per Trade (%), Harga Entry, Harga Stop Loss, dan Harga Take Profit.
- Tombol hitung otomatis yang menampilkan Ukuran Posisi (Unit & Nilai), Kerugian Maksimal jika kena SL, Potensi Profit jika kena TP, serta Rasio Risk:Reward dengan indikator warna hijau jika RR >= 2.0.
- Desain profesional bertema dark mode emerald dengan tata letak rapi dan responsif.`,
  },
  {
    id: 'ai_widget_dca',
    title: 'Buat Aplikasi Web Target Nabung & DCA Kripto',
    category: 'Aplikasi Web Mini',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'ui_widget',
    description: 'Menciptakan widget simulator DCA bulanan dengan grafik batang progres langsung di pratinjau.',
    code: `Buatkan aplikasi web kalkulator "Simulasi Nabung Rutin (DCA) Kripto & Saham" yang langsung bisa diklik pengguna:
- Pengguna bisa mengisi Setoran Bulanan (Rp), Estimasi Imbal Hasil Tahunan (%), dan Durasi Investasi (Tahun).
- Tampilkan total modal disetor, total nilai akhir portofolio, keuntungan bersih, serta visualisasi batang progres perbandingan modal vs imbal hasil secara real-time.`,
  },
  {
    id: 'local_screen_asset',
    title: 'IndoCode: Screening Otomatis BTC & NVDA (Instan)',
    category: 'IndoCode Instan',
    recommendedEngine: 'local_indocode',
    recommendedTarget: 'logic_js',
    description: 'Sintaks kode Bahasa Indonesia terstruktur yang berjalan instan di komputer menggunakan teknologi AI canggih.',
    code: `catatan Skrip IndoCode Instan untuk cek harga & keputusan entry otomatis
variabel aset_utama = "BTC/USDT"
variabel aset_saham = "NVDA"

ambil_harga aset_utama simpan_ke data_btc
ambil_harga aset_saham simpan_ke data_nvda

tampilkan "Harga Live " + aset_utama + " = $" + data_btc.price + " | RSI = " + data_btc.rsi14
tampilkan "Harga Live " + aset_saham + " = $" + data_nvda.price + " | RSI = " + data_nvda.rsi14

metrik "Bitcoin (BTC/USDT)" data_btc.price "USD"
metrik "NVIDIA Corp (NVDA)" data_nvda.price "USD"

jika data_btc.rsi14 < 45 maka
  tampilkan "Sinyal Lokal: BTC masuk zona diskon teknikal (RSI di bawah 45)."
selainnya
  tampilkan "Sinyal Lokal: BTC berada di zona momentum netral/kuat."
selesai

tabel "Ringkasan Pantauan Pasar Lokal" kolom "Simbol,Harga,Perubahan %,RSI(14)" baris data_btc.symbol,data_btc.price,data_btc.changePct,data_btc.rsi14
grafik "Perbandingan RSI Aset" label "BTC/USDT,NVDA" nilai data_btc.rsi14,data_nvda.rsi14 tipe "bar"`,
  },
  {
    id: 'local_compounding',
    title: 'IndoCode: Perulangan Compounding Modal 10 Bulan',
    category: 'IndoCode Instan',
    recommendedEngine: 'local_indocode',
    recommendedTarget: 'logic_js',
    description: 'Contoh penggunaan variabel, perulangan (ulangi), matematika, dan grafik otomatis dalam Bahasa Indonesia.',
    code: `catatan Contoh kode perulangan & kalkulator pertumbuhan saldo 10 bulan
variabel modal = 1000
variabel target_bulanan = 1.08

tampilkan "Modal awal disiapkan: $" + modal

ulangi 10 kali
  variabel modal = modal * target_bulanan
  tampilkan "Bulan ke-" + indeks + " -> Saldo berkembang menjadi $" + modal
selesai

metrik "Saldo Akhir Bulan ke-10" modal "USD"
hitung_risiko modal=modal risiko=2 entry=90000 sl=88200 tp=94500 simpan_ke rencana
tampilkan "Batas kerugian aman per trade (2%): $" + rencana.risikoNominal + " | R:R = 1:" + rencana.rasioRR
metrik "Risiko Aman per Trade (2%)" rencana.risikoNominal "USD"`,
  },
  {
    id: 'ai_theme_cyber_emerald',
    title: 'Ubah Tampilan Website ke Tema Ocean Midnight',
    category: 'Tema & Python',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'theme',
    description: 'Mengubah warna aksen website menjadi biru cyan & emerald lembut secara instan.',
    code: `Ubah tema website saya saat ini menjadi mode gelap yang elegan dengan:
- Warna aksen utama biru laut cerah (#0ea5e9)
- Warna sekunder hijau zamrud (#10b981)
- Sudut kartu yang membulat rapi (14px)
Dan tampilkan konfirmasi perubahan tema di konsol terminal.`,
  },
  {
    id: 'ai_python_ema',
    title: 'Buat Skrip Strategi EMA Crossover ke Python',
    category: 'Tema & Python',
    recommendedEngine: 'ai_gemini',
    recommendedTarget: 'python',
    description: 'Menghasilkan kode Python 3 siap salin sekaligus simulasi logika di browser.',
    code: `Buatkan program Python lengkap untuk strategi trading Golden Cross (EMA 9 memotong ke atas EMA 21) pada data harga saham atau kripto:
- Hitung EMA 9 dan EMA 21 dari daftar harga penutupan
- Tentukan titik sinyal BELI saat EMA 9 > EMA 21 dan sinyal JUAL saat EMA 9 < EMA 21
- Tampilkan kode Python rapi siap pakai beserta simulasi hasil pengujiannya di grafik garis browser.`,
  },
];

// ============================================================================
// Shared Solvee Standard Library Implementation for Browser Sandbox
// ============================================================================
export async function fetchLiveMarketQuoteForCoder(symbol: string): Promise<MarketPriceQuote> {
  const cleanSymbol = (symbol || 'BTC/USDT').trim();
  const resp = await fetch(`/api/terminal/chart?symbol=${encodeURIComponent(cleanSymbol)}&timeframe=4H`);
  if (!resp.ok) {
    let errText = `Gagal mengambil data ${cleanSymbol} (HTTP ${resp.status})`;
    try {
      const json = (await resp.json()) as { error?: string };
      if (json.error) errText = json.error;
    } catch {
      // keep default
    }
    throw new Error(errText);
  }
  const data = (await resp.json()) as {
    symbol?: string;
    name?: string;
    currentPrice?: number;
    changePct?: number;
    currency?: string;
    sourceLabel?: string;
    candles?: Array<{ high?: number; low?: number }>;
    technicals?: { rsi14?: number; ema20?: number };
  };
  const candles = Array.isArray(data.candles) ? data.candles.slice(-24) : [];
  const high24h =
    candles.length > 0 ? Math.max(...candles.map((c) => Number(c.high || 0))) : null;
  const low24h =
    candles.length > 0
      ? Math.min(...candles.filter((c) => Number(c.low || 0) > 0).map((c) => Number(c.low || 0)))
      : null;

  return {
    symbol: data.symbol || cleanSymbol,
    name: data.name || cleanSymbol,
    price: Number(data.currentPrice || 0),
    changePct: Number(data.changePct || 0),
    rsi14: typeof data.technicals?.rsi14 === 'number' ? Number(data.technicals.rsi14.toFixed(2)) : null,
    ema20: typeof data.technicals?.ema20 === 'number' ? Number(data.technicals.ema20.toFixed(4)) : null,
    high24h: high24h && Number.isFinite(high24h) ? high24h : null,
    low24h: low24h && Number.isFinite(low24h) ? low24h : null,
    currency: data.currency || 'USD',
    source: data.sourceLabel || 'Solvee Live Feed',
  };
}

export function computeRiskForCoder(
  modal: number,
  risikoPersen: number,
  entry: number,
  stopLoss: number,
  takeProfit: number,
) {
  const safeModal = Math.max(0, Number(modal) || 0);
  const safeRiskPct = Math.max(0.01, Number(risikoPersen) || 1);
  const safeEntry = Math.max(0.000001, Number(entry) || 1);
  const safeSl = Math.max(0.000001, Number(stopLoss) || safeEntry * 0.98);
  const safeTp = Math.max(0.000001, Number(takeProfit) || safeEntry * 1.04);

  const risikoNominal = Number(((safeModal * safeRiskPct) / 100).toFixed(2));
  const slDist = Math.abs(safeEntry - safeSl);
  const tpDist = Math.abs(safeTp - safeEntry);
  const jarakSlPersen = Number(((slDist / safeEntry) * 100).toFixed(2));
  const ukuranPosisiUnit = slDist > 0 ? Number((risikoNominal / slDist).toFixed(4)) : 0;
  const nilaiPosisi = Number((ukuranPosisiUnit * safeEntry).toFixed(2));
  const potensiProfit = Number((ukuranPosisiUnit * tpDist).toFixed(2));
  const rasioRR = slDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;

  return {
    risikoNominal,
    jarakSlPersen,
    ukuranPosisiUnit,
    nilaiPosisi,
    potensiProfit,
    rasioRR,
  };
}

export function runMonteCarloForCoder(
  modalAwal: number,
  winRatePersen: number,
  rasioRR: number,
  risikoPersenPerTrade: number,
  jumlahTrade: number,
) {
  const startCap = Math.max(10, Number(modalAwal) || 1000);
  const winProb = Math.min(0.95, Math.max(0.05, (Number(winRatePersen) || 50) / 100));
  const rr = Math.max(0.2, Number(rasioRR) || 2);
  const riskFrac = Math.min(0.25, Math.max(0.001, (Number(risikoPersenPerTrade) || 1) / 100));
  const trades = Math.min(300, Math.max(5, Math.round(Number(jumlahTrade) || 50)));

  const sims = 200;
  const finals: number[] = [];
  const drawdowns: number[] = [];
  let medianCurve: number[] = [];

  for (let s = 0; s < sims; s++) {
    let eq = startCap;
    let peak = eq;
    let maxDd = 0;
    const curve = [Number(eq.toFixed(2))];
    for (let t = 0; t < trades; t++) {
      const won = Math.random() < winProb;
      const riskAmt = eq * riskFrac;
      eq = won ? eq + riskAmt * rr : Math.max(1, eq - riskAmt);
      if (eq > peak) peak = eq;
      const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
      if (dd > maxDd) maxDd = dd;
      curve.push(Number(eq.toFixed(2)));
    }
    finals.push(eq);
    drawdowns.push(maxDd);
    if (s === 0) medianCurve = curve;
  }

  finals.sort((a, b) => a - b);
  drawdowns.sort((a, b) => a - b);
  const sum = finals.reduce((acc, v) => acc + v, 0);

  return {
    medianModal: Number((finals[Math.floor(finals.length / 2)] || startCap).toFixed(2)),
    rataRataModal: Number((sum / finals.length).toFixed(2)),
    skenarioTerbaik: Number((finals[Math.floor(finals.length * 0.9)] || startCap).toFixed(2)),
    skenarioTerburuk: Number((finals[Math.floor(finals.length * 0.1)] || startCap).toFixed(2)),
    maxDrawdownPct: Number((drawdowns[Math.floor(drawdowns.length * 0.8)] || 0).toFixed(2)),
    kurvaContoh: medianCurve,
  };
}

// ============================================================================
// Safe Browser Async JS Sandbox Executor
// ============================================================================
export async function runSafeJsSandbox(jsCode: string): Promise<IndoSandboxResult> {
  const startedAt = performance.now();
  const result: IndoSandboxResult = {
    logs: [],
    metrics: [],
    tables: [],
    charts: [],
    themePatch: null,
    navigationAction: null,
    durationMs: 0,
    error: null,
  };

  if (!jsCode || !jsCode.trim()) {
    result.durationMs = Math.round(performance.now() - startedAt);
    return result;
  }

  // Block dangerous DOM/network escape tokens while preserving full math, async SDK & data structures
  const forbidden = /\b(window|document|globalThis|localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|eval|Function|importScripts)\b/;
  if (forbidden.test(jsCode)) {
    result.error =
      'Keamanan Sandbox: Akses langsung ke DOM/Storage/eval diblokir. Gunakan fungsi SDK bawaan (tampilkan, tabel, grafik, ambilHarga, hitungRisiko).';
    result.durationMs = Math.round(performance.now() - startedAt);
    return result;
  }

  const formatVal = (val: unknown): string => {
    if (typeof val === 'string') return val;
    if (typeof val === 'number') return Number.isInteger(val) ? String(val) : val.toFixed(4).replace(/\.?0+$/, '');
    try {
      return JSON.stringify(val, null, 2);
    } catch {
      return String(val);
    }
  };

  const sdk = {
    tampilkan: (...args: unknown[]) => {
      result.logs.push({
        level: 'info',
        text: args.map(formatVal).join(' '),
      });
    },
    peringatan: (text: unknown) => {
      result.logs.push({ level: 'warn', text: formatVal(text) });
    },
    metrik: (label: string, nilai: string | number, unit?: string) => {
      const formattedValue =
        typeof nilai === 'number'
          ? Number.isInteger(nilai)
            ? nilai.toLocaleString('en-US')
            : nilai.toLocaleString('en-US', { maximumFractionDigits: 4 })
          : String(nilai);
      result.metrics.push({
        label: String(label || 'Metrik'),
        value: formattedValue,
        unit: unit ? String(unit) : undefined,
      });
    },
    tabel: (title: string, columns: string[], rows: Array<Array<string | number>>) => {
      result.tables.push({
        title: String(title || 'Tabel Hasil'),
        columns: Array.isArray(columns) ? columns.map(String) : [],
        rows: Array.isArray(rows) ? rows : [],
      });
    },
    grafik: (
      title: string,
      labels: string[],
      values: number[],
      chartType: 'line' | 'bar' = 'line',
    ) => {
      result.charts.push({
        title: String(title || 'Grafik Data'),
        labels: Array.isArray(labels) ? labels.map(String) : [],
        values: Array.isArray(values) ? values.map((v) => Number(v) || 0) : [],
        chartType: chartType === 'bar' ? 'bar' : 'line',
      });
    },
    ambilHarga: async (simbol: string) => {
      const q = await fetchLiveMarketQuoteForCoder(simbol);
      return q;
    },
    hitungRisiko: computeRiskForCoder,
    simulasiMonteCarlo: runMonteCarloForCoder,
    ubahTema: (patch: IndoThemePatch) => {
      result.themePatch = patch;
      result.logs.push({ level: 'success', text: `Tema diperbarui: ${JSON.stringify(patch)}` });
    },
    bukaHalaman: (page: string, ticker?: string) => {
      result.navigationAction = { page, ticker };
      result.logs.push({ level: 'success', text: `Navigasi disiapkan ke halaman: ${page}` });
    },
  };

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
      ...args: string[]
    ) => (sdkArg: typeof sdk) => Promise<unknown>;

    const body = `
      const {
        tampilkan, peringatan, metrik, tabel, grafik,
        ambilHarga, hitungRisiko, simulasiMonteCarlo, ubahTema, bukaHalaman
      } = sdk;
      ${jsCode}
    `;
    const fn = new AsyncFunction('sdk', body);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Eksekusi melebihi batas waktu 12 detik.')), 12000),
    );
    const ret = await Promise.race([fn(sdk), timeoutPromise]);
    if (ret !== undefined) {
      result.logs.push({ level: 'success', text: `Nilai kembalian: ${formatVal(ret)}` });
    }
  } catch (err) {
    result.error = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengeksekusi kode sandbox.';
    result.logs.push({ level: 'error', text: result.error });
  }

  result.durationMs = Math.round(performance.now() - startedAt);
  return result;
}

// ============================================================================
// Zero-Quota Deterministic Indonesian Syntax Compiler (IndoCode)
// ============================================================================
function resolveDotPath(scope: Record<string, any>, token: string): any {
  const trimmed = token.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed === 'benar' || trimmed === 'true') return true;
  if (trimmed === 'salah' || trimmed === 'false') return false;

  const parts = trimmed.split('.');
  let cur: any = scope;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}

function evalIndoExpression(expr: string, scope: Record<string, any>): any {
  const trimmed = expr.trim();
  if (!trimmed) return '';

  // Split by + outside quotes for concatenation or numeric addition
  const parts: string[] = [];
  let buf = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if ((ch === '"' || ch === "'") && trimmed[i - 1] !== '\\') {
      quote = quote === ch ? null : quote || ch;
      buf += ch;
    } else if (ch === '+' && !quote) {
      parts.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) parts.push(buf.trim());

  if (parts.length > 1) {
    const vals = parts.map((p) => evalIndoExpression(p, scope));
    if (vals.some((v) => typeof v === 'string')) {
      return vals
        .map((v) => (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v ?? '')))
        .join('');
    }
    return vals.reduce((a, b) => Number(a || 0) + Number(b || 0), 0);
  }

  // Handle simple arithmetic *, /, - when unquoted
  if (!trimmed.startsWith('"') && !trimmed.startsWith("'")) {
    const arithMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s*(\*|\/|-)\s*([a-zA-Z0-9_.]+)$/);
    if (arithMatch) {
      const left = Number(resolveDotPath(scope, arithMatch[1]) ?? 0);
      const op = arithMatch[2];
      const right = Number(resolveDotPath(scope, arithMatch[3]) ?? 0);
      if (op === '*') return Number((left * right).toFixed(4));
      if (op === '/') return right !== 0 ? Number((left / right).toFixed(4)) : 0;
      if (op === '-') return Number((left - right).toFixed(4));
    }
  }

  const direct = resolveDotPath(scope, trimmed);
  return direct !== undefined ? direct : trimmed;
}

function splitCsvArgs(raw: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if ((ch === '"' || ch === "'") && raw[i - 1] !== '\\') {
      quote = quote === ch ? null : quote || ch;
      cur += ch;
    } else if (ch === ',' && !quote) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function evaluateCondition(condRaw: string, scope: Record<string, any>): boolean {
  const m = condRaw.trim().match(/^(.+?)\s*(>=|<=|!=|==|>|<|=)\s*(.+)$/);
  if (!m) {
    return Boolean(evalIndoExpression(condRaw, scope));
  }
  const left = evalIndoExpression(m[1], scope);
  const op = m[2];
  const right = evalIndoExpression(m[3], scope);
  const lNum = Number(left);
  const rNum = Number(right);
  const bothNum = Number.isFinite(lNum) && Number.isFinite(rNum) && typeof left !== 'boolean' && typeof right !== 'boolean';

  switch (op) {
    case '>':
      return bothNum ? lNum > rNum : String(left) > String(right);
    case '<':
      return bothNum ? lNum < rNum : String(left) < String(right);
    case '>=':
      return bothNum ? lNum >= rNum : String(left) >= String(right);
    case '<=':
      return bothNum ? lNum <= rNum : String(left) <= String(right);
    case '!=':
      return bothNum ? lNum !== rNum : String(left) !== String(right);
    case '==':
    case '=':
      return bothNum ? lNum === rNum : String(left) === String(right);
    default:
      return false;
  }
}

export async function executeLocalIndoCode(source: string): Promise<{
  result: IndoSandboxResult;
  compiledSummary: string;
  stepsTranslation: Array<{ indonesiaPhrase: string; computerMeaning: string }>;
  equivalentJs: string;
}> {
  const startedAt = performance.now();
  const result: IndoSandboxResult = {
    logs: [],
    metrics: [],
    tables: [],
    charts: [],
    themePatch: null,
    navigationAction: null,
    durationMs: 0,
    error: null,
  };
  const stepsTranslation: Array<{ indonesiaPhrase: string; computerMeaning: string }> = [];
  const jsLines: string[] = ['// Hasil Transpilasi Otomatis IndoCode -> JavaScript'];
  const scope: Record<string, any> = {};

  const rawLines = source.split('\n').map((l) => l.trim());

  async function execBlock(lines: string[], startIdx: number): Promise<number> {
    let i = startIdx;
    while (i < lines.length) {
      const line = lines[i];
      if (!line || line.startsWith('catatan ') || line.startsWith('//') || line.startsWith('#') || line.startsWith('--')) {
        i++;
        continue;
      }
      const lower = line.toLowerCase();
      if (lower === 'selesai' || lower === 'selainnya') {
        return i;
      }

      // 1. variabel / tetapkan
      const varMatch = line.match(/^(?:variabel|tetapkan|isi)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/i);
      if (varMatch) {
        const name = varMatch[1];
        const val = evalIndoExpression(varMatch[2], scope);
        scope[name] = val;
        stepsTranslation.push({ indonesiaPhrase: line, computerMeaning: `let ${name} = ${JSON.stringify(val)}` });
        jsLines.push(`let ${name} = ${varMatch[2]};`);
        i++;
        continue;
      }

      // 2. ambil_harga "<simbol>" [simpan_ke <var>]
      const priceMatch = line.match(/^ambil_harga\s+(.+?)(?:\s+simpan_ke\s+([a-zA-Z_][a-zA-Z0-9_]*))?$/i);
      if (priceMatch) {
        const sym = String(evalIndoExpression(priceMatch[1], scope));
        const targetVar = priceMatch[2] || 'harga_terakhir';
        const quote = await fetchLiveMarketQuoteForCoder(sym);
        scope[targetVar] = quote;
        stepsTranslation.push({
          indonesiaPhrase: line,
          computerMeaning: `const ${targetVar} = await ambilHarga("${sym}")`,
        });
        jsLines.push(`const ${targetVar} = await ambilHarga("${sym}");`);
        i++;
        continue;
      }

      // 3. hitung_risiko modal=... risiko=... entry=... sl=... tp=... [simpan_ke <var>]
      if (lower.startsWith('hitung_risiko ')) {
        const getParam = (k: string, def: number) => {
          const m = line.match(new RegExp(`${k}=([a-zA-Z0-9_.]+)`, 'i'));
          return m ? Number(evalIndoExpression(m[1], scope) ?? def) : def;
        };
        const modalVal = getParam('modal', 1000);
        const riskVal = getParam('risiko', 2);
        const entryVal = getParam('entry', 100);
        const slVal = getParam('sl', 95);
        const tpVal = getParam('tp', 110);
        const saveMatch = line.match(/simpan_ke\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);
        const targetVar = saveMatch ? saveMatch[1] : 'risiko_terakhir';
        const riskOut = computeRiskForCoder(modalVal, riskVal, entryVal, slVal, tpVal);
        scope[targetVar] = riskOut;
        stepsTranslation.push({
          indonesiaPhrase: line,
          computerMeaning: `const ${targetVar} = hitungRisiko(${modalVal}, ${riskVal}, ${entryVal}, ${slVal}, ${tpVal})`,
        });
        jsLines.push(`const ${targetVar} = hitungRisiko(${modalVal}, ${riskVal}, ${entryVal}, ${slVal}, ${tpVal});`);
        i++;
        continue;
      }

      // 4. tampilkan <expr>
      const printMatch = line.match(/^(?:tampilkan|cetak|tulis)\s+(.+)$/i);
      if (printMatch) {
        const val = evalIndoExpression(printMatch[1], scope);
        const text =
          typeof val === 'number' && !Number.isInteger(val)
            ? val.toFixed(4).replace(/\.?0+$/, '')
            : typeof val === 'object'
              ? JSON.stringify(val)
              : String(val);
        result.logs.push({ level: 'info', text });
        stepsTranslation.push({ indonesiaPhrase: line, computerMeaning: `tampilkan(${printMatch[1]})` });
        jsLines.push(`tampilkan(${printMatch[1]});`);
        i++;
        continue;
      }

      // 5. metrik "<label>" <val> ["<unit>"]
      const metrikMatch = line.match(/^metrik\s+("[^"]+"|'[^']+')\s+([a-zA-Z0-9_.]+)(?:\s+("[^"]+"|'[^']+'))?$/i);
      if (metrikMatch) {
        const lbl = metrikMatch[1].slice(1, -1);
        const rawVal = evalIndoExpression(metrikMatch[2], scope);
        const unit = metrikMatch[3] ? metrikMatch[3].slice(1, -1) : undefined;
        const formatted =
          typeof rawVal === 'number'
            ? rawVal.toLocaleString('en-US', { maximumFractionDigits: 4 })
            : String(rawVal);
        result.metrics.push({ label: lbl, value: formatted, unit });
        jsLines.push(`metrik("${lbl}", ${metrikMatch[2]}${unit ? `, "${unit}"` : ''});`);
        i++;
        continue;
      }

      // 6. tabel "<title>" kolom "<c1,c2>" baris v1,v2
      const tblMatch = line.match(/^tabel\s+("[^"]+"|'[^']+')\s+kolom\s+("[^"]+"|'[^']+')\s+baris\s+(.+)$/i);
      if (tblMatch) {
        const title = tblMatch[1].slice(1, -1);
        const cols = tblMatch[2].slice(1, -1).split(',').map((s) => s.trim());
        const rowVals = splitCsvArgs(tblMatch[3]).map((arg) => {
          const v = evalIndoExpression(arg, scope);
          return typeof v === 'number' ? Number(v.toFixed(4)) : String(v);
        });
        result.tables.push({ title, columns: cols, rows: [rowVals] });
        jsLines.push(`tabel("${title}", ${JSON.stringify(cols)}, [${tblMatch[3]}]);`);
        i++;
        continue;
      }

      // 7. grafik "<title>" label "<l1,l2>" nilai v1,v2 [tipe "bar"|"line"]
      const chartMatch = line.match(
        /^grafik\s+("[^"]+"|'[^']+')\s+label\s+("[^"]+"|'[^']+')\s+nilai\s+(.+?)(?:\s+tipe\s+("line"|"bar"|'line'|'bar'))?$/i,
      );
      if (chartMatch) {
        const title = chartMatch[1].slice(1, -1);
        const labels = chartMatch[2].slice(1, -1).split(',').map((s) => s.trim());
        const values = splitCsvArgs(chartMatch[3]).map((arg) => Number(evalIndoExpression(arg, scope)) || 0);
        const chartType = chartMatch[4]?.toLowerCase().includes('bar') ? 'bar' : 'line';
        result.charts.push({ title, labels, values, chartType });
        jsLines.push(`grafik("${title}", ${JSON.stringify(labels)}, [${chartMatch[3]}], "${chartType}");`);
        i++;
        continue;
      }

      // 8. tema mode "gelap|terang" [aksen "#hex"]
      const themeMatch = line.match(/^tema\s+mode\s+("gelap"|"terang"|'gelap'|'terang')(?:\s+aksen\s+("[^"]+"|'[^']+'))?$/i);
      if (themeMatch) {
        const isLight = themeMatch[1].toLowerCase().includes('terang');
        const accentHex = themeMatch[2] ? themeMatch[2].slice(1, -1) : undefined;
        result.themePatch = {
          mode: isLight ? 'light' : 'dark',
          accentHex,
          note: 'Diubah via skrip IndoCode',
        };
        result.logs.push({ level: 'success', text: `Tema diperbarui ke mode ${isLight ? 'Terang' : 'Gelap'}.` });
        i++;
        continue;
      }

      // 9. jika <cond> maka ... [selainnya ...] selesai
      const ifMatch = line.match(/^jika\s+(.+?)\s+maka$/i);
      if (ifMatch) {
        const condResult = evaluateCondition(ifMatch[1], scope);
        stepsTranslation.push({
          indonesiaPhrase: line,
          computerMeaning: `if (${ifMatch[1]}) { // Evaluasi: ${condResult ? 'BENAR' : 'SALAH'}`,
        });

        // Locate matching selainnya and selesai respecting nesting
        let depth = 1;
        let elseIdx = -1;
        let endIdx = -1;
        for (let scan = i + 1; scan < lines.length; scan++) {
          const sLower = lines[scan].toLowerCase();
          if (/^(jika\s+.+\s+maka|ulangi\s+.+\s+kali)$/i.test(sLower)) depth++;
          else if (depth === 1 && sLower === 'selainnya') elseIdx = scan;
          else if (sLower === 'selesai') {
            depth--;
            if (depth === 0) {
              endIdx = scan;
              break;
            }
          }
        }
        if (endIdx === -1) {
          throw new Error(`Baris ${i + 1}: Blok "jika ... maka" belum ditutup dengan kata kunci "selesai".`);
        }
        if (condResult) {
          const trueBlock = lines.slice(i + 1, elseIdx !== -1 ? elseIdx : endIdx);
          await execBlock(trueBlock, 0);
        } else if (elseIdx !== -1) {
          const falseBlock = lines.slice(elseIdx + 1, endIdx);
          await execBlock(falseBlock, 0);
        }
        i = endIdx + 1;
        continue;
      }

      // 10. ulangi <n> kali ... selesai
      const loopMatch = line.match(/^ulangi\s+([a-zA-Z0-9_.]+)\s+kali$/i);
      if (loopMatch) {
        const countRaw = Number(evalIndoExpression(loopMatch[1], scope));
        const count = Math.min(200, Math.max(0, Math.round(Number.isFinite(countRaw) ? countRaw : 0)));
        stepsTranslation.push({
          indonesiaPhrase: line,
          computerMeaning: `for (let indeks = 1; indeks <= ${count}; indeks++) {`,
        });

        let depth = 1;
        let endIdx = -1;
        for (let scan = i + 1; scan < lines.length; scan++) {
          const sLower = lines[scan].toLowerCase();
          if (/^(jika\s+.+\s+maka|ulangi\s+.+\s+kali)$/i.test(sLower)) depth++;
          else if (sLower === 'selesai') {
            depth--;
            if (depth === 0) {
              endIdx = scan;
              break;
            }
          }
        }
        if (endIdx === -1) {
          throw new Error(`Baris ${i + 1}: Blok "ulangi ... kali" belum ditutup dengan "selesai".`);
        }
        const loopBody = lines.slice(i + 1, endIdx);
        for (let iter = 1; iter <= count; iter++) {
          scope.indeks = iter;
          await execBlock(loopBody, 0);
        }
        i = endIdx + 1;
        continue;
      }

      // Unknown structured command
      throw new Error(
        `Baris ${i + 1} tidak dikenali oleh Kompiler IndoCode Lokal: "${line}". Gunakan sintaks valid (lihat tab Panduan) atau ganti mode ke "Eksekutor AI (Gemini)" untuk bahasa bebas!`,
      );
    }
    return i;
  }

  try {
    await execBlock(rawLines, 0);
  } catch (err) {
    result.error = err instanceof Error ? err.message : 'Gagal menjalankan kode IndoCode.';
    result.logs.push({ level: 'error', text: result.error });
  }

  result.durationMs = Math.round(performance.now() - startedAt);
  return {
    result,
    compiledSummary: result.error
      ? `Eksekusi berhenti: ${result.error}`
      : `Berhasil menjalankan skrip IndoCode secara luring (teknologi AI canggih) dalam ${result.durationMs} ms.`,
    stepsTranslation,
    equivalentJs: jsLines.join('\n'),
  };
}

// ============================================================================
// Interactive Terminal REPL Quick Command Processor
// ============================================================================
export async function executeReplLine(cmdLine: string): Promise<{
  handledLocally: boolean;
  outputLines: Array<{ level: 'info' | 'warn' | 'error' | 'success'; text: string }>;
  clearTerminal?: boolean;
  themePatch?: IndoThemePatch;
}> {
  const trimmed = cmdLine.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed) {
    return { handledLocally: true, outputLines: [] };
  }
  if (lower === 'bersihkan' || lower === 'clear' || lower === 'cls') {
    return { handledLocally: true, outputLines: [], clearTerminal: true };
  }
  if (lower === 'bantu' || lower === 'help' || lower === '?') {
    return {
      handledLocally: true,
      outputLines: [
        { level: 'success', text: 'Perintah Cepat Terminal REPL Bahasa Indonesia:' },
        { level: 'info', text: '• harga <SIMBOL>      -> Cek harga & RSI live (contoh: harga BTC/USDT)' },
        { level: 'info', text: '• hitung <ekspresi>   -> Kalkulator cepat (contoh: hitung 1500 * 1.12)' },
        { level: 'info', text: '• risiko <modal> <%> <entry> <sl> <tp> -> Hitung ukuran posisi' },
        { level: 'info', text: '• tema <gelap|terang> -> Ubah mode tema website instan' },
        { level: 'info', text: '• bersihkan           -> Hapus layar terminal' },
        { level: 'info', text: '• Atau ketik kalimat prompt AI apa saja (akan dijalankan lewat Gemini AI)!' },
      ],
    };
  }
  if (lower.startsWith('harga ')) {
    const sym = trimmed.slice(6).trim();
    const q = await fetchLiveMarketQuoteForCoder(sym);
    return {
      handledLocally: true,
      outputLines: [
        {
          level: 'success',
          text: `${q.symbol} (${q.name}): ${q.price} ${q.currency} | 24J: ${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(2)}% | RSI(14): ${q.rsi14 ?? 'N/A'} [${q.source}]`,
        },
      ],
    };
  }
  if (lower.startsWith('hitung ')) {
    const expr = trimmed.slice(7).trim();
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
      return {
        handledLocally: true,
        outputLines: [{ level: 'error', text: 'Ekspresi hitung cepat hanya mendukung angka dan operator + - * / ( ).' }],
      };
    }
    try {
      const val = Function(`"use strict"; return (${expr});`)();
      return {
        handledLocally: true,
        outputLines: [{ level: 'success', text: `Hasil: ${val}` }],
      };
    } catch {
      return {
        handledLocally: true,
        outputLines: [{ level: 'error', text: 'Format hitungan tidak valid.' }],
      };
    }
  }
  if (lower.startsWith('risiko ')) {
    const parts = trimmed.slice(7).trim().split(/\s+/).map(Number);
    if (parts.length < 5 || parts.some((n) => !Number.isFinite(n))) {
      return {
        handledLocally: true,
        outputLines: [{ level: 'warn', text: 'Format: risiko <modal> <risiko%> <entry> <sl> <tp>. Contoh: risiko 1000 2 90000 88000 95000' }],
      };
    }
    const r = computeRiskForCoder(parts[0], parts[1], parts[2], parts[3], parts[4]);
    return {
      handledLocally: true,
      outputLines: [
        {
          level: 'success',
          text: `Risiko Maks: $${r.risikoNominal} | Ukuran Posisi: ${r.ukuranPosisiUnit} unit ($${r.nilaiPosisi}) | Target Profit: $${r.potensiProfit} | R:R = 1:${r.rasioRR}`,
        },
      ],
    };
  }
  if (lower === 'tema gelap' || lower === 'tema terang') {
    const mode = lower.includes('terang') ? 'light' : 'dark';
    return {
      handledLocally: true,
      themePatch: { mode, note: 'Diubah dari Terminal REPL' },
      outputLines: [{ level: 'success', text: `Tema website dialihkan ke mode ${mode === 'light' ? 'Terang' : 'Gelap'}.` }],
    };
  }

  return { handledLocally: false, outputLines: [] };
}

export const INDO_SYNTAX_DICTIONARY: Array<{
  keyword: string;
  category: string;
  syntax: string;
  meaning: string;
  example: string;
}> = [
  {
    keyword: 'variabel / tetapkan',
    category: 'Memori & Data',
    syntax: 'variabel nama = nilai',
    meaning: 'Menyimpan angka, teks, atau hasil perhitungan ke memori program.',
    example: 'variabel modal = 5000',
  },
  {
    keyword: 'ambil_harga',
    category: 'Data Pasar Live',
    syntax: 'ambil_harga "SIMBOL" simpan_ke nama_var',
    meaning: 'Menarik harga pasar real-time, perubahan 24 jam, dan RSI(14) dari server Solvee.',
    example: 'ambil_harga "BTC/USDT" simpan_ke btc',
  },
  {
    keyword: 'hitung_risiko',
    category: 'Matematika Trading',
    syntax: 'hitung_risiko modal=X risiko=Y entry=A sl=B tp=C simpan_ke hasil',
    meaning: 'Menghitung ukuran posisi (lot/unit), risiko uang, potensi profit, dan rasio R:R.',
    example: 'hitung_risiko modal=1000 risiko=2 entry=90000 sl=88000 tp=96000 simpan_ke r',
  },
  {
    keyword: 'jika ... maka ... selesai',
    category: 'Logika Keputusan',
    syntax: 'jika kondisi maka ... selainnya ... selesai',
    meaning: 'Membuat komputer mengambil keputusan otomatis berdasarkan syarat tertentu.',
    example: 'jika btc.rsi14 < 40 maka tampilkan "Area Beli" selesai',
  },
  {
    keyword: 'ulangi ... kali ... selesai',
    category: 'Perulangan',
    syntax: 'ulangi 10 kali ... selesai',
    meaning: 'Mengulang blok perintah berkali-kali secara otomatis dengan variabel penghitung "indeks".',
    example: 'ulangi 5 kali tampilkan "Iterasi ke-" + indeks selesai',
  },
  {
    keyword: 'tampilkan',
    category: 'Output Konsol',
    syntax: 'tampilkan ekspresi',
    meaning: 'Mencetak teks atau angka hasil perhitungan ke layar terminal sebelah kanan.',
    example: 'tampilkan "Target profit tercapai!"',
  },
  {
    keyword: 'metrik',
    category: 'Kartu Angka',
    syntax: 'metrik "Judul" nilai "Satuan"',
    meaning: 'Menampilkan angka penting dalam kartu indikator KPI yang rapi di tab Output.',
    example: 'metrik "Harga Emas" xau.price "USD"',
  },
  {
    keyword: 'tabel',
    category: 'Visualisasi Data',
    syntax: 'tabel "Judul" kolom "Kol1,Kol2" baris val1,val2',
    meaning: 'Menyusun data ke dalam tabel terstruktur dengan kolom dan baris otomatis.',
    example: 'tabel "Pantauan" kolom "Aset,Harga" baris "BTC",btc.price',
  },
  {
    keyword: 'grafik',
    category: 'Visualisasi Chart',
    syntax: 'grafik "Judul" label "A,B,C" nilai 10,25,40 tipe "bar"',
    meaning: 'Menggambar grafik garis atau grafik batang interaktif dari data hasil olahan.',
    example: 'grafik "RSI" label "BTC,ETH" nilai btc.rsi14,eth.rsi14 tipe "bar"',
  },
  {
    keyword: 'tema',
    category: 'Kontrol Website',
    syntax: 'tema mode "gelap" aksen "#10b981"',
    meaning: 'Mengubah tampilan warna website Solvee secara langsung dari kode.',
    example: 'tema mode "gelap" aksen "#0ea5e9"',
  },
];
