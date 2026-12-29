export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
  decimals: number;
}

export const POPULAR_CURRENCIES: CurrencyOption[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$', decimals: 2 },
  { code: 'IDR', label: 'Indonesian Rupiah', symbol: 'Rp', decimals: 0 },
  { code: 'EUR', label: 'Euro', symbol: '€', decimals: 2 },
  { code: 'GBP', label: 'British Pound', symbol: '£', decimals: 2 },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥', decimals: 0 },
  { code: 'SGD', label: 'Singapore Dollar', symbol: 'S$', decimals: 2 },
  { code: 'MYR', label: 'Malaysian Ringgit', symbol: 'RM', decimals: 2 },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', decimals: 2 },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF ', decimals: 2 },
  { code: 'CNY', label: 'Chinese Yuan', symbol: '¥', decimals: 2 },
  { code: 'KRW', label: 'South Korean Won', symbol: '₩', decimals: 0 },
  { code: 'THB', label: 'Thai Baht', symbol: '฿', decimals: 2 },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED ', decimals: 2 },
  { code: 'SAR', label: 'Saudi Riyal', symbol: 'SAR ', decimals: 2 },
];

export const FALLBACK_FX_RATES_FROM_USD: Record<string, number> = {
  USD: 1,
  IDR: 16250,
  EUR: 0.92,
  GBP: 0.785,
  JPY: 153.5,
  SGD: 1.34,
  MYR: 4.44,
  AUD: 1.54,
  CAD: 1.4,
  CHF: 0.88,
  CNY: 7.24,
  HKD: 7.78,
  KRW: 1395,
  THB: 34.4,
  PHP: 58.6,
  VND: 25400,
  INR: 84.4,
  AED: 3.6725,
  SAR: 3.75,
  NZD: 1.69,
  TRY: 34.6,
  BRL: 5.85,
  TWD: 32.5,
  ZAR: 18.1,
  SEK: 10.9,
  NOK: 11.1,
  DKK: 6.86,
};

const ZERO_DECIMAL_CURRENCIES = new Set(['IDR', 'JPY', 'KRW', 'VND']);

export function normalizeCurrencyCode(raw?: string | null): string {
  const clean = String(raw || 'USD')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (clean.length >= 3 && clean.length <= 6) {
    return clean.slice(0, 6);
  }
  return 'USD';
}

export function getFxRateFromUsd(currencyCode: string, liveRates?: Record<string, number>): number {
  const code = normalizeCurrencyCode(currencyCode);
  if (code === 'USD') return 1;
  const fromLive = liveRates?.[code];
  if (typeof fromLive === 'number' && Number.isFinite(fromLive) && fromLive > 0) {
    return fromLive;
  }
  const fromFallback = FALLBACK_FX_RATES_FROM_USD[code];
  if (typeof fromFallback === 'number' && Number.isFinite(fromFallback) && fromFallback > 0) {
    return fromFallback;
  }
  return 1;
}

export function convertUsdToDisplay(
  amountUsd: number,
  displayCurrency: string,
  liveRates?: Record<string, number>,
): number {
  if (!Number.isFinite(amountUsd)) return 0;
  return amountUsd * getFxRateFromUsd(displayCurrency, liveRates);
}

export function convertDisplayToUsd(
  amountDisplay: number,
  displayCurrency: string,
  liveRates?: Record<string, number>,
): number {
  if (!Number.isFinite(amountDisplay)) return 0;
  const rate = getFxRateFromUsd(displayCurrency, liveRates);
  return rate > 0 ? amountDisplay / rate : amountDisplay;
}

export function formatDisplayCurrency(
  amountUsd: number,
  displayCurrency: string,
  liveRates?: Record<string, number>,
  showSign = false,
): string {
  const code = normalizeCurrencyCode(displayCurrency);
  const converted = convertUsdToDisplay(amountUsd, code, liveRates);
  const abs = Math.abs(converted);
  const decimals = ZERO_DECIMAL_CURRENCIES.has(code)
    ? 0
    : abs >= 100000
    ? 0
    : showSign && abs > 0 && abs < 0.01
    ? 4
    : 2;
  const sign = converted < 0 ? '-' : showSign && converted > 0 ? '+' : '';

  const locale = code === 'IDR' ? 'id-ID' : 'en-US';
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  const meta = POPULAR_CURRENCIES.find((c) => c.code === code);
  if (meta) {
    return `${sign}${meta.symbol}${formattedNumber}`;
  }
  return `${sign}${code} ${formattedNumber}`;
}

export function formatRawInCurrency(
  rawAmount: number,
  displayCurrency: string,
  showSign = false,
): string {
  const code = normalizeCurrencyCode(displayCurrency);
  const abs = Math.abs(rawAmount);
  const decimals = ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : abs >= 100000 ? 0 : 2;
  const sign = rawAmount < 0 ? '-' : showSign && rawAmount > 0 ? '+' : '';
  const locale = code === 'IDR' ? 'id-ID' : 'en-US';
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  const meta = POPULAR_CURRENCIES.find((c) => c.code === code);
  if (meta) {
    return `${sign}${meta.symbol}${formattedNumber}`;
  }
  return `${sign}${code} ${formattedNumber}`;
}
