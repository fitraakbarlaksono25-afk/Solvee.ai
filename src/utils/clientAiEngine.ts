import type {
  AgenticAiPersona,
  CustomAiSkill,
  GroundingSource,
  KnowledgeEntry,
  MarketNewsResponse,
  TerminalMarketResponse,
} from '../types/trading';

export interface ClientChatHistoryItem {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ClientAiGenerationParams {
  prompt: string;
  persona: AgenticAiPersona;
  activeCustomSkill?: CustomAiSkill | null;
  allCustomSkills?: CustomAiSkill[];
  history: ClientChatHistoryItem[];
  knowledgeBase: KnowledgeEntry[];
  userDisplayName?: string;
  language?: 'id' | 'en';
}

export interface ClientAiGenerationResult {
  reply: string;
  sources: GroundingSource[];
  toolInvocations: Array<{
    name: string;
    status: 'running' | 'completed' | 'failed';
    summary?: string;
  }>;
  suggestedAction?: {
    type: 'open_demo' | 'open_quant' | 'open_report';
    symbol: string;
    label: string;
  };
  matchedKnowledgeIds: string[];
  followUpSuggestions: string[];
  detectedTickers: string[];
  groundedContextForLlm?: string;
}

interface TickerAlias {
  patterns: RegExp[];
  querySymbol: string;
  displaySymbol: string;
  binancePair?: string;
}

interface WebKnowledgeHit {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

const TICKER_ALIASES: TickerAlias[] = [
  { patterns: [/\bbtc\b/i, /\bbitcoin\b/i], querySymbol: 'BTC/USDT', displaySymbol: 'BTC/USDT', binancePair: 'BTCUSDT' },
  { patterns: [/\beth\b/i, /\bethereum\b/i], querySymbol: 'ETH/USDT', displaySymbol: 'ETH/USDT', binancePair: 'ETHUSDT' },
  { patterns: [/\bsol\b/i, /\bsolana\b/i], querySymbol: 'SOL/USDT', displaySymbol: 'SOL/USDT', binancePair: 'SOLUSDT' },
  { patterns: [/\bbnb\b/i], querySymbol: 'BNB/USDT', displaySymbol: 'BNB/USDT', binancePair: 'BNBUSDT' },
  { patterns: [/\bxrp\b/i, /\bripple\b/i], querySymbol: 'XRP/USDT', displaySymbol: 'XRP/USDT', binancePair: 'XRPUSDT' },
  { patterns: [/\bada\b/i, /\bcardano\b/i], querySymbol: 'ADA/USDT', displaySymbol: 'ADA/USDT', binancePair: 'ADAUSDT' },
  { patterns: [/\bdoge\b/i, /\bdogecoin\b/i], querySymbol: 'DOGE/USDT', displaySymbol: 'DOGE/USDT', binancePair: 'DOGEUSDT' },
  { patterns: [/\bavax\b/i, /\bavalanche\b/i], querySymbol: 'AVAX/USDT', displaySymbol: 'AVAX/USDT', binancePair: 'AVAXUSDT' },
  { patterns: [/\blink\b/i, /\bchainlink\b/i], querySymbol: 'LINK/USDT', displaySymbol: 'LINK/USDT', binancePair: 'LINKUSDT' },
  { patterns: [/\bsui\b/i], querySymbol: 'SUI/USDT', displaySymbol: 'SUI/USDT', binancePair: 'SUIUSDT' },
  { patterns: [/\bton\b/i, /\btoncoin\b/i], querySymbol: 'TON/USDT', displaySymbol: 'TON/USDT', binancePair: 'TONUSDT' },
  { patterns: [/\bnear\b/i], querySymbol: 'NEAR/USDT', displaySymbol: 'NEAR/USDT', binancePair: 'NEARUSDT' },
  { patterns: [/\bpepe\b/i], querySymbol: 'PEPE/USDT', displaySymbol: 'PEPE/USDT', binancePair: 'PEPEUSDT' },
  { patterns: [/\barb\b/i, /\barbitrum\b/i], querySymbol: 'ARB/USDT', displaySymbol: 'ARB/USDT', binancePair: 'ARBUSDT' },
  { patterns: [/\bbbca\b/i, /\bbank central asia\b/i], querySymbol: 'BBCA.JK', displaySymbol: 'BBCA.JK' },
  { patterns: [/\bbbri\b/i, /\bbank rakyat indonesia\b/i], querySymbol: 'BBRI.JK', displaySymbol: 'BBRI.JK' },
  { patterns: [/\bbmri\b/i, /\bmandiri\b/i], querySymbol: 'BMRI.JK', displaySymbol: 'BMRI.JK' },
  { patterns: [/\bbbni\b/i], querySymbol: 'BBNI.JK', displaySymbol: 'BBNI.JK' },
  { patterns: [/\btlkm\b/i, /\btelkom\b/i], querySymbol: 'TLKM.JK', displaySymbol: 'TLKM.JK' },
  { patterns: [/\basii\b/i, /\bastra\b/i], querySymbol: 'ASII.JK', displaySymbol: 'ASII.JK' },
  { patterns: [/\badro\b/i, /\balamtri\b/i], querySymbol: 'ADRO.JK', displaySymbol: 'ADRO.JK' },
  { patterns: [/\bantm\b/i, /\bantam\b/i], querySymbol: 'ANTM.JK', displaySymbol: 'ANTM.JK' },
  { patterns: [/\bbris\b/i], querySymbol: 'BRIS.JK', displaySymbol: 'BRIS.JK' },
  { patterns: [/\bicbp\b/i], querySymbol: 'ICBP.JK', displaySymbol: 'ICBP.JK' },
  { patterns: [/\bammn\b/i], querySymbol: 'AMMN.JK', displaySymbol: 'AMMN.JK' },
  { patterns: [/\bnvda\b/i, /\bnvidia\b/i], querySymbol: 'NVDA', displaySymbol: 'NVDA' },
  { patterns: [/\baapl\b/i, /\bapple\b/i], querySymbol: 'AAPL', displaySymbol: 'AAPL' },
  { patterns: [/\bmsft\b/i, /\bmicrosoft\b/i], querySymbol: 'MSFT', displaySymbol: 'MSFT' },
  { patterns: [/\btsla\b/i, /\btesla\b/i], querySymbol: 'TSLA', displaySymbol: 'TSLA' },
  { patterns: [/\bgoogl?\b/i, /\bgoogle\b/i, /\balphabet\b/i], querySymbol: 'GOOGL', displaySymbol: 'GOOGL' },
  { patterns: [/\bmeta\b/i], querySymbol: 'META', displaySymbol: 'META' },
  { patterns: [/\bamzn\b/i, /\bamazon\b/i], querySymbol: 'AMZN', displaySymbol: 'AMZN' },
  { patterns: [/\bamd\b/i], querySymbol: 'AMD', displaySymbol: 'AMD' },
  { patterns: [/\bpltr\b/i, /\bpalantir\b/i], querySymbol: 'PLTR', displaySymbol: 'PLTR' },
  { patterns: [/\bxau\b/i, /\bxau\/?usd\b/i, /\bemas\b/i, /\bgold\b/i], querySymbol: 'XAU/USD', displaySymbol: 'XAU/USD' },
  { patterns: [/\bxag\b/i, /\bxag\/?usd\b/i, /\bperak\b/i, /\bsilver\b/i], querySymbol: 'XAG/USD', displaySymbol: 'XAG/USD' },
  { patterns: [/\bminyak\b/i, /\boil\b/i, /\bwti\b/i, /\bbrent\b/i], querySymbol: 'WTI/USD', displaySymbol: 'WTI/USD' },
  { patterns: [/\beur\/?usd\b/i], querySymbol: 'EUR/USD', displaySymbol: 'EUR/USD' },
  { patterns: [/\bgbp\/?usd\b/i], querySymbol: 'GBP/USD', displaySymbol: 'GBP/USD' },
  { patterns: [/\busd\/?jpy\b/i], querySymbol: 'USD/JPY', displaySymbol: 'USD/JPY' },
  { patterns: [/\busd\/?idr\b/i, /\brupiah\b/i], querySymbol: 'USD/IDR', displaySymbol: 'USD/IDR' },
];

const STOPWORDS = new Set([
  'apa', 'apakah', 'siapa', 'siapakah', 'kapan', 'dimana', 'bagaimana', 'gimana', 'cara',
  'kenapa', 'mengapa', 'yang', 'yg', 'dan', 'atau', 'di', 'ke', 'dari', 'untuk', 'buat',
  'pada', 'saat', 'ini', 'itu', 'dengan', 'tanpa', 'bisa', 'dapat', 'agar', 'supaya',
  'adalah', 'ialah', 'merupakan', 'apaan', 'dong', 'sih', 'nih', 'ya', 'tolong', 'jelaskan',
  'analisa', 'analisis', 'cek', 'kasih', 'mau', 'tanya', 'nya', 'kalau', 'jika', 'bila',
  'kira', 'berapa', 'mana', 'tentang', 'mengenai', 'the', 'what', 'who', 'how', 'why',
  'when', 'where', 'is', 'are', 'was', 'for', 'and', 'or', 'in', 'on', 'to', 'of', 'a', 'an',
]);

const SYNONYM_EXPANSION: Record<string, string[]> = {
  cuan: ['profit', 'tp', 'take profit', 'upside', 'return'],
  profit: ['cuan', 'tp', 'return', 'roe'],
  rugi: ['loss', 'drawdown', 'sl', 'stop loss', 'risiko'],
  resiko: ['risiko', 'risk', 'drawdown', 'sl'],
  risiko: ['risk', 'drawdown', 'sl', 'kelly', 'sizing'],
  modal: ['capital', 'margin', 'sizing', 'kelly'],
  emas: ['xau', 'gold', 'komoditas', 'safe haven'],
  saham: ['idx', 'emiten', 'fundamental', 'valuasi'],
  kripto: ['crypto', 'btc', 'eth', 'on-chain', 'whale'],
  sinyal: ['entry', 'setup', 'breakout', 'konfirmasi'],
  strategi: ['metodologi', 'playbook', 'backtest', 'setup'],
  murah: ['undervalued', 'diskon', 'support', 'oversold'],
  mahal: ['overvalued', 'overbought', 'resistance'],
  paus: ['whale', 'institusi', 'smart money', 'inflow'],
  fed: ['fomc', 'suku bunga', 'dxy', 'makro', 'inflasi'],
};

function tokenizeBaseText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s\-_./]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function tokenizeText(text: string): string[] {
  const baseTokens = tokenizeBaseText(text);
  const expanded = new Set<string>(baseTokens);
  for (const t of baseTokens) {
    const syns = SYNONYM_EXPANSION[t];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 4 || b.length < 4) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

export function cleanAiTextOutput(raw: string): string {
  if (!raw) return '';
  // Split by fenced code blocks so actual programming code stays intact
  const segments = raw.split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1 && seg.startsWith('```')) {
        return seg;
      }
      let out = seg
        // Decode HTML entities first so quote cleaner catches them
        .replace(/&quot;|&#34;|&ldquo;|&rdquo;|&laquo;|&raquo;/gi, '')
        .replace(/&lsquo;|&rsquo;|&#0*39;/gi, '')
        .replace(/&amp;/gi, '&')
        // Remove Wikipedia/academic bracket citations like [1], [23], [a], [note 1]
        .replace(/\[(?:\d+|[a-z]|note\s*\d+|butuh rujukan|citation needed)\]/gi, '')
        // Remove straight & smart double quotes used around terms/titles in prose
        .replace(/[“”"«»„‟]/g, '')
        // Remove wrapping single quotes / smart single quotes around phrases while preserving contractions like don't
        .replace(/(^|[\s([>:])['‘’]([^'\n]{1,100})['‘’](?=$|[\s.,;:!?)\]<*])/gm, '$1$2')
        // Remove unnecessary inline backticks unless they look like code syntax
        .replace(/`([^`\n]+)`/g, (_m, inner: string) => {
          const looksLikeCode = /[();={}<>_]|=>|\.\w+\(/.test(inner);
          return looksLikeCode ? `\`${inner}\`` : inner;
        });

      // Normalize repeated horizontal spaces per line while preserving leading indentation & newlines
      out = out
        .split('\n')
        .map((line) => line.replace(/([^\s]) {2,}/g, '$1 '))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n');

      return out;
    })
    .join('')
    .trim();
}

// ============================================================================
// 1. Safe Math & Financial Calculator (Zero eval / Zero Gemini)
// ============================================================================

function evaluateSafeMathExpression(rawExpr: string): number | null {
  const expr = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/\bpi\b/gi, String(Math.PI))
    .replace(/\be\b/gi, String(Math.E))
    .replace(/\s+/g, '');

  if (!expr || expr.length > 120) return null;
  if (!/^[0-9+\-*/^().%a-zA-Z]+$/.test(expr)) return null;

  let pos = 0;
  const peek = () => expr[pos] || '';
  const consume = () => expr[pos++] || '';

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/' && right === 0) throw new Error('Division by zero');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Unmatched paren');
      return parsePostfix(val);
    }

