export type NumberFormatType =
  | 'general'
  | 'number'
  | 'integer'
  | 'usd'
  | 'idr'
  | 'percent'
  | 'scientific'
  | 'date'
  | 'text';

export type BorderPreset =
  | 'none'
  | 'all'
  | 'outer'
  | 'bottom'
  | 'top'
  | 'left'
  | 'right'
  | 'top_bottom'
  | 'thick_bottom'
  | 'thick_outer'
  | 'double_bottom'
  | 'dashed_all'
  | 'dotted_all';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  wrap?: boolean;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bg?: string;
  border?: BorderPreset;
  borderColor?: string;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'double';
  borderWidth?: 1 | 2 | 3;
  format?: NumberFormatType;
  decimals?: number;
  note?: string;
  checkbox?: boolean;
  link?: string;
  dropdownOptions?: string[];
  locked?: boolean;
}

export interface ConditionalFormatRule {
  id: string;
  range: string;
  operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq' | 'contains' | 'positive' | 'negative';
  value: string;
  bg: string;
  color: string;
  bold?: boolean;
}

export interface CellData {
  raw: string;
  style?: CellStyle;
}

export interface SheetData {
  id: string;
  name: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<number, number>;
  rowHeights?: Record<number, number>;
  freezeHeader?: boolean;
  frozenRows?: number;
  frozenCols?: number;
  hiddenRows?: number[];
  hiddenCols?: number[];
  merges?: string[];
  tabColor?: string;
  showGridlines?: boolean;
  filterActive?: boolean;
  columnFilters?: Record<number, string[]>;
  conditionalRules?: ConditionalFormatRule[];
  cells: Record<string, CellData>;
}

export interface WorkbookData {
  id: string;
  title: string;
  updatedAt: string;
  activeSheetId: string;
  sheets: SheetData[];
}

export interface SpreadsheetTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  build: () => SheetData;
}

export type EvalScalar = string | number | boolean | null;

const STORAGE_KEY = 'bullscope_spreadsheet_workbook_v1';

export function colIndexToLetter(index: number): string {
  let n = index;
  let res = '';
  while (n >= 0) {
    res = String.fromCharCode((n % 26) + 65) + res;
    n = Math.floor(n / 26) - 1;
  }
  return res;
}

export function letterToColIndex(letters: string): number {
  const clean = letters.toUpperCase().replace(/\$/g, '');
  let result = 0;
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    result = result * 26 + (code - 64);
  }
  return result - 1;
}

export function cellKey(row: number, col: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const m = ref.trim().replace(/\$/g, '').match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return null;
  const col = letterToColIndex(m[1]);
  const row = parseInt(m[2], 10) - 1;
  if (col < 0 || row < 0 || !Number.isFinite(row)) return null;
  return { row, col };
}

export function expandRangeKeys(rangeStr: string): string[] {
  const parts = rangeStr.split(':');
  if (parts.length !== 2) {
    const single = parseCellRef(rangeStr);
    return single ? [cellKey(single.row, single.col)] : [];
  }
  const a = parseCellRef(parts[0]);
  const b = parseCellRef(parts[1]);
  if (!a || !b) return [];
  const r1 = Math.min(a.row, b.row);
  const r2 = Math.max(a.row, b.row);
  const c1 = Math.min(a.col, b.col);
  const c2 = Math.max(a.col, b.col);
  const keys: string[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      keys.push(cellKey(r, c));
    }
  }
  return keys;
}

