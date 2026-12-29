import React, { useMemo, useRef, useState } from 'react';

export type SyntaxLanguage = 'indocode' | 'js' | 'python' | 'html' | 'css' | 'pine';
export type SyntaxThemeId = 'tokyo_night' | 'dracula' | 'monokai' | 'matrix';

interface ThemePalette {
  label: string;
  bg: string;
  gutterBg: string;
  activeLine: string;
  text: string;
  comment: string;
  keyword: string;
  func: string;
  string: string;
  number: string;
  ticker: string;
  operator: string;
  type: string;
  tag: string;
  attr: string;
  caret: string;
}

export const SYNTAX_THEMES: Record<SyntaxThemeId, ThemePalette> = {
  tokyo_night: {
    label: 'Tokyo Night',
    bg: '#0b1020',
    gutterBg: '#080c18',
    activeLine: 'rgba(56, 189, 248, 0.08)',
    text: '#e2e8f0',
    comment: '#64748b',
    keyword: '#c084fc',
    func: '#38bdf8',
    string: '#fcd34d',
    number: '#fb923c',
    ticker: '#34d399',
    operator: '#f472b6',
    type: '#67e8f9',
    tag: '#fb7185',
    attr: '#a5b4fc',
    caret: '#34d399',
  },
  dracula: {
    label: 'Dracula Pro',
    bg: '#161724',
    gutterBg: '#10111b',
    activeLine: 'rgba(189, 147, 249, 0.09)',
    text: '#f8f8f2',
    comment: '#6272a4',
    keyword: '#ff79c6',
    func: '#50fa7b',
    string: '#f1fa8c',
    number: '#bd93f9',
    ticker: '#8be9fd',
    operator: '#ffb86c',
    type: '#8be9fd',
    tag: '#ff79c6',
    attr: '#50fa7b',
    caret: '#ff79c6',
  },
  monokai: {
    label: 'Monokai Vivid',
    bg: '#151611',
    gutterBg: '#0f100c',
    activeLine: 'rgba(230, 219, 116, 0.07)',
    text: '#f8f8f2',
    comment: '#75715e',
    keyword: '#f92672',
    func: '#a6e22e',
    string: '#e6db74',
    number: '#ae81ff',
    ticker: '#66d9ef',
    operator: '#fd971f',
    type: '#66d9ef',
    tag: '#f92672',
    attr: '#a6e22e',
    caret: '#a6e22e',
  },
  matrix: {
    label: 'Cyber Matrix',
    bg: '#050b09',
    gutterBg: '#030705',
    activeLine: 'rgba(16, 185, 129, 0.1)',
    text: '#d1fae5',
    comment: '#4b6b5e',
    keyword: '#2dd4bf',
    func: '#34d399',
    string: '#a3e635',
    number: '#facc15',
    ticker: '#38bdf8',
    operator: '#5eead4',
    type: '#6ee7b7',
    tag: '#22d3ee',
    attr: '#86efac',
    caret: '#10b981',
  },
};

type TokenType =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'func'
  | 'number'
  | 'ticker'
  | 'operator'
  | 'type'
  | 'tag'
  | 'attr';

interface Token {
  type: TokenType;
  value: string;
}

const INDOCODE_KEYWORDS = new Set([
  'jika', 'kalau', 'bila', 'apabila', 'maka', 'lainnya', 'selain', 'atau', 'dan', 'bukan',
  'untuk', 'selama', 'ulangi', 'sampai', 'selesai', 'berhenti', 'lanjut', 'kembali',
  'fungsi', 'prosedur', 'buat', 'buatkan', 'variabel', 'var', 'konstanta', 'tetap',
  'simpan', 'tampilkan', 'cetak', 'tulis', 'hitung', 'ambil', 'kirim', 'ubah',
  'urutkan', 'cari', 'coba', 'tangkap', 'benar', 'salah', 'kosong', 'null', 'impor',
  'import', 'dari', 'ke', 'di', 'dengan', 'sebagai', 'adalah', 'ketika', 'saat',
  'tambahkan', 'hapus', 'gunakan', 'pakai', 'atur', 'cek', 'periksa', 'tunggu',
  'if', 'else', 'for', 'while', 'return', 'function', 'const', 'let', 'true', 'false',
]);

