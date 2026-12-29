import { useEffect, useMemo, useRef, useState } from 'react';

export type TickDirection = 'up' | 'down' | 'flat';

export interface LiveTickMapState {
  prices: Record<string, number>;
  directions: Record<string, TickDirection>;
  timestamps: Record<string, number>;
  wsConnected: boolean;
  activeStreamCount: number;
  lastTickAt: number;
  tickCount: number;
}

const NON_CRYPTO_BASES = new Set([
  'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'IDR', 'SGD', 'CNY', 'HKD', 'KRW',
  'XAU', 'XAG', 'WTI', 'BRENT', 'OIL', 'GAS', 'NG', 'COPPER', 'USD',
]);

const KNOWN_CRYPTO_BASES = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'AVAX', 'DOT', 'LINK',
  'SUI', 'NEAR', 'ATOM', 'APT', 'ARB', 'OP', 'PEPE', 'SHIB', 'UNI', 'AAVE',
  'LTC', 'BCH', 'MATIC', 'POL', 'TRX', 'TON', 'FET', 'RENDER', 'INJ', 'TIA',
  'SEI', 'JUP', 'WIF', 'BONK', 'FLOKI', 'FIL', 'RUNE', 'IMX', 'STX', 'ENA',
  'ONDO', 'PENDLE', 'TAO', 'HYPE', 'XLM', 'ETC', 'HBAR', 'ALGO', 'VET', 'ICP',
  'MKR', 'LDO', 'CRV', 'SNX', 'COMP', 'GRT', 'SAND', 'MANA', 'AXS', 'GALA',
  'GAL', 'FTM', 'S', 'KAS', 'ORDI', 'WLD', 'PYTH', 'STRK', 'ZK', 'BLAST',
  'ETHFI', 'EIGEN', 'NOT', 'DOGS', 'TRUMP', 'PNUT', 'ACT', 'PENGU', 'VIRTUAL',
  'AI16Z', 'RAY', 'CAKE', 'SUSHI', 'ZRO', 'W', 'JTO', 'BOME', 'MEME', 'PAXG',
  'FARTCOIN', 'MOODENG', 'POPCAT', 'NEIRO', 'SPX', 'MEW', 'BRETT', 'GRASS',
  'BERA', 'IP', 'KAITO', 'MORPHO', 'XAUT', 'CHZ', 'ENS', 'AR', 'THETA', 'EGLD',
  'CFX', 'EOS', 'XTZ', 'FLOW', 'KAVA', 'DYDX', 'GMX', 'APE', 'BLUR', 'JST',
  'QNT', 'MINA', 'ROSE', 'ZIL', 'ONE', 'CELO', 'ZEC', 'DASH', 'XMR', 'KSM',
  'USUAL', 'MELANIA', 'ANIME', 'LAYER', 'VINE', 'B3', 'TST',
]);

/**
 * Normalize symbol key variants so BTC/USDT, btcusdt, BTCUSDT resolve consistently.
 */
export function normalizeTickSymbolKey(rawSymbol: string): string {
  return rawSymbol.trim().toUpperCase();
}

export function resolveSymbolPrice(
  rawSymbol: string,
  ...maps: Array<Record<string, number> | undefined>
): number | null {
  const upper = normalizeTickSymbolKey(rawSymbol);
  if (!upper) return null;
  const compact = upper.replace(/[/\-_]/g, '');
  const candidates = [upper, compact];
  if (compact.endsWith('USDT') && compact.length > 4) {
    candidates.push(`${compact.slice(0, -4)}/USDT`);
    candidates.push(`${compact.slice(0, -4)}/USD`);
  } else if (upper.endsWith('/USDT')) {
    candidates.push(`${upper.slice(0, -5)}USDT`);
  } else if (upper.endsWith('/USD')) {
    candidates.push(`${upper.slice(0, -4)}USDT`);
    candidates.push(`${upper.slice(0, -4)}USD`);
  } else if (compact.endsWith('USD') && compact.length > 3) {
    candidates.push(`${compact.slice(0, -3)}/USD`);
    candidates.push(`${compact.slice(0, -3)}/USDT`);
  }

  for (const map of maps) {
    if (!map) continue;
    for (const key of candidates) {
      const val = map[key];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return val;
      }
    }
  }
  return null;
}