export interface MergeBounds {
  ref: string;
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export function parseMergeBounds(ref: string): MergeBounds | null {
  const parts = ref.split(':');
  if (parts.length !== 2) return null;
  const a = parseCellRef(parts[0]);
  const b = parseCellRef(parts[1]);
  if (!a || !b) return null;
  const r1 = Math.min(a.row, b.row);
  const r2 = Math.max(a.row, b.row);
  const c1 = Math.min(a.col, b.col);
  const c2 = Math.max(a.col, b.col);
  return { ref: `${cellKey(r1, c1)}:${cellKey(r2, c2)}`, r1, c1, r2, c2 };
}

export function shiftFormulaRefs(raw: string, dRow: number, dCol: number): string {
  if (!raw.startsWith('=')) return raw;
  return raw.replace(
    /("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)([1-9][0-9]*)/g,
    (match, quotedStr: string | undefined, absCol: string, colLetters: string, absRow: string, rowDigits: string) => {
      if (quotedStr) return quotedStr;
      const cIdx = letterToColIndex(colLetters);
      const rIdx = parseInt(rowDigits, 10) - 1;
      if (cIdx < 0 || rIdx < 0) return match;
      const newCol = absCol ? cIdx : Math.max(0, cIdx + dCol);
      const newRow = absRow ? rIdx : Math.max(0, rIdx + dRow);
      return `${absCol}${colIndexToLetter(newCol)}${absRow}${newRow + 1}`;
    },
  );
}

export function shiftFormulaOnInsertDelete(
  raw: string,
  kind: 'row' | 'col',
  index: number,
  delta: 1 | -1,
): string {
  if (!raw.startsWith('=')) return raw;
  return raw.replace(
    /("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)([1-9][0-9]*)/g,
    (match, quotedStr: string | undefined, absCol: string, colLetters: string, absRow: string, rowDigits: string) => {
      if (quotedStr) return quotedStr;
      let cIdx = letterToColIndex(colLetters);
      let rIdx = parseInt(rowDigits, 10) - 1;
      if (cIdx < 0 || rIdx < 0) return match;
      if (kind === 'row') {
        if (delta > 0 && rIdx >= index) rIdx += 1;
        else if (delta < 0 && rIdx > index) rIdx -= 1;
      } else {
        if (delta > 0 && cIdx >= index) cIdx += 1;
        else if (delta < 0 && cIdx > index) cIdx -= 1;
      }
      return `${absCol}${colIndexToLetter(cIdx)}${absRow}${rIdx + 1}`;
    },
  );
}

export function remapRangeRefOnInsertDelete(
  rangeRef: string,
  kind: 'row' | 'col',
  index: number,
  delta: 1 | -1,
): string | null {
  const parts = rangeRef.split(':');
  const remapOne = (refStr: string): string | null => {
    const p = parseCellRef(refStr);
    if (!p) return null;
    let r = p.row;
    let c = p.col;
    if (kind === 'row') {
      if (delta > 0 && r >= index) r += 1;
      else if (delta < 0) {
        if (r === index && parts.length === 1) return null;
        if (r > index) r -= 1;
      }
    } else {
      if (delta > 0 && c >= index) c += 1;
      else if (delta < 0) {
        if (c === index && parts.length === 1) return null;
        if (c > index) c -= 1;
      }
    }
    return cellKey(Math.max(0, r), Math.max(0, c));
  };
  if (parts.length === 1) return remapOne(parts[0]);
  if (parts.length === 2) {
    const a = remapOne(parts[0]);
    const b = remapOne(parts[1]);
    if (!a || !b) return null;
    return `${a}:${b}`;
  }
  return rangeRef;
}

export function getConditionalStyleForCell(
  rules: ConditionalFormatRule[] | undefined,
  row: number,
  col: number,
  value: EvalScalar,
): Partial<CellStyle> | null {
  if (!rules || rules.length === 0) return null;
  for (const rule of rules) {
    const b = parseMergeBounds(rule.range);
    if (b) {
      if (row < b.r1 || row > b.r2 || col < b.c1 || col > b.c2) continue;
    } else {
      const single = parseCellRef(rule.range);
      if (!single || single.row !== row || single.col !== col) continue;
    }
    const numVal = isNumericValue(value) ? toNum(value) : NaN;
    const ruleNum = isNumericValue(rule.value) ? toNum(rule.value) : NaN;
    const strVal = String(value ?? '').toLowerCase();
    const ruleStr = String(rule.value ?? '').toLowerCase();
    let matched = false;
    switch (rule.operator) {
      case 'positive':
        matched = Number.isFinite(numVal) && numVal > 0;
        break;
      case 'negative':
        matched = Number.isFinite(numVal) && numVal < 0;
        break;
      case 'gt':
        matched = Number.isFinite(numVal) && Number.isFinite(ruleNum) && numVal > ruleNum;
        break;
      case 'gte':
        matched = Number.isFinite(numVal) && Number.isFinite(ruleNum) && numVal >= ruleNum;
        break;
      case 'lt':
        matched = Number.isFinite(numVal) && Number.isFinite(ruleNum) && numVal < ruleNum;
        break;
      case 'lte':
        matched = Number.isFinite(numVal) && Number.isFinite(ruleNum) && numVal <= ruleNum;
        break;
      case 'eq':
        matched =
          Number.isFinite(numVal) && Number.isFinite(ruleNum)
            ? numVal === ruleNum
            : strVal === ruleStr;
        break;
      case 'neq':
        matched =
          Number.isFinite(numVal) && Number.isFinite(ruleNum)
            ? numVal !== ruleNum
            : strVal !== ruleStr;
        break;
      case 'contains':
        matched = ruleStr !== '' && strVal.includes(ruleStr);
        break;
    }
    if (matched) {
      return { bg: rule.bg, color: rule.color, bold: rule.bold };
    }
  }
  return null;
}

function toNum(v: EvalScalar): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return 0;
    if (trimmed.endsWith('%')) {
      const n = Number(trimmed.slice(0, -1).replace(/,/g, ''));
      return Number.isFinite(n) ? n / 100 : 0;
    }
    const cleaned = trimmed.replace(/[$,Rp\s]/gi, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function isNumericValue(v: EvalScalar): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string' && v.trim() !== '') {
    if (v.trim().startsWith('#')) return false;
    const cleaned = v.trim().replace(/[$,Rp%\s]/gi, '');
    return cleaned !== '' && Number.isFinite(Number(cleaned));
  }
  return false;
}

// ============================================================================
// Safe Recursive-Descent Formula Parser & Evaluator (NO eval / NO Function)
// ============================================================================

type TokenType =
  | 'num'
  | 'str'
  | 'ident'
  | 'ref'
  | 'sheetref'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'colon'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
}

function tokenizeFormula(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = expr.length;

  while (i < len) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let str = '';
      i++;
      while (i < len && expr[i] !== '"') {
        if (expr[i] === '"' && expr[i + 1] === '"') {
          str += '"';
          i += 2;
        } else {
          str += expr[i++];
        }
      }
      i++; // closing quote
      tokens.push({ type: 'str', value: str });
      continue;
    }
    if (ch === "'") {
      // Quoted sheet reference: 'My Sheet'!A1
      let name = '';
      i++;
      while (i < len && expr[i] !== "'") {
        name += expr[i++];
      }
      i++; // closing '
      if (expr[i] === '!') {
        i++;
        let ref = '';
        while (i < len && /[A-Za-z0-9$:]/.test(expr[i])) {
          ref += expr[i++];
        }
        tokens.push({ type: 'sheetref', value: `${name}!${ref}` });
        continue;
      }
      tokens.push({ type: 'str', value: name });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
      let num = '';
      while (i < len && /[0-9.]/.test(expr[i])) num += expr[i++];
      if (expr[i] === '%') {
        num += '%';
        i++;
      }
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let ident = '';
      while (i < len && /[A-Za-z0-9_$]/.test(expr[i])) ident += expr[i++];
      if (expr[i] === '!') {
        i++;
        let ref = '';
        while (i < len && /[A-Za-z0-9$:]/.test(expr[i])) {
          ref += expr[i++];
        }
        tokens.push({ type: 'sheetref', value: `${ident}!${ref}` });
        continue;
      }
      if (/^\$?[A-Za-z]{1,3}\$?[1-9][0-9]*$/.test(ident)) {
        tokens.push({ type: 'ref', value: ident.toUpperCase() });
      } else {
        tokens.push({ type: 'ident', value: ident.toUpperCase() });
      }
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon', value: ':' });
      i++;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/^=<>%&'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error('#ERROR!');
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

type EvalArg =
  | { kind: 'scalar'; value: EvalScalar }
  | { kind: 'range'; values: EvalScalar[]; rows?: number; cols?: number };

function flattenArgs(args: EvalArg[]): EvalScalar[] {
  const out: EvalScalar[] = [];
  for (const a of args) {
    if (a.kind === 'scalar') out.push(a.value);
    else out.push(...a.values);
  }
  return out;
}

function numericList(args: EvalArg[]): number[] {
  const flat = flattenArgs(args);
  const nums: number[] = [];
  for (const v of flat) {
    if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
    else if (typeof v === 'string' && v.trim() !== '' && isNumericValue(v)) nums.push(toNum(v));
  }
  return nums;
}

function matchCriteria(val: EvalScalar, criteria: EvalScalar): boolean {
  if (criteria === null) return val === null || val === '';
  const cStr = String(criteria).trim();
  const opMatch = cStr.match(/^(>=|<=|<>|>|<|=)(.*)$/);
  if (opMatch) {
    const op = opMatch[1];
    const rhsRaw = opMatch[2].trim();
    const bothNum = isNumericValue(val) && isNumericValue(rhsRaw);
    const a = bothNum ? toNum(val) : String(val ?? '').toLowerCase();
    const b = bothNum ? toNum(rhsRaw) : rhsRaw.toLowerCase();
    if (op === '>=') return a >= b;
    if (op === '<=') return a <= b;
    if (op === '>') return a > b;
    if (op === '<') return a < b;
    if (op === '<>') return a !== b;
    return a === b;
  }
  if (isNumericValue(val) && isNumericValue(cStr)) {
    return toNum(val) === toNum(cStr);
  }
  return String(val ?? '').trim().toLowerCase() === cStr.toLowerCase();
}

function runSheetFunction(name: string, args: EvalArg[]): EvalScalar {
  const fn = name.toUpperCase();
  const s = (idx: number): EvalScalar => {
    const a = args[idx];
    if (!a) return null;
    return a.kind === 'scalar' ? a.value : a.values[0] ?? null;
  };
  const n = (idx: number): number => toNum(s(idx));

  switch (fn) {
    case 'SUM':
      return numericList(args).reduce((acc, x) => acc + x, 0);
    case 'AVERAGE':
    case 'AVG': {
      const nums = numericList(args);
      return nums.length ? nums.reduce((acc, x) => acc + x, 0) / nums.length : 0;
    }
    case 'MIN': {
      const nums = numericList(args);
      return nums.length ? Math.min(...nums) : 0;
    }
    case 'MAX': {
      const nums = numericList(args);
      return nums.length ? Math.max(...nums) : 0;
    }
    case 'COUNT':
      return numericList(args).length;
    case 'COUNTA':
      return flattenArgs(args).filter((v) => v !== null && String(v).trim() !== '').length;
    case 'COUNTIF': {
      const range = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const crit = s(1);
      return range.filter((v) => matchCriteria(v, crit)).length;
    }
    case 'SUMIF': {
      const range = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const crit = s(1);
      const sumRange = args[2]
        ? args[2].kind === 'range'
          ? args[2].values
          : [args[2].value]
        : range;
      let total = 0;
      for (let i = 0; i < range.length; i++) {
        if (matchCriteria(range[i], crit)) {
          total += toNum(sumRange[i] ?? 0);
        }
      }
      return total;
    }
    case 'MEDIAN': {
      const nums = numericList(args).sort((a, b) => a - b);
      if (!nums.length) return 0;
      const mid = Math.floor(nums.length / 2);
      return nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid];
    }
    case 'STDEV': {
      const nums = numericList(args);
      if (nums.length < 2) return 0;
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      const variance = nums.reduce((a, b) => a + (b - avg) ** 2, 0) / (nums.length - 1);
      return Math.sqrt(variance);
    }
    case 'PRODUCT': {
      const nums = numericList(args);
      return nums.length ? nums.reduce((a, b) => a * b, 1) : 0;
    }
    case 'SUMPRODUCT': {
      const a0 = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const a1 = args[1] ? (args[1].kind === 'range' ? args[1].values : [args[1].value]) : [];
      const len = Math.min(a0.length, a1.length);
      let total = 0;
      for (let i = 0; i < len; i++) total += toNum(a0[i]) * toNum(a1[i]);
      return total;
    }
    case 'IF': {
      const cond = s(0);
      const isTrue = typeof cond === 'boolean' ? cond : typeof cond === 'number' ? cond !== 0 : String(cond ?? '').trim() !== '' && String(cond).toUpperCase() !== 'FALSE';
      return isTrue ? s(1) : args.length >= 3 ? s(2) : false;
    }
    case 'IFERROR': {
      const v = s(0);
      if (typeof v === 'string' && v.startsWith('#')) return s(1);
      return v;
    }
    case 'ISBLANK': {
      const v = s(0);
      return v === null || String(v).trim() === '';
    }
    case 'AND':
      return flattenArgs(args).every((v) => Boolean(typeof v === 'string' ? v.trim() !== '' && v.toUpperCase() !== 'FALSE' : v));
    case 'OR':
      return flattenArgs(args).some((v) => Boolean(typeof v === 'string' ? v.trim() !== '' && v.toUpperCase() !== 'FALSE' : v));
    case 'NOT':
      return !Boolean(s(0));
    case 'ROUND': {
      const d = args.length >= 2 ? Math.round(n(1)) : 0;
      const factor = 10 ** d;
      return Math.round(n(0) * factor) / factor;
    }
    case 'ROUNDUP': {
      const d = args.length >= 2 ? Math.round(n(1)) : 0;
      const factor = 10 ** d;
      return Math.ceil(n(0) * factor) / factor;
    }
    case 'ROUNDDOWN': {
      const d = args.length >= 2 ? Math.round(n(1)) : 0;
      const factor = 10 ** d;
      return Math.floor(n(0) * factor) / factor;
    }
    case 'ABS':
      return Math.abs(n(0));
    case 'SQRT':
      return n(0) < 0 ? '#NUM!' : Math.sqrt(n(0));
    case 'POWER':
      return Math.pow(n(0), n(1));
    case 'MOD':
      return n(1) === 0 ? '#DIV/0!' : n(0) % n(1);
    case 'INT':
      return Math.floor(n(0));
    case 'CONCAT':
    case 'CONCATENATE':
      return flattenArgs(args).map((v) => (v === null ? '' : String(v))).join('');
    case 'UPPER':
      return String(s(0) ?? '').toUpperCase();
    case 'LOWER':
      return String(s(0) ?? '').toLowerCase();
    case 'LEN':
      return String(s(0) ?? '').length;
    case 'TRIM':
      return String(s(0) ?? '').trim();
    case 'LEFT':
      return String(s(0) ?? '').slice(0, Math.max(0, Math.round(n(1) || 1)));
    case 'RIGHT': {
      const str = String(s(0) ?? '');
      const count = Math.max(0, Math.round(n(1) || 1));
      return str.slice(Math.max(0, str.length - count));
    }
    case 'TODAY':
      return new Date().toISOString().slice(0, 10);
    case 'NOW':
      return new Date().toLocaleString('id-ID');
    // Solvee Financial / Trading Formulas
    case 'RISK': {
      // RISK(modal, riskPct) -> nominal risk
      const modal = n(0);
      const riskPct = n(1);
      return modal * (riskPct > 1 ? riskPct / 100 : riskPct);
    }
    case 'POSIZE': {
      // POSIZE(modal, riskPct, entry, stopLoss) -> position units
      const modal = n(0);
      const riskPct = n(1);
      const entry = n(2);
      const sl = n(3);
      const dist = Math.abs(entry - sl);
      if (dist <= 0) return '#DIV/0!';
      const riskUsd = modal * (riskPct > 1 ? riskPct / 100 : riskPct);
      return riskUsd / dist;
    }
    case 'RR': {
      // RR(entry, stopLoss, takeProfit) -> Risk/Reward multiple
      const entry = n(0);
      const sl = n(1);
      const tp = n(2);
      const risk = Math.abs(entry - sl);
      if (risk <= 0) return '#DIV/0!';
      return Math.abs(tp - entry) / risk;
    }
    case 'PNL': {
      // PNL(entry, exit, qty) -> profit/loss
      return (n(1) - n(0)) * n(2);
    }
    case 'CAGR': {
      // CAGR(startVal, endVal, years) -> decimal growth rate
      const start = n(0);
      const end = n(1);
      const years = n(2);
      if (start <= 0 || years <= 0) return '#DIV/0!';
      return Math.pow(end / start, 1 / years) - 1;
    }
    case 'COMPOUND': {
      // COMPOUND(principal, ratePct, periods)
      const p = n(0);
      const r = n(1);
      const t = n(2);
      const rate = r > 1 ? r / 100 : r;
      return p * Math.pow(1 + rate, t);
    }
    // Extended Google Sheets Functions
    case 'PROPER':
      return String(s(0) ?? '').replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'MID': {
      const str = String(s(0) ?? '');
      const start = Math.max(0, Math.round(n(1)) - 1);
      const len = Math.max(0, Math.round(n(2)));
      return str.slice(start, start + len);
    }
    case 'SUBSTITUTE': {
      const str = String(s(0) ?? '');
      const find = String(s(1) ?? '');
      const rep = String(s(2) ?? '');
      if (!find) return str;
      return str.split(find).join(rep);
    }
    case 'FIND':
    case 'SEARCH': {
      const needle = String(s(0) ?? '');
      const hay = String(s(1) ?? '');
      const posIdx = fn === 'SEARCH' ? hay.toLowerCase().indexOf(needle.toLowerCase()) : hay.indexOf(needle);
      return posIdx === -1 ? '#VALUE!' : posIdx + 1;
    }
    case 'TEXT': {
      const val = n(0);
      const fmt = String(s(1) ?? '').toLowerCase();
      if (fmt.includes('%')) return `${(val * 100).toFixed(2)}%`;
      if (fmt.includes('$')) return formatCellValue(val, 'usd');
      if (fmt.includes('rp')) return formatCellValue(val, 'idr');
      return val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
    }
    case 'SIGN': {
      const v = n(0);
      return v > 0 ? 1 : v < 0 ? -1 : 0;
    }
    case 'LN':
      return n(0) <= 0 ? '#NUM!' : Math.log(n(0));
    case 'LOG': {
      const v = n(0);
      const base = args.length >= 2 ? n(1) : 10;
      return v <= 0 || base <= 0 || base === 1 ? '#NUM!' : Math.log(v) / Math.log(base);
    }
    case 'EXP':
      return Math.exp(n(0));
    case 'PI':
      return Math.PI;
    case 'RAND':
      return Math.random();
    case 'IFNA': {
      const v = s(0);
      return v === '#N/A' ? s(1) : v;
    }
    case 'CHOOSE': {
      const idx = Math.round(n(0));
      if (idx < 1 || idx >= args.length) return '#VALUE!';
      return s(idx);
    }
    case 'AVERAGEIF': {
      const range = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const crit = s(1);
      const avgRange = args[2]
        ? args[2].kind === 'range'
          ? args[2].values
          : [args[2].value]
        : range;
      let total = 0;
      let count = 0;
      for (let i = 0; i < range.length; i++) {
        if (matchCriteria(range[i], crit) && isNumericValue(avgRange[i])) {
          total += toNum(avgRange[i]);
          count++;
        }
      }
      return count === 0 ? '#DIV/0!' : total / count;
    }
    case 'COUNTIFS': {
      if (args.length < 2) return 0;
      const baseArg = args[0];
      const base = baseArg.kind === 'range' ? baseArg.values : [baseArg.value];
      let count = 0;
      for (let i = 0; i < base.length; i++) {
        let ok = true;
        for (let p = 0; p + 1 < args.length; p += 2) {
          const rArg = args[p];
          const cArg = args[p + 1];
          const r = rArg.kind === 'range' ? rArg.values : [rArg.value];
          const c = cArg.kind === 'scalar' ? cArg.value : cArg.values[0] ?? null;
          if (!matchCriteria(r[i] ?? null, c)) {
            ok = false;
            break;
          }
        }
        if (ok) count++;
      }
      return count;
    }
    case 'SUMIFS': {
      if (args.length < 3) return 0;
      const sumArg = args[0];
      const sumRange = sumArg.kind === 'range' ? sumArg.values : [sumArg.value];
      let total = 0;
      for (let i = 0; i < sumRange.length; i++) {
        let ok = true;
        for (let p = 1; p + 1 < args.length; p += 2) {
          const rArg = args[p];
          const cArg = args[p + 1];
          const r = rArg.kind === 'range' ? rArg.values : [rArg.value];
          const c = cArg.kind === 'scalar' ? cArg.value : cArg.values[0] ?? null;
          if (!matchCriteria(r[i] ?? null, c)) {
            ok = false;
            break;
          }
        }
        if (ok) total += toNum(sumRange[i] ?? 0);
      }
      return total;
    }
    case 'LARGE': {
      const nums = numericList([args[0]]).sort((a, b) => b - a);
      const k = Math.round(n(1));
      return k >= 1 && k <= nums.length ? nums[k - 1] : '#NUM!';
    }
    case 'SMALL': {
      const nums = numericList([args[0]]).sort((a, b) => a - b);
      const k = Math.round(n(1));
      return k >= 1 && k <= nums.length ? nums[k - 1] : '#NUM!';
    }
    case 'RANK': {
      const target = n(0);
      const nums = numericList([args[1]]);
      const ascending = Boolean(n(2));
      const sorted = [...nums].sort((a, b) => (ascending ? a - b : b - a));
      const idx = sorted.indexOf(target);
      return idx === -1 ? '#N/A' : idx + 1;
    }
    case 'PERCENTILE': {
      const nums = numericList([args[0]]).sort((a, b) => a - b);
      const k = n(1);
      if (!nums.length || k < 0 || k > 1) return '#NUM!';
      const pos = (nums.length - 1) * k;
      const base = Math.floor(pos);
      const rest = pos - base;
      return nums[base + 1] !== undefined ? nums[base] + rest * (nums[base + 1] - nums[base]) : nums[base];
    }
    case 'CORREL': {
      const a0 = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]).map(toNum) : [];
      const a1 = args[1] ? (args[1].kind === 'range' ? args[1].values : [args[1].value]).map(toNum) : [];
      const len = Math.min(a0.length, a1.length);
      if (len < 2) return '#DIV/0!';
      const avg0 = a0.slice(0, len).reduce((a, b) => a + b, 0) / len;
      const avg1 = a1.slice(0, len).reduce((a, b) => a + b, 0) / len;
      let num = 0;
      let d0 = 0;
      let d1 = 0;
      for (let i = 0; i < len; i++) {
        const dx = a0[i] - avg0;
        const dy = a1[i] - avg1;
        num += dx * dy;
        d0 += dx * dx;
        d1 += dy * dy;
      }
      const denom = Math.sqrt(d0 * d1);
      return denom === 0 ? '#DIV/0!' : num / denom;
    }
    case 'PMT': {
      const rate = n(0);
      const nper = n(1);
      const pv = n(2);
      if (nper === 0) return '#DIV/0!';
      if (rate === 0) return -pv / nper;
      return (-rate * pv * Math.pow(1 + rate, nper)) / (Math.pow(1 + rate, nper) - 1);
    }
    case 'FV': {
      const rate = n(0);
      const nper = n(1);
      const pmt = n(2);
      const pv = args.length >= 4 ? n(3) : 0;
      if (rate === 0) return -(pv + pmt * nper);
      return -(pv * Math.pow(1 + rate, nper) + (pmt * (Math.pow(1 + rate, nper) - 1)) / rate);
    }
    case 'PV': {
      const rate = n(0);
      const nper = n(1);
      const pmt = n(2);
      if (rate === 0) return -pmt * nper;
      return -pmt * ((1 - Math.pow(1 + rate, -nper)) / rate);
    }
    case 'MATCH': {
      const lookup = s(0);
      const range = args[1] ? (args[1].kind === 'range' ? args[1].values : [args[1].value]) : [];
      const needle = String(lookup ?? '').toLowerCase();
      const idx = range.findIndex((v) => String(v ?? '').toLowerCase() === needle || (isNumericValue(v) && isNumericValue(lookup) && toNum(v) === toNum(lookup)));
      return idx === -1 ? '#N/A' : idx + 1;
    }
    case 'INDEX': {
      const arg0 = args[0];
      if (!arg0 || arg0.kind !== 'range') return s(0);
      const rowNum = Math.round(n(1));
      const colNum = args.length >= 3 ? Math.round(n(2)) : 1;
      const cols = arg0.cols || 1;
      const rows = arg0.rows || arg0.values.length;
      if (rowNum < 1 || rowNum > rows || colNum < 1 || colNum > cols) return '#REF!';
      return arg0.values[(rowNum - 1) * cols + (colNum - 1)] ?? null;
    }
    case 'VLOOKUP': {
      const lookup = s(0);
      const table = args[1];
      const colIndex = Math.round(n(2));
      if (!table || table.kind !== 'range') return '#N/A';
      const cols = table.cols || 1;
      const rows = table.rows || Math.ceil(table.values.length / cols);
      if (colIndex < 1 || colIndex > cols) return '#REF!';
      const needle = String(lookup ?? '').toLowerCase();
      for (let r = 0; r < rows; r++) {
        const keyVal = table.values[r * cols];
        if (
          String(keyVal ?? '').toLowerCase() === needle ||
          (isNumericValue(keyVal) && isNumericValue(lookup) && toNum(keyVal) === toNum(lookup))
        ) {
          return table.values[r * cols + (colIndex - 1)] ?? null;
        }
      }
      return '#N/A';
    }
    case 'XLOOKUP': {
      const lookup = s(0);
      const lookupArr = args[1] ? (args[1].kind === 'range' ? args[1].values : [args[1].value]) : [];
      const returnArr = args[2] ? (args[2].kind === 'range' ? args[2].values : [args[2].value]) : [];
      const notFound = args.length >= 4 ? s(3) : '#N/A';
      const matchMode = args.length >= 5 ? Math.round(n(4)) : 0; // 0 = exact
      const needle = String(lookup ?? '').toLowerCase();
      for (let i = 0; i < lookupArr.length; i++) {
        const val = lookupArr[i];
        const exactMatch =
          String(val ?? '').toLowerCase() === needle ||
          (isNumericValue(val) && isNumericValue(lookup) && toNum(val) === toNum(lookup));
        if (exactMatch) {
          return returnArr[i] ?? null;
        }
        if (matchMode === 2 && String(val ?? '').toLowerCase().includes(needle)) {
          return returnArr[i] ?? null;
        }
      }
      return notFound;
    }
    case 'DATEDIF': {
      const parseD = (v: EvalScalar): Date | null => {
        if (v === null || v === undefined) return null;
        const d = new Date(String(v).trim());
        return Number.isNaN(d.getTime()) ? null : d;
      };
      const startD = parseD(s(0));
      const endD = parseD(s(1));
      const unit = String(s(2) ?? 'D').trim().toUpperCase();
      if (!startD || !endD) return '#VALUE!';
      if (startD.getTime() > endD.getTime()) return '#NUM!';

      const sy = startD.getFullYear();
      const sm = startD.getMonth();
      const sd = startD.getDate();
      const ey = endD.getFullYear();
      const em = endD.getMonth();
      const ed = endD.getDate();

      if (unit === 'D') {
        const utcStart = Date.UTC(sy, sm, sd);
        const utcEnd = Date.UTC(ey, em, ed);
        return Math.floor((utcEnd - utcStart) / 86400000);
      }
      if (unit === 'Y') {
        let years = ey - sy;
        if (em < sm || (em === sm && ed < sd)) years--;
        return Math.max(0, years);
      }
      if (unit === 'M') {
        let months = (ey - sy) * 12 + (em - sm);
        if (ed < sd) months--;
        return Math.max(0, months);
      }
      if (unit === 'YM') {
        let months = em - sm;
        if (ed < sd) months--;
        if (months < 0) months += 12;
        return months;
      }
      if (unit === 'MD') {
        if (ed >= sd) return ed - sd;
        const prevMonthLastDay = new Date(ey, em, 0).getDate();
        return Math.max(0, prevMonthLastDay - sd + ed);
      }
      if (unit === 'YD') {
        const annivThisYear = new Date(ey, sm, sd);
        let refStart = Date.UTC(ey, sm, sd);
        if (annivThisYear.getTime() > Date.UTC(ey, em, ed)) {
          refStart = Date.UTC(ey - 1, sm, sd);
        }
        return Math.floor((Date.UTC(ey, em, ed) - refStart) / 86400000);
      }
      return '#NUM!';
    }
    case 'NPV': {
      const rate = n(0);
      const flows = numericList(args.slice(1));
      if (!flows.length || rate <= -1) return '#NUM!';
      let total = 0;
      for (let t = 0; t < flows.length; t++) {
        total += flows[t] / Math.pow(1 + rate, t + 1);
      }
      return total;
    }
    case 'IRR': {
      const flows = numericList(args);
      if (flows.length < 2) return '#NUM!';
      let guess = args.length >= 2 && args[1]?.kind === 'scalar' ? n(1) : 0.1;
      for (let iter = 0; iter < 60; iter++) {
        let npvVal = 0;
        let dNpv = 0;
        for (let t = 0; t < flows.length; t++) {
          const factor = Math.pow(1 + guess, t);
          if (!Number.isFinite(factor) || factor === 0) break;
          npvVal += flows[t] / factor;
          dNpv -= (t * flows[t]) / Math.pow(1 + guess, t + 1);
        }
        if (Math.abs(npvVal) < 1e-7) return guess;
        if (Math.abs(dNpv) < 1e-12) break;
        const nextGuess = guess - npvVal / dNpv;
        if (!Number.isFinite(nextGuess) || nextGuess <= -0.999) break;
        guess = nextGuess;
      }
      return Number.isFinite(guess) ? guess : '#NUM!';
    }
    case 'UNIQUE': {
      const vals = flattenArgs(args).filter((v) => v !== null && String(v).trim() !== '');
      const seen = new Set<string>();
      const uniq: string[] = [];
      for (const v of vals) {
        const str = String(v);
        if (!seen.has(str)) {
          seen.add(str);
          uniq.push(str);
        }
      }
      return uniq.join(', ');
    }
    case 'SORT': {
      const range = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const asc = args.length >= 2 ? Boolean(n(1)) : true;
      const cleaned = range.filter((v) => v !== null && String(v).trim() !== '');
      const sorted = [...cleaned].sort((a, b) => {
        if (isNumericValue(a) && isNumericValue(b)) {
          return asc ? toNum(a) - toNum(b) : toNum(b) - toNum(a);
        }
        return asc ? String(a).localeCompare(String(b)) : String(b).localeCompare(String(a));
      });
      return sorted.join(', ');
    }
    case 'FILTER': {
      const range = args[0] ? (args[0].kind === 'range' ? args[0].values : [args[0].value]) : [];
      const condRange = args[1] ? (args[1].kind === 'range' ? args[1].values : [args[1].value]) : [];
      const out: EvalScalar[] = [];
      for (let i = 0; i < range.length; i++) {
        const c = condRange[i];
        const pass = typeof c === 'boolean' ? c : typeof c === 'number' ? c !== 0 : String(c ?? '').trim() !== '' && String(c).toUpperCase() !== 'FALSE';
        if (pass && range[i] !== null) out.push(range[i]);
      }
      return out.length ? out.map((x) => String(x)).join(', ') : args.length >= 3 ? s(2) : '#N/A';
    }
    // --- Trading & Quant Formulas ---
    case 'SHARPE': {
      const nums = numericList(args[0] ? [args[0]] : []);
      if (nums.length < 2) return 0;
      const rf = args.length >= 2 ? n(1) : 0;
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      const variance = nums.reduce((a, b) => a + (b - avg) ** 2, 0) / (nums.length - 1);
      const sd = Math.sqrt(variance);
      return sd === 0 ? 0 : (avg - rf) / sd;
    }
    case 'WINRATE': {
      const nums = numericList(args);
      if (!nums.length) return 0;
      const wins = nums.filter((x) => x > 0).length;
      return wins / nums.length;
    }
    case 'PROFITFACTOR': {
      const nums = numericList(args);
      const grossWin = nums.filter((x) => x > 0).reduce((a, b) => a + b, 0);
      const grossLoss = Math.abs(nums.filter((x) => x < 0).reduce((a, b) => a + b, 0));
      if (grossLoss === 0) return grossWin > 0 ? grossWin : 0;
      return grossWin / grossLoss;
    }
    case 'EXPECTANCY': {
      // EXPECTANCY(winRateDecimal, avgWin, avgLoss) OR EXPECTANCY(pnlRange)
      if (args.length === 1 && args[0]?.kind === 'range') {
        const nums = numericList([args[0]]);
        if (!nums.length) return 0;
        const wins = nums.filter((x) => x > 0);
        const losses = nums.filter((x) => x < 0);
        const wr = wins.length / nums.length;
        const avgW = wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
        const avgL = losses.length ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length) : 0;
        return wr * avgW - (1 - wr) * avgL;
      }
      const wr = n(0);
      const avgW = n(1);
      const avgL = Math.abs(n(2));
      return wr * avgW - (1 - wr) * avgL;
    }
    case 'DRAWDOWN': {
      const curve = numericList(args);
      if (curve.length < 2) return 0;
      let peak = curve[0];
      let maxDd = 0;
      for (const v of curve) {
        if (v > peak) peak = v;
        if (peak > 0) {
          const dd = (v - peak) / peak;
          if (dd < maxDd) maxDd = dd;
        }
      }
      return maxDd;
    }
    case 'KELLY': {
      // KELLY(winRateDecimal, rewardToRiskRatio)
      const wr = n(0);
      const rr = n(1);
      if (rr <= 0) return 0;
      return wr - (1 - wr) / rr;
    }
    case 'BREAKEVEN': {
      // BREAKEVEN(rewardToRiskRatio) -> min win rate needed to break even
      const rr = n(0);
      if (rr <= -1) return '#DIV/0!';
      return 1 / (1 + rr);
    }
    case 'RSI_SIGNAL': {
      const rsi = n(0);
      const overbought = args.length >= 2 ? n(1) : 70;
      const oversold = args.length >= 3 ? n(2) : 30;
      if (rsi >= overbought) return 'OVERBOUGHT';
      if (rsi <= oversold) return 'OVERSOLD';
      if (rsi >= 55) return 'BULLISH';
      if (rsi <= 45) return 'BEARISH';
      return 'NETRAL';
    }
    // --- Statistics & Math Formulas ---
    case 'VAR':
    case 'VAR.S': {
      const nums = numericList(args);
      if (nums.length < 2) return 0;
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return nums.reduce((a, b) => a + (b - avg) ** 2, 0) / (nums.length - 1);
    }
    case 'GEOMEAN': {
      const nums = numericList(args).filter((x) => x > 0);
      if (!nums.length) return '#NUM!';
      const logSum = nums.reduce((a, b) => a + Math.log(b), 0);
      return Math.exp(logSum / nums.length);
    }
    case 'SLOPE': {
      const ys = args[0] ? (args[0].kind === 'range' ? args[0].values.map(toNum) : [toNum(args[0].value)]) : [];
      const xs = args[1] ? (args[1].kind === 'range' ? args[1].values.map(toNum) : [toNum(args[1].value)]) : [];
      const len = Math.min(xs.length, ys.length);
      if (len < 2) return 0;
      const mx = xs.slice(0, len).reduce((a, b) => a + b, 0) / len;
      const my = ys.slice(0, len).reduce((a, b) => a + b, 0) / len;
      let num = 0;
      let den = 0;
      for (let i = 0; i < len; i++) {
        num += (xs[i] - mx) * (ys[i] - my);
        den += (xs[i] - mx) ** 2;
      }
      return den === 0 ? 0 : num / den;
    }
    case 'BETA': {
      // BETA(assetReturns, benchmarkReturns)
      const asset = args[0] ? (args[0].kind === 'range' ? args[0].values.map(toNum) : [toNum(args[0].value)]) : [];
      const bench = args[1] ? (args[1].kind === 'range' ? args[1].values.map(toNum) : [toNum(args[1].value)]) : [];
      const len = Math.min(asset.length, bench.length);
      if (len < 2) return 1;
      const ma = asset.slice(0, len).reduce((a, b) => a + b, 0) / len;
      const mb = bench.slice(0, len).reduce((a, b) => a + b, 0) / len;
      let cov = 0;
      let varB = 0;
      for (let i = 0; i < len; i++) {
        cov += (asset[i] - ma) * (bench[i] - mb);
        varB += (bench[i] - mb) ** 2;
      }
      return varB === 0 ? 0 : cov / varB;
    }
    case 'RANDBETWEEN': {
      const lo = Math.ceil(n(0));
      const hi = Math.floor(n(1));
      if (hi < lo) return '#NUM!';
      return Math.floor(Math.random() * (hi - lo + 1)) + lo;
    }
    case 'CEILING': {
      const val = n(0);
      const sig = args.length >= 2 ? Math.abs(n(1)) : 1;
      if (sig === 0) return 0;
      return Math.ceil(val / sig) * sig;
    }
    case 'FLOOR': {
      const val = n(0);
      const sig = args.length >= 2 ? Math.abs(n(1)) : 1;
      if (sig === 0) return 0;
      return Math.floor(val / sig) * sig;
    }
    case 'COUNTBLANK':
      return flattenArgs(args).filter((v) => v === null || String(v).trim() === '').length;
    // --- Financial & Valuation Formulas ---
    case 'ROI': {
      // ROI(cost, gainOrFinal) -> (gain - cost) / cost
      const cost = n(0);
      const finalVal = n(1);
      if (cost === 0) return '#DIV/0!';
      return (finalVal - cost) / cost;
    }
    case 'MARGIN': {
      // MARGIN(revenue, profit) -> profit / revenue
      const rev = n(0);
      const profit = n(1);
      if (rev === 0) return '#DIV/0!';
      return profit / rev;
    }
    case 'RULE72': {
      const ratePct = Math.abs(n(0));
      if (ratePct === 0) return '#DIV/0!';
      const normalized = ratePct > 1 ? ratePct : ratePct * 100;
      return 72 / normalized;
    }
    case 'PAYBACK': {
      const initial = Math.abs(n(0));
      const annualCf = n(1);
      if (annualCf <= 0) return '#DIV/0!';
      return initial / annualCf;
    }
    case 'RATE': {
      // RATE(nper, pmt, pv, fv?) solved via Newton-Raphson
      const nper = n(0);
      const pmt = n(1);
      const pv = n(2);
      const fv = args.length >= 4 ? n(3) : 0;
      if (nper <= 0) return '#NUM!';
      let r = 0.05;
      for (let iter = 0; iter < 60; iter++) {
        const f = Math.abs(r) < 1e-8
          ? pv + pmt * nper + fv
          : pv * Math.pow(1 + r, nper) + pmt * ((Math.pow(1 + r, nper) - 1) / r) + fv;
        const eps = 1e-6;
        const r2 = r + eps;
        const f2 = pv * Math.pow(1 + r2, nper) + pmt * ((Math.pow(1 + r2, nper) - 1) / r2) + fv;
        const df = (f2 - f) / eps;
        if (Math.abs(f) < 1e-7) return r;
        if (Math.abs(df) < 1e-12) break;
        const nextR = r - f / df;
        if (!Number.isFinite(nextR) || nextR <= -0.99) break;
        r = nextR;
      }
      return Number.isFinite(r) ? r : '#NUM!';
    }
    case 'SLN': {
      // SLN(cost, salvage, life)
      const life = n(2);
      if (life === 0) return '#DIV/0!';
      return (n(0) - n(1)) / life;
    }
    // --- Logic & Text Formulas ---
    case 'IFS': {
      for (let i = 0; i + 1 < args.length; i += 2) {
        const cond = s(i);
        const isTrue = typeof cond === 'boolean' ? cond : typeof cond === 'number' ? cond !== 0 : String(cond ?? '').trim() !== '' && String(cond).toUpperCase() !== 'FALSE';
        if (isTrue) return s(i + 1);
      }
      return '#N/A';
    }
    case 'SWITCH': {
      const expr = String(s(0) ?? '');
      for (let i = 1; i + 1 < args.length; i += 2) {
        if (String(s(i) ?? '') === expr) return s(i + 1);
      }
      return args.length % 2 === 0 ? s(args.length - 1) : '#N/A';
    }
    case 'TEXTJOIN': {
      const delim = String(s(0) ?? '');
      const ignoreEmpty = Boolean(s(1));
      const vals = flattenArgs(args.slice(2)).map((v) => (v === null ? '' : String(v)));
      return (ignoreEmpty ? vals.filter((x) => x.trim() !== '') : vals).join(delim);
    }
    case 'REPT': {
      const txt = String(s(0) ?? '');
      const times = Math.max(0, Math.min(200, Math.floor(n(1))));
      return txt.repeat(times);
    }
    case 'SPLIT_GET': {
      // SPLIT_GET(text, delimiter, index1Based)
      const txt = String(s(0) ?? '');
      const delim = String(s(1) ?? ',');
      const idx = Math.max(1, Math.floor(n(2))) - 1;
      const parts = txt.split(delim);
      return parts[idx]?.trim() ?? '';
    }
    default:
      return '#NAME?';
  }
}