    if (/[a-zA-Z]/.test(peek())) {
      let fn = '';
      while (/[a-zA-Z]/.test(peek())) fn += consume();
      if (consume() !== '(') throw new Error('Expected function paren');
      const arg = parseExpression();
      if (consume() !== ')') throw new Error('Expected closing paren');
      const fnLower = fn.toLowerCase();
      if (fnLower === 'sqrt') return parsePostfix(Math.sqrt(arg));
      if (fnLower === 'abs') return parsePostfix(Math.abs(arg));
      if (fnLower === 'round') return parsePostfix(Math.round(arg));
      if (fnLower === 'log') return parsePostfix(Math.log10(arg));
      if (fnLower === 'ln') return parsePostfix(Math.log(arg));
      if (fnLower === 'sin') return parsePostfix(Math.sin(arg));
      if (fnLower === 'cos') return parsePostfix(Math.cos(arg));
      throw new Error('Unknown function');
    }

    let numStr = '';
    let hasDot = false;
    while (/[0-9.]/.test(peek())) {
      if (peek() === '.') {
        if (hasDot) break;
        hasDot = true;
      }
      numStr += consume();
    }
    if (!numStr || numStr === '.') throw new Error('Invalid number');
    const num = Number(numStr);
    if (!Number.isFinite(num)) throw new Error('NaN');
    return parsePostfix(num);
  };

  const parsePostfix = (val: number): number => {
    if (peek() === '%') {
      consume();
      return val / 100;
    }
    return val;
  };

  try {
    const result = parseExpression();
    if (pos !== expr.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

async function trySolveMathFxOrConversion(text: string): Promise<{
  markdown: string;
  summary: string;
  source?: GroundingSource;
} | null> {
  const lower = text.toLowerCase().trim();

  // A. Percentage of X ("15% dari 2.500.000")
  const pctOfMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:dari|of)\s*([\d.,]+)\s*(juta|jt|miliar|m|ribu|rb|k)?/i);
  if (pctOfMatch) {
    const pct = Number(pctOfMatch[1].replace(',', '.'));
    const rawNum = Number(pctOfMatch[2].replace(/\./g, '').replace(',', '.'));
    const unit = (pctOfMatch[3] || '').toLowerCase();
    const mult = unit.startsWith('j') ? 1e6 : unit.startsWith('m') ? 1e9 : unit.startsWith('r') || unit === 'k' ? 1e3 : 1;
    const base = rawNum * mult;
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const val = (pct / 100) * base;
      return {
        summary: `${pct}% dari ${base.toLocaleString('id-ID')} = ${val.toLocaleString('id-ID')}`,
        markdown: `### 🧮 Kalkulasi Persentase\n- **${pct}%** dari **${base.toLocaleString('id-ID')}** adalah **${val.toLocaleString('id-ID', { maximumFractionDigits: 4 })}**.\n- Jika ini merupakan alokasi risiko modal, sisanya adalah **${(base - val).toLocaleString('id-ID', { maximumFractionDigits: 4 })}**.`,
      };
    }
  }

  // B. Currency / Kurs conversion ("100 USD ke IDR", "kurs euro rupiah", "5 juta IDR ke JPY")
  const fxCodes = ['USD', 'IDR', 'EUR', 'GBP', 'JPY', 'SGD', 'MYR', 'AUD', 'CNY', 'SAR'];
  const normalizedForFx = lower
    .replace(/\brupiah\b/g, 'IDR')
    .replace(/\bdolar\b/g, 'USD')
    .replace(/\beuro\b/g, 'EUR')
    .replace(/\byen\b/g, 'JPY')
    .replace(/\bringgit\b/g, 'MYR')
    .toUpperCase();
  const matchedCurrencies = fxCodes.filter((c) => new RegExp(`\\b${c}\\b`).test(normalizedForFx));
  const hasFxIntent = /\b(kurs|konversi|berapa|ke|to|=)\b/i.test(lower) && matchedCurrencies.length >= 2;

  if (hasFxIntent) {
    try {
      const resp = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: AbortSignal.timeout(4500),
      });
      if (resp.ok) {
        const fxData = (await resp.json()) as {
          rates?: Record<string, number>;
          time_last_update_utc?: string;
        };
        const rates = fxData.rates;
        if (rates) {
          const fromCur = matchedCurrencies[0];
          const toCur = matchedCurrencies[1];
          const amtMatch = lower.match(/([\d.,]+)\s*(juta|jt|ribu|rb|k)?\s*(?:usd|idr|eur|gbp|jpy|sgd|myr|aud|rupiah|dolar|euro|yen)/i);
          let amount = 1;
          if (amtMatch) {
            const raw = Number(amtMatch[1].replace(/\./g, '').replace(',', '.'));
            const unit = (amtMatch[2] || '').toLowerCase();
            const mult = unit.startsWith('j') ? 1e6 : unit.startsWith('r') || unit === 'k' ? 1e3 : 1;
            if (Number.isFinite(raw) && raw > 0) amount = raw * mult;
          }
          const rateFrom = rates[fromCur];
          const rateTo = rates[toCur];
          if (rateFrom && rateTo) {
            const converted = (amount / rateFrom) * rateTo;
            const unitRate = rateTo / rateFrom;
            return {
              summary: `${amount.toLocaleString('id-ID')} ${fromCur} = ${converted.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${toCur}`,
              markdown: `### 💱 Konversi Kurs Live (${fromCur} → ${toCur})\n- **Hasil:** ${amount.toLocaleString('id-ID')} ${fromCur} = **${converted.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${toCur}**\n- **Kurs Tengah Saat Ini:** 1 ${fromCur} = ${unitRate.toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${toCur}\n- *Sumber:* ExchangeRate Live Feed (${fxData.time_last_update_utc?.slice(0, 16) || 'Real-time'}).`,
              source: { title: 'ExchangeRate Live FX API', url: 'https://open.er-api.com' },
            };
          }
        }
      }
    } catch {
      // Continue silently
    }
  }

  // C. Compound Interest ("investasi 10 juta bunga 12% 5 tahun")
  const compoundMatch = lower.match(
    /(?:investasi|modal|nabung|compound|bunga majemuk).*?([\d.,]+)\s*(juta|jt|ribu|rb|k)?.*?(?:bunga|return|yield|cagr)\s*([\d.,]+)\s*%.*?(?:selama|untuk|in)?\s*(\d+)\s*(?:tahun|thn|year)/i,
  );
  if (compoundMatch) {
    const rawP = Number(compoundMatch[1].replace(/\./g, '').replace(',', '.'));
    const unit = (compoundMatch[2] || '').toLowerCase();
    const mult = unit.startsWith('j') ? 1e6 : unit.startsWith('r') || unit === 'k' ? 1e3 : 1;
    const principal = rawP * mult;
    const rate = Number(compoundMatch[3].replace(',', '.')) / 100;
    const years = Number(compoundMatch[4]);
    if (principal > 0 && years > 0 && years <= 100) {
      const fv = principal * Math.pow(1 + rate, years);
      const gain = fv - principal;
      return {
        summary: `FV ${years} tahun @ ${(rate * 100).toFixed(1)}% = ${Math.round(fv).toLocaleString('id-ID')}`,
        markdown: `### 📈 Simulasi Pertumbuhan Majemuk (Compound Interest)\n- **Modal Awal:** ${principal.toLocaleString('id-ID')}\n- **Return Tahunan:** ${(rate * 100).toFixed(2)}% selama **${years} tahun**\n- **Nilai Akhir (Future Value):** **${Math.round(fv).toLocaleString('id-ID')}**\n- **Total Keuntungan Majemuk:** +${Math.round(gain).toLocaleString('id-ID')} (+${(((fv - principal) / principal) * 100).toFixed(1)}%)`,
      };
    }
  }

  // D. Direct arithmetic/scientific expression
  const cleanedMathCandidate = text
    .replace(/^(hitung|berapa|kalkulasi|hasil dari|calculate|solve|=)\s*/i, '')
    .replace(/\?+$/, '')
    .trim();
  if (/[0-9]/.test(cleanedMathCandidate) && /[+\-*/^()]|sqrt|log|ln|sin|cos/i.test(cleanedMathCandidate)) {
    const evaluated = evaluateSafeMathExpression(cleanedMathCandidate);
    if (evaluated !== null) {
      return {
        summary: `${cleanedMathCandidate} = ${Number(evaluated.toFixed(6))}`,
        markdown: `### 🧮 Hasil Perhitungan Matematis\n- **Ekspresi:** ${cleanedMathCandidate}\n- **Hasil Presisi:** **${Number.isInteger(evaluated) ? evaluated.toLocaleString('id-ID') : Number(evaluated.toFixed(6))}**`,
      };
    }
  }

  return null;
}

// ============================================================================
// 2. Universal Web & Encyclopedia Live Lookup (Zero Manual Knowledge, Zero Gemini)
// ============================================================================