const INDOCODE_FUNCS = new Set([
  'beli', 'jual', 'long', 'short', 'stop', 'loss', 'sl', 'tp', 'take', 'profit',
  'modal', 'risiko', 'leverage', 'entry', 'harga', 'volume', 'rsi', 'ema', 'sma',
  'macd', 'atr', 'vwap', 'bollinger', 'supertrend', 'analisa', 'analisis', 'sinyal',
  'indikator', 'grafik', 'chart', 'tabel', 'alert', 'notifikasi', 'backtest',
  'strategi', 'portofolio', 'saldo', 'pnl', 'rasio', 'rata', 'maks', 'min', 'jumlah',
  'total', 'akar', 'bulatkan', 'web', 'aplikasi', 'tombol', 'halaman', 'warna',
  'dashboard', 'kalkulator', 'simulasi', 'persen', 'target', 'batas', 'tren',
  'support', 'resistance', 'breakout', 'divergence', 'candle', 'timeframe',
  'tampilkan_tabel', 'tampilkan_grafik', 'cetak_hasil', 'hitung_risiko', 'cek_harga',
]);

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
  'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'new',
  'class', 'extends', 'import', 'export', 'default', 'from', 'async', 'await', 'typeof',
  'instanceof', 'in', 'of', 'true', 'false', 'null', 'undefined', 'this', 'super',
]);

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue',
  'try', 'except', 'finally', 'raise', 'import', 'from', 'as', 'with', 'pass', 'lambda',
  'and', 'or', 'not', 'in', 'is', 'True', 'False', 'None', 'async', 'await', 'yield',
]);

const PINE_KEYWORDS = new Set([
  'indicator', 'strategy', 'study', 'var', 'varip', 'if', 'else', 'for', 'to', 'by',
  'while', 'switch', 'import', 'export', 'true', 'false', 'na', 'and', 'or', 'not',
  'int', 'float', 'bool', 'string', 'color', 'line', 'label', 'box', 'table', 'series',
]);

const COMMON_TYPES = new Set([
  'number', 'string', 'boolean', 'any', 'void', 'Array', 'Object', 'Map', 'Set',
  'Promise', 'Date', 'Math', 'JSON', 'console', 'window', 'document', 'pd', 'np',
  'ta', 'str', 'list', 'dict', 'tuple', 'float', 'int', 'bool', 'len', 'range', 'print',
  'plot', 'plotshape', 'alertcondition', 'bgcolor', 'close', 'open', 'high', 'low',
]);