export function evaluateWorkbookCell(
  workbook: WorkbookData,
  sheetId: string,
  key: string,
  visited = new Set<string>(),
): EvalScalar {
  const visitId = `${sheetId}::${key.toUpperCase()}`;
  if (visited.has(visitId)) return '#CIRC!';

  const sheet = workbook.sheets.find((s) => s.id === sheetId);
  if (!sheet) return null;

  const cell = sheet.cells[key.toUpperCase()];
  if (!cell || cell.raw === '') return null;

  const raw = cell.raw.trim();
  if (!raw.startsWith('=')) {
    if (raw.toUpperCase() === 'TRUE') return true;
    if (raw.toUpperCase() === 'FALSE') return false;
    if (raw.endsWith('%')) {
      const pctNum = Number(raw.slice(0, -1).replace(/,/g, ''));
      if (Number.isFinite(pctNum)) return pctNum / 100;
    }
    const num = Number(raw);
    if (Number.isFinite(num) && raw !== '') return num;
    return cell.raw;
  }

  const nextVisited = new Set(visited);
  nextVisited.add(visitId);

  try {
    const tokens = tokenizeFormula(raw.slice(1));
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const resolveRef = (rawRef: string): { targetSheetId: string; refPart: string } => {
      if (rawRef.includes('!')) {
        const bang = rawRef.indexOf('!');
        const sheetName = rawRef.slice(0, bang).trim().toLowerCase();
        const refPart = rawRef.slice(bang + 1).toUpperCase();
        const target = workbook.sheets.find((s) => s.name.toLowerCase() === sheetName);
        return { targetSheetId: target ? target.id : sheetId, refPart };
      }
      return { targetSheetId: sheetId, refPart: rawRef.toUpperCase() };
    };

    const parseArg = (): EvalArg => {
      const t = peek();
      if (t.type === 'ref' && tokens[pos + 1]?.type === 'colon' && tokens[pos + 2]?.type === 'ref') {
        const start = consume().value;
        consume(); // :
        const end = consume().value;
        const bounds = parseMergeBounds(`${start}:${end}`);
        const keys = expandRangeKeys(`${start}:${end}`);
        return {
          kind: 'range',
          values: keys.map((k) => evaluateWorkbookCell(workbook, sheetId, k, nextVisited)),
          rows: bounds ? bounds.r2 - bounds.r1 + 1 : keys.length,
          cols: bounds ? bounds.c2 - bounds.c1 + 1 : 1,
        };
      }
      if (t.type === 'sheetref' && t.value.includes(':')) {
        const full = consume().value;
        const { targetSheetId, refPart } = resolveRef(full);
        const bounds = parseMergeBounds(refPart);
        const keys = expandRangeKeys(refPart);
        return {
          kind: 'range',
          values: keys.map((k) => evaluateWorkbookCell(workbook, targetSheetId, k, nextVisited)),
          rows: bounds ? bounds.r2 - bounds.r1 + 1 : keys.length,
          cols: bounds ? bounds.c2 - bounds.c1 + 1 : 1,
        };
      }
      return { kind: 'scalar', value: parseComparison() };
    };

    const parsePrimary = (): EvalScalar => {
      const t = peek();
      if (t.type === 'num') {
        consume();
        if (t.value.endsWith('%')) return parseFloat(t.value.slice(0, -1)) / 100;
        return parseFloat(t.value);
      }
      if (t.type === 'str') {
        consume();
        return t.value;
      }
      if (t.type === 'ident') {
        consume();
        if (t.value === 'TRUE') return true;
        if (t.value === 'FALSE') return false;
        if (peek().type === 'lparen') {
          consume(); // (
          const args: EvalArg[] = [];
          if (peek().type !== 'rparen') {
            args.push(parseArg());
            while (peek().type === 'comma') {
              consume();
              args.push(parseArg());
            }
          }
          if (peek().type === 'rparen') consume();
          return runSheetFunction(t.value, args);
        }
        return '#NAME?';
      }
      if (t.type === 'ref') {
        consume();
        return evaluateWorkbookCell(workbook, sheetId, t.value, nextVisited);
      }
      if (t.type === 'sheetref') {
        consume();
        const { targetSheetId, refPart } = resolveRef(t.value);
        return evaluateWorkbookCell(workbook, targetSheetId, refPart, nextVisited);
      }
      if (t.type === 'lparen') {
        consume();
        const val = parseComparison();
        if (peek().type === 'rparen') consume();
        return val;
      }
      if (t.type === 'op' && (t.value === '-' || t.value === '+')) {
        consume();
        const val = parsePrimary();
        return t.value === '-' ? -toNum(val) : toNum(val);
      }
      return null;
    };

    const parsePower = (): EvalScalar => {
      let left = parsePrimary();
      while (peek().type === 'op' && peek().value === '^') {
        consume();
        const right = parsePrimary();
        left = Math.pow(toNum(left), toNum(right));
      }
      return left;
    };

    const parseMulDiv = (): EvalScalar => {
      let left = parsePower();
      while (peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePower();
        if (op === '*') left = toNum(left) * toNum(right);
        else {
          const denom = toNum(right);
          if (denom === 0) return '#DIV/0!';
          left = toNum(left) / denom;
        }
      }
      return left;
    };

    const parseAddSub = (): EvalScalar => {
      let left = parseMulDiv();
      while (peek().type === 'op' && (peek().value === '+' || peek().value === '-' || peek().value === '&')) {
        const op = consume().value;
        const right = parseMulDiv();
        if (op === '+') left = toNum(left) + toNum(right);
        else if (op === '-') left = toNum(left) - toNum(right);
        else left = `${left ?? ''}${right ?? ''}`;
      }
      return left;
    };

    const parseComparison = (): EvalScalar => {
      let left = parseAddSub();
      while (
        peek().type === 'op' &&
        ['=', '<>', '<', '<=', '>', '>='].includes(peek().value)
      ) {
        const op = consume().value;
        const right = parseAddSub();
        if (typeof left === 'number' && typeof right === 'number') {
          if (op === '=') left = left === right;
          else if (op === '<>') left = left !== right;
          else if (op === '<') left = left < right;
          else if (op === '<=') left = left <= right;
          else if (op === '>') left = left > right;
          else if (op === '>=') left = left >= right;
        } else {
          const sa = String(left ?? '').toLowerCase();
          const sb = String(right ?? '').toLowerCase();
          if (op === '=') left = sa === sb;
          else if (op === '<>') left = sa !== sb;
          else if (op === '<') left = sa < sb;
          else if (op === '<=') left = sa <= sb;
          else if (op === '>') left = sa > sb;
          else if (op === '>=') left = sa >= sb;
        }
      }
      return left;
    };

    const out = parseComparison();
    if (typeof out === 'number' && !Number.isFinite(out)) return '#DIV/0!';
    return out;
  } catch {
    return '#ERROR!';
  }
}