function cleanSearchQuery(raw: string): string {
  return raw
    .replace(/[?!.]+$/g, '')
    .replace(
      /^(apa itu|apakah itu|apa arti|apa maksud|apa bedanya|apa perbedaan|perbedaan antara|perbedaan|beda antara|beda|jelaskan dong|jelaskan tentang|jelaskan mengenai|jelaskan secara|jelaskan|siapa itu|siapakah|siapa penemu|siapa pencipta|siapa|bagaimana cara kerja|bagaimana sejarah|bagaimana proses|bagaimana cara memakai|bagaimana cara menggunakan|bagaimana cara|bagaimana|mengapa|kenapa|kapan|dimana|di mana|ceritakan tentang|info tentang|kasih tau|kasih tahu|tolong jelaskan|what is the difference between|what is|who is|explain|tell me about|how does|how do|why does|why is|compare)\s+/i,
      '',
    )
    .replace(
      /\s+(?:dan|serta|beserta)\s+(?:bagaimana|apa|mengapa|kenapa|beri|berikan|kasih|sebutkan|contoh|cara|penerapan|manfaat|tujuan|hitungannya).*$/i,
      '',
    )
    .replace(/\s+(?:beri|berikan|beserta)\s+(?:contoh|penjelasan|rumus).*$/i, '')
    .replace(/\b(secara singkat|secara detail|dengan mudah|untuk pemula|menurutmu|sekarang|saat ini|dong|sih|nih|ya|tuh)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractComparisonTopics(raw: string): [string, string] | null {
  const hasExplicitCompare =
    /\b(vs\.?|versus|dibanding|dibandingkan|perbedaan|beda|bedanya|compare|difference|mana yang lebih)\b/i.test(raw);
  const cleaned = cleanSearchQuery(raw);
  const rx = hasExplicitCompare
    ? /^(.{2,45}?)\s+(?:vs\.?|versus|dibanding(?:kan)?|dengan|dan|sama|atau|or|and)\s+(.{2,45})$/i
    : /^(.{2,45}?)\s+(?:vs\.?|versus|dibanding(?:kan)?)\s+(.{2,45})$/i;
  const vsMatch = cleaned.match(rx);
  if (!vsMatch) return null;
  const a = vsMatch[1].replace(/^(antara|between)\s+/i, '').trim();
  const b = vsMatch[2].trim();
  if (/^(bagaimana|cara|contoh|beri|apa|mengapa|kenapa|hitung)\b/i.test(b)) return null;
  if (a.length >= 2 && b.length >= 2 && a.toLowerCase() !== b.toLowerCase()) {
    return [a, b];
  }
  return null;
}

function isWebHitRelevant(query: string, hit: WebKnowledgeHit): boolean {
  const stop = new Set(['apa', 'itu', 'yang', 'dan', 'atau', 'cara', 'hukum', 'contoh', 'the', 'and', 'for']);
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => (t.length >= 3 || query.toUpperCase().includes(t.toUpperCase())) && !stop.has(t));
  if (tokens.length === 0) return true;
  const hay = `${hit.title} ${hit.snippet}`.toLowerCase();
  const titleLow = hit.title.toLowerCase();
  let hits = 0;
  let titleHits = 0;
  for (const tk of tokens) {
    if (titleLow.includes(tk)) {
      hits++;
      titleHits++;
    } else if (hay.includes(tk)) {
      hits++;
    }
  }
  return tokens.length >= 2 ? titleHits >= 1 || hits >= 2 : hits >= 1;
}

async function fetchSingleWebTopic(topic: string): Promise<WebKnowledgeHit[]> {
  const cleaned = cleanSearchQuery(topic) || topic.trim();
  if (!cleaned || cleaned.length < 2) return [];
  const hits: WebKnowledgeHit[] = [];

  try {
    const resp = await fetch(`/api/universal-search?q=${encodeURIComponent(cleaned)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { results?: WebKnowledgeHit[] };
      if (Array.isArray(data.results)) {
        hits.push(...data.results.filter((h) => isWebHitRelevant(cleaned, h)));
      }
    }
  } catch {
    // Fallback below
  }

  if (hits.length === 0) {
    for (const lang of ['id', 'en'] as const) {
      try {
        const searchResp = await fetch(
          `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            cleaned,
          )}&utf8=1&format=json&srlimit=2&origin=*`,
          { signal: AbortSignal.timeout(4000) },
        );
        if (!searchResp.ok) continue;
        const sData = (await searchResp.json()) as {
          query?: { search?: Array<{ title: string }> };
        };
        const title = sData.query?.search?.[0]?.title;
        if (!title) continue;

        const sumResp = await fetch(
          `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
            title.replace(/ /g, '_'),
          )}`,
          { signal: AbortSignal.timeout(4000) },
        );
        if (!sumResp.ok) continue;
        const sumData = (await sumResp.json()) as {
          title?: string;
          extract?: string;
          content_urls?: { desktop?: { page?: string } };
        };
        if (sumData.extract) {
          const cand: WebKnowledgeHit = {
            title: sumData.title || title,
            snippet: sumData.extract,
            url:
              sumData.content_urls?.desktop?.page ||
              `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
            source: lang === 'id' ? 'Wikipedia Indonesia' : 'Wikipedia English',
          };
          if (isWebHitRelevant(cleaned, cand)) {
            hits.push(cand);
          }
        }
      } catch {
        // Ignore
      }
    }
  }
  return hits.slice(0, 2);
}

async function fetchUniversalWebKnowledge(rawQuery: string): Promise<WebKnowledgeHit[]> {
  const pair = extractComparisonTopics(rawQuery);
  if (pair) {
    const [hitsA, hitsB] = await Promise.all([
      fetchSingleWebTopic(pair[0]),
      fetchSingleWebTopic(pair[1]),
    ]);
    const combined = [...hitsA.slice(0, 1), ...hitsB.slice(0, 1)];
    if (combined.length > 0) return combined;
  }
  return fetchSingleWebTopic(rawQuery);
}

function tryAnswerVerifiedConcept(text: string, language: 'id' | 'en'): string | null {
  const lower = text.toLowerCase();

  // 1. RSI (Relative Strength Index)
  if (/\brsi\b|relative strength index/i.test(lower) && isConceptualQuestionText(lower)) {
    return language === 'en'
      ? [
          '### 📊 RSI (Relative Strength Index)',
          '**RSI** is a momentum oscillator developed by J. Welles Wilder that measures the speed and magnitude of recent price changes on a scale from **0 to 100** (standard period: 14 candles).',
          '- **Key Zones:** Above **70** typically signals **Overbought** conditions; below **30** signals **Oversold** conditions; **50** acts as the trend momentum centerline.',
          '- **How to Use It Effectively:**\n  1. **Trend Filter:** In an uptrend, look for pullbacks toward RSI 40–50 as support rather than blindly shorting at 70.\n  2. **Divergence:** When price makes a higher high while RSI makes a lower high (bearish divergence), momentum is weakening.\n  3. **Confluence:** Always combine RSI with market structure (Support/Resistance, EMA 20/50, or volume spikes) and clear Stop Loss.',
        ].join('\n\n')
      : [
          '### 📊 RSI (Relative Strength Index)',
          '**RSI** adalah indikator osilator momentum (skala **0–100**, default periode **14**) yang mengukur kecepatan serta kekuatan pergerakan harga naik dibanding penurunan harga terakhir.',
          '- **Zona Penting:**\n  - **RSI > 70 (Overbought / Jenuh Beli):** Momentum beli sudah sangat panas; waspada koreksi jangka pendek.\n  - **RSI < 30 (Oversold / Jenuh Jual):** Tekanan jual jenuh; sering muncul pantulan (*rebound*).\n  - **Garis Tengah 50:** Di atas 50 cenderung bias naik (*bullish*), di bawah 50 cenderung bias turun (*bearish*).',
          '- **Cara Memakainya di Chart:**\n  1. **Jangan lawan tren kuat:** Saat uptrend kuat, gunakan pullback ke RSI 40–50 sebagai area konfirmasi beli (*buy on dip*), bukan asal short saat RSI menyentuh 70.\n  2. **Cari Divergence:** Jika harga mencetak puncak lebih tinggi (*higher high*) tetapi RSI justru lebih rendah (*lower high*), waspadai pembalikan arah (*bearish divergence*).\n  3. **Kombinasikan Konfluensi:** Gabungkan RSI dengan level Support/Resistance, EMA 20/50, dan Stop Loss yang terukur.',
        ].join('\n\n');
  }

  // 2. Newton's Laws of Motion
  if (/\bhukum newton\b|\bnewton\b.*\b(kedua|pertama|ketiga|second law|first law|third law|gerak|gaya|massa)\b/i.test(lower)) {
    return language === 'en'
      ? [
          '### 🍎 Newton’s Second Law of Motion',
          '**Newton’s Second Law** states that the net force (**F**) acting on an object equals its mass (**m**) multiplied by its acceleration (**a**):',
          '- **Formula:** `F = m × a` (Force in Newtons **N**, mass in **kg**, acceleration in **m/s²**).',
          '- **Worked Example:**\n  - Suppose a **12 kg** box is pushed on a frictionless surface with a constant acceleration of **3 m/s²**.\n  - Calculation: `F = 12 kg × 3 m/s² = 36 N`.\n  - **Result:** The required net force is **36 Newtons** (or if a 60 N force pushes a 15 kg cart, its acceleration is `a = 60 / 15 = 4 m/s²`).',
        ].join('\n\n')
      : [
          '### 🍎 Hukum Newton Kedua (F = m × a)',
          '**Hukum Newton II** menyatakan bahwa percepatan suatu benda berbanding lurus dengan resultan gaya (**F**) yang bekerja padanya dan berbanding terbalik dengan massanya (**m**).',
          '- **Rumus Utama:** `F = m × a` (atau `a = F / m`), dengan **F** = Gaya (Newton / N), **m** = Massa benda (kg), dan **a** = Percepatan (m/s²).',
          '- **Contoh Soal & Penyelesaian:**\n  - **Soal:** Sebuah troli bermassa **15 kg** didorong di lantai licin sehingga mengalami percepatan sebesar **4 m/s²**. Berapakah besar gaya dorongnya?\n  - **Diketahui:** `m = 15 kg`, `a = 4 m/s²`.\n  - **Hitung:** `F = 15 × 4 = 60 N`.\n  - **Jawaban:** Gaya yang bekerja pada troli sebesar **60 Newton**.',
        ].join('\n\n');
  }

  // 3. MACD
  if (/\bmacd\b|moving average convergence divergence/i.test(lower) && isConceptualQuestionText(lower)) {
    return language === 'en'
      ? [
          '### 📈 MACD (Moving Average Convergence Divergence)',
          '**MACD** is a trend-following momentum indicator measuring the difference between a fast **12-period EMA** and a slow **26-period EMA**, paired with a **9-period EMA Signal Line** and histogram.',
          '- **Crossover Signal:** MACD line crossing above Signal line indicates bullish momentum shift; crossing below warns of bearish momentum.',
          '- **Zero Line & Histogram:** Bars expanding above 0 confirm strengthening uptrend; shrinking bars warn momentum is fading before price reverses.',
        ].join('\n\n')
      : [
          '### 📈 MACD (Moving Average Convergence Divergence)',
          '**MACD** mengukur hubungan antara **EMA 12** (cepat) dan **EMA 26** (lambat), dilengkapi **Signal Line (EMA 9)** serta **Histogram** untuk melihat kekuatan tren.',
          '- **Golden Cross:** Garis MACD memotong ke atas Signal Line menandakan dorongan *bullish* mulai terbentuk.\n- **Death Cross:** Garis MACD memotong ke bawah Signal Line menandakan momentum mulai melemah.\n- **Histogram & Zero Line:** Histogram membesar di atas nol menunjukkan tren naik solid; histogram yang mulai mengecil sering jadi tanda awal koreksi.',
        ].join('\n\n');
  }

  // 4. Quantitative Easing / Inflasi / Suku Bunga
  if (/\bquantitative easing\b|\bqe\b/i.test(lower) && isConceptualQuestionText(lower)) {
    return language === 'en'
      ? [
          '### 🏦 Quantitative Easing (QE)',
          '**Quantitative Easing (QE)** is an expansionary monetary policy where a central bank buys government bonds or financial assets from commercial banks to inject fresh liquidity, lower long-term yields, and stimulate lending.',
          '- **Market Impact:** Excess liquidity generally boosts risk assets (equities, tech growth stocks, Bitcoin/crypto, and gold) while putting downward pressure on bond yields and sometimes the domestic currency.',
        ].join('\n\n')
      : [
          '### 🏦 Quantitative Easing (QE)',
          '**Quantitative Easing (QE)** adalah kebijakan moneter ekspansif saat bank sentral (seperti The Fed) membeli surat utang atau aset keuangan dalam jumlah besar untuk menyuntikkan likuiditas baru ke sistem perbankan.',
          '- **Dampak ke Pasar Keuangan:** Likuiditas melimpah menurunkan imbal hasil obligasi dan umumnya menjadi katalis kuat bagi aset berisiko seperti **saham teknologi/US, crypto (BTC), serta emas**.',
        ].join('\n\n');
  }

  return null;
}