function tokenizeLine(line: string, lang: SyntaxLanguage): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    const rest = line.slice(i);

    // Comments
    if (
      (lang !== 'html' && (rest.startsWith('//') || (lang === 'python' || lang === 'indocode') && rest.startsWith('#')))
    ) {
      tokens.push({ type: 'comment', value: rest });
      break;
    }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/');
      if (end !== -1) {
        tokens.push({ type: 'comment', value: rest.slice(0, end + 2) });
        i += end + 2;
        continue;
      }
      tokens.push({ type: 'comment', value: rest });
      break;
    }
    if (lang === 'html' && rest.startsWith('<!--')) {
      const end = rest.indexOf('-->');
      if (end !== -1) {
        tokens.push({ type: 'comment', value: rest.slice(0, end + 3) });
        i += end + 3;
        continue;
      }
      tokens.push({ type: 'comment', value: rest });
      break;
    }

    // HTML tags
    if (lang === 'html' && rest[0] === '<') {
      const tagMatch = rest.match(/^<\/?[a-zA-Z0-9-]+/);
      if (tagMatch) {
        tokens.push({ type: 'tag', value: tagMatch[0] });
        i += tagMatch[0].length;
        continue;
      }
    }

    // CSS hex colors or properties
    if (lang === 'css') {
      const hexMatch = rest.match(/^#[0-9a-fA-F]{3,8}\b/);
      if (hexMatch) {
        tokens.push({ type: 'ticker', value: hexMatch[0] });
        i += hexMatch[0].length;
        continue;
      }
      const propMatch = rest.match(/^[a-zA-Z-]+(?=\s*:)/);
      if (propMatch) {
        tokens.push({ type: 'attr', value: propMatch[0] });
        i += propMatch[0].length;
        continue;
      }
    }

    // Strings ("...", '...', `...`)
    if (rest[0] === '"' || rest[0] === "'" || rest[0] === '`') {
      const quote = rest[0];
      let j = 1;
      while (j < rest.length) {
        if (rest[j] === '\\' && j + 1 < rest.length) {
          j += 2;
          continue;
        }
        if (rest[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: 'string', value: rest.slice(0, j) });
      i += j;
      continue;
    }

    // Market Tickers (BTC/USDT, BBCA.JK, XAU/USD, EURUSD=X)
    const tickerMatch = rest.match(/^(?:[A-Z]{2,6}\/(?:USDT|USD|IDR|BTC|ETH)|[A-Z]{4}\.JK|[A-Z]{3,6}=X)\b/);
    if (tickerMatch) {
      tokens.push({ type: 'ticker', value: tickerMatch[0] });
      i += tickerMatch[0].length;
      continue;
    }

    // Currency / Numbers / Percentages (e.g. Rp5000000, $1000, 3.14%, 10x, 0xFF)
    const numMatch = rest.match(/^(?:(?:Rp|\$)\s?\d[\d.,_]*|\d+(?:[.,]\d+)?(?:%|x|X|rb|jt|M|B|K)?\b)/);
    if (numMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
      tokens.push({ type: 'number', value: numMatch[0] });
      i += numMatch[0].length;
      continue;
    }

    // Identifiers / Keywords / Functions
    const wordMatch = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
    if (wordMatch) {
      const word = wordMatch[0];
      const lower = word.toLowerCase();
      const after = rest.slice(word.length);
      const isCall = /^\s*\(/.test(after);
      const isHtmlAttr = lang === 'html' && /^\s*=/.test(after);

      let type: TokenType = 'plain';
      if (isHtmlAttr) {
        type = 'attr';
      } else if (lang === 'indocode') {
        if (INDOCODE_KEYWORDS.has(lower)) type = 'keyword';
        else if (INDOCODE_FUNCS.has(lower) || isCall) type = 'func';
        else if (/^[A-Z]{2,5}$/.test(word) && !['DAN', 'ATAU', 'JIKA', 'MAKA', 'DARI', 'KE', 'DI', 'YANG'].includes(word)) {
          type = 'ticker';
        }
      } else if (lang === 'js') {
        if (JS_KEYWORDS.has(word)) type = 'keyword';
        else if (COMMON_TYPES.has(word)) type = 'type';
        else if (isCall) type = 'func';
      } else if (lang === 'python') {
        if (PY_KEYWORDS.has(word)) type = 'keyword';
        else if (COMMON_TYPES.has(word)) type = 'type';
        else if (isCall) type = 'func';
      } else if (lang === 'pine') {
        if (PINE_KEYWORDS.has(word)) type = 'keyword';
        else if (COMMON_TYPES.has(word)) type = 'type';
        else if (isCall) type = 'func';
      } else if (lang === 'html') {
        if (isCall) type = 'func';
      } else if (lang === 'css') {
        if (COMMON_TYPES.has(word) || isCall) type = 'func';
      }

      tokens.push({ type, value: word });
      i += word.length;
      continue;
    }

    // Operators
    const opMatch = rest.match(/^(?:===|!==|==|!=|<=|>=|=>|->|&&|\|\||[=+\-*/%<>!:;?.,(){}\[\]&|])/);
    if (opMatch) {
      tokens.push({ type: 'operator', value: opMatch[0] });
      i += opMatch[0].length;
      continue;
    }

    // Whitespace or any other character
    tokens.push({ type: 'plain', value: rest[0] });
    i += 1;
  }

  return tokens;
}

function tokenColor(type: TokenType, palette: ThemePalette): string {
  switch (type) {
    case 'comment': return palette.comment;
    case 'string': return palette.string;
    case 'keyword': return palette.keyword;
    case 'func': return palette.func;
    case 'number': return palette.number;
    case 'ticker': return palette.ticker;
    case 'operator': return palette.operator;
    case 'type': return palette.type;
    case 'tag': return palette.tag;
    case 'attr': return palette.attr;
    default: return palette.text;
  }
}

export const HighlightedCodeBlock: React.FC<{
  code: string;
  language?: SyntaxLanguage;
  themeId?: SyntaxThemeId;
  showLineNumbers?: boolean;
  className?: string;
}> = ({ code, language = 'js', themeId = 'tokyo_night', showLineNumbers = true, className = '' }) => {
  const palette = SYNTAX_THEMES[themeId];
  const lines = useMemo(() => code.split('\n'), [code]);

  return (
    <div
      className={`rounded-xl border border-slate-800 overflow-x-auto overflow-y-auto font-mono text-xs leading-6 ${className}`}
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      <div className="flex min-w-max">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className="select-none py-3.5 px-3 text-right border-r border-slate-800/80 tabular-nums shrink-0"
            style={{ backgroundColor: palette.gutterBg, color: palette.comment }}
          >
            {lines.map((_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
        )}
        <pre className="p-3.5 m-0 whitespace-pre flex-1">
          {lines.map((line, lineIdx) => (
            <div key={lineIdx} className="min-h-[1.5rem]">
              {tokenizeLine(line, language).map((tok, tokIdx) => (
                <span
                  key={tokIdx}
                  style={{
                    color: tokenColor(tok.type, palette),
                    fontStyle: tok.type === 'comment' ? 'italic' : undefined,
                    fontWeight: tok.type === 'keyword' || tok.type === 'ticker' ? 600 : undefined,
                  }}
                >
                  {tok.value}
                </span>
              ))}
              {line.length === 0 ? ' ' : null}
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
};

interface SyntaxHighlightedCodeEditorProps {
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  language?: SyntaxLanguage;
  themeId?: SyntaxThemeId;
}

export const SyntaxHighlightedCodeEditor: React.FC<SyntaxHighlightedCodeEditorProps> = ({
  editorRef: externalRef,
  value,
  onChange,
  onKeyDown,
  placeholder,
  language = 'indocode',
  themeId = 'tokyo_night',
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const textareaRef = externalRef || internalRef;
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [activeLine, setActiveLine] = useState<number>(1);

  const palette = SYNTAX_THEMES[themeId];
  const lines = useMemo(() => value.split('\n'), [value]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateCursorLine = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const lineNum = el.value.slice(0, pos).split('\n').length;
    setActiveLine(lineNum);
  };

  return (
    <div
      className="flex font-mono text-xs sm:text-[13px] leading-6 min-h-[290px] max-h-[380px] relative overflow-hidden"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      {/* Synchronized Line Gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="select-none py-3 px-2.5 text-right border-r border-slate-800/80 tabular-nums shrink-0 overflow-hidden"
        style={{ backgroundColor: palette.gutterBg, color: palette.comment }}
      >
        {lines.map((_, idx) => {
          const isAct = idx + 1 === activeLine;
          return (
            <div
              key={idx}
              style={{
                color: isAct ? palette.func : palette.comment,
                fontWeight: isAct ? 700 : 400,
              }}
            >
              {idx + 1}
            </div>
          );
        })}
      </div>

      {/* Synchronized Highlight Layer + Transparent Editable Textarea */}
      <div className="relative flex-1 min-w-0 overflow-hidden">
        <pre
          ref={highlightRef}
          aria-hidden="true"
          className="absolute inset-0 m-0 p-3 pointer-events-none overflow-hidden whitespace-pre-wrap break-words leading-6 font-mono text-xs sm:text-[13px]"
          style={{ tabSize: 2, wordBreak: 'break-word' }}
        >
          {lines.map((line, lineIdx) => {
            const isAct = lineIdx + 1 === activeLine;
            return (
              <div
                key={lineIdx}
                className="min-h-[1.5rem] rounded-[2px] -mx-1 px-1"
                style={{ backgroundColor: isAct ? palette.activeLine : undefined }}
              >
                {line.length === 0 ? (
                  <span>&nbsp;</span>
                ) : (
                  tokenizeLine(line, language).map((tok, tokIdx) => (
                    <span
                      key={tokIdx}
                      style={{
                        color: tokenColor(tok.type, palette),
                        fontStyle: tok.type === 'comment' ? 'italic' : undefined,
                        fontWeight: tok.type === 'keyword' || tok.type === 'ticker' ? 600 : undefined,
                      }}
                    >
                      {tok.value}
                    </span>
                  ))
                )}
              </div>
            );
          })}
          {'\n'}
        </pre>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            updateCursorLine(e.currentTarget);
          }}
          onClick={(e) => updateCursorLine(e.currentTarget)}
          onKeyUp={(e) => updateCursorLine(e.currentTarget)}
          onKeyDown={onKeyDown}
          onScroll={syncScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          placeholder={placeholder}
          style={{
            color: 'transparent',
            caretColor: palette.caret,
            tabSize: 2,
            WebkitTextFillColor: 'transparent',
            wordBreak: 'break-word',
          }}
          className="relative z-10 w-full h-full min-h-[290px] max-h-[380px] bg-transparent p-3 focus:outline-none resize-none overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words leading-6 font-mono text-xs sm:text-[13px] selection:bg-sky-500/35 placeholder:text-slate-500"
        />
      </div>
    </div>
  );
};