export function formatCellValue(
  value: EvalScalar,
  format: NumberFormatType = 'general',
  decimals?: number,
): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') return value;

  if (format === 'text') return String(value);
  if (format === 'scientific') {
    const d = decimals !== undefined ? Math.max(0, Math.min(8, decimals)) : 2;
    return value.toExponential(d).toUpperCase();
  }
  if (format === 'date') {
    return String(value);
  }
  if (format === 'integer') {
    return Math.round(value).toLocaleString('id-ID');
  }
  if (format === 'number') {
    const d = decimals !== undefined ? Math.max(0, Math.min(8, decimals)) : 2;
    return value.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  if (format === 'usd') {
    const d =
      decimals !== undefined
        ? Math.max(0, Math.min(8, decimals))
        : Math.abs(value) >= 100
          ? 2
          : 4;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).format(value);
  }
  if (format === 'idr') {
    const d = decimals !== undefined ? Math.max(0, Math.min(4, decimals)) : 0;
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).format(value);
  }
  if (format === 'percent') {
    const d = decimals !== undefined ? Math.max(0, Math.min(6, decimals)) : 2;
    return `${(value * 100).toFixed(d)}%`;
  }
  // General
  if (decimals !== undefined) {
    const d = Math.max(0, Math.min(8, decimals));
    return value.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  if (Number.isInteger(value)) return String(value);
  return Number(value.toFixed(6)).toString();
}

