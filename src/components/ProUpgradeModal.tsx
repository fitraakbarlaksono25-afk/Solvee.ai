import React, { useEffect, useMemo, useState } from 'react';
import { Check, CreditCard, Loader2, QrCode, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS,
  filterMidtransOrStripeMethods,
  listActivePaymentMethods,
  sanitizeQrImageUrl,
} from '../lib/firebase';
import { QrisImageBox } from './QrisImageBox';
import type {
  AppSettingsData,
  BillingPlanOption,
  PaymentMethodConfig,
} from '../types/trading';

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  getIdToken: () => Promise<string>;
  usedToday: number;
  dailyLimit: number;
  reasonMessage?: string | null;
  activePaymentMethods?: PaymentMethodConfig[];
  appSettings?: AppSettingsData;
  onActivated: (details: {
    proReceipt: string;
    proExpiresAt: string;
    paymentRef: string;
    amountIdr: number;
    paymentMethod: string;
  }) => Promise<void>;
}

interface PendingPreviewCheckout {
  paymentRef: string;
  amountIdr: number;
  paymentMethod: string;
  planName: string;
  accountNumber?: string;
  accountHolder?: string;
  instructions?: string;
  qrImageUrl?: string;
}

interface PendingMidtransCheckout {
  orderId: string;
  snapToken: string;
  redirectUrl?: string;
  snapJsUrl: string;
  clientKey: string;
  isProduction: boolean;
  amountIdr: number;
  planName: string;
  statusMessage?: string;
}