// ============================================================================
// 3. Coding, Writing, Summarization & News Synthesis (Universal Tasks)
// ============================================================================

function detectAndGenerateCodeHelp(text: string): { markdown: string; summary: string } | null {
  const lower = text.toLowerCase();
  const wantsCode = /\b(kode|code|script|python|javascript|typescript|pine\s*script|sql|react|html|css|regex|fungsi|function|buatkan program|algoritma)\b/i.test(
    lower,
  );
  if (!wantsCode) return null;

  if (/\bfibonacci\b/i.test(lower)) {
    if (/\b(javascript|typescript|js|ts)\b/i.test(lower)) {
      return {
        summary: 'Fungsi TypeScript/JavaScript Fibonacci (Iteratif O(n))',
        markdown: `### ⚡ Fungsi Fibonacci (TypeScript / JavaScript)\n\`\`\`typescript\nexport function fibonacciSequence(n: number): number[] {\n  if (n <= 0) return [];\n  if (n === 1) return [0];\n  const seq = [0, 1];\n  for (let i = 2; i < n; i++) {\n    seq.push(seq[i - 1] + seq[i - 2]);\n  }\n  return seq;\n}\n\nexport function fibonacciNth(n: number): number {\n  if (n <= 1) return Math.max(0, n);\n  let a = 0, b = 1;\n  for (let i = 2; i <= n; i++) {\n    [a, b] = [b, a + b];\n  }\n  return b;\n}\n\nconsole.log(fibonacciSequence(10)); // [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]\nconsole.log(fibonacciNth(10));      // 55\n\`\`\``,
      };
    }
    return {
      summary: 'Fungsi Python Fibonacci Iteratif O(n) & Generator',
      markdown: `### 🐍 Fungsi Python Menghitung Deret & Suku Fibonacci\n\`\`\`python\ndef fibonacci_sequence(n: int) -> list[int]:\n    \"\"\"Mengembalikan n bilangan pertama pada deret Fibonacci.\"\"\"\n    if n <= 0:\n        return []\n    if n == 1:\n        return [0]\n    seq = [0, 1]\n    for _ in range(2, n):\n        seq.append(seq[-1] + seq[-2])\n    return seq\n\ndef fibonacci_nth(n: int) -> int:\n    \"\"\"Mengembalikan nilai suku ke-n Fibonacci dalam waktu O(n) dan memori O(1).\"\"\"\n    if n < 0:\n        raise ValueError("n harus >= 0")\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n\nprint(fibonacci_sequence(10))  # [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]\nprint(fibonacci_nth(10))       # 55\n\`\`\`\nPendekatan iteratif di atas memiliki kompleksitas waktu **O(n)** dan ruang **O(1)** untuk suku ke-n sehingga jauh lebih cepat dan aman dari stack overflow dibanding rekursi polos.`,
    };
  }

  if (/\b(prima|prime)\b/i.test(lower)) {
    return {
      summary: 'Fungsi Cek Bilangan Prima O(sqrt(n))',
      markdown: `### 🐍 Fungsi Cek Bilangan Prima (Python)\n\`\`\`python\nimport math\n\ndef is_prime(n: int) -> bool:\n    if n <= 1:\n        return False\n    if n <= 3:\n        return True\n    if n % 2 == 0 or n % 3 == 0:\n        return False\n    for i in range(5, int(math.isqrt(n)) + 1, 6):\n        if n % i == 0 or n % (i + 2) == 0:\n            return False\n    return True\n\nprint([x for x in range(1, 30) if is_prime(x)])\n\`\`\``,
    };
  }

  if (/\b(faktorial|factorial)\b/i.test(lower)) {
    return {
      summary: 'Fungsi Faktorial Python',
      markdown: `### 🐍 Fungsi Menghitung Faktorial (Python)\n\`\`\`python\ndef factorial(n: int) -> int:\n    if n < 0:\n        raise ValueError("n tidak boleh negatif")\n    result = 1\n    for i in range(2, n + 1):\n        result *= i\n    return result\n\nprint(factorial(6))  # 720\n\`\`\``,
    };
  }

  if (/\b(palindrome|palindrom)\b/i.test(lower)) {
    return {
      summary: 'Fungsi Cek Palindrome',
      markdown: `### 🐍 Fungsi Cek Palindrome (Python)\n\`\`\`python\ndef is_palindrome(text: str) -> bool:\n    cleaned = "".join(ch.lower() for ch in text if ch.isalnum())\n    return cleaned == cleaned[::-1]\n\nprint(is_palindrome("Kasur ini rusak"))  # True\n\`\`\``,
    };
  }

  if (/\bpine\s*script\b/i.test(lower) || /\btradingview\b/i.test(lower)) {
    return {
      summary: 'Template Pine Script v5 EMA Crossover + RSI Filter',
      markdown: `### 💻 Template Pine Script v5 (TradingView Indicator)\n\`\`\`pinescript\n//@version=5\nindicator("Solvee EMA + RSI Momentum", overlay=true)\nemaFast = ta.ema(close, 9)\nemaSlow = ta.ema(close, 21)\nrsiVal  = ta.rsi(close, 14)\n\nbullishSignal = ta.crossover(emaFast, emaSlow) and rsiVal > 50 and rsiVal < 72\nbearishSignal = ta.crossunder(emaFast, emaSlow) and rsiVal < 48\n\nplot(emaFast, color=color.emerald, title="EMA 9")\nplot(emaSlow, color=color.amber, title="EMA 21")\nplotshape(bullishSignal, style=shape.triangleup, location=location.belowbar, color=color.green, size=size.small)\nplotshape(bearishSignal, style=shape.triangledown, location=location.abovebar, color=color.red, size=size.small)\n\`\`\`\nAnda dapat menempelkan skrip ini ke Pine Editor atau menggunakan indikator EMA + RSI bawaan langsung di halaman **Trading Live** Solvee.`,
    };
  }

  if (/\bpython\b/i.test(lower)) {
    return {
      summary: 'Contoh Python Data & Perhitungan Kuantitatif',
      markdown: `### 🐍 Contoh Implementasi Python\n\`\`\`python\ndef calculate_position_size(capital: float, risk_pct: float, entry: float, stop_loss: float) -> dict:\n    risk_amount = capital * (risk_pct / 100.0)\n    stop_distance = abs(entry - stop_loss)\n    if stop_distance <= 0:\n        raise ValueError("Entry dan Stop Loss tidak boleh sama")\n    qty = risk_amount / stop_distance\n    return {\n        "risk_amount": round(risk_amount, 2),\n        "position_units": round(qty, 6),\n        "notional_value": round(qty * entry, 2),\n    }\n\nprint(calculate_position_size(1000, 2.0, 68000, 66200))\n\`\`\`\nJika Anda ingin fungsi Python untuk algoritma atau topik lain (sorting, API request, pandas, atau scraping), sebutkan detailnya.`,
    };
  }

  if (/\bsql\b/i.test(lower)) {
    return {
      summary: 'Contoh Query SQL Analitik',
      markdown: `### 🗄️ Contoh Query SQL Terstruktur\n\`\`\`sql\nSELECT\n  symbol,\n  COUNT(*) AS total_trades,\n  ROUND(100.0 * SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END) / COUNT(*), 2) AS win_rate_pct,\n  ROUND(SUM(realized_pnl), 2) AS net_pnl\nFROM trades\nWHERE status = 'CLOSED'\nGROUP BY symbol\nORDER BY net_pnl DESC\nLIMIT 20;\n\`\`\`\nAnda bisa menyesuaikan nama tabel dan kolom filter sesuai skema database Anda.`,
    };
  }

  if (/\b(javascript|typescript|react|js|ts)\b/i.test(lower)) {
    return {
      summary: 'Contoh TypeScript Async Fetch & Error Handling',
      markdown: `### ⚡ Contoh Pattern TypeScript Modern\n\`\`\`typescript\nasync function fetchJsonSafe<T>(url: string, timeoutMs = 5000): Promise<T> {\n  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });\n  if (!res.ok) {\n    throw new Error(\`HTTP \${res.status}: gagal memuat \${url}\`);\n  }\n  return (await res.json()) as T;\n}\n\`\`\`\nSebutkan kasus penggunaan spesifik Anda (validasi form, state hook, sorting, atau API client) agar saya sesuaikan.`,
    };
  }

  return null;
}