// ============================================================================
// CSV / TSV Serialization (RFC-4180 quote-safe)
// ============================================================================

function escapeCsvCell(text: string): string {
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportSheetToCsv(workbook: WorkbookData, sheetId: string): string {
  const sheet = workbook.sheets.find((s) => s.id === sheetId);
  if (!sheet) return '';
  const rows: string[] = [];
  for (let r = 0; r < sheet.rowCount; r++) {
    const cols: string[] = [];
    let hasData = false;
    for (let c = 0; c < sheet.colCount; c++) {
      const k = cellKey(r, c);
      const val = evaluateWorkbookCell(workbook, sheetId, k);
      const str = val === null ? '' : String(val);
      if (str !== '') hasData = true;
      cols.push(escapeCsvCell(str));
    }
    if (hasData || r < 5) {
      while (cols.length > 1 && cols[cols.length - 1] === '') cols.pop();
      rows.push(cols.join(','));
    }
  }
  return rows.join('\n');
}

export function parseCsvToCells(csvText: string): { cells: Record<string, CellData>; rowCount: number; colCount: number } {
  const lines: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === '\t') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((cell) => cell !== '')) lines.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell !== '')) lines.push(row);
  }

  const cells: Record<string, CellData> = {};
  let maxCol = 10;
  lines.forEach((cols, rIdx) => {
    if (cols.length > maxCol) maxCol = cols.length;
    cols.forEach((val, cIdx) => {
      if (val.trim() !== '') {
        cells[cellKey(rIdx, cIdx)] = {
          raw: val.trim(),
          style: rIdx === 0 ? { bold: true, bg: '#1e293b', color: '#f8fafc' } : undefined,
        };
      }
    });
  });

  return {
    cells,
    rowCount: Math.max(30, lines.length + 10),
    colCount: Math.max(12, Math.min(26, maxCol + 2)),
  };
}