declare global {
  interface Window {
    snap?: {
      pay: (
        snapToken: string,
        options?: {
          onSuccess?: (result: Record<string, unknown>) => void;
          onPending?: (result: Record<string, unknown>) => void;
          onError?: (result: Record<string, unknown>) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

function isAllowedMidtransUrl(url: string | undefined): url is string {
  if (!url) return false;
  return (
    url.startsWith('https://app.midtrans.com/') ||
    url.startsWith('https://app.sandbox.midtrans.com/')
  );
}

function loadMidtransSnapScript(snapJsUrl: string, clientKey: string): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.snap?.pay) return Promise.resolve(true);
  if (!isAllowedMidtransUrl(snapJsUrl) || !clientKey) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-midtrans-snap="1"]',
    );
    if (existing) {
      if (
        existing.src === snapJsUrl &&
        existing.getAttribute('data-client-key') === clientKey
      ) {
        if (window.snap?.pay) {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(Boolean(window.snap?.pay)), {
          once: true,
        });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      existing.remove();
      try {
        delete window.snap;
      } catch {
        window.snap = undefined;
      }
    }

    const script = document.createElement('script');
    script.src = snapJsUrl;
    script.async = true;
    script.setAttribute('data-client-key', clientKey);
    script.setAttribute('data-midtrans-snap', '1');
    script.onload = () => resolve(Boolean(window.snap?.pay));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

const FALLBACK_PAYMENT_METHODS: PaymentMethodConfig[] = DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS.map(
  (m) => ({ ...m, updatedAt: '' }),
);

function getMethodTypeLabel(type: PaymentMethodConfig['type']): string {
  switch (type) {
    case 'card_gateway':
      return 'Gateway Pembayaran';
    default:
      return type;
  }
}

function buildPlansFromPrices(monthlyPrice: number, yearlyPrice: number): BillingPlanOption[] {
  return [
    {
      id: 'pro_monthly',
      name: 'Solvee Pro Bulanan',
      priceIdr: monthlyPrice,
      durationDays: 30,
      description: 'Pemindaian multi-aset dan analisa kustom tanpa batas selama 30 hari.',
    },
    {
      id: 'pro_yearly',
      name: 'Solvee Pro Tahunan',
      priceIdr: yearlyPrice,
      durationDays: 365,
      description: 'Hemat hingga 33% untuk akses penuh selama 365 hari penuh.',
    },
  ];
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  getIdToken,
  usedToday,
  dailyLimit,
  reasonMessage,
  activePaymentMethods,
  appSettings,
  onActivated,
}) => {
  const [plans, setPlans] = useState<BillingPlanOption[]>(() =>
    buildPlansFromPrices(
      appSettings?.proMonthlyPriceIdr ?? 99000,
      appSettings?.proYearlyPriceIdr ?? 799000,
    ),
  );
  const [loadedMethods, setLoadedMethods] = useState<PaymentMethodConfig[]>(
    activePaymentMethods && activePaymentMethods.length > 0
      ? activePaymentMethods
      : FALLBACK_PAYMENT_METHODS,
  );
  const [selectedPlanId, setSelectedPlanId] = useState<'pro_monthly' | 'pro_yearly'>('pro_monthly');
  const [selectedMethodCode, setSelectedMethodCode] = useState<string>('MIDTRANS');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<PendingPreviewCheckout | null>(null);
  const [pendingMidtrans, setPendingMidtrans] = useState<PendingMidtransCheckout | null>(null);
  const [stripeRedirectUrl, setStripeRedirectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (appSettings) {
      setPlans(
        buildPlansFromPrices(appSettings.proMonthlyPriceIdr, appSettings.proYearlyPriceIdr),
      );
    }
  }, [appSettings]);

  useEffect(() => {
    if (activePaymentMethods && activePaymentMethods.length > 0) {
      setLoadedMethods(activePaymentMethods);
    }
  }, [activePaymentMethods]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPendingCheckout(null);
    setPendingMidtrans(null);
    setStripeRedirectUrl(null);

    let active = true;
    fetch('/api/billing/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.plans) && data.plans.length > 0 && !appSettings) {
          setPlans(data.plans);
        }
        if (data.midtransEnabled && data.midtransSnapJsUrl && data.midtransClientKey) {
          void loadMidtransSnapScript(data.midtransSnapJsUrl, data.midtransClientKey);
        }
      })
      .catch(() => {
        // Keep current plans silently
      });

    listActivePaymentMethods()
      .then((methods) => {
        if (!active) return;
        if (methods.length > 0) {
          setLoadedMethods(methods);
        }
      })
      .catch(() => {
        // Fallback already populated
      });

    return () => {
      active = false;
    };
  }, [isOpen, appSettings]);

  const availableMethods = useMemo(() => {
    const raw =
      loadedMethods.length > 0 ? loadedMethods : FALLBACK_PAYMENT_METHODS;
    return filterMidtransOrStripeMethods(raw);
  }, [loadedMethods]);

  useEffect(() => {
    if (
      availableMethods.length > 0 &&
      !availableMethods.some((m) => m.code === selectedMethodCode)
    ) {
      setSelectedMethodCode(availableMethods[0].code);
    }
  }, [availableMethods, selectedMethodCode]);

  if (!isOpen) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const selectedMethodObj =
    availableMethods.find((m) => m.code === selectedMethodCode) || availableMethods[0];

  const verifyMidtransOrder = async (orderId: string) => {
    setIsProcessing(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/billing/confirm-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ midtransOrderId: orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Pembayaran Midtrans belum selesai diverifikasi.');
      }

      await onActivated({
        proReceipt: data.proReceipt,
        proExpiresAt: data.proExpiresAt,
        paymentRef: data.paymentRef,
        amountIdr: data.amountIdr,
        paymentMethod: data.paymentMethod,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi status pembayaran Midtrans.');
    } finally {
      setIsProcessing(false);
    }
  };

  const openMidtransSnapPopup = async (checkout: PendingMidtransCheckout) => {
    const loaded = await loadMidtransSnapScript(checkout.snapJsUrl, checkout.clientKey);
    if (!loaded || !window.snap?.pay) {
      setPendingMidtrans({
        ...checkout,
        statusMessage: 'Gunakan tombol Buka Halaman Midtrans di bawah untuk menyelesaikan pembayaran.',
      });
      return;
    }

    window.snap.pay(checkout.snapToken, {
      onSuccess: () => {
        void verifyMidtransOrder(checkout.orderId);
      },
      onPending: () => {
        setPendingMidtrans({
          ...checkout,
          statusMessage:
            'Pembayaran sedang menunggu penyelesaian (mis. transfer VA / QRIS). Setelah selesai, klik Cek Status Pembayaran.',
        });
      },
      onError: () => {
        setError('Pembayaran Midtrans gagal atau dibatalkan. Silakan coba metode lain.');
      },
      onClose: () => {
        setPendingMidtrans((prev) =>
          prev
            ? {
                ...prev,
                statusMessage:
                  prev.statusMessage ||
                  'Jendela Midtrans ditutup. Buka ulang Snap atau cek status pembayaran jika Anda sudah membayar.',
              }
            : null,
        );
      },
    });
  };

  const handleStartCheckout = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId: selectedPlan.id,
          paymentMethod: selectedMethodObj?.code || selectedMethodCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat sesi pembayaran.');
      }

      if (data.mode === 'midtrans' && data.snapToken) {
        const midCheckout: PendingMidtransCheckout = {
          orderId: data.orderId,
          snapToken: data.snapToken,
          redirectUrl: isAllowedMidtransUrl(data.redirectUrl) ? data.redirectUrl : undefined,
          snapJsUrl: data.snapJsUrl,
          clientKey: data.clientKey,
          isProduction: Boolean(data.isProduction),
          amountIdr: data.amountIdr,
          planName: selectedPlan.name,
        };
        setPendingMidtrans(midCheckout);
        setIsProcessing(false);
        void openMidtransSnapPopup(midCheckout);
        return;
      }

      if (data.mode === 'stripe' && data.checkoutUrl) {
        setStripeRedirectUrl(data.checkoutUrl);
        return;
      }

      setPendingCheckout({
        paymentRef: data.paymentRef,
        amountIdr: data.amountIdr,
        paymentMethod: data.paymentMethod,
        planName: selectedPlan.name,
        accountNumber: selectedMethodObj?.accountNumber,
        accountHolder: selectedMethodObj?.accountHolder,
        instructions: selectedMethodObj?.instructions,
        qrImageUrl: selectedMethodObj?.qrImageUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai pembayaran.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPreviewPayment = async () => {
    if (!pendingCheckout) return;
    setIsProcessing(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/billing/confirm-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paymentRef: pendingCheckout.paymentRef,
          paymentMethod: pendingCheckout.paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengonfirmasi pembayaran.');
      }

      await onActivated({
        proReceipt: data.proReceipt,
        proExpiresAt: data.proExpiresAt,
        paymentRef: data.paymentRef,
        amountIdr: data.amountIdr,
        paymentMethod: data.paymentMethod,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktivasi Paket Pro.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-upgrade-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2
              id="pro-upgrade-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Upgrade ke Solvee Pro
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela upgrade"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {reasonMessage ? (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {reasonMessage}
            </div>
          ) : (
            <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <span>Pemakaian paket Gratis hari ini</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {usedToday} / {dailyLimit} Pindai
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {pendingMidtrans ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Order ID Midtrans</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {pendingMidtrans.orderId}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Paket</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pendingMidtrans.planName}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Mode Gateway</span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {pendingMidtrans.isProduction ? 'Midtrans Production' : 'Midtrans Sandbox'}
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Total Tagihan
                  </span>
                  <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(pendingMidtrans.amountIdr)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {pendingMidtrans.statusMessage ||
                  'Popup pembayaran Midtrans Snap telah disiapkan. Selesaikan pembayaran lewat QRIS, GoPay, VA Bank, atau Kartu.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void openMidtransSnapPopup(pendingMidtrans)}
                  disabled={isProcessing}
                  className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  Buka Popup Midtrans Snap
                </button>

                {pendingMidtrans.redirectUrl && (
                  <a
                    href={pendingMidtrans.redirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Buka Halaman Midtrans
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => void verifyMidtransOrder(pendingMidtrans.orderId)}
                  disabled={isProcessing}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memeriksa Status Midtrans...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Cek Status &amp; Aktivasi Pro</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPendingMidtrans(null)}
                disabled={isProcessing}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
              >
                Pilih metode pembayaran lain
              </button>
            </div>
          ) : stripeRedirectUrl ? (
            <div className="p-5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Sesi pembayaran Stripe siap
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Klik tombol di bawah untuk menyelesaikan pembayaran aman melalui halaman Stripe Checkout.
              </p>
              <a
                href={stripeRedirectUrl}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                <span>Lanjutkan ke Stripe Checkout</span>
              </a>
            </div>
          ) : pendingCheckout ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Referensi Tagihan</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {pendingCheckout.paymentRef}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Paket Dipilih</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pendingCheckout.planName}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Metode Pembayaran</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pendingCheckout.paymentMethod}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Total Pembayaran
                  </span>
                  <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(pendingCheckout.amountIdr)}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <QrCode className="w-4 h-4 text-emerald-600" />
                  <span>Instruksi Pembayaran ({pendingCheckout.paymentMethod})</span>
                </div>
                {sanitizeQrImageUrl(pendingCheckout.qrImageUrl) && (
                  <QrisImageBox
                    url={pendingCheckout.qrImageUrl}
                    label={pendingCheckout.paymentMethod}
                    accountHolder={pendingCheckout.accountHolder}
                  />
                )}
                {pendingCheckout.accountNumber && (
                  <p>
                    Gateway / Referensi:{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {pendingCheckout.accountNumber}
                    </span>
                    {pendingCheckout.accountHolder ? ` · a.n. ${pendingCheckout.accountHolder}` : ''}
                  </p>
                )}
                <p>
                  {pendingCheckout.instructions
                    ? pendingCheckout.instructions
                    : `Selesaikan transaksi ${pendingCheckout.paymentRef} lalu klik Konfirmasi Pembayaran di bawah untuk aktivasi kuota Pro secara instan.`}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPendingCheckout(null)}
                  disabled={isProcessing}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPreviewPayment()}
                  disabled={isProcessing}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memverifikasi Pembayaran...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Konfirmasi Pembayaran Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {plans.map((plan) => {
                  const selected = plan.id === selectedPlanId;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {plan.name}
                        </span>
                        <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                          {plan.durationDays} hari
                        </span>
                      </div>
                      <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
                        {formatRupiah(plan.priceIdr)}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">
                        {plan.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {[
                  `Pemindaian 50 aset bullish/short tanpa batas harian (Gratis hanya ${dailyLimit}x/hari)`,
                  'Analisa aset kustom & sinkronisasi harga real-time kapan saja',
                  'Penyimpanan rencana trade privat per akun tanpa batas',
                ].map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Metode Pembayaran Tersedia ({availableMethods.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableMethods.map((method) => {
                    const isSelected = selectedMethodCode === method.code;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setSelectedMethodCode(method.code)}
                        className={`text-left py-2.5 px-3 rounded-lg border transition-colors ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-semibold">{method.name}</div>
                          {sanitizeQrImageUrl(method.qrImageUrl) && (
                            <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] opacity-80 mt-0.5">
                          {getMethodTypeLabel(method.type)}
                          {method.accountNumber ? ` · ${method.accountNumber}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleStartCheckout()}
                disabled={isProcessing}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses Tagihan...</span>
                  </>
                ) : (
                  <span>
                    Lanjutkan Pembayaran · {formatRupiah(selectedPlan.priceIdr)}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