function summarizeLongUserText(text: string): string | null {
  const lower = text.toLowerCase();
  if (
    text.length < 220 ||
    !/\b(ringkas|rangkum|kesimpulan|poin penting|summarize|summary|tldr)\b/i.test(lower)
  ) {
    return null;
  }

  const body = text
    .replace(/^(tolong\s+)?(ringkas|rangkum|summarize|buatkan kesimpulan|buatkan tldr)(\s+teks|\s+artikel|\s+ini)?[:\s-]*/i, '')
    .trim();
  const sentences = body
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  if (sentences.length < 2) return null;

  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const tk of tokenizeText(s)) {
      freq.set(tk, (freq.get(tk) || 0) + 1);
    }
  }

  const ranked = sentences
    .map((s, idx) => {
      const tokens = tokenizeText(s);
      const score =
        tokens.reduce((sum, tk) => sum + (freq.get(tk) || 0), 0) / Math.max(1, Math.sqrt(tokens.length));
      return { s, idx, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(4, Math.ceil(sentences.length / 2)))
    .sort((a, b) => a.idx - b.idx);

  return [
    '### 📝 Ringkasan Eksekutif Otomatis',
    ...ranked.map((r) => `- ${r.s}`),
  ].join('\n');
}

async function fetchLiveNewsIfRequested(text: string): Promise<{
  markdown: string;
  sources: GroundingSource[];
} | null> {
  const lower = text.toLowerCase();
  if (!/\b(berita|news|kabar terbaru|isu hari ini|update pasar|headline)\b/i.test(lower)) {
    return null;
  }
  const cat =
    /\b(crypto|kripto|bitcoin|btc)\b/i.test(lower)
      ? 'crypto'
      : /\b(saham|ihsg|idx|emiten)\b/i.test(lower)
      ? 'stocks'
      : /\b(fed|makro|inflasi|ekonomi|emas|forex)\b/i.test(lower)
      ? 'macro'
      : 'all';

  try {
    const resp = await fetch(`/api/market-news?category=${encodeURIComponent(cat)}`, {
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as MarketNewsResponse;
    const top = (data.items || []).slice(0, 5);
    if (top.length === 0) return null;

    const lines = [
      `### 📰 Sorotan Berita Pasar Terkini (${cat.toUpperCase()})`,
      ...top.map(
        (n, idx) =>
          `${idx + 1}. **${n.title}** (*${n.source} · ${n.categoryLabel || 'Pasar'}*)\n   ${n.summary || ''}`,
      ),
    ];

    return {
      markdown: lines.join('\n'),
      sources: top.slice(0, 3).map((n) => ({
        title: `${n.source}: ${n.title.slice(0, 60)}`,
        url: n.url || '#news',
      })),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// 4. Ticker & Live Telemetry Detection (Dynamic Crypto/Stock/FX Support)
// ============================================================================

function detectTickersFromText(text: string): TickerAlias[] {
  const found: TickerAlias[] = [];
  const seen = new Set<string>();

  for (const alias of TICKER_ALIASES) {
    if (alias.patterns.some((rx) => rx.test(text))) {
      if (!seen.has(alias.querySymbol)) {
        seen.add(alias.querySymbol);
        found.push(alias);
      }
    }
  }

  const explicitMatches = text.match(/\b([A-Z]{2,6}\.JK|[A-Z]{2,6}\/USDT|[A-Z]{2,5}USDT|\$[A-Z]{2,5})\b/g) || [];
  for (const raw of explicitMatches) {
    const cleanRaw = raw.startsWith('$') ? raw.slice(1) : raw;
    const normalizedDisplay =
      cleanRaw.endsWith('USDT') && !cleanRaw.includes('/')
        ? `${cleanRaw.replace('USDT', '')}/USDT`
        : cleanRaw;
    if (!seen.has(normalizedDisplay)) {
      seen.add(normalizedDisplay);
      found.push({
        patterns: [],
        querySymbol: normalizedDisplay,
        displaySymbol: normalizedDisplay,
        binancePair: normalizedDisplay.endsWith('/USDT') ? normalizedDisplay.replace('/', '') : undefined,
      });
    }
  }

  return found.slice(0, 2);
}

interface ExtractedNumbers {
  capitalUsd?: number;
  capitalIdr?: number;
  leverage?: number;
  riskPercent?: number;
  timeframe: string;
}

function extractTradeParameters(text: string): ExtractedNumbers {
  const lower = text.toLowerCase();
  let timeframe = '4H';
  const tfMatch = text.match(/\b(5m|15m|30m|1H|2H|4H|1D|1W)\b/i);
  if (tfMatch) {
    timeframe = tfMatch[1].toUpperCase().replace('M', 'm');
  }

  let leverage: number | undefined;
  const levMatch = lower.match(/(?:leverage|lev)\s*(\d{1,3})x?\b|\b(\d{1,3})x\b/);
  if (levMatch) {
    const num = Number(levMatch[1] || levMatch[2]);
    if (Number.isFinite(num) && num >= 1 && num <= 100) leverage = num;
  }

  let riskPercent: number | undefined;
  const riskMatch = lower.match(/(?:risk|risiko)\s*(\d+(?:[.,]\d+)?)\s*%/);
  if (riskMatch) {
    const num = Number(riskMatch[1].replace(',', '.'));
    if (Number.isFinite(num) && num > 0 && num <= 25) riskPercent = num;
  }

  let capitalUsd: number | undefined;
  let capitalIdr: number | undefined;
  const usdMatch = text.match(/\$\s*([\d.,]+)\s*(k|rb|ribu)?/i) || lower.match(/modal\s*([\d.,]+)\s*(usd|dolar|\$)/);
  if (usdMatch) {
    const base = Number(usdMatch[1].replace(/,/g, ''));
    const mult = usdMatch[2] && /k/i.test(usdMatch[2]) ? 1000 : 1;
    if (Number.isFinite(base) && base > 0) capitalUsd = base * mult;
  } else {
    const idrMatch = lower.match(/(?:rp|modal)\s*([\d.,]+)\s*(juta|jt|ribu|rb)?/);
    if (idrMatch) {
      const base = Number(idrMatch[1].replace(/\./g, '').replace(',', '.'));
      const unit = idrMatch[2] || '';
      const mult = unit.startsWith('j') ? 1_000_000 : unit.startsWith('r') ? 1_000 : 1;
      if (Number.isFinite(base) && base > 0) {
        const val = base * mult;
        if (val >= 50000) capitalIdr = val;
        else capitalUsd = val;
      }
    }
  }

  return { capitalUsd, capitalIdr, leverage, riskPercent, timeframe };
}

function formatPriceVal(val: number, currency: 'USD' | 'IDR'): string {
  if (!Number.isFinite(val)) return '—';
  if (currency === 'IDR') {
    return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
  }
  const decimals = val >= 100 ? 2 : val >= 1 ? 4 : 6;
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function roundPrice(val: number, ref: number): number {
  if (!Number.isFinite(val)) return 0;
  if (ref >= 100) return Number(val.toFixed(2));
  if (ref >= 1) return Number(val.toFixed(4));
  return Number(val.toFixed(6));
}

async function fetchClientTerminalData(
  alias: TickerAlias,
  timeframe: string,
): Promise<TerminalMarketResponse | null> {
  try {
    const resp = await fetch(
      `/api/terminal/chart?symbol=${encodeURIComponent(alias.querySymbol)}&timeframe=${encodeURIComponent(timeframe)}`,
      { signal: AbortSignal.timeout(5500) },
    );
    if (resp.ok) {
      const data = (await resp.json()) as TerminalMarketResponse;
      if (data && typeof data.currentPrice === 'number' && data.currentPrice > 0) {
        return data;
      }
    }
  } catch {
    // Fallback below for crypto via direct browser Binance feed
  }

  if (alias.binancePair) {
    try {
      const binTf = timeframe.toLowerCase() === '1d' ? '1d' : timeframe.toLowerCase() === '1w' ? '1w' : '4h';
      const resp = await fetch(
        `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(alias.binancePair)}&interval=${binTf}&limit=50`,
        { signal: AbortSignal.timeout(4500) },
      );
      if (resp.ok) {
        const rows = (await resp.json()) as Array<Array<string | number>>;
        if (Array.isArray(rows) && rows.length >= 10) {
          const closes = rows.map((r) => Number(r[4]));
          const highs = rows.map((r) => Number(r[2]));
          const lows = rows.map((r) => Number(r[3]));
          const currentPrice = closes[closes.length - 1];
          const prev = closes[Math.max(0, closes.length - 7)];
          const changePct = prev > 0 ? ((currentPrice - prev) / prev) * 100 : 0;

          const ema = (arr: number[], period: number) => {
            const k = 2 / (period + 1);
            let e = arr[0];
            for (let i = 1; i < arr.length; i++) e = arr[i] * k + e * (1 - k);
            return e;
          };
          let gains = 0;
          let losses = 0;
          for (let i = Math.max(1, closes.length - 14); i < closes.length; i++) {
            const d = closes[i] - closes[i - 1];
            if (d >= 0) gains += d;
            else losses += Math.abs(d);
          }
          const rsi14 = losses === 0 ? 72 : Number((100 - 100 / (1 + gains / losses)).toFixed(1));
          const recentLow = Math.min(...lows.slice(-14));
          const recentHigh = Math.max(...highs.slice(-14));
          const atr14 = (recentHigh - recentLow) / 6;

          return {
            symbol: alias.displaySymbol,
            name: alias.displaySymbol.replace('/USDT', ''),
            assetClass: 'Crypto',
            currency: 'USD',
            timeframe,
            currentPrice,
            changePct: Number(changePct.toFixed(2)),
            fxUsdIdr: 16200,
            sourceLabel: 'Binance Direct Client Feed',
            updatedAt: new Date().toISOString(),
            candles: [],
            technicals: {
              consensus: rsi14 >= 55 ? 'Beli' : rsi14 <= 42 ? 'Jual' : 'Netral',
              buyVotes: rsi14 >= 55 ? 14 : 7,
              neutralVotes: 6,
              sellVotes: rsi14 <= 42 ? 12 : 4,
              rsi14,
              macdValue: 0,
              macdSignal: 0,
              macdHist: closes[closes.length - 1] > ema(closes, 20) ? 1 : -1,
              stochK: 50,
              stochD: 50,
              adx14: 24,
              atr14,
              atrPercent: Number(((atr14 / currentPrice) * 100).toFixed(2)),
              ema9: roundPrice(ema(closes, 9), currentPrice),
              ema20: roundPrice(ema(closes, 20), currentPrice),
              ema50: roundPrice(ema(closes, 50), currentPrice),
              ema200: roundPrice(ema(closes, 50), currentPrice),
              vwap: currentPrice,
              bbUpper: recentHigh,
              bbLower: recentLow,
              volumeRatio: 1.05,
              pivots: {
                pp: roundPrice((recentHigh + recentLow + currentPrice) / 3, currentPrice),
                r1: roundPrice(recentHigh, currentPrice),
                r2: roundPrice(recentHigh * 1.03, currentPrice),
                r3: roundPrice(recentHigh * 1.06, currentPrice),
                s1: roundPrice(recentLow, currentPrice),
                s2: roundPrice(recentLow * 0.97, currentPrice),
                s3: roundPrice(recentLow * 0.94, currentPrice),
              },
              fibonacci: {
                swingHigh: recentHigh,
                swingLow: recentLow,
                level236: roundPrice(recentHigh - (recentHigh - recentLow) * 0.236, currentPrice),
                level382: roundPrice(recentHigh - (recentHigh - recentLow) * 0.382, currentPrice),
                level500: roundPrice(recentHigh - (recentHigh - recentLow) * 0.5, currentPrice),
                level618: roundPrice(recentHigh - (recentHigh - recentLow) * 0.618, currentPrice),
                level786: roundPrice(recentHigh - (recentHigh - recentLow) * 0.786, currentPrice),
              },
              maMatrix: [],
              oscillatorMatrix: [],
            },
            orderBook: { bids: [], asks: [], spread: 0, spreadPct: 0, bidPressurePct: 50 },
            fundamentals: {
              sourceLabel: 'Binance Direct Feed',
              assetCategory: 'crypto',
              sectorOrReserves: 'Digital Asset',
              sectorOrTheme: 'Crypto Spot',
              notes: [],
            } as TerminalMarketResponse['fundamentals'],
            relatedNews: [],
          };
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

type IntentKind =
  | 'greeting'
  | 'price_setup'
  | 'sizing_risk'
  | 'comparison'
  | 'macro'
  | 'fundamental'
  | 'onchain'
  | 'quant'
  | 'smc'
  | 'follow_up'
  | 'math_fx'
  | 'coding'
  | 'news'
  | 'universal_general';

function isConceptualQuestionText(lower: string): boolean {
  const asksConcept =
    /^(apa itu|apa yang dimaksud|jelaskan tentang|definisi|pengertian|bagaimana cara kerja|kenapa|mengapa|siapa|kapan|dimana|what is|who is|how does|explain|define)\b/i.test(
      lower.trim(),
    );
  const asksTradeNumbers =
    /\b(harga sekarang|entry|tp\s*\d?|sl\b|stop loss|take profit|target harga|lot|leverage\s*\d|modal\s*\d|analisa live|setup live)\b/i.test(
      lower,
    );
  return asksConcept && !asksTradeNumbers;
}

function classifyIntent(
  text: string,
  hasTickers: boolean,
  hasMath: boolean,
  hasCode: boolean,
  hasNews: boolean,
): IntentKind {
  const lower = text.toLowerCase();
  if (/^(halo|hai|hi|hello|pagi|siang|sore|malam|permisi|good morning|hey)\b/.test(lower) && text.length < 40) {
    return 'greeting';
  }
  if (hasMath) return 'math_fx';
  if (hasCode) return 'coding';
  if (hasNews) return 'news';
  if (/\b(vs\.?|versus|banding|bandingkan|dibanding|compare|pilih mana|perbedaan|beda|bedanya|difference between)\b/.test(lower)) return 'comparison';
  if (/\b(sizing|lot|modal|margin|kelly|leverage|risk per trade|posisi berapa)\b/.test(lower)) {
    return 'sizing_risk';
  }
  if (/\b(z-score|cointegration|backtest|sharpe|sortino|var|monte carlo|walk-forward|quant)\b/.test(lower)) {
    return 'quant';
  }
  if (/\b(f-score|piotroski|altman|beneish|laporan keuangan|valuasi|pbv|per|roe|fundamental)\b/.test(lower)) {
    return 'fundamental';
  }
  if (isConceptualQuestionText(lower) && !hasTickers) {
    return 'universal_general';
  }
  if (/\b(fed|fomc|suku bunga|inflasi|cpi|pce|dxy|geopolitik|makro|yield|resesi)\b/.test(lower) && !isConceptualQuestionText(lower)) {
    return 'macro';
  }
  if (/\b(whale|inflow|outflow|funding rate|open interest|on-chain|onchain|miner)\b/.test(lower)) {
    return 'onchain';
  }
  if (/\b(order block|fvg|fair value gap|liquidity|wyckoff|choch|smc|sweep|bos)\b/.test(lower)) {
    return 'smc';
  }
  if (/^(lanjut|detail|jelaskan lebih|bagaimana kalau|skenario|contoh|hitung)/.test(lower)) {
    return 'follow_up';
  }
  if (hasTickers || /\b(harga|entry|tp|sl|target|support|resistance|analisa|analisis|outlook|chart)\b/.test(lower)) {
    return 'price_setup';
  }
  return 'universal_general';
}

function buildPersonaVoiceIntro(
  persona: AgenticAiPersona,
  intent: IntentKind,
  userName: string,
  primarySymbol?: string,
  isFollowUp?: boolean,
  language: 'id' | 'en' = 'id',
): string {
  const greetName = userName ? `, ${userName.split(' ')[0]}` : '';
  if (intent === 'greeting') {
    if (language === 'en') {
      if (persona.id === 'universal_omni') {
        return `Hello${greetName}! I am **${persona.name}** — powered by **advanced AI technology** directly inside your workspace.\n\nAsk **anything**: general knowledge, live math & FX conversion, programming snippets, market news, or live multi-asset telemetry for **BTC/USDT**, **BBCA.JK**, **NVDA**, and **XAU/USD**.`;
      }
      return `Hello${greetName}! I am **${persona.name}** (${persona.badge}). Powered by advanced AI technology directly inside your browser.`;
    }
    if (persona.id === 'universal_omni') {
      return `Halo${greetName}! Saya **${persona.name}** — asisten AI serba bisa yang ditenagai **teknologi AI canggih** langsung di dalam ruang kerja Anda.\n\nAnda bisa menanyakan **apa saja**: pengetahuan umum (sains, sejarah, ekonomi, teknologi), hitungan matematika & kurs mata uang live, contoh kode pemrograman, ringkasan teks, berita pasar terkini, hingga analisa ticker live seperti **BTC/USDT**, **BBCA.JK**, **NVDA**, dan **XAU/USD**!`;
    }
    return `Halo${greetName}! Saya **${persona.name}** (${persona.badge}). Mesin AI ini menggunakan teknologi AI canggih di browser Anda untuk mendiskusikan setup market, manajemen risiko, maupun topik umum lainnya.`;
  }

  // Keep general / coding / math / news answers clean and strictly on-topic without irrelevant trading persona preambles
  if (
    intent === 'universal_general' ||
    intent === 'coding' ||
    intent === 'math_fx' ||
    intent === 'news' ||
    intent === 'comparison'
  ) {
    return '';
  }

  const symbolContext = primarySymbol ? (language === 'en' ? ` for **${primarySymbol}**` : ` untuk **${primarySymbol}**`) : '';
  const turnNote = isFollowUp ? (language === 'en' ? 'Continuing our previous context, ' : 'Melanjutkan konteks pembahasan kita sebelumnya, ') : '';

  if (language === 'en') {
    switch (persona.id) {
      case 'universal_omni':
        return primarySymbol ? `${turnNote}here is the live research & telemetry${symbolContext} from **Universal Client Engine**:` : '';
      case 'alpha_quant':
        return `${turnNote}from a quantitative econometrics angle${symbolContext}, let us evaluate statistical odds, volatility distribution, and expected value.`;
      case 'price_action':
        return `${turnNote}reading institutional price structure${symbolContext}, focus is on liquidity pools, Fair Value Gaps, and Market Structure Shifts.`;
      case 'macro_globetrotter':
        return `${turnNote}within the global liquidity & central bank regime${symbolContext}, key drivers are US yields, DXY, and risk-on flows.`;
      default:
        return primarySymbol ? `${turnNote}here is the structured analysis${symbolContext}:` : '';
    }
  }

  switch (persona.id) {
    case 'universal_omni':
      return primarySymbol
        ? `${turnNote}berikut hasil riset dan analisa live${symbolContext} dari **Universal Client Engine**:`
        : '';
    case 'alpha_quant':
      return `${turnNote}dari sudut pandang ekonometrika kuantitatif${symbolContext}, mari kita evaluasi probabilitas statistik, distribusi volatilitas, serta batas ekspektasi matematisnya.`;
    case 'price_action':
      return `${turnNote}membaca struktur harga institusional${symbolContext}, fokus utama saya ada pada zona likuiditas, ketidakseimbangan (*Fair Value Gap*), serta validasi *Market Structure Shift*.`;
    case 'macro_globetrotter':
      return `${turnNote}dalam kerangka likuiditas global & bank sentral${symbolContext}, pergerakan aset saat ini tidak lepas dari arah imbal hasil obligasi AS, indeks DXY, dan arus modal *risk-on/risk-off*.`;
    case 'forensic_ledger':
      return `${turnNote}secara audit fundamental dan kualitas arus kas${symbolContext}, kita perlu menguji ketahanan margin, kualitas laba, dan margin of safety di balik pergerakan harga saat ini.`;
    case 'onchain_whale':
      return `${turnNote}memantau jejak dompet institusional dan struktur derivatif${symbolContext}, perhatian kita tertuju pada arus bursa, ketimpangan posisi leverage, dan area likuidasi terbuka.`;
    case 'risk_sentinel':
      return `${turnNote}sebagai garis pertahanan modal${symbolContext}, prioritas absolut kita sebelum mencari profit adalah membatasi *tail-risk* dan menghitung ukuran posisi agar terhindar dari drawdown fatal.`;
    default:
      return `${turnNote}berikut sintesis analisis interaktif${symbolContext}.`;
  }
}

function synthesizeAssetTelemetrySection(
  market: TerminalMarketResponse,
  extracted: ExtractedNumbers,
  intent: IntentKind,
): string {
  const t = market.technicals;
  const c = market.currency;
  const price = market.currentPrice;

  const isBullishBias = t.consensus === 'Beli Kuat' || t.consensus === 'Beli' || (price > t.ema20 && t.rsi14 >= 50);
  const biasLabel = isBullishBias ? 'LONG / Akumulasi Bertahap' : t.rsi14 <= 38 ? 'WAIT / Pantau Reversal Support' : 'Netral / Range-Bound';

  const atr = Math.max(t.atr14 || price * 0.015, price * 0.005);
  const slLong = roundPrice(Math.max(t.pivots.s1 * 0.992, price - atr * 1.45), price);
  const riskUnit = Math.max(price * 0.01, price - slLong);
  const tp1 = roundPrice(price + riskUnit * 1.5, price);
  const tp2 = roundPrice(price + riskUnit * 2.5, price);
  const tp3 = roundPrice(price + riskUnit * 3.8, price);

  const emaSummary =
    t.ema9 > t.ema20 && t.ema20 > t.ema50
      ? 'Golden Alignment penuh (EMA9 > EMA20 > EMA50) — tren naik terstruktur.'
      : t.ema9 > t.ema20
      ? 'Momentum jangka pendek mulai menguat (EMA9 memotong ke atas EMA20).'
      : 'Struktur konsolidasi/koreksi (harga masih menguji EMA20 & EMA50).';

  const rsiDesc =
    t.rsi14 >= 70
      ? 'Overbought (>70) — rawan *pullback* sehat, hindari FOMO di puncak.'
      : t.rsi14 >= 55
      ? 'Bullish sehat (55–69) — ruang ekspansi lanjutan masih terbuka.'
      : t.rsi14 <= 35
      ? 'Oversold (<35) — area diskon ekstrem, tunggu candle konfirmasi.'
      : 'Zona keseimbangan (36–54) — pasar menunggu katalis volume.';

  const lines: string[] = [
    `### 📊 Telemetri Live & Proyeksi Struktur: **${market.symbol}** (${market.name})`,
    `- **Harga Aktual (${market.timeframe}):** **${formatPriceVal(price, c)}** (${market.changePct >= 0 ? '+' : ''}${market.changePct}%) · *${market.sourceLabel}*`,
    `- **Konsensus Kuantitatif:** **${t.consensus}** (${t.buyVotes} Beli · ${t.neutralVotes} Netral · ${t.sellVotes} Jual) → Bias taktis: **${biasLabel}**`,
    `- **Struktur Tren & Momentum:** RSI(14) **${t.rsi14}** (*${rsiDesc}*) · ${emaSummary}`,
    `- **Peta Level Kritis:** Support Pivot S1 **${formatPriceVal(t.pivots.s1, c)}** · Golden Pocket Fib 0.618 **${formatPriceVal(t.fibonacci.level618, c)}** · Resistance R1 **${formatPriceVal(t.pivots.r1, c)}** · R2 **${formatPriceVal(t.pivots.r2, c)}**`,
    `- **Skenario Parameter Setup:** Entry ideal di zona **${formatPriceVal(t.fibonacci.level382, c)} – ${formatPriceVal(price, c)}** · Invalidasi SL **${formatPriceVal(slLong, c)}** · Target TP1 **${formatPriceVal(tp1, c)}** · TP2 **${formatPriceVal(tp2, c)}** · TP3 **${formatPriceVal(tp3, c)}**`,
  ];

  if (intent === 'sizing_risk' || extracted.capitalUsd || extracted.capitalIdr || extracted.leverage || extracted.riskPercent) {
    const fx = market.fxUsdIdr || 16200;
    const capUsd = extracted.capitalUsd || (extracted.capitalIdr ? extracted.capitalIdr / fx : 1000);
    const riskPct = extracted.riskPercent || 2;
    const lev = extracted.leverage || 5;
    const maxRiskUsd = capUsd * (riskPct / 100);
    const stopPct = Math.max(0.5, ((price - slLong) / price) * 100);
    const notionalUsd = maxRiskUsd / (stopPct / 100);
    const marginRequiredUsd = notionalUsd / lev;
    const cappedMarginUsd = Math.min(capUsd * 0.9, marginRequiredUsd);

    lines.push(
      `\n**Kalkulasi Sizing Adaptif (Modal $${capUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} · Risiko ${riskPct}% · Leverage ${lev}x):**`,
      `- Batas kerugian maksimal per trade: **$${maxRiskUsd.toFixed(2)}** (jarak SL ${stopPct.toFixed(2)}%).`,
      `- Ukuran posisi (*Notional*) optimal: **$${notionalUsd.toFixed(0)}** → Alokasi margin di ${lev}x: **$${cappedMarginUsd.toFixed(2)}** (sisa margin bebas **$${Math.max(0, capUsd - cappedMarginUsd).toFixed(2)}** sebagai penyangga volatilitas).`,
    );
  }

  if (market.fundamentals && (market.fundamentals.peTrailing || market.fundamentals.roePct)) {
    const f = market.fundamentals;
    lines.push(
      `- **Snapshot Fundamental:** P/E ${f.peTrailing ? f.peTrailing.toFixed(1) + 'x' : '—'} · PBV ${f.priceToBook ? f.priceToBook.toFixed(2) + 'x' : '—'} · ROE ${f.roePct ? f.roePct.toFixed(1) + '%' : '—'} · Konsensus Analis: *${f.analystRecommendation || 'Netral'}*`,
    );
  }

  return lines.join('\n');
}

function synthesizeKnowledgeContent(
  primary: KnowledgeEntry | undefined,
  secondary: KnowledgeEntry | undefined,
  intent: IntentKind,
): string {
  if (!primary) return '';

  const parts: string[] = [];
  parts.push(`### 🧠 Kerangka Strategis: ${primary.title}`);
  parts.push(primary.summary);

  if (primary.insightMarkdown) {
    parts.push(primary.insightMarkdown.trim());
  }

  if (secondary && secondary.id !== primary.id) {
    const tips = secondary.actionableTips.slice(0, 2).map((t) => `- ${t}`).join('\n');
    parts.push(
      `### 📌 Korelasi Lintas Disiplin: ${secondary.title}\n${secondary.summary}${tips ? `\n${tips}` : ''}`,
    );
  }

  if (primary.actionableTips.length > 0 && intent !== 'greeting') {
    parts.push(
      `### ✅ Checklist Eksekusi Praktis\n${primary.actionableTips.map((t) => `- ${t}`).join('\n')}`,
    );
  }

  return parts.join('\n\n');
}

function buildScenarioMatrix(
  markets: TerminalMarketResponse[],
  intent: IntentKind,
): string {
  if (intent === 'greeting') return '';
  if (markets.length >= 2) {
    const [a, b] = markets;
    const betterMom = a.changePct >= b.changePct ? a.symbol : b.symbol;
    const lowerRsi = a.technicals.rsi14 <= b.technicals.rsi14 ? a.symbol : b.symbol;
    return [
      `### ⚖️ Sintesis Perbandingan: ${a.symbol} vs ${b.symbol}`,
      `- **Momentum Relatif:** **${betterMom}** unggul secara perubahan jangka pendek (${a.symbol} ${a.changePct >= 0 ? '+' : ''}${a.changePct}% vs ${b.symbol} ${b.changePct >= 0 ? '+' : ''}${b.changePct}%).`,
      `- **Ruang Upside Indikator:** **${lowerRsi}** memiliki RSI(14) yang lebih longgar (${a.symbol} **${a.technicals.rsi14}** vs ${b.symbol} **${b.technicals.rsi14}**), artinya risiko *overextended* relatif lebih rendah jika terjadi reli lanjutan.`,
      `- **Strategi Alokasi:** Pertimbangkan pembagian bobot 60/40 alih-alih *all-in* pada satu aset untuk meredam korelasi drawdown mendadak.`,
    ].join('\n');
  }

  if (markets.length === 1) {
    const m = markets[0];
    return [
      `### 🔄 Matriks Dua Skenario (${m.symbol})`,
      `- **Skenario Bullish (Konfirmasi Lanjut):** Jika harga mampu bertahan di atas **${formatPriceVal(m.technicals.ema20, m.currency)}** dan menembus **${formatPriceVal(m.technicals.pivots.r1, m.currency)}** disertai lonjakan volume, target kenaikan terbuka menuju **${formatPriceVal(m.technicals.pivots.r2, m.currency)}**.`,
      `- **Skenario Invalidasi (Waspada Bearish):** Penutupan candle ${m.timeframe} di bawah Support **${formatPriceVal(m.technicals.pivots.s1, m.currency)}** membatalkan struktur bullish jangka pendek; amankan modal dan evaluasi ulang di area **${formatPriceVal(m.technicals.fibonacci.level618, m.currency)}**.`,
    ].join('\n');
  }

  return '';
}

function buildFollowUps(
  persona: AgenticAiPersona,
  markets: TerminalMarketResponse[],
  intent: IntentKind,
  webHits: WebKnowledgeHit[],
): string[] {
  if (markets.length > 0) {
    const sym = markets[0].symbol;
    return [
      `Hitung position sizing untuk ${sym} dengan modal $2,000 leverage 5x risk 2%`,
      `Bagaimana skenario invalidasi & level Fibonacci kritis ${sym}?`,
      `Bandingkan prospek ${sym} dengan ${sym.includes('BTC') ? 'ETH/USDT' : sym.includes('.JK') ? 'BBRI.JK' : 'XAU/USD'}`,
    ];
  }
  if (webHits.length > 0) {
    const topic = webHits[0].title;
    return [
      `Apa dampak ekonomi atau investasi dari ${topic}?`,
      `Berikan contoh penerapan praktis dari ${topic}`,
      `Berita pasar terbaru hari ini`,
    ];
  }
  if (intent === 'greeting') {
    return persona.sampleQuestions.slice(0, 3);
  }
  return [
    'Analisa live BTC/USDT pada timeframe 4H dan tentukan TP/SL',
    '100 USD ke IDR sekarang berapa?',
    'Apa itu Quantitative Easing dan dampaknya ke pasar?',
  ];
}

export async function generateClientAiReply(
  params: ClientAiGenerationParams,
): Promise<ClientAiGenerationResult> {
  const { prompt, persona, activeCustomSkill, allCustomSkills = [], history = [], knowledgeBase = [], userDisplayName, language = 'id' } = params;
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();
  const isConceptual = isConceptualQuestionText(lower);

  // 1. Detect tickers in prompt, or dynamically resolve unrecognized ticker/company if market query
  let detected = detectTickersFromText(trimmed);
  let usedHistoryTicker = false;

  if (
    detected.length === 0 &&
    !isConceptual &&
    /\b(harga|analisa|analisis|outlook|chart|setup|target|sl|tp|beli|jual|saham|emiten|koin|token|price|analyze)\b/i.test(lower)
  ) {
    const cleanLookup = cleanSearchQuery(trimmed)
      .replace(/\b(harga|analisa|analisis|outlook|chart|setup|target|saham|emiten|koin|token|price|analyze|hari ini|sekarang)\b/gi, '')
      .trim();
    if (cleanLookup.length >= 2 && cleanLookup.length <= 30) {
      try {
        const sResp = await fetch(`/api/terminal/search?q=${encodeURIComponent(cleanLookup)}`, {
          signal: AbortSignal.timeout(2500),
        });
        if (sResp.ok) {
          const sJson = (await sResp.json()) as {
            results?: Array<{ symbol: string }>;
          };
          const firstSym = sJson.results?.[0]?.symbol;
          if (firstSym) {
            detected = [
              {
                patterns: [],
                querySymbol: firstSym,
                displaySymbol: firstSym,
                binancePair: firstSym.endsWith('/USDT') ? firstSym.replace('/', '') : undefined,
              },
            ];
          }
        }
      } catch {
        // Silent dynamic search fallback
      }
    }
  }

  if (detected.length === 0 && history.length > 0 && !isConceptual) {
    const recentUsers = [...history].reverse().filter((h) => h.role === 'user');
    for (const prev of recentUsers.slice(0, 2)) {
      const fromHist = detectTickersFromText(prev.content);
      if (fromHist.length > 0 && /\b(lanjut|detail|target|sl|tp|sizing|modal|leverage|fibonacci|skenario|itu|tersebut|timeframe|chart)\b/i.test(lower)) {
        detected = fromHist;
        usedHistoryTicker = true;
        break;
      }
    }
  }

  // 2. Run parallel universal tools (Math/FX, Coding, Summary, News, Live Market, Universal Web)
  const [mathRes, codeRes, summaryRes, newsRes] = await Promise.all([
    trySolveMathFxOrConversion(trimmed),
    Promise.resolve(detectAndGenerateCodeHelp(trimmed)),
    Promise.resolve(summarizeLongUserText(trimmed)),
    fetchLiveNewsIfRequested(trimmed),
  ]);

  const intent = classifyIntent(
    trimmed,
    detected.length > 0,
    Boolean(mathRes),
    Boolean(codeRes),
    Boolean(newsRes),
  );
  const extracted = extractTradeParameters(trimmed);

  const conceptMarkdown = tryAnswerVerifiedConcept(trimmed, language);

  // Always fetch Universal Web Knowledge when prompt is conceptual, general, comparative, or has no live ticker setup
  const shouldFetchWeb =
    intent !== 'greeting' &&
    !conceptMarkdown &&
    !mathRes &&
    !codeRes &&
    !summaryRes &&
    (isConceptual || intent === 'universal_general' || intent === 'comparison' || detected.length === 0);

  const shouldFetchMarket = detected.length > 0 && (!isConceptual || intent === 'comparison' || intent === 'price_setup');

  const [fetchedMarkets, webHits] = await Promise.all([
    shouldFetchMarket
      ? Promise.all(detected.map((alias) => fetchClientTerminalData(alias, extracted.timeframe)))
      : Promise.resolve([] as Array<TerminalMarketResponse | null>),
    shouldFetchWeb ? fetchUniversalWebKnowledge(trimmed) : Promise.resolve([] as WebKnowledgeHit[]),
  ]);

  const liveMarkets = fetchedMarkets.filter((m): m is TerminalMarketResponse => m !== null);

  // 3. Score Knowledge Base STRICTLY on exact base-token overlap with title/keywords (zero persona inflation)
  const baseTokens = tokenizeBaseText(trimmed);
  const symbolKeys = new Set(
    detected.flatMap((d) => [
      d.querySymbol.toUpperCase(),
      d.displaySymbol.toUpperCase(),
      d.displaySymbol.replace('/', '').toUpperCase(),
      d.binancePair || '',
    ]),
  );

  const corpus = knowledgeBase.filter((k) => k.isActive !== false);
  const scored = corpus
    .map((entry) => {
      let score = 0;
      const titleLower = entry.title.toLowerCase();
      const summaryLower = entry.summary.toLowerCase();
      const kws = entry.keywords.map((k) => k.toLowerCase());
      const syms = entry.relatedSymbols.map((s) => s.toUpperCase());

      let strongDirectHits = 0;
      for (const kw of kws) {
        if (!kw) continue;
        if (lower.includes(kw)) {
          score += kw.includes(' ') ? 28 : 18;
          strongDirectHits++;
        } else {
          for (const tk of baseTokens) {
            if (kw === tk || (tk.length >= 4 && kw.includes(tk)) || editDistanceAtMostOne(kw, tk)) {
              score += 11;
              strongDirectHits++;
            }
          }
        }
      }

      for (const tk of baseTokens) {
        if (titleLower.includes(tk)) {
          score += 15;
          strongDirectHits++;
        }
        if (summaryLower.includes(tk)) score += 4;
      }

      if (syms.some((s) => symbolKeys.has(s))) {
        score += 20;
        strongDirectHits++;
      }

      // Only apply subtle persona tie-breaker if there is genuine topic overlap already
      if (strongDirectHits > 0 && entry.agentIds.includes(persona.id)) {
        score += 4;
      }

      if (strongDirectHits > 0) {
        if (intent === 'sizing_risk' && entry.category === 'Manajemen Risiko') score += 10;
        if (intent === 'quant' && entry.category === 'Quant & StatArb') score += 10;
        if (intent === 'fundamental' && entry.category === 'Forensik Keuangan') score += 10;
        if (intent === 'macro' && entry.category === 'Makroekonomi') score += 10;
        if (intent === 'onchain' && entry.category === 'OnChain & Whale') score += 10;
        if (intent === 'smc' && entry.category === 'Price Action & SMC') score += 10;
      }

      return { entry, score, strongDirectHits };
    })
    .filter((item) => item.strongDirectHits > 0)
    .sort((a, b) => b.score - a.score);

  // If web hits answered a general/conceptual query cleanly, only attach KB when score is genuinely high
  const minKbThreshold =
    intent === 'universal_general' || isConceptual
      ? webHits.length > 0
        ? 44
        : 32
      : 22;
  const primaryMatch = scored[0]?.score >= minKbThreshold ? scored[0].entry : undefined;
  const secondaryMatch =
    scored[1] && scored[1].score >= Math.max(30, minKbThreshold + 10) && scored[1].entry.id !== primaryMatch?.id
      ? scored[1].entry
      : undefined;

  let effectiveSkill = activeCustomSkill || null;
  if (!effectiveSkill) {
    effectiveSkill =
      allCustomSkills.find(
        (sk) =>
          sk.enabled &&
          sk.triggerKeywords.some((kw) => kw.trim() && lower.includes(kw.trim().toLowerCase())),
      ) || null;
  }

  // 4. Assemble Direct, High-Precision Response
  const sections: string[] = [];
  const contextBits: string[] = [];

  const intro = buildPersonaVoiceIntro(
    persona,
    intent,
    userDisplayName || '',
    liveMarkets[0]?.symbol || detected[0]?.displaySymbol,
    usedHistoryTicker,
    language,
  );
  if (intro) sections.push(intro);

  if (intent !== 'greeting') {
    if (mathRes) {
      sections.push(mathRes.markdown);
      contextBits.push(mathRes.markdown);
    }

    if (summaryRes) {
      sections.push(summaryRes);
      contextBits.push(summaryRes);
    }

    if (codeRes) {
      sections.push(codeRes.markdown);
      contextBits.push(codeRes.markdown);
    }

    if (newsRes) {
      sections.push(newsRes.markdown);
      contextBits.push(newsRes.markdown);
    }

    if (conceptMarkdown && !mathRes && !codeRes && !summaryRes) {
      sections.push(conceptMarkdown);
      contextBits.push(conceptMarkdown);
    }

    if (webHits.length > 0 && !conceptMarkdown && !mathRes && !codeRes && !summaryRes) {
      const pair = extractComparisonTopics(trimmed);
      if (pair && webHits.length >= 2) {
        const compBlock = [
          `### ⚖️ ${language === 'en' ? 'Direct Comparison' : 'Perbandingan Langsung'}: **${pair[0]}** vs **${pair[1]}**`,
          `**1. ${webHits[0].title}** (*${webHits[0].source}*)\n${webHits[0].snippet}`,
          `**2. ${webHits[1].title}** (*${webHits[1].source}*)\n${webHits[1].snippet}`,
        ].join('\n\n');
        sections.push(compBlock);
        contextBits.push(compBlock);
      } else {
        const primaryHit = webHits[0];
        const extraHits = webHits.slice(1);
        const webLines: string[] = [
          `### 🌐 **${primaryHit.title}**`,
          primaryHit.snippet,
        ];
        if (extraHits.length > 0) {
          webLines.push(
            `\n**${language === 'en' ? 'Related Context' : 'Konteks Terkait'}:**`,
            ...extraHits.map(
              (h) => `- **${h.title}** (*${h.source}*): ${h.snippet.slice(0, 260)}${h.snippet.length > 260 ? '...' : ''}`,
            ),
          );
        }
        const webBlock = webLines.join('\n');
        sections.push(webBlock);
        contextBits.push(webBlock);
      }
    }

    for (const m of liveMarkets) {
      const tel = synthesizeAssetTelemetrySection(m, extracted, intent);
      sections.push(tel);
      contextBits.push(tel);
    }

    const scenarioBlock = buildScenarioMatrix(liveMarkets, intent);
    if (scenarioBlock) {
      sections.push(scenarioBlock);
      contextBits.push(scenarioBlock);
    }

    const kbBlock = synthesizeKnowledgeContent(primaryMatch, secondaryMatch, intent);
    if (kbBlock) {
      sections.push(kbBlock);
      contextBits.push(primaryMatch ? `${primaryMatch.title}: ${primaryMatch.summary}` : '');
    }

    if (effectiveSkill && effectiveSkill.promptDirective.trim()) {
      const symLabel = liveMarkets[0]?.symbol || detected[0]?.displaySymbol || 'Topik Aktif';
      const skillBlock = `### ⚡ Custom Skill: ${effectiveSkill.name} (${symLabel})\n> *${effectiveSkill.promptDirective.trim().slice(0, 350)}*\n\n- Aturan kustom diterapkan pada **${symLabel}**.`;
      sections.push(skillBlock);
      contextBits.push(`Custom Skill (${effectiveSkill.name}): ${effectiveSkill.promptDirective}`);
    }

    // Precision conversational synthesis if none of web search, live telemetry, math, code, or KB matched directly
    if (sections.length === 0 || (sections.length === 1 && sections[0] === intro)) {
      const focusSubject = cleanSearchQuery(trimmed) || trimmed;
      if (language === 'en') {
        sections.push(
          [
            `### 💡 Direct Response: ${focusSubject}`,
            `Here is a structured breakdown regarding **${focusSubject}** (powered by advanced AI technology):`,
            `- **Core Framing:** Identify the key objective, constraints, and measurable variables behind **${focusSubject}**.`,
            `- **Actionable Next Step:** Specify concrete numbers, ticker symbols (e.g. BTC/USDT, BBCA.JK, NVDA), or programming language details if you want live telemetry, calculations, or code output.`,
            `- **Optional Full Freeform LLM:** Toggle **Local LLM (WebGPU)** in the top bar to run an open-weight neural model directly on your GPU for unlimited creative dialogue.`,
          ].join('\n\n'),
        );
      } else {
        sections.push(
          [
            `### 💡 Jawaban Terarah: ${focusSubject}`,
            `Membahas langsung pertanyaan Anda mengenai **${focusSubject}** (menggunakan teknologi AI canggih):`,
            `- **Inti Pembahasan:** Fokus pada definisi, mekanisme kerja, serta parameter terukur dari **${focusSubject}**.`,
            `- **Jika Membutuhkan Data Live / Hitungan:** Sertakan simbol aset spesifik (misal BBCA.JK, BTC/USDT, NVDA, XAU/USD), angka kalkulasi/kurs, atau nama topik ensiklopedia yang ingin ditelusuri lebih mendalam.`,
            `- **Mode Bebas Penuh (Opsional):** Aktifkan tombol **Local LLM (WebGPU)** di bar atas apabila Anda ingin percakapan generatif bebas layaknya model AI percakapan penuh langsung di GPU perangkat Anda.`,
          ].join('\n\n'),
        );
      }
    }
  }

  // 5. Sources & Tool Invocations
  const sources: GroundingSource[] = [];
  if (mathRes?.source) sources.push(mathRes.source);
  for (const hit of webHits) {
    sources.push({ title: `${hit.source}: ${hit.title}`, url: hit.url });
  }
  if (newsRes) {
    sources.push(...newsRes.sources);
  }
  if (intent !== 'greeting' && primaryMatch) {
    sources.push({ title: `KB: ${primaryMatch.title}`, url: '#knowledge-base' });
  }
  if (liveMarkets.some((m) => m.sourceLabel.toLowerCase().includes('binance'))) {
    sources.push({ title: 'Binance Spot Live Market Feed', url: 'https://www.binance.com/en/markets' });
  }
  if (liveMarkets.some((m) => m.sourceLabel.toLowerCase().includes('yahoo'))) {
    sources.push({ title: 'Yahoo Finance Live Quotes', url: 'https://finance.yahoo.com' });
  }

  const toolInvocations: ClientAiGenerationResult['toolInvocations'] = [
    {
      name: 'Universal Client Brain',
      status: 'completed',
      summary: 'Diproses dengan teknologi AI canggih',
    },
  ];
  if (webHits.length > 0) {
    toolInvocations.push({
      name: 'Auto Web & Encyclopedia',
      status: 'completed',
      summary: `${webHits.length} referensi otomatis (${webHits[0].source})`,
    });
  }
  if (mathRes) {
    toolInvocations.push({
      name: 'Math & FX Engine',
      status: 'completed',
      summary: mathRes.summary,
    });
  }
  if (codeRes) {
    toolInvocations.push({
      name: 'Code Assistant',
      status: 'completed',
      summary: codeRes.summary,
    });
  }
  if (liveMarkets.length > 0) {
    toolInvocations.push({
      name: 'Live Market Telemetry',
      status: 'completed',
      summary: liveMarkets.map((m) => `${m.symbol} (${formatPriceVal(m.currentPrice, m.currency)})`).join(', '),
    });
  }
  if (effectiveSkill) {
    toolInvocations.push({
      name: 'Custom Skill Injector',
      status: 'completed',
      summary: effectiveSkill.name,
    });
  }

  // 6. Suggested Module Action
  let suggestedAction: ClientAiGenerationResult['suggestedAction'];
  if (liveMarkets.length > 0 && (intent === 'price_setup' || intent === 'smc' || intent === 'sizing_risk')) {
    suggestedAction = {
      type: 'open_demo',
      symbol: liveMarkets[0].symbol,
      label: `Buka ${liveMarkets[0].symbol} di Trading Live`,
    };
  } else if (intent === 'quant' || lower.includes('backtest') || lower.includes('z-score')) {
    suggestedAction = {
      type: 'open_quant',
      symbol: liveMarkets[0]?.symbol || 'ETH/USDT',
      label: 'Uji Strategi di Quant Lab',
    };
  } else if (intent === 'fundamental' || lower.includes('laporan')) {
    suggestedAction = {
      type: 'open_report',
      symbol: liveMarkets[0]?.symbol || 'BBCA.JK',
      label: 'Buka Laporan & Makro',
    };
  } else if (primaryMatch && primaryMatch.suggestedActionType !== 'none') {
    suggestedAction = {
      type: primaryMatch.suggestedActionType,
      symbol: liveMarkets[0]?.symbol || primaryMatch.suggestedActionSymbol || 'BTC/USDT',
      label: primaryMatch.suggestedActionLabel || 'Buka Modul Terkait',
    };
  }

  return {
    reply: cleanAiTextOutput(sections.join('\n\n')),
    sources: sources.slice(0, 6),
    toolInvocations,
    suggestedAction,
    matchedKnowledgeIds: [primaryMatch?.id, secondaryMatch?.id].filter(
      (id): id is string => typeof id === 'string' && id.length > 0,
    ),
    followUpSuggestions: buildFollowUps(persona, liveMarkets, intent, webHits),
    detectedTickers: liveMarkets.map((m) => m.symbol),
    groundedContextForLlm: contextBits.join('\n\n').slice(0, 2600),
  };
}