// ============================================================================
// Built-In Professional Trading & Finance Templates
// ============================================================================

function makeCell(raw: string, style?: CellStyle): CellData {
  return { raw, style };
}

export function createEmptySheet(id: string, name: string): SheetData {
  return {
    id,
    name,
    rowCount: 35,
    colCount: 14,
    colWidths: { 0: 140, 1: 120, 2: 120, 3: 120 },
    freezeHeader: true,
    cells: {},
  };
}

export const SPREADSHEET_TEMPLATES: SpreadsheetTemplate[] = [
  {
    id: 'trading_journal',
    name: 'Jurnal Trading & Win-Rate',
    category: 'Trading',
    description: 'Catat entry, exit, lot/qty, P&L otomatis, status Win/Loss, Win Rate %, dan rata-rata hasil.',
    build: () => {
      const hdr: CellStyle = { bold: true, bg: '#065f46', color: '#ecfdf5', align: 'center' };
      const kpiLbl: CellStyle = { bold: true, bg: '#0f172a', color: '#cbd5e1' };
      const kpiVal: CellStyle = { bold: true, format: 'usd', align: 'right', bg: '#1e293b', color: '#34d399' };
      return {
        id: 'sheet_journal',
        name: 'Jurnal Trading',
        rowCount: 32,
        colCount: 12,
        colWidths: { 0: 110, 1: 110, 2: 85, 3: 110, 4: 110, 5: 90, 6: 120, 7: 110, 8: 100 },
        freezeHeader: true,
        cells: {
          A1: makeCell('Tanggal', hdr),
          B1: makeCell('Aset', hdr),
          C1: makeCell('Arah', hdr),
          D1: makeCell('Entry', hdr),
          E1: makeCell('Exit', hdr),
          F1: makeCell('Qty', hdr),
          G1: makeCell('PnL (USD)', hdr),
          H1: makeCell('Return %', hdr),
          I1: makeCell('Hasil', hdr),

          A2: makeCell('2026-12-01'), B2: makeCell('BTC/USDT'), C2: makeCell('LONG'), D2: makeCell('91200', { format: 'usd' }), E2: makeCell('94800', { format: 'usd' }), F2: makeCell('0.08'),
          G2: makeCell('=IF(C2="LONG",(E2-D2)*F2,(D2-E2)*F2)', { format: 'usd', bold: true }),
          H2: makeCell('=IF(C2="LONG",(E2-D2)/D2,(D2-E2)/D2)', { format: 'percent' }),
          I2: makeCell('=IF(G2>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A3: makeCell('2026-12-03'), B3: makeCell('ETH/USDT'), C3: makeCell('LONG'), D3: makeCell('3250', { format: 'usd' }), E3: makeCell('3180', { format: 'usd' }), F3: makeCell('1.5'),
          G3: makeCell('=IF(C3="LONG",(E3-D3)*F3,(D3-E3)*F3)', { format: 'usd', bold: true }),
          H3: makeCell('=IF(C3="LONG",(E3-D3)/D3,(D3-E3)/D3)', { format: 'percent' }),
          I3: makeCell('=IF(G3>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A4: makeCell('2026-12-05'), B4: makeCell('SOL/USDT'), C4: makeCell('LONG'), D4: makeCell('212', { format: 'usd' }), E4: makeCell('234', { format: 'usd' }), F4: makeCell('12'),
          G4: makeCell('=IF(C4="LONG",(E4-D4)*F4,(D4-E4)*F4)', { format: 'usd', bold: true }),
          H4: makeCell('=IF(C4="LONG",(E4-D4)/D4,(D4-E4)/D4)', { format: 'percent' }),
          I4: makeCell('=IF(G4>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A5: makeCell('2026-12-08'), B5: makeCell('XAU/USD'), C5: makeCell('SHORT'), D5: makeCell('2680', { format: 'usd' }), E5: makeCell('2645', { format: 'usd' }), F5: makeCell('5'),
          G5: makeCell('=IF(C5="LONG",(E5-D5)*F5,(D5-E5)*F5)', { format: 'usd', bold: true }),
          H5: makeCell('=IF(C5="LONG",(E5-D5)/D5,(D5-E5)/D5)', { format: 'percent' }),
          I5: makeCell('=IF(G5>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A6: makeCell('2026-12-12'), B6: makeCell('NVDA'), C6: makeCell('LONG'), D6: makeCell('142', { format: 'usd' }), E6: makeCell('151.5', { format: 'usd' }), F6: makeCell('25'),
          G6: makeCell('=IF(C6="LONG",(E6-D6)*F6,(D6-E6)*F6)', { format: 'usd', bold: true }),
          H6: makeCell('=IF(C6="LONG",(E6-D6)/D6,(D6-E6)/D6)', { format: 'percent' }),
          I6: makeCell('=IF(G6>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A7: makeCell('2026-12-15'), B7: makeCell('EUR/USD'), C7: makeCell('SHORT'), D7: makeCell('1.062', { format: 'number' }), E7: makeCell('1.068', { format: 'number' }), F7: makeCell('12000'),
          G7: makeCell('=IF(C7="LONG",(E7-D7)*F7,(D7-E7)*F7)', { format: 'usd', bold: true }),
          H7: makeCell('=IF(C7="LONG",(E7-D7)/D7,(D7-E7)/D7)', { format: 'percent' }),
          I7: makeCell('=IF(G7>0,"WIN","LOSS")', { align: 'center', bold: true }),

          A10: makeCell('RINGKASAN STATISTIK', { bold: true, color: '#10b981' }),
          A11: makeCell('Total Net PnL', kpiLbl), B11: makeCell('=SUM(G2:G7)', kpiVal),
          A12: makeCell('Rata-rata PnL', kpiLbl), B12: makeCell('=AVERAGE(G2:G7)', { ...kpiVal, color: '#e2e8f0' }),
          A13: makeCell('Total Trade', kpiLbl), B13: makeCell('=COUNTA(B2:B7)', { bold: true, format: 'integer', align: 'right', bg: '#1e293b', color: '#e2e8f0' }),
          A14: makeCell('Jumlah Win', kpiLbl), B14: makeCell('=COUNTIF(I2:I7,"WIN")', { bold: true, format: 'integer', align: 'right', bg: '#1e293b', color: '#34d399' }),
          A15: makeCell('Win Rate', kpiLbl), B15: makeCell('=B14/B13', { bold: true, format: 'percent', align: 'right', bg: '#1e293b', color: '#38bdf8' }),
          A16: makeCell('Profit Terbaik', kpiLbl), B16: makeCell('=MAX(G2:G7)', kpiVal),
          A17: makeCell('Loss Terbesar', kpiLbl), B17: makeCell('=MIN(G2:G7)', { ...kpiVal, color: '#fb7185' }),
        },
      };
    },
  },
  {
    id: 'risk_calc',
    name: 'Kalkulator Position Sizing & R:R',
    category: 'Risk Management',
    description: 'Rumus RISK(), POSIZE(), dan RR() otomatis untuk disiplin manajemen risiko per trade.',
    build: () => {
      const hdr: CellStyle = { bold: true, bg: '#1e3a8a', color: '#dbeafe', align: 'center' };
      const inp: CellStyle = { bg: '#0f172a', color: '#38bdf8', bold: true, align: 'right' };
      return {
        id: 'sheet_risk',
        name: 'Kalkulator Risiko',
        rowCount: 28,
        colCount: 10,
        colWidths: { 0: 210, 1: 140, 2: 220 },
        freezeHeader: true,
        cells: {
          A1: makeCell('Parameter Trade', hdr), B1: makeCell('Nilai', hdr), C1: makeCell('Keterangan', hdr),
          A2: makeCell('Modal Akun (USD)'), B2: makeCell('5000', { ...inp, format: 'usd' }), C2: makeCell('Ubah sesuai saldo Anda'),
          A3: makeCell('Risiko per Trade (%)'), B3: makeCell('0.015', { ...inp, format: 'percent' }), C3: makeCell('Standar disiplin: 1% - 2%'),
          A4: makeCell('Harga Entry'), B4: makeCell('92000', { ...inp, format: 'usd' }), C4: makeCell('Titik masuk posisi'),
          A5: makeCell('Harga Stop Loss'), B5: makeCell('89500', { ...inp, format: 'usd' }), C5: makeCell('Batas invalidasi setup'),
          A6: makeCell('Harga Take Profit'), B6: makeCell('98500', { ...inp, format: 'usd' }), C6: makeCell('Target keluar profit'),
          A8: makeCell('HASIL OTOMATIS', { bold: true, color: '#10b981' }),
          A9: makeCell('Risiko Maksimal (USD)'), B9: makeCell('=RISK(B2,B3)', { bold: true, format: 'usd', align: 'right', color: '#fb7185' }), C9: makeCell('Kerugian maks jika kena SL'),
          A10: makeCell('Ukuran Posisi (Unit)'), B10: makeCell('=POSIZE(B2,B3,B4,B5)', { bold: true, format: 'general', align: 'right', color: '#34d399' }), C10: makeCell('Jumlah koin/lot yang boleh dibeli'),
          A11: makeCell('Nilai Posisi (USD)'), B11: makeCell('=B10*B4', { bold: true, format: 'usd', align: 'right' }), C11: makeCell('Total notional exposure'),
          A12: makeCell('Rasio Risk/Reward'), B12: makeCell('=RR(B4,B5,B6)', { bold: true, format: 'number', align: 'right', color: '#38bdf8' }), C12: makeCell('Minimal 1.5 - 2.0 ideal'),
          A13: makeCell('Potensi Profit (USD)'), B13: makeCell('=PNL(B4,B6,B10)', { bold: true, format: 'usd', align: 'right', color: '#34d399' }), C13: makeCell('Target laba kotor jika TP kena'),
          A14: makeCell('Return ke Akun (%)'), B14: makeCell('=B13/B2', { bold: true, format: 'percent', align: 'right', color: '#34d399' }), C14: makeCell('Kenaikan ekuitas akun'),
        },
      };
    },
  },
  {
    id: 'portfolio',
    name: 'Portofolio Multi-Aset',
    category: 'Investasi',
    description: 'Pantau nilai pasar, persentase alokasi, dan untung/rugi gabungan Crypto, Saham, & Emas.',
    build: () => {
      const hdr: CellStyle = { bold: true, bg: '#312e81', color: '#e0e7ff', align: 'center' };
      return {
        id: 'sheet_portfolio',
        name: 'Portofolio',
        rowCount: 28,
        colCount: 10,
        colWidths: { 0: 130, 1: 100, 2: 110, 3: 110, 4: 110, 5: 120, 6: 110, 7: 100 },
        freezeHeader: true,
        cells: {
          A1: makeCell('Aset', hdr), B1: makeCell('Kelas', hdr), C1: makeCell('Qty', hdr), D1: makeCell('Avg Buy', hdr), E1: makeCell('Harga Kini', hdr), F1: makeCell('Nilai (USD)', hdr), G1: makeCell('Profit/Loss', hdr), H1: makeCell('Alokasi %', hdr),
          A2: makeCell('BTC/USDT'), B2: makeCell('Crypto'), C2: makeCell('0.12'), D2: makeCell('78000', { format: 'usd' }), E2: makeCell('94500', { format: 'usd' }), F2: makeCell('=C2*E2', { format: 'usd' }), G2: makeCell('=(E2-D2)*C2', { format: 'usd' }), H2: makeCell('=F2/$F$7', { format: 'percent' }),
          A3: makeCell('ETH/USDT'), B3: makeCell('Crypto'), C3: makeCell('1.8'), D3: makeCell('2950', { format: 'usd' }), E3: makeCell('3380', { format: 'usd' }), F3: makeCell('=C3*E3', { format: 'usd' }), G3: makeCell('=(E3-D3)*C3', { format: 'usd' }), H3: makeCell('=F3/$F$7', { format: 'percent' }),
          A4: makeCell('NVDA'), B4: makeCell('Saham US'), C4: makeCell('20'), D4: makeCell('118', { format: 'usd' }), E4: makeCell('149', { format: 'usd' }), F4: makeCell('=C4*E4', { format: 'usd' }), G4: makeCell('=(E4-D4)*C4', { format: 'usd' }), H4: makeCell('=F4/$F$7', { format: 'percent' }),
          A5: makeCell('XAU/USD'), B5: makeCell('Emas'), C5: makeCell('1.5'), D5: makeCell('2410', { format: 'usd' }), E5: makeCell('2660', { format: 'usd' }), F5: makeCell('=C5*E5', { format: 'usd' }), G5: makeCell('=(E5-D5)*C5', { format: 'usd' }), H5: makeCell('=F5/$F$7', { format: 'percent' }),
          A6: makeCell('TLT'), B6: makeCell('Obligasi'), C6: makeCell('25'), D6: makeCell('94', { format: 'usd' }), E6: makeCell('91.5', { format: 'usd' }), F6: makeCell('=C6*E6', { format: 'usd' }), G6: makeCell('=(E6-D6)*C6', { format: 'usd' }), H6: makeCell('=F6/$F$7', { format: 'percent' }),
          A7: makeCell('TOTAL', { bold: true, bg: '#0f172a', color: '#f8fafc' }), B7: makeCell('-', { bg: '#0f172a' }), C7: makeCell('-', { bg: '#0f172a' }), D7: makeCell('-', { bg: '#0f172a' }), E7: makeCell('-', { bg: '#0f172a' }),
          F7: makeCell('=SUM(F2:F6)', { bold: true, format: 'usd', bg: '#0f172a', color: '#34d399' }),
          G7: makeCell('=SUM(G2:G6)', { bold: true, format: 'usd', bg: '#0f172a', color: '#38bdf8' }),
          H7: makeCell('=SUM(H2:H6)', { bold: true, format: 'percent', bg: '#0f172a', color: '#e2e8f0' }),
        },
      };
    },
  },
  {
    id: 'compounding',
    name: 'Proyeksi Compounding 12 Bulan',
    category: 'Simulasi',
    description: 'Lihat pertumbuhan modal secara eksponensial lengkap dengan grafik kurva ekuitas.',
    build: () => {
      const hdr: CellStyle = { bold: true, bg: '#065f46', color: '#ecfdf5', align: 'center' };
      const cells: Record<string, CellData> = {
        A1: makeCell('Modal Awal', { bold: true }), B1: makeCell('1000', { format: 'usd', bold: true, color: '#38bdf8' }),
        A2: makeCell('Target / Bulan', { bold: true }), B2: makeCell('0.08', { format: 'percent', bold: true, color: '#38bdf8' }),
        A4: makeCell('Bulan', hdr), B4: makeCell('Saldo Awal', hdr), C4: makeCell('Profit', hdr), D4: makeCell('Saldo Akhir', hdr),
      };
      for (let m = 1; m <= 12; m++) {
        const r = 4 + m;
        cells[`A${r}`] = makeCell(`Bulan ${m}`);
        cells[`B${r}`] = makeCell(m === 1 ? '=B1' : `=D${r - 1}`, { format: 'usd' });
        cells[`C${r}`] = makeCell(`=B${r}*$B$2`, { format: 'usd', color: '#34d399' });
        cells[`D${r}`] = makeCell(`=B${r}+C${r}`, { format: 'usd', bold: true });
      }
      cells.A18 = makeCell('TOTAL PROFIT', { bold: true });
      cells.D18 = makeCell('=D16-B1', { bold: true, format: 'usd', color: '#34d399' });
      return {
        id: 'sheet_compound',
        name: 'Compounding',
        rowCount: 28,
        colCount: 8,
        colWidths: { 0: 130, 1: 130, 2: 120, 3: 140 },
        freezeHeader: false,
        cells,
      };
    },
  },
  {
    id: 'cashflow',
    name: 'Cashflow & Budget Pribadi',
    category: 'Keuangan',
    description: 'Kelola pemasukan, pengeluaran, dan rasio tabungan bulanan dalam Rupiah.',
    build: () => {
      const hdr: CellStyle = { bold: true, bg: '#7c2d12', color: '#ffedd5', align: 'center' };
      return {
        id: 'sheet_cashflow',
        name: 'Cashflow IDR',
        rowCount: 28,
        colCount: 8,
        colWidths: { 0: 180, 1: 120, 2: 160, 3: 110 },
        freezeHeader: true,
        cells: {
          A1: makeCell('Pos Keuangan', hdr), B1: makeCell('Kategori', hdr), C1: makeCell('Nominal (IDR)', hdr), D1: makeCell('Porsi %', hdr),
          A2: makeCell('Gaji / Penghasilan Utama'), B2: makeCell('Masuk'), C2: makeCell('15000000', { format: 'idr' }), D2: makeCell('=C2/$C$5', { format: 'percent' }),
          A3: makeCell('Freelance / Dividen'), B3: makeCell('Masuk'), C3: makeCell('3500000', { format: 'idr' }), D3: makeCell('=C3/$C$5', { format: 'percent' }),
          A4: makeCell('Profit Trading Bulanan'), B4: makeCell('Masuk'), C4: makeCell('2500000', { format: 'idr' }), D4: makeCell('=C4/$C$5', { format: 'percent' }),
          A5: makeCell('Total Pemasukan', { bold: true }), B5: makeCell('Masuk'), C5: makeCell('=SUM(C2:C4)', { format: 'idr', bold: true, color: '#34d399' }), D5: makeCell('=1', { format: 'percent' }),
          A7: makeCell('Kebutuhan & Makan'), B7: makeCell('Keluar'), C7: makeCell('4500000', { format: 'idr' }), D7: makeCell('=C7/$C$5', { format: 'percent' }),
          A8: makeCell('Sewa / Cicilan'), B8: makeCell('Keluar'), C8: makeCell('3800000', { format: 'idr' }), D8: makeCell('=C8/$C$5', { format: 'percent' }),
          A9: makeCell('Internet & Tagihan'), B9: makeCell('Keluar'), C9: makeCell('900000', { format: 'idr' }), D9: makeCell('=C9/$C$5', { format: 'percent' }),
          A10: makeCell('Total Pengeluaran', { bold: true }), B10: makeCell('Keluar'), C10: makeCell('=SUM(C7:C9)', { format: 'idr', bold: true, color: '#fb7185' }), D10: makeCell('=C10/$C$5', { format: 'percent' }),
          A12: makeCell('Sisa / Tabungan Bersih', { bold: true }), B12: makeCell('Net'), C12: makeCell('=C5-C10', { format: 'idr', bold: true, color: '#38bdf8' }), D12: makeCell('=C12/$C$5', { format: 'percent', bold: true }),
        },
      };
    },
  },
];

export function createDefaultWorkbook(): WorkbookData {
  const journal = SPREADSHEET_TEMPLATES[0].build();
  const risk = SPREADSHEET_TEMPLATES[1].build();
  const portfolio = SPREADSHEET_TEMPLATES[2].build();
  return {
    id: `wb_${Date.now()}`,
    title: 'Solvee Trading Workbook',
    updatedAt: new Date().toISOString(),
    activeSheetId: journal.id,
    sheets: [journal, risk, portfolio],
  };
}

export function loadWorkbookFromStorage(): WorkbookData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkbookData;
      if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultWorkbook();
}

export function saveWorkbookToStorage(wb: WorkbookData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wb));
  } catch {
    // ignore quota errors
  }
}

export const FORMULA_REFERENCE_GUIDE: Array<{
  name: string;
  syntax: string;
  description: string;
  category: 'Math' | 'Statistik' | 'Logika' | 'Pencarian' | 'Teks' | 'Keuangan' | 'Trading';
}> = [
  { name: 'SUM', syntax: '=SUM(A1:A10)', description: 'Menjumlahkan rentang angka', category: 'Math' },
  { name: 'AVERAGE', syntax: '=AVERAGE(A1:A10)', description: 'Rata-rata rentang angka', category: 'Statistik' },
  { name: 'MIN', syntax: '=MIN(A1:A10)', description: 'Nilai terkecil dalam rentang', category: 'Statistik' },
  { name: 'MAX', syntax: '=MAX(A1:A10)', description: 'Nilai terbesar dalam rentang', category: 'Statistik' },
  { name: 'COUNT', syntax: '=COUNT(A1:A10)', description: 'Hitung jumlah sel berisi angka', category: 'Statistik' },
  { name: 'COUNTA', syntax: '=COUNTA(A1:A10)', description: 'Hitung jumlah sel tidak kosong', category: 'Statistik' },
  { name: 'COUNTIF', syntax: '=COUNTIF(I2:I10,"WIN")', description: 'Hitung sel sesuai satu kriteria', category: 'Statistik' },
  { name: 'COUNTIFS', syntax: '=COUNTIFS(B2:B10,"Crypto",I2:I10,"WIN")', description: 'Hitung sel multi-kriteria', category: 'Statistik' },
  { name: 'SUMIF', syntax: '=SUMIF(B2:B10,"Crypto",F2:F10)', description: 'Jumlahkan bersyarat', category: 'Math' },
  { name: 'SUMIFS', syntax: '=SUMIFS(G2:G10,C2:C10,"LONG",I2:I10,"WIN")', description: 'Jumlahkan multi-kriteria', category: 'Math' },
  { name: 'AVERAGEIF', syntax: '=AVERAGEIF(I2:I10,"WIN",G2:G10)', description: 'Rata-rata bersyarat', category: 'Statistik' },
  { name: 'MEDIAN', syntax: '=MEDIAN(G2:G10)', description: 'Nilai tengah data', category: 'Statistik' },
  { name: 'STDEV', syntax: '=STDEV(G2:G10)', description: 'Standar deviasi sampel', category: 'Statistik' },
  { name: 'CORREL', syntax: '=CORREL(D2:D10,E2:E10)', description: 'Korelasi Pearson dua rentang', category: 'Statistik' },
  { name: 'PERCENTILE', syntax: '=PERCENTILE(G2:G10,0.9)', description: 'Persentil ke-k dari data', category: 'Statistik' },
  { name: 'LARGE', syntax: '=LARGE(G2:G10,2)', description: 'Nilai terbesar ke-k', category: 'Statistik' },
  { name: 'SMALL', syntax: '=SMALL(G2:G10,2)', description: 'Nilai terkecil ke-k', category: 'Statistik' },
  { name: 'RANK', syntax: '=RANK(G2,G2:G10)', description: 'Peringkat nilai dalam daftar', category: 'Statistik' },
  { name: 'SUMPRODUCT', syntax: '=SUMPRODUCT(C2:C6,E2:E6)', description: 'Jumlah hasil kali dua rentang', category: 'Math' },
  { name: 'PRODUCT', syntax: '=PRODUCT(A1:A5)', description: 'Mengalikan semua angka dalam rentang', category: 'Math' },
  { name: 'ROUND', syntax: '=ROUND(A1,2)', description: 'Bulatkan angka ke n desimal', category: 'Math' },
  { name: 'CEILING', syntax: '=CEILING(A1,5)', description: 'Bulatkan angka ke atas sesuai kelipatan', category: 'Math' },
  { name: 'FLOOR', syntax: '=FLOOR(A1,5)', description: 'Bulatkan angka ke bawah sesuai kelipatan', category: 'Math' },
  { name: 'RANDBETWEEN', syntax: '=RANDBETWEEN(1,100)', description: 'Angka acak bulat di antara dua batas', category: 'Math' },
  { name: 'COUNTBLANK', syntax: '=COUNTBLANK(A1:A10)', description: 'Hitung jumlah sel kosong dalam rentang', category: 'Statistik' },
  { name: 'VAR', syntax: '=VAR(G2:G10)', description: 'Varians sampel dari rentang angka', category: 'Statistik' },
  { name: 'GEOMEAN', syntax: '=GEOMEAN(A2:A6)', description: 'Rata-rata geometris (cocok untuk return)', category: 'Statistik' },
  { name: 'SLOPE', syntax: '=SLOPE(Y2:Y10,X2:X10)', description: 'Kemiringan regresi linear dua rentang', category: 'Statistik' },
  { name: 'BETA', syntax: '=BETA(B2:B10,C2:C10)', description: 'Beta volatilitas aset terhadap benchmark', category: 'Statistik' },
  { name: 'IF', syntax: '=IF(G2>0,"WIN","LOSS")', description: 'Logika percabangan', category: 'Logika' },
  { name: 'IFS', syntax: '=IFS(A1>=80,"A",A1>=60,"B",TRUE,"C")', description: 'Percabangan multi-kondisi berurutan', category: 'Logika' },
  { name: 'SWITCH', syntax: '=SWITCH(A1,"BUY",1,"SELL",-1,0)', description: 'Cocokkan nilai dengan beberapa kasus', category: 'Logika' },
  { name: 'IFERROR', syntax: '=IFERROR(A1/B1,0)', description: 'Tangani error rumus', category: 'Logika' },
  { name: 'AND', syntax: '=AND(A1>0,B1>0)', description: 'Benar jika semua kondisi benar', category: 'Logika' },
  { name: 'OR', syntax: '=OR(A1>0,B1>0)', description: 'Benar jika salah satu benar', category: 'Logika' },
  { name: 'VLOOKUP', syntax: '=VLOOKUP("BTC/USDT",B2:G7,6)', description: 'Cari data vertikal di tabel', category: 'Pencarian' },
  { name: 'XLOOKUP', syntax: '=XLOOKUP("BTC",B2:B10,G2:G10,"N/A")', description: 'Pencarian fleksibel modern Google Sheets', category: 'Pencarian' },
  { name: 'FILTER', syntax: '=FILTER(B2:B10,I2:I10)', description: 'Saring daftar berdasarkan kondisi TRUE', category: 'Pencarian' },
  { name: 'UNIQUE', syntax: '=UNIQUE(B2:B10)', description: 'Daftar nilai unik tanpa duplikat', category: 'Pencarian' },
  { name: 'SORT', syntax: '=SORT(B2:B10,1)', description: 'Urutkan rentang naik atau turun', category: 'Pencarian' },
  { name: 'DATEDIF', syntax: '=DATEDIF("2024-01-01","2025-06-15","M")', description: 'Selisih tanggal kalender (Y,M,D,YM,MD,YD)', category: 'Keuangan' },
  { name: 'INDEX', syntax: '=INDEX(A2:G7,1,2)', description: 'Ambil sel dari baris & kolom', category: 'Pencarian' },
  { name: 'MATCH', syntax: '=MATCH("SOL/USDT",B2:B7)', description: 'Cari posisi item di rentang', category: 'Pencarian' },
  { name: 'CONCAT', syntax: '=CONCAT(A2," - ",B2)', description: 'Gabungkan beberapa teks', category: 'Teks' },
  { name: 'TEXTJOIN', syntax: '=TEXTJOIN(", ",TRUE,A2:A6)', description: 'Gabungkan teks rentang dengan pemisah', category: 'Teks' },
  { name: 'PROPER', syntax: '=PROPER(A2)', description: 'Huruf kapital di awal tiap kata', category: 'Teks' },
  { name: 'MID', syntax: '=MID(A2,1,3)', description: 'Potong teks dari posisi tertentu', category: 'Teks' },
  { name: 'REPT', syntax: '=REPT("★",5)', description: 'Ulangi teks sejumlah n kali', category: 'Teks' },
  { name: 'SPLIT_GET', syntax: '=SPLIT_GET(A2,"/",1)', description: 'Ambil bagian teks hasil pemisahan', category: 'Teks' },
  { name: 'SUBSTITUTE', syntax: '=SUBSTITUTE(A2,"/USDT","")', description: 'Ganti teks di dalam sel', category: 'Teks' },
  { name: 'TEXT', syntax: '=TEXT(B11,"$0.00")', description: 'Format angka menjadi teks', category: 'Teks' },
  { name: 'PMT', syntax: '=PMT(0.01,12,10000000)', description: 'Cicilan tetap pinjaman', category: 'Keuangan' },
  { name: 'RATE', syntax: '=RATE(12,-900000,10000000)', description: 'Suku bunga implisit per periode', category: 'Keuangan' },
  { name: 'NPV', syntax: '=NPV(0.1,B2:B6)', description: 'Net Present Value arus kas diskonto', category: 'Keuangan' },
  { name: 'IRR', syntax: '=IRR(B2:B6)', description: 'Internal Rate of Return arus kas', category: 'Keuangan' },
  { name: 'FV', syntax: '=FV(0.08,12,-1000,0)', description: 'Nilai masa depan investasi', category: 'Keuangan' },
  { name: 'PV', syntax: '=PV(0.08,12,-1000)', description: 'Nilai sekarang arus kas', category: 'Keuangan' },
  { name: 'ROI', syntax: '=ROI(1000,1350)', description: 'Return on Investment dalam desimal', category: 'Keuangan' },
  { name: 'MARGIN', syntax: '=MARGIN(1000,250)', description: 'Margin laba terhadap pendapatan', category: 'Keuangan' },
  { name: 'RULE72', syntax: '=RULE72(12)', description: 'Estimasi tahun modal berlipat dua', category: 'Keuangan' },
  { name: 'PAYBACK', syntax: '=PAYBACK(10000,2500)', description: 'Periode balik modal investasi', category: 'Keuangan' },
  { name: 'SLN', syntax: '=SLN(10000,1000,5)', description: 'Penyusutan garis lurus per tahun', category: 'Keuangan' },
  { name: 'RISK', syntax: '=RISK(modal, riskPct)', description: 'Nominal risiko trade (Solvee)', category: 'Trading' },
  { name: 'POSIZE', syntax: '=POSIZE(modal, riskPct, entry, sl)', description: 'Ukuran unit posisi (Solvee)', category: 'Trading' },
  { name: 'RR', syntax: '=RR(entry, sl, tp)', description: 'Rasio Risk/Reward (Solvee)', category: 'Trading' },
  { name: 'PNL', syntax: '=PNL(entry, exit, qty)', description: 'Profit/Loss posisi (Solvee)', category: 'Trading' },
  { name: 'SHARPE', syntax: '=SHARPE(G2:G20,0)', description: 'Rasio Sharpe return trading terhadap risiko', category: 'Trading' },
  { name: 'WINRATE', syntax: '=WINRATE(G2:G20)', description: 'Persentase trade profit (> 0)', category: 'Trading' },
  { name: 'PROFITFACTOR', syntax: '=PROFITFACTOR(G2:G20)', description: 'Rasio gross profit dibagi gross loss', category: 'Trading' },
  { name: 'EXPECTANCY', syntax: '=EXPECTANCY(G2:G20)', description: 'Ekspektasi profit rata-rata per trade', category: 'Trading' },
  { name: 'DRAWDOWN', syntax: '=DRAWDOWN(E2:E20)', description: 'Penurunan maksimum (Max Drawdown) kurva ekuitas', category: 'Trading' },
  { name: 'KELLY', syntax: '=KELLY(0.55,2)', description: 'Persentase alokasi optimal kriteria Kelly', category: 'Trading' },
  { name: 'BREAKEVEN', syntax: '=BREAKEVEN(2)', description: 'Win rate minimum impas berdasarkan R:R', category: 'Trading' },
  { name: 'RSI_SIGNAL', syntax: '=RSI_SIGNAL(A2,70,30)', description: 'Label sinyal otomatis dari nilai RSI', category: 'Trading' },
  { name: 'COMPOUND', syntax: '=COMPOUND(modal, ratePct, bulan)', description: 'Simulasi compounding (Solvee)', category: 'Trading' },
  { name: 'CAGR', syntax: '=CAGR(awal, akhir, tahun)', description: 'Laju pertumbuhan majemuk tahunan', category: 'Trading' },
];