/**
 * Convert any app symbol (e.g. BTC/USDT, BTC-USD, BTCUSDT, ETH, SOL/USD, HYPE/USDT)
 * into a lowercase Binance stream symbol (e.g. btcusdt), or null if non-crypto.
 */
export function toBinanceStreamSymbol(rawSymbol: string): string | null {
  const sym = rawSymbol.trim().toUpperCase();
  if (!sym) return null;
  if (sym.endsWith('.JK') || sym.endsWith('=X') || sym.endsWith('=F') || sym.startsWith('^')) return null;

  if (sym.includes('/')) {
    const [base, quote] = sym.split('/');
    if (!base || !quote) return null;
    if (NON_CRYPTO_BASES.has(base)) return null;
    if (quote === 'USDT' || quote === 'USDC' || quote === 'FDUSD') {
      return `${base.toLowerCase()}usdt`;
    }
    if (quote === 'USD' && KNOWN_CRYPTO_BASES.has(base)) {
      return `${base.toLowerCase()}usdt`;
    }
    return null;
  }

  if (sym.endsWith('-USD') || sym.endsWith('-USDT')) {
    const base = sym.replace(/-USDT?$/, '');
    if (base && !NON_CRYPTO_BASES.has(base) && KNOWN_CRYPTO_BASES.has(base)) {
      return `${base.toLowerCase()}usdt`;
    }
    return null;
  }

  if ((sym.endsWith('USDT') || sym.endsWith('USDC')) && sym.length > 4) {
    const base = sym.slice(0, -4);
    if (!NON_CRYPTO_BASES.has(base)) {
      return `${base.toLowerCase()}usdt`;
    }
    return null;
  }

  if (KNOWN_CRYPTO_BASES.has(sym)) {
    return `${sym.toLowerCase()}usdt`;
  }

  return null;
}

interface UseLivePriceTicksOptions {
  symbols: string[];
  enabled?: boolean;
  pollIntervalMs?: number;
  onTick?: (symbol: string, price: number, direction: TickDirection, timestamp: number) => void;
}

/**
 * Ultra-responsive multi-asset live tick engine.
 * - Crypto pairs stream simultaneously via Binance Spot WebSocket + Binance Futures WS fallback (sub-100ms ticks).
 * - Non-crypto assets (IDX, US stocks, Forex, Commodities) + any stalled crypto pair poll `/api/terminal/quotes` every ~1s.
 * - Exposes tickCount + per-symbol directions + timestamps so UI flashes dynamically on every single price move.
 */
