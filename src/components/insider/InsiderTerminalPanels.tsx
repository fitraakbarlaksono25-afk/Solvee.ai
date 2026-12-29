import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Flame,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  InsiderCompanyDeepDive,
  InsiderSectorFlow,
  InsiderTickerSummary,
  InsiderTransactionRecord,
  InsiderTxKind,
} from '../../types/insider';

export function formatUsdCompact(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatSharesCompact(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${abs.toLocaleString('en-US')}`;
}

export function getTxBadgeMeta(kind: InsiderTxKind): {
  short: string;
  label: string;
  cls: string;
  tone: 'bull' | 'bear' | 'neutral';
} {
  switch (kind) {
    case 'OPEN_BUY':
      return {
        short: 'P · BUY',
        label: 'Open Market Buy',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
        tone: 'bull',
      };
    case 'AUTO_BUY':
      return {
        short: 'P* · AUTO',
        label: 'Automatic Buy (10b5-1)',
        cls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35',
        tone: 'bull',
      };
    case 'OPEN_SELL':
      return {
        short: 'S · SELL',
        label: 'Open Market Sell',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
        tone: 'bear',
      };
    case 'AUTO_SELL':
      return {
        short: 'S* · 10b5-1',
        label: 'Automatic Sell (10b5-1)',
        cls: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35',
        tone: 'bear',
      };
    case 'OPTION_EXERCISE':
      return {
        short: 'M · OPTION',
        label: 'Option Exercise',
        cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
        tone: 'neutral',
      };
    case 'NON_OPEN_ACQ':
      return {
        short: 'A · GRANT',
        label: 'Non-Open Acquisition',
        cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35',
        tone: 'neutral',
      };
    case 'NON_OPEN_DISP':
      return {
        short: 'D · DISP',
        label: 'Non-Open Disposition',
        cls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/35',
        tone: 'neutral',
      };
    default:
      return {
        short: 'X · OTHER',
        label: 'Filing Transaction',
        cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        tone: 'neutral',
      };
  }
}

export function exportInsiderCsv(filename: string, rows: InsiderTransactionRecord[]) {
  const header = [
    'Date',
    'Symbol',
    'Company',
    'Sector',
    'Insider',
    'Relation',
    'FormCode',
    'TransactionType',
    'Ownership',
    'SharesTraded',
    'PriceUsd',
    'TotalValueUsd',
    'SharesHeldAfter',
    'StakeChangePct',
    'Url',
  ].join(',');
  const body = rows.map((r) =>
    [
      r.tradeDateIso,
      r.symbol,
      `"${r.companyName.replace(/"/g, '""')}"`,
      `"${r.sector}"`,
      `"${r.insiderName.replace(/"/g, '""')}"`,
      `"${r.relation}"`,
      r.formCode,
      `"${r.transactionTypeRaw}"`,
      r.ownershipType,
      r.sharesTraded,
      r.pricePerShare.toFixed(2),
      r.totalValueUsd.toFixed(2),
      r.sharesHeldAfter,
      r.stakeChangePct.toFixed(2),
      r.profileUrl,
    ].join(','),
  );
  const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

type TapeSortKey = 'date' | 'value' | 'shares' | 'stake';
type TapeTxFilter = 'all' | 'buys' | 'open_sell' | 'auto_sell' | 'options' | 'grants';

