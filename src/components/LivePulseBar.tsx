import React, { useEffect, useState } from 'react';
import { Activity, MessageSquare, TrendingDown, TrendingUp } from 'lucide-react';
import { useWorkspaceSettings } from '../utils/i18n';
import { ScrollableSubMenu } from './ScrollableSubMenu';

interface MarketPulseItem {
  symbol: string;
  label: string;
  price: number;
  changePct: number;
  currency: string;
}

interface LivePulseBarProps {
  onSelectTicker: (symbol: string) => void;
  onOpenCommunity: () => void;
  unreadThreads: number;
  secondsToNextAiThread: number;
  isAdmin?: boolean;
}

function formatPulsePrice(price: number, currency: string): string {
  if (!Number.isFinite(price) || price <= 0) return '-';
  if (currency === 'IDR') {
    if (price < 1) return `Rp${price.toFixed(4)}`;
    return `Rp${Math.round(price).toLocaleString('id-ID')}`;
  }
  if (price >= 1000) {
    return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  }
  if (price >= 10) {
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (price >= 0.01) {
    return `$${price.toFixed(4)}`;
  }
  if (price >= 0.0001) {
    return `$${price.toFixed(6)}`;
  }
  return `$${price.toFixed(8)}`;
}

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LivePulseBar: React.FC<LivePulseBarProps> = ({
  onSelectTicker,
  onOpenCommunity,
  unreadThreads,
  secondsToNextAiThread,
  isAdmin = false,
}) => {
  const { language } = useWorkspaceSettings();
  const [items, setItems] = useState<MarketPulseItem[]>([]);

  useEffect(() => {
    let active = true;
    const loadPulse = async () => {
      try {
        const res = await fetch('/api/market-pulse');
        if (!res.ok) return;
        const data = (await res.json()) as { items?: MarketPulseItem[] };
        if (active && Array.isArray(data.items) && data.items.length > 0) {
          setItems(data.items);
        }
      } catch {
        // Keep last valid quotes silently
      }
    };
    void loadPulse();
    const interval = setInterval(() => void loadPulse(), 25_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="w-full border-b border-slate-200 dark:border-slate-800/90 bg-slate-50/90 dark:bg-[#080b11]/95 px-3 sm:px-6">
      <div className="max-w-[1440px] mx-auto h-9 flex items-center gap-3 overflow-hidden">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          <Activity className="w-3.5 h-3.5 text-emerald-500" />
          <span className="hidden sm:inline">
            {language === 'en' ? 'Live Pulse' : 'Pasar Live'}
          </span>
        </div>

        <ScrollableSubMenu
          ariaLabel="Ticker pasar live"
          className="flex-1 min-w-0"
          trackClassName="gap-1.5 py-1"
        >
          {items.map((item) => {
            const isUp = item.changePct >= 0;
            return (
              <button
                key={item.symbol}
                type="button"
                onClick={() => onSelectTicker(item.symbol)}
                title={
                  language === 'en'
                    ? `Open ${item.symbol} in Demo Trading`
                    : `Buka ${item.symbol} di Trading Demo`
                }
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[11px]"
              >
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {item.label}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {formatPulsePrice(item.price, item.currency)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono font-semibold tabular-nums ${
                    isUp
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isUp ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  )}
                  {isUp ? '+' : ''}
                  {item.changePct.toFixed(2)}%
                </span>
              </button>
            );
          })}
        </ScrollableSubMenu>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenCommunity}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/60 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title={
              language === 'en'
                ? 'Open AI & Trader Community'
                : 'Buka Forum Komunitas & Thread AI'
            }
          >
            <MessageSquare className="w-3 h-3 text-emerald-500" />
            <span className="font-mono tabular-nums">
              AI Thread {formatCountdown(secondsToNextAiThread)}
            </span>
            {unreadThreads > 0 && (
              <span className="px-1.5 py-px rounded bg-emerald-600 text-white text-[10px] font-bold font-mono tabular-nums">
                +{unreadThreads}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