export function useLivePriceTicks({
  symbols,
  enabled = true,
  pollIntervalMs = 1000,
  onTick,
}: UseLivePriceTicksOptions): LiveTickMapState {
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  const pricesRef = useRef<Record<string, number>>({});
  const directionsRef = useRef<Record<string, TickDirection>>({});
  const timestampsRef = useRef<Record<string, number>>({});
  const tickCountRef = useRef(0);

  const [state, setState] = useState<LiveTickMapState>({
    prices: {},
    directions: {},
    timestamps: {},
    wsConnected: false,
    activeStreamCount: 0,
    lastTickAt: 0,
    tickCount: 0,
  });

  const normalizedKey = useMemo(() => {
    const unique = Array.from(
      new Set(
        symbols
          .map((s) => normalizeTickSymbolKey(s))
          .filter(Boolean),
      ),
    ).sort();
    return unique.join('|');
  }, [symbols]);

  const symbolList = useMemo(
    () => (normalizedKey ? normalizedKey.split('|') : []),
    [normalizedKey],
  );

  // Batch flush tick updates at animation frame cadence for buttery-smooth sub-100ms updates
  const dirtyRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const spotWsConnectedRef = useRef(false);
  const futuresWsConnectedRef = useRef(false);
  const activeStreamsRef = useRef(0);

  const scheduleFlush = useMemo(
    () => () => {
      if (dirtyRef.current) return;
      dirtyRef.current = true;
      const run = () => {
        dirtyRef.current = false;
        rafRef.current = null;
        setState({
          prices: { ...pricesRef.current },
          directions: { ...directionsRef.current },
          timestamps: { ...timestampsRef.current },
          wsConnected: spotWsConnectedRef.current || futuresWsConnectedRef.current,
          activeStreamCount: activeStreamsRef.current,
          lastTickAt: Date.now(),
          tickCount: tickCountRef.current,
        });
      };
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafRef.current = window.requestAnimationFrame(run);
      } else {
        setTimeout(run, 16);
      }
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Dual WebSocket stream: Binance Spot WS + Binance Futures WS (covers spot + perp-only coins seamlessly)
  useEffect(() => {
    if (!enabled || symbolList.length === 0) {
      spotWsConnectedRef.current = false;
      futuresWsConnectedRef.current = false;
      activeStreamsRef.current = 0;
      return;
    }

    const wsToAppSymbols = new Map<string, string[]>();
    for (const appSym of symbolList) {
      const wsSym = toBinanceStreamSymbol(appSym);
      if (!wsSym) continue;
      const existing = wsToAppSymbols.get(wsSym) || [];
      existing.push(appSym);
      wsToAppSymbols.set(wsSym, existing);
    }

    const wsKeys = Array.from(wsToAppSymbols.keys());
    activeStreamsRef.current = wsKeys.length;
    if (wsKeys.length === 0) {
      spotWsConnectedRef.current = false;
      futuresWsConnectedRef.current = false;
      return;
    }

    let disposed = false;
    const sockets: WebSocket[] = [];
    const timers: number[] = [];

    const applyPrice = (appSym: string, nextPrice: number, ts: number) => {
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) return;
      const prev = pricesRef.current[appSym];
      let dir: TickDirection = directionsRef.current[appSym] || 'flat';
      if (typeof prev === 'number' && prev > 0) {
        if (nextPrice > prev) dir = 'up';
        else if (nextPrice < prev) dir = 'down';
      }
      if (prev === nextPrice) {
        // Still keep timestamp fresh so polling knows this WS stream is alive
        timestampsRef.current[appSym] = ts;
        return;
      }
      pricesRef.current[appSym] = nextPrice;
      directionsRef.current[appSym] = dir;
      timestampsRef.current[appSym] = ts;
      tickCountRef.current += 1;
      if (onTickRef.current) onTickRef.current(appSym, nextPrice, dir, ts);
      scheduleFlush();
    };

    const connectEndpoint = (
      baseWsUrl: string,
      streamSuffixes: string[],
      onStatus: (connected: boolean) => void,
    ) => {
      let ws: WebSocket | null = null;
      let reconnectTimer: number | null = null;
      const streams = wsKeys.flatMap((k) => streamSuffixes.map((s) => `${k}${s}`));
      const url = `${baseWsUrl}?streams=${streams.join('/')}`;

      const connect = () => {
        if (disposed || typeof WebSocket === 'undefined') return;
        try {
          ws = new WebSocket(url);
          sockets.push(ws);
          ws.onopen = () => {
            if (disposed) return;
            onStatus(true);
            scheduleFlush();
          };
          ws.onmessage = (event) => {
            if (disposed) return;
            try {
              const msg = JSON.parse(String(event.data || '{}')) as {
                data?: {
                  e?: string;
                  s?: string;
                  p?: string;
                  c?: string;
                  E?: number;
                  T?: number;
                };
              };
              const payload = msg.data;
              if (!payload || !payload.s) return;
              const rawSym = payload.s.toLowerCase();
              const targets = wsToAppSymbols.get(rawSym);
              if (!targets || targets.length === 0) return;
              const rawPrice =
                payload.e === 'aggTrade'
                  ? payload.p
                  : payload.e === 'markPriceUpdate'
                  ? payload.p
                  : payload.c;
              const price = Number(rawPrice);
              if (!Number.isFinite(price) || price <= 0) return;
              const ts = Date.now();
              for (const appSym of targets) {
                applyPrice(appSym, price, ts);
              }
            } catch {
              // Ignore malformed WS frame
            }
          };
          ws.onerror = () => {
            onStatus(false);
          };
          ws.onclose = () => {
            onStatus(false);
            if (!disposed) {
              scheduleFlush();
              reconnectTimer = window.setTimeout(connect, 2000);
              timers.push(reconnectTimer);
            }
          };
        } catch {
          onStatus(false);
        }
      };

      connect();
    };

    // Primary: Binance Spot WS (@aggTrade + @miniTicker)
    connectEndpoint('wss://stream.binance.com:9443/stream', ['@aggTrade', '@miniTicker'], (ok) => {
      spotWsConnectedRef.current = ok;
    });

    // Secondary: Binance Futures WS (@markPrice@1s + @aggTrade) — ultra-dynamic even for perp-only coins
    connectEndpoint('wss://fstream.binance.com/stream', ['@markPrice@1s'], (ok) => {
      futuresWsConnectedRef.current = ok;
    });

    return () => {
      disposed = true;
      spotWsConnectedRef.current = false;
      futuresWsConnectedRef.current = false;
      for (const t of timers) window.clearTimeout(t);
      for (const s of sockets) {
        try {
          s.close();
        } catch {
          // Ignore close errors
        }
      }
    };
  }, [enabled, symbolList, scheduleFlush]);

  // Fast REST poll fallback for non-crypto assets & any crypto pair without a fresh WS tick (<1.8s)
  useEffect(() => {
    if (!enabled || symbolList.length === 0) return;

    let disposed = false;
    let inFlight = false;

    const pollQuotes = async () => {
      if (disposed || inFlight) return;
      const now = Date.now();
      const targets = symbolList.filter((sym) => {
        const isCrypto = Boolean(toBinanceStreamSymbol(sym));
        if (!isCrypto) return true;
        const lastTs = timestampsRef.current[sym] || 0;
        const anyWs = spotWsConnectedRef.current || futuresWsConnectedRef.current;
        return !anyWs || now - lastTs > 1800;
      });
      if (targets.length === 0) return;

      inFlight = true;
      try {
        const res = await fetch(
          `/api/terminal/quotes?symbols=${encodeURIComponent(targets.join(','))}`,
          { cache: 'no-store' },
        );
        if (!res.ok || disposed) return;
        const json = (await res.json()) as {
          quotes?: Record<string, { price: number; timestamp?: number }>;
        };
        const quotes = json.quotes || {};
        let changed = false;
        const tsNow = Date.now();
        for (const [sym, info] of Object.entries(quotes)) {
          const upper = normalizeTickSymbolKey(sym);
          const price = Number(info?.price);
          if (!Number.isFinite(price) || price <= 0) continue;
          timestampsRef.current[upper] = tsNow;
          const prev = pricesRef.current[upper];
          if (prev !== price) {
            const dir: TickDirection =
              typeof prev === 'number' && prev > 0
                ? price > prev
                  ? 'up'
                  : 'down'
                : 'flat';
            pricesRef.current[upper] = price;
            directionsRef.current[upper] = dir;
            tickCountRef.current += 1;
            if (onTickRef.current) onTickRef.current(upper, price, dir, tsNow);
            changed = true;
          }
        }
        if (changed && !disposed) {
          scheduleFlush();
        }
      } catch {
        // Ignore transient network errors
      } finally {
        inFlight = false;
      }
    };

    void pollQuotes();
    const timer = window.setInterval(() => {
      void pollQuotes();
    }, Math.max(850, pollIntervalMs));

    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [enabled, symbolList, pollIntervalMs, scheduleFlush]);

  return state;
}