export const InsiderTapeTable: React.FC<{
  transactions: InsiderTransactionRecord[];
  isLoading: boolean;
  onSelectTx: (tx: InsiderTransactionRecord) => void;
  onInspectSymbol: (symbol: string) => void;
  onTradeTicker?: (symbol: string) => void;
  onAnalyzeTicker: (symbol: string) => void;
  onOpenCodeGuide: () => void;
}> = ({
  transactions,
  isLoading,
  onSelectTx,
  onInspectSymbol,
  onTradeTicker,
  onAnalyzeTicker,
  onOpenCodeGuide,
}) => {
  const [txFilter, setTxFilter] = useState<TapeTxFilter>('all');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [minUsd, setMinUsd] = useState<number>(0);
  const [execOnly, setExecOnly] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [sortKey, setSortKey] = useState<TapeSortKey>('date');
  const [sortDesc, setSortDesc] = useState<boolean>(true);

  const sectors = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.sector))).sort(),
    [transactions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (txFilter === 'buys' && tx.txKind !== 'OPEN_BUY' && tx.txKind !== 'AUTO_BUY') return false;
      if (txFilter === 'open_sell' && tx.txKind !== 'OPEN_SELL') return false;
      if (txFilter === 'auto_sell' && tx.txKind !== 'AUTO_SELL') return false;
      if (txFilter === 'options' && tx.txKind !== 'OPTION_EXERCISE') return false;
      if (txFilter === 'grants' && tx.txKind !== 'NON_OPEN_ACQ' && tx.txKind !== 'NON_OPEN_DISP') return false;
      if (sectorFilter !== 'all' && tx.sector !== sectorFilter) return false;
      if (execOnly && !tx.isExecutive) return false;
      if (minUsd > 0 && tx.totalValueUsd < minUsd) return false;
      if (!q) return true;
      return (
        tx.symbol.toLowerCase().includes(q) ||
        tx.companyName.toLowerCase().includes(q) ||
        tx.insiderName.toLowerCase().includes(q) ||
        tx.relation.toLowerCase().includes(q) ||
        tx.transactionTypeRaw.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let diff = 0;
      if (sortKey === 'date') diff = a.tradeDateIso.localeCompare(b.tradeDateIso);
      else if (sortKey === 'value') diff = a.totalValueUsd - b.totalValueUsd;
      else if (sortKey === 'shares') diff = a.sharesTraded - b.sharesTraded;
      else diff = Math.abs(a.stakeChangePct) - Math.abs(b.stakeChangePct);
      return sortDesc ? -diff : diff;
    });
  }, [transactions, txFilter, sectorFilter, execOnly, minUsd, query, sortKey, sortDesc]);

  const toggleSort = (k: TapeSortKey) => {
    if (sortKey === k) setSortDesc((v) => !v);
    else {
      setSortKey(k);
      setSortDesc(true);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-500" />
              <span>SEC Form 4 Live Insider Tape</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Transaksi resmi direksi, eksekutif C-Suite, dan pemegang saham ≥10% (klik baris untuk rincian lengkap atau ticker untuk membuka 13F).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onOpenCodeGuide}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-500" />
              <span>Kode Form 4</span>
            </button>
            <button
              type="button"
              onClick={() => exportInsiderCsv('insider_form4_tape.csv', filtered)}
              disabled={filtered.length === 0}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({filtered.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'buys', label: 'Buy (P / P*)' },
              { id: 'open_sell', label: 'Open Sell (S)' },
              { id: 'auto_sell', label: '10b5-1 (S*)' },
              { id: 'options', label: 'Option (M)' },
              { id: 'grants', label: 'Grant / Disp (A/D)' },
            ] as Array<{ id: TapeTxFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTxFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                txFilter === f.id
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExecOnly((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
              execOnly
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            C-Suite / Officer
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari ticker (NVDA), nama insider, jabatan..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">Semua Sektor</option>
            {sectors.map((sec) => (
              <option key={sec} value={sec}>{sec}</option>
            ))}
          </select>
          <select
            value={minUsd}
            onChange={(e) => setMinUsd(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
          >
            <option value={0}>Semua Nilai ($)</option>
            <option value={100_000}>≥ $100K</option>
            <option value={1_000_000}>≥ $1M</option>
            <option value={5_000_000}>≥ $5M</option>
            <option value={10_000_000}>≥ $10M</option>
          </select>
        </div>
      </div>

      {/* Dense Institutional Table */}
      <div className="overflow-x-auto">
        {isLoading && transactions.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            <span>Menarik transaksi Form 4 terbaru lintas bursa AS...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Tidak ada transaksi Form 4 yang cocok dengan filter saat ini.
          </div>
        ) : (
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500">
              <tr>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                    Tgl <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Ticker</th>
                <th className="py-2.5 px-3">Nama Insider &amp; Jabatan</th>
                <th className="py-2.5 px-3">Kode / Tipe</th>
                <th className="py-2.5 px-2 text-center">Own</th>
                <th className="py-2.5 px-3 text-right">
                  <button type="button" onClick={() => toggleSort('shares')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                    Shares <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Harga</th>
                <th className="py-2.5 px-3 text-right">
                  <button type="button" onClick={() => toggleSort('value')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                    Nilai ($) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Sisa Saham</th>
                <th className="py-2.5 px-3 text-right">
                  <button type="button" onClick={() => toggleSort('stake')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                    Δ Stake <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.slice(0, 120).map((tx) => {
                const badge = getTxBadgeMeta(tx.txKind);
                const isBuy = badge.tone === 'bull';
                const isSell = badge.tone === 'bear';
                const isWhaleSize = tx.totalValueUsd >= 5_000_000;
                return (
                  <tr
                    key={tx.id}
                    onClick={() => onSelectTx(tx)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      isBuy ? 'bg-emerald-500/[0.03]' : isWhaleSize && isSell ? 'bg-rose-500/[0.03]' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {tx.tradeDate}
                    </td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onInspectSymbol(tx.symbol)}
                        className="text-left group cursor-pointer"
                        title={`Buka Deep Dive & 13F ${tx.symbol}`}
                      >
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                          {tx.symbol}
                        </div>
                        <div className="text-[10px] text-slate-400">{tx.sector}</div>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 max-w-[210px]">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.insiderName}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {tx.relation}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${badge.cls}`}>
                        {badge.short}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[10px] text-slate-500">
                      {tx.ownershipType.startsWith('I') ? 'IND' : 'DIR'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {tx.sharesTraded.toLocaleString('en-US')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {tx.pricePerShare > 0 ? `$${tx.pricePerShare.toFixed(2)}` : '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                      isBuy ? 'text-emerald-600 dark:text-emerald-400' : isSell ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'
                    }`}>
                      {tx.totalValueUsd > 0 ? formatUsdCompact(tx.totalValueUsd) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatSharesCompact(tx.sharesHeldAfter)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                      tx.stakeChangePct > 0 ? 'text-emerald-600 dark:text-emerald-400' : tx.stakeChangePct < 0 ? 'text-rose-500' : 'text-slate-400'
                    }`}>
                      {tx.stakeChangePct > 0 ? '+' : ''}{tx.stakeChangePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        {onTradeTicker && (
                          <button
                            type="button"
                            onClick={() => onTradeTicker(tx.symbol)}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-mono font-bold cursor-pointer"
                          >
                            Trade
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onAnalyzeTicker(tx.symbol)}
                          className="px-2 py-1 rounded border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold hover:bg-emerald-500/10 cursor-pointer"
                        >
                          Analisa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {filtered.length > 120 && (
        <div className="px-4 py-2 text-[11px] font-mono text-slate-500 border-t border-slate-100 dark:border-slate-800">
          Menampilkan 120 transaksi terbaru dari {filtered.length} hasil (gunakan Export CSV untuk seluruh data).
        </div>
      )}
    </section>
  );
};

export const InsiderClustersPanel: React.FC<{
  tickerSummaries: InsiderTickerSummary[];
  sectorFlow: InsiderSectorFlow[];
  onInspectSymbol: (symbol: string) => void;
}> = ({ tickerSummaries, sectorFlow, onInspectSymbol }) => {
  const topBuyers = useMemo(
    () =>
      [...tickerSummaries]
        .sort((a, b) => b.openBuyValueUsd - a.openBuyValueUsd || b.buyRatioPct - a.buyRatioPct)
        .slice(0, 8),
    [tickerSummaries],
  );
  const topSellers = useMemo(
    () =>
      [...tickerSummaries]
        .sort((a, b) => b.sellValueUsd - a.sellValueUsd)
        .slice(0, 8),
    [tickerSummaries],
  );
  const maxBuyVal = Math.max(1, ...topBuyers.map((t) => t.openBuyValueUsd));
  const maxSellVal = Math.max(1, ...topSellers.map((t) => t.sellValueUsd));

  const clusterBadge = (lbl: InsiderTickerSummary['clusterLabel']) => {
    switch (lbl) {
      case 'CLUSTER BUY':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
      case 'ACCUMULATION':
        return 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35';
      case 'HEAVY SELL':
        return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
      case 'DISTRIBUTION':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Net Buying vs Top Selling Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <span>Top Akumulasi / Pembelian Insider</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">Open + Auto Buy</span>
          </div>
          <div className="space-y-2.5">
            {topBuyers.map((t) => {
              const w = Math.max(4, (t.openBuyValueUsd / maxBuyVal) * 100);
              return (
                <button
                  key={t.symbol}
                  type="button"
                  onClick={() => onInspectSymbol(t.symbol)}
                  className="w-full text-left space-y-1 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{t.symbol}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold ${clusterBadge(t.clusterLabel)}`}>
                        {t.clusterLabel}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                        {t.buys3m}B / {t.sells3m}S (3M)
                      </span>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                      {t.openBuyValueUsd > 0 ? formatUsdCompact(t.openBuyValueUsd) : `${t.buys3m} buys`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${w}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-rose-500" />
              <span>Top Penjualan / Distribusi Insider</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">Open + 10b5-1 Sell</span>
          </div>
          <div className="space-y-2.5">
            {topSellers.map((t) => {
              const w = Math.max(4, (t.sellValueUsd / maxSellVal) * 100);
              return (
                <button
                  key={t.symbol}
                  type="button"
                  onClick={() => onInspectSymbol(t.symbol)}
                  className="w-full text-left space-y-1 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{t.symbol}</span>
                      <span className="text-[10px] text-slate-400">{t.distinctSellers} insider</span>
                      <span className="text-[10px] text-slate-400 hidden sm:inline">({t.buys3m}B / {t.sells3m}S 3M)</span>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                      {formatUsdCompact(t.sellValueUsd)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${w}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Sector Insider Flow Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500" />
            <span>Arus Dana Insider per Sektor (USD)</span>
          </h3>
          <span className="text-[11px] text-slate-500">Agregasi transaksi Form 4 lintas {tickerSummaries.length} emiten likuid</span>
        </div>
        <table className="w-full text-xs font-mono tabular-nums text-left">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-sans">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Sektor</th>
              <th className="py-2.5 px-3 text-right">Filing</th>
              <th className="py-2.5 px-3 text-right">Buy / Sell</th>
              <th className="py-2.5 px-3 text-right">Nilai Beli</th>
              <th className="py-2.5 px-3 text-right">Nilai Jual</th>
              <th className="py-2.5 px-3 text-right">Net Flow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sectorFlow.map((s) => (
              <tr key={s.sector} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-slate-100">{s.sector}</td>
                <td className="py-2.5 px-3 text-right text-slate-500">{s.txCount}</td>
                <td className="py-2.5 px-3 text-right">
                  <span className="text-emerald-600 dark:text-emerald-400">{s.buyCount}</span>
                  <span className="text-slate-400"> / </span>
                  <span className="text-rose-500">{s.sellCount}</span>
                </td>
                <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400">{formatUsdCompact(s.buyValueUsd)}</td>
                <td className="py-2.5 px-3 text-right text-rose-500">{formatUsdCompact(s.sellValueUsd)}</td>
                <td className={`py-2.5 px-3 text-right font-bold ${s.netValueUsd >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {s.netValueUsd >= 0 ? '+' : ''}{formatUsdCompact(s.netValueUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Ticker Summary Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Users className="w-4 h-4 text-sky-500" />
          <span>Matriks Sentimen Insider 3 Bulan &amp; 12 Bulan per Emiten</span>
        </h3>
        <table className="w-full text-xs font-mono tabular-nums text-left whitespace-nowrap">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-sans">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Emiten</th>
              <th className="py-2.5 px-3">Status Sinyal</th>
              <th className="py-2.5 px-3 text-right">3M (B/S)</th>
              <th className="py-2.5 px-3 text-right">12M (B/S)</th>
              <th className="py-2.5 px-3 text-right">Net Shares 3M</th>
              <th className="py-2.5 px-3 w-36">Rasio Buy 3M</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {tickerSummaries.map((t) => (
              <tr
                key={t.symbol}
                onClick={() => onInspectSymbol(t.symbol)}
                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900 dark:text-slate-100">{t.symbol}</div>
                  <div className="font-sans text-[10px] text-slate-400">{t.companyName}</div>
                </td>
                <td className="py-2.5 px-3">
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${clusterBadge(t.clusterLabel)}`}>
                    {t.clusterLabel}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <span className="text-emerald-600 dark:text-emerald-400">{t.buys3m}</span> / <span className="text-rose-500">{t.sells3m}</span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <span className="text-emerald-600 dark:text-emerald-400">{t.buys12m}</span> / <span className="text-rose-500">{t.sells12m}</span>
                </td>
                <td className={`py-2.5 px-3 text-right font-semibold ${t.netShares3m >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {t.netShares3m >= 0 ? '+' : ''}{formatSharesCompact(t.netShares3m)}
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-rose-500/30 overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${t.buyRatioPct}%` }} />
                    </div>
                    <span className="text-[10px] w-8 text-right">{t.buyRatioPct}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

const QUICK_TICKERS = ['NVDA', 'AAPL', 'TSLA', 'PLTR', 'META', 'MSFT', 'COIN', 'MSTR', 'AMD', 'JPM', 'LLY', 'AMZN'];

export const InsiderCompanyDeepDivePanel: React.FC<{
  symbol: string;
  data: InsiderCompanyDeepDive | null;
  isLoading: boolean;
  error: string | null;
  onSearchSymbol: (symbol: string) => void;
  onSelectTx: (tx: InsiderTransactionRecord) => void;
  onTradeTicker?: (symbol: string) => void;
  onAnalyzeTicker: (symbol: string) => void;
}> = ({ symbol, data, isLoading, error, onSearchSymbol, onSelectTx, onTradeTicker, onAnalyzeTicker }) => {
  const [input, setInput] = useState<string>(symbol);
  const [subFilter, setSubFilter] = useState<'all' | 'buys' | 'sells'>('all');

  React.useEffect(() => {
    setInput(symbol);
  }, [symbol]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) onSearchSymbol(input.trim().toUpperCase());
  };

  const visibleTx = useMemo(() => {
    if (!data) return [];
    return data.transactions.filter((t) => {
      if (subFilter === 'buys') return t.txKind === 'OPEN_BUY' || t.txKind === 'AUTO_BUY';
      if (subFilter === 'sells') return t.txKind === 'OPEN_SELL' || t.txKind === 'AUTO_SELL';
      return true;
    });
  }, [data, subFilter]);

  return (
    <div className="space-y-5">
      {/* Search Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-500" />
              <span>Insider Deep Dive &amp; Pemegang Institusi 13F</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cek riwayat lengkap Form 4 direksi dan Top 25 Whale Institusi (Vanguard, BlackRock, dll.) untuk saham AS mana pun.
            </p>
          </div>
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value.toUpperCase())}
                placeholder="Mis. NVDA, RKLB, ARM..."
                className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs uppercase w-44"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {isLoading ? 'Memuat...' : 'Cek Ticker'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_TICKERS.map((tk) => (
            <button
              key={tk}
              type="button"
              onClick={() => onSearchSymbol(tk)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border cursor-pointer ${
                symbol === tk
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
              }`}
            >
              {tk}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {isLoading && !data ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
          <span>Menarik data Form 4 &amp; Form 13F untuk {symbol}...</span>
        </div>
      ) : data ? (
        <>
          {/* Summary Header */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-black font-mono text-slate-900 dark:text-white">{data.symbol}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                    {data.signals.convictionLabel}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Sumber: {data.sourceLabel}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onTradeTicker && (
                  <button
                    type="button"
                    onClick={() => onTradeTicker(data.symbol)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Trade {data.symbol}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAnalyzeTicker(data.symbol)}
                  className="px-3 py-1.5 rounded-lg border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer hover:bg-emerald-500/10"
                >
                  Analisa {data.symbol}
                </button>
                <button
                  type="button"
                  onClick={() => exportInsiderCsv(`${data.symbol}_insider_form4.csv`, data.transactions)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
                <div className="font-sans text-[10px] text-slate-500">Institutional Ownership (13F)</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{data.institutionalSummary.ownershipPct}</div>
                <div className="font-sans text-[10px] text-slate-400">Shares out: {data.institutionalSummary.totalSharesOutM}M</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
                <div className="font-sans text-[10px] text-slate-500">Total Value Institusi</div>
                <div className="text-lg font-bold text-sky-600 dark:text-sky-400">{data.institutionalSummary.totalHoldingsValueM}M</div>
                <div className="font-sans text-[10px] text-slate-400">Top {data.institutionalHolders.length} holder</div>
              </div>
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-3">
                <div className="font-sans text-[10px] text-emerald-700 dark:text-emerald-300">Pembelian Insider (40 tx)</div>
                <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{formatUsdCompact(data.signals.buyValueUsd)}</div>
                <div className="font-sans text-[10px] text-emerald-600/80">{data.signals.openBuysCount} tx · {data.signals.distinctBuyers} insider</div>
              </div>
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 p-3">
                <div className="font-sans text-[10px] text-rose-700 dark:text-rose-300">Penjualan Insider (40 tx)</div>
                <div className="text-lg font-bold text-rose-700 dark:text-rose-300">{formatUsdCompact(data.signals.sellValueUsd)}</div>
                <div className="font-sans text-[10px] text-rose-600/80">{data.signals.openSellsCount} open · {data.signals.autoSellsCount} 10b5-1</div>
              </div>
            </div>

            {/* 3M & 12M Activity Matrix */}
            {(data.numberOfTrades.length > 0 || data.numberOfSharesTraded.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full font-mono tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3 text-left">Jumlah Transaksi</th>
                        <th className="py-2 px-3 text-right">3 Bulan</th>
                        <th className="py-2 px-3 text-right">12 Bulan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.numberOfTrades.map((r) => (
                        <tr key={r.label}>
                          <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">{r.label}</td>
                          <td className="py-2 px-3 text-right font-semibold">{r.months3}</td>
                          <td className="py-2 px-3 text-right font-semibold">{r.months12}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full font-mono tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3 text-left">Volume Lembar Saham</th>
                        <th className="py-2 px-3 text-right">3 Bulan</th>
                        <th className="py-2 px-3 text-right">12 Bulan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.numberOfSharesTraded.map((r) => (
                        <tr key={r.label}>
                          <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">{r.label}</td>
                          <td className="py-2 px-3 text-right font-semibold">{r.months3}</td>
                          <td className="py-2 px-3 text-right font-semibold">{r.months12}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Company Insider Transactions */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Riwayat Transaksi Form 4 — {data.symbol} ({visibleTx.length})
              </h3>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-semibold">
                {(['all', 'buys', 'sells'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSubFilter(k)}
                    className={`px-2.5 py-1 cursor-pointer ${
                      subFilter === k ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {k === 'all' ? 'Semua' : k === 'buys' ? 'Buy' : 'Sell'}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Tgl</th>
                    <th className="py-2.5 px-3">Insider &amp; Jabatan</th>
                    <th className="py-2.5 px-3">Tipe</th>
                    <th className="py-2.5 px-3 text-right">Shares</th>
                    <th className="py-2.5 px-3 text-right">Harga</th>
                    <th className="py-2.5 px-3 text-right">Nilai ($)</th>
                    <th className="py-2.5 px-3 text-right">Sisa Saham</th>
                    <th className="py-2.5 px-3 text-right">Δ Stake</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleTx.map((tx) => {
                    const badge = getTxBadgeMeta(tx.txKind);
                    return (
                      <tr key={tx.id} onClick={() => onSelectTx(tx)} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono">{tx.tradeDate}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{tx.insiderName}</div>
                          <div className="text-[10px] text-slate-400">{tx.relation} · {tx.ownershipType}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${badge.cls}`}>{badge.short}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{tx.sharesTraded.toLocaleString('en-US')}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{tx.pricePerShare > 0 ? `$${tx.pricePerShare.toFixed(2)}` : '—'}</td>
                        <td className={`py-2.5 px-3 text-right font-mono font-bold ${badge.tone === 'bull' ? 'text-emerald-600' : badge.tone === 'bear' ? 'text-rose-500' : 'text-slate-500'}`}>
                          {tx.totalValueUsd > 0 ? formatUsdCompact(tx.totalValueUsd) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500">{formatSharesCompact(tx.sharesHeldAfter)}</td>
                        <td className={`py-2.5 px-3 text-right font-mono font-semibold ${tx.stakeChangePct > 0 ? 'text-emerald-600' : tx.stakeChangePct < 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                          {tx.stakeChangePct > 0 ? '+' : ''}{tx.stakeChangePct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Institutional 13F Whale Holders */}
          {data.institutionalHolders.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-500" />
                    <span>Top Pemegang Institusi &amp; Hedge Fund (SEC Form 13F) — {data.symbol}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">Perubahan posisi kuartalan dana institusi terbesar.</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left whitespace-nowrap">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Institusi / Whale</th>
                      <th className="py-2.5 px-3">Tgl Lapor</th>
                      <th className="py-2.5 px-3 text-right">Shares Held</th>
                      <th className="py-2.5 px-3 text-right">Δ Kuartalan</th>
                      <th className="py-2.5 px-3 text-right">% Δ</th>
                      <th className="py-2.5 px-3 text-right">Market Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.institutionalHolders.map((h) => {
                      const pos = h.sharesChange >= 0;
                      return (
                        <tr key={`${h.ownerName}-${h.dateReported}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                            {h.url ? (
                              <a href={h.url} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 inline-flex items-center gap-1">
                                {h.ownerName}
                                <ExternalLink className="w-3 h-3 opacity-50" />
                              </a>
                            ) : (
                              h.ownerName
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{h.dateReported}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{h.sharesHeld.toLocaleString('en-US')}</td>
                          <td className={`py-2.5 px-3 text-right font-mono font-semibold ${pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                            {pos ? '+' : ''}{formatSharesCompact(h.sharesChange)}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono font-semibold ${pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                            {pos ? '+' : ''}{h.sharesChangePct.toFixed(2)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                            {formatUsdCompact(h.marketValueUsd)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
};

export const InsiderTxDetailModal: React.FC<{
  tx: InsiderTransactionRecord | null;
  onClose: () => void;
  onInspectSymbol: (symbol: string) => void;
  onTradeTicker?: (symbol: string) => void;
  onAnalyzeTicker: (symbol: string) => void;
}> = ({ tx, onClose, onInspectSymbol, onTradeTicker, onAnalyzeTicker }) => {
  if (!tx) return null;
  const badge = getTxBadgeMeta(tx.txKind);
  const isBuy = badge.tone === 'bull';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${badge.cls}`}>{badge.short}</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{tx.symbol}</span>
            <span className="text-xs text-slate-500">· {tx.tradeDate}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white">{tx.insiderName}</div>
            <div className="text-xs text-slate-500">{tx.relation} · {tx.companyName} ({tx.ownershipType})</div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-sans text-[10px] text-slate-500">Nilai Total</div>
              <div className={`text-sm font-bold ${isBuy ? 'text-emerald-600' : badge.tone === 'bear' ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                {tx.totalValueUsd > 0 ? formatUsdCompact(tx.totalValueUsd) : '—'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-sans text-[10px] text-slate-500">Jumlah Saham</div>
              <div className="text-sm font-bold">{tx.sharesTraded.toLocaleString('en-US')}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-sans text-[10px] text-slate-500">Harga Eksekusi</div>
              <div className="text-sm font-bold">{tx.pricePerShare > 0 ? `$${tx.pricePerShare.toFixed(2)}` : '—'}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-sans text-[10px] text-slate-500">Δ Kepemilikan</div>
              <div className={`text-sm font-bold ${tx.stakeChangePct >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                {tx.stakeChangePct > 0 ? '+' : ''}{tx.stakeChangePct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
            <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Interpretasi Desk Insider Trading
            </div>
            <p className="leading-relaxed">
              {tx.txKind === 'OPEN_BUY'
                ? 'Pembelian pasar terbuka (Kode P) dengan uang pribadi merupakan sinyal keyakinan tertinggi dari insider — terlebih bila diikuti oleh beberapa eksekutif lain (Cluster Buy).'
                : tx.txKind === 'AUTO_SELL'
                  ? 'Penjualan otomatis terjadwal (Rule 10b5-1) biasanya direncanakan jauh sebelumnya untuk diversifikasi/likuiditas pribadi sehingga bobot bearish-nya jauh lebih rendah dibanding penjualan diskresioner.'
                  : tx.txKind === 'OPEN_SELL'
                    ? 'Penjualan pasar terbuka diskresioner (Kode S). Cek apakah nilai transaksi besar dibanding total saham tersisa dan apakah terjadi bersamaan dengan insider lain.'
                    : tx.txKind === 'OPTION_EXERCISE'
                      ? 'Eksekusi opsi kompensasi (Kode M). Perhatikan apakah saham langsung dijual atau ditahan sebagai tambahan kepemilikan jangka panjang.'
                      : 'Transaksi non-pasar terbuka (hibah/vesting/pajak). Umumnya bersifat administratif kompensasi, bukan sinyal beli/jual arah pasar.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <a
              href={tx.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Sumber Resmi
            </a>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInspectSymbol(tx.symbol);
                }}
                className="px-3 py-2 rounded-lg border border-sky-500/35 text-sky-600 dark:text-sky-400 text-xs font-semibold cursor-pointer"
              >
                Lihat 13F {tx.symbol}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAnalyzeTicker(tx.symbol);
                }}
                className="px-3 py-2 rounded-lg border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                Analisa
              </button>
              {onTradeTicker && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTradeTicker(tx.symbol);
                  }}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {isBuy ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  Trade
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const InsiderCodeGuideModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  if (!open) return null;
  const rows = [
    { code: 'P', title: 'Open Market Purchase', desc: 'Insider membeli saham langsung di pasar dengan uang pribadi. Sinyal bullish paling kuat.' },
    { code: 'P*', title: 'Automatic Buy (10b5-1)', desc: 'Pembelian otomatis sesuai jadwal rencana Rule 10b5-1 yang telah didaftarkan sebelumnya.' },
    { code: 'S', title: 'Open Market Sale', desc: 'Penjualan saham diskresioner di pasar terbuka. Pantau besaran Δ Stake & jumlah penjual.' },
    { code: 'S*', title: 'Automatic Sell (10b5-1)', desc: 'Penjualan rutin terjadwal untuk likuiditas/diversifikasi eksekutif. Bobot bearish lebih ringan.' },
    { code: 'M', title: 'Option Exercise', desc: 'Eksekusi opsi saham karyawan (ESOP/ISO/NSO). Netral sampai dikonfirmasi apakah ditahan atau dijual.' },
    { code: 'A / D', title: 'Award / Disposition', desc: 'Hibah RSU/saham dari perusahaan atau pemotongan saham non-pasar terbuka.' },
    { code: '8-K', title: 'Material Event', desc: 'Laporan fakta material mendesak: M&A, ganti CEO, kontrak besar, gugatan, atau revisi panduan laba.' },
    { code: '13D', title: 'Activist Whale >5%', desc: 'Pembelian ≥5% saham oleh hedge fund/whale dengan niat aktif mempengaruhi strategi perusahaan.' },
    { code: '13F', title: 'Institutional Holdings', desc: 'Laporan kuartalan portofolio manajer aset besar (≥$100M AUM) seperti Vanguard & BlackRock.' },
    { code: '144', title: 'Proposed Sale Notice', desc: 'Pemberitahuan rencana penjualan saham terbatas oleh afiliasi sebelum dieksekusi di pasar.' },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-500" />
            Panduan Membaca Kode SEC Form 4, 8-K, 13D, 13F &amp; 144
          </h3>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {rows.map((r) => (
            <div key={r.code} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono font-bold text-[10px]">
                  {r.code}
                </span>
                <span className="font-bold text-slate-900 dark:text-white">{r.title}</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const InsiderIntelligencePanel: React.FC<{
  transactions: InsiderTransactionRecord[];
  tickerSummaries: InsiderTickerSummary[];
  watchlist: string[];
  onToggleWatchlist: (symbol: string) => void;
  onInspectSymbol: (symbol: string) => void;
  onAnalyzeTicker: (symbol: string) => void;
  onTradeTicker?: (symbol: string) => void;
}> = ({
  transactions,
  tickerSummaries,
  watchlist,
  onToggleWatchlist,
  onInspectSymbol,
  onAnalyzeTicker,
  onTradeTicker,
}) => {
  // 1. Composite Smart Money Conviction Score (0-100) per ticker
  const convictionBoard = React.useMemo(() => {
    const execBuyBySym = new Map<string, number>();
    const openBuyUsdBySym = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.txKind === 'OPEN_BUY') {
        openBuyUsdBySym.set(tx.symbol, (openBuyUsdBySym.get(tx.symbol) || 0) + tx.totalValueUsd);
        if (tx.isExecutive) {
          execBuyBySym.set(tx.symbol, (execBuyBySym.get(tx.symbol) || 0) + 1);
        }
      }
    }

    return tickerSummaries
      .map((s) => {
        const execBuys = execBuyBySym.get(s.symbol) || 0;
        const openBuyUsd = openBuyUsdBySym.get(s.symbol) || s.openBuyValueUsd;
        const ratioScore = Math.min(40, Math.round((s.buyRatioPct / 100) * 40));
        const clusterScore = Math.min(25, s.distinctBuyers * 6);
        const execScore = Math.min(20, execBuys * 8);
        const dollarScore =
          openBuyUsd >= 5_000_000 ? 15 : openBuyUsd >= 1_000_000 ? 11 : openBuyUsd >= 250_000 ? 7 : openBuyUsd > 0 ? 4 : 0;
        const sellPenalty =
          s.clusterLabel === 'HEAVY SELL' ? 22 : s.clusterLabel === 'DISTRIBUTION' ? 12 : 0;
        const score = Math.max(5, Math.min(99, ratioScore + clusterScore + execScore + dollarScore - sellPenalty));
        const signal =
          score >= 72
            ? 'STRONG ACCUM'
            : score >= 54
              ? 'ACCUMULATION'
              : score >= 38
                ? 'NEUTRAL'
                : 'DISTRIBUTION';
        return { ...s, execBuys, score, signal };
      })
      .sort((a, b) => b.score - a.score || b.netDollarFlowUsd - a.netDollarFlowUsd)
      .slice(0, 14);
  }, [tickerSummaries, transactions]);

  // 2. Role Flow Breakdown: C-Suite / Officer vs Director vs 10% Owner / Other
  const roleFlow = React.useMemo(() => {
    const buckets: Record<
      'csuite' | 'director' | 'owner' | 'other',
      { label: string; desc: string; buyUsd: number; sellUsd: number; buyCount: number; sellCount: number }
    > = {
      csuite: { label: 'C-Suite & Officer', desc: 'CEO, CFO, COO, President, EVP', buyUsd: 0, sellUsd: 0, buyCount: 0, sellCount: 0 },
      director: { label: 'Board of Directors', desc: 'Direksi & Komisaris Independen', buyUsd: 0, sellUsd: 0, buyCount: 0, sellCount: 0 },
      owner: { label: '10% / Beneficial Owner', desc: 'Pemegang saham mayoritas & hedge fund', buyUsd: 0, sellUsd: 0, buyCount: 0, sellCount: 0 },
      other: { label: 'Afiliasi Lainnya', desc: 'Perwakilan / Entitas Trust', buyUsd: 0, sellUsd: 0, buyCount: 0, sellCount: 0 },
    };

    for (const tx of transactions) {
      const rel = (tx.relation || '').toLowerCase();
      const key: 'csuite' | 'director' | 'owner' | 'other' =
        tx.isExecutive || /\b(ceo|cfo|coo|cto|officer|president|vp|evp|svp|chief|treasurer)\b/.test(rel)
          ? 'csuite'
          : /\b(10%|owner|beneficial|fund|capital|partners)\b/.test(rel)
            ? 'owner'
            : /\b(director|board|chair)\b/.test(rel)
              ? 'director'
              : 'other';

      if (tx.txKind === 'OPEN_BUY' || tx.txKind === 'AUTO_BUY' || tx.txKind === 'NON_OPEN_ACQ') {
        buckets[key].buyUsd += tx.totalValueUsd;
        buckets[key].buyCount += 1;
      } else if (tx.txKind === 'OPEN_SELL' || tx.txKind === 'AUTO_SELL' || tx.txKind === 'NON_OPEN_DISP') {
        buckets[key].sellUsd += tx.totalValueUsd;
        buckets[key].sellCount += 1;
      }
    }

    return Object.values(buckets).filter((b) => b.buyCount + b.sellCount > 0);
  }, [transactions]);

  // 3. Daily Dollar Flow Velocity (diverging bar chart over latest 14 trading dates)
  const dailyVelocity = React.useMemo(() => {
    const map = new Map<string, { dateIso: string; buyUsd: number; sellUsd: number; count: number }>();
    for (const tx of transactions) {
      if (!tx.tradeDateIso) continue;
      const cur = map.get(tx.tradeDateIso) || { dateIso: tx.tradeDateIso, buyUsd: 0, sellUsd: 0, count: 0 };
      if (tx.txKind === 'OPEN_BUY' || tx.txKind === 'AUTO_BUY') {
        cur.buyUsd += tx.totalValueUsd;
      } else if (tx.txKind === 'OPEN_SELL' || tx.txKind === 'AUTO_SELL') {
        cur.sellUsd += tx.totalValueUsd;
      }
      cur.count += 1;
      map.set(tx.tradeDateIso, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso))
      .slice(-14);
  }, [transactions]);

  const maxDailyUsd = React.useMemo(() => {
    let m = 1;
    for (const d of dailyVelocity) {
      m = Math.max(m, d.buyUsd, d.sellUsd);
    }
    return m;
  }, [dailyVelocity]);

  // 4. Notable Whale Transactions
  const topOpenBuy = React.useMemo(
    () =>
      [...transactions]
        .filter((t) => t.txKind === 'OPEN_BUY' && t.totalValueUsd > 0)
        .sort((a, b) => b.totalValueUsd - a.totalValueUsd)[0] || null,
    [transactions],
  );
  const topOpenSell = React.useMemo(
    () =>
      [...transactions]
        .filter((t) => (t.txKind === 'OPEN_SELL' || t.txKind === 'AUTO_SELL') && t.totalValueUsd > 0)
        .sort((a, b) => b.totalValueUsd - a.totalValueUsd)[0] || null,
    [transactions],
  );

  return (
    <div className="space-y-4">
      {/* Top Row: Whale Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1.5">
          <div className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 uppercase">
            Largest Open Market Buy (P)
          </div>
          {topOpenBuy ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectSymbol(topOpenBuy.symbol)}
                  className="text-lg font-mono font-bold text-slate-900 dark:text-white hover:text-emerald-600 cursor-pointer"
                >
                  {topOpenBuy.symbol}
                </button>
                <span className="text-base font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatUsdCompact(topOpenBuy.totalValueUsd)}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {topOpenBuy.insiderName} ({topOpenBuy.relation})
              </div>
              <div className="text-[10px] font-mono text-slate-500">{topOpenBuy.tradeDateIso}</div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Belum ada Open Buy pada batch ini.</div>
          )}
        </div>

        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-1.5">
          <div className="text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 uppercase">
            Largest Insider Sale (S / S*)
          </div>
          {topOpenSell ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectSymbol(topOpenSell.symbol)}
                  className="text-lg font-mono font-bold text-slate-900 dark:text-white hover:text-rose-600 cursor-pointer"
                >
                  {topOpenSell.symbol}
                </button>
                <span className="text-base font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatUsdCompact(topOpenSell.totalValueUsd)}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {topOpenSell.insiderName} ({topOpenSell.formCode})
              </div>
              <div className="text-[10px] font-mono text-slate-500">{topOpenSell.tradeDateIso}</div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Belum ada penjualan pada batch ini.</div>
          )}
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-1.5">
          <div className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300 uppercase">
            Top Conviction Signal
          </div>
          {convictionBoard[0] ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectSymbol(convictionBoard[0].symbol)}
                  className="text-lg font-mono font-bold text-slate-900 dark:text-white hover:text-amber-600 cursor-pointer"
                >
                  {convictionBoard[0].symbol}
                </button>
                <span className="text-base font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {convictionBoard[0].score}/100
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {convictionBoard[0].signal} · {convictionBoard[0].distinctBuyers} pembeli unik
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                Net flow {formatUsdCompact(convictionBoard[0].netDollarFlowUsd)}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Menunggu data emiten.</div>
          )}
        </div>
      </div>

      {/* Middle Row: Role Breakdown + Daily Dollar Flow Velocity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Aliran Dana Berdasarkan Jabatan (Role Flow)
            </h3>
            <span className="text-[10px] font-mono text-slate-500">C-Suite vs Director vs Owner</span>
          </div>
          <div className="space-y-3">
            {roleFlow.map((r) => {
              const total = Math.max(1, r.buyUsd + r.sellUsd);
              const buyPct = Math.round((r.buyUsd / total) * 100);
              const net = r.buyUsd - r.sellUsd;
              return (
                <div key={r.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{r.label}</span>
                      <span className="ml-2 text-[10px] text-slate-400 hidden sm:inline">{r.desc}</span>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums text-[11px] ${
                        net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      Net {net >= 0 ? '+' : ''}
                      {formatUsdCompact(net)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden bg-rose-500/25 flex">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${buyPct}%` }}
                      title={`Buy: ${formatUsdCompact(r.buyUsd)}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Buy {formatUsdCompact(r.buyUsd)} ({r.buyCount} tx)
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      Sell {formatUsdCompact(r.sellUsd)} ({r.sellCount} tx)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Kecepatan Arus Dolar Harian (Flow Velocity)
            </h3>
            <span className="text-[10px] font-mono text-slate-500">Hijau Buy · Merah Sell</span>
          </div>
          {dailyVelocity.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">Belum cukup data historis tanggal.</div>
          ) : (
            <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 items-end pt-2">
              {dailyVelocity.map((d) => {
                const buyH = Math.max(4, Math.round((d.buyUsd / maxDailyUsd) * 56));
                const sellH = Math.max(4, Math.round((d.sellUsd / maxDailyUsd) * 56));
                return (
                  <div
                    key={d.dateIso}
                    title={`${d.dateIso} — Buy ${formatUsdCompact(d.buyUsd)} / Sell ${formatUsdCompact(d.sellUsd)} (${d.count} tx)`}
                    className="flex flex-col items-center gap-0.5"
                  >
                    <div className="h-[60px] flex items-end justify-center w-full">
                      <div
                        className="w-full max-w-[14px] rounded-t bg-emerald-500/85"
                        style={{ height: d.buyUsd > 0 ? `${buyH}px` : '2px', opacity: d.buyUsd > 0 ? 1 : 0.2 }}
                      />
                    </div>
                    <div className="w-full h-px bg-slate-300 dark:bg-slate-700" />
                    <div className="h-[60px] flex items-start justify-center w-full">
                      <div
                        className="w-full max-w-[14px] rounded-b bg-rose-500/85"
                        style={{ height: d.sellUsd > 0 ? `${sellH}px` : '2px', opacity: d.sellUsd > 0 ? 1 : 0.2 }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-slate-400 mt-0.5">
                      {d.dateIso.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bottom: Smart Money Conviction Leaderboard */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Smart Money Conviction Leaderboard (Skor 0–100)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Menggabungkan rasio pembelian terbuka, bobot eksekutif C-Suite, jumlah pembeli unik (cluster), &amp; net dollar flow.
            </p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
            {watchlist.length} Dipantau
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2 text-left">Ticker</th>
                <th className="px-3 py-2 text-left">Skor Conviction</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-right">C-Suite Buy</th>
                <th className="px-3 py-2 text-right">Buyers / Sellers</th>
                <th className="px-3 py-2 text-right">Net Flow ($)</th>
                <th className="px-3 py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {convictionBoard.map((row) => {
                const pinned = watchlist.includes(row.symbol);
                return (
                  <tr key={row.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(row.symbol)}
                          title={pinned ? 'Hapus dari Watchlist' : 'Pin ke Watchlist'}
                          className={`text-xs cursor-pointer ${pinned ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}`}
                        >
                          {pinned ? '★' : '☆'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectSymbol(row.symbol)}
                          className="font-mono font-bold text-slate-900 dark:text-white hover:text-emerald-600 cursor-pointer"
                        >
                          {row.symbol}
                        </button>
                        <span className="text-[10px] text-slate-400 hidden md:inline truncate max-w-[140px]">
                          {row.companyName}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[150px]">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              row.score >= 70
                                ? 'bg-emerald-500'
                                : row.score >= 50
                                  ? 'bg-sky-500'
                                  : row.score >= 35
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                            }`}
                            style={{ width: `${row.score}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {row.score}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                          row.signal === 'STRONG ACCUM'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : row.signal === 'ACCUMULATION'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : row.signal === 'DISTRIBUTION'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {row.signal}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {row.execBuys}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {row.distinctBuyers} / {row.distinctSellers}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums ${
                        row.netDollarFlowUsd >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {row.netDollarFlowUsd >= 0 ? '+' : ''}
                      {formatUsdCompact(row.netDollarFlowUsd)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onInspectSymbol(row.symbol)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          13F
                        </button>
                        <button
                          type="button"
                          onClick={() => onAnalyzeTicker(row.symbol)}
                          className="px-2 py-1 rounded border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold cursor-pointer"
                        >
                          Analisa
                        </button>
                        {onTradeTicker && (
                          <button
                            type="button"
                            onClick={() => onTradeTicker(row.symbol)}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-mono font-bold cursor-pointer"
                          >
                            Trade
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

