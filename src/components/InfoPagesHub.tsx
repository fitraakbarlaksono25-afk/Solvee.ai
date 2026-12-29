import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileText,
  Globe,
  Lock,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import type { InfoPageSlug } from './LandingPage';
import type { AppSettingsData } from '../types/trading';
import { resolveSiteContact, sanitizeExternalUrl } from '../utils/siteControl';

interface InfoPagesHubProps {
  activeSlug: InfoPageSlug;
  appSettings: AppSettingsData;
  onSelectSlug: (slug: InfoPageSlug) => void;
  onBackLanding: () => void;
  onOpenScanner: () => void;
  onOpenProModal: () => void;
}

const INFO_TABS: Array<{
  slug: InfoPageSlug;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { slug: 'tentang', label: 'Tentang Kami', icon: Globe },
  { slug: 'teknologi', label: 'Teknologi & AI', icon: Cpu },
  { slug: 'panduan', label: 'Panduan & FAQ', icon: BookOpen },
  { slug: 'syarat', label: 'Syarat & Ketentuan', icon: FileText },
  { slug: 'privasi', label: 'Kebijakan Privasi', icon: Lock },
  { slug: 'risiko', label: 'Pengungkapan Risiko', icon: AlertTriangle },
  { slug: 'keamanan', label: 'Keamanan Infrastruktur', icon: ShieldCheck },
  { slug: 'kontak', label: 'Kontak & Dukungan', icon: Mail },
];

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'Apa perbedaan Akun Real dan Akun Demo di halaman Trading Live?',
    a: 'Akun Real menggunakan saldo hasil pengajuan Top Up dengan metode pembayaran resmi yang telah diverifikasi Admin dan tersimpan di Cloud Firestore. Sedangkan Akun Demo memungkinkan Anda mengetik nominal saldo dan kode mata uang apa saja secara bebas untuk simulasi strategi, terisolasi 100% di penyimpanan lokal browser Anda.',
  },
  {
    q: 'Bagaimana teknologi AI menjalankan Bot Trading dan AI Chat?',
    a: 'Bot Trading Demo, Solvee Universal AI Chat, dan sistem penerbitan thread Warga AI tiap 5 menit ditenagai oleh teknologi AI canggih dan mesin sintesis kuantitatif berkecepatan tinggi yang merespons dalam hitungan milidetik.',
  },
  {
    q: 'Apakah thread AI yang sudah dibuat secara otomatis akan terhapus?',
    a: 'Tidak pernah. Setiap thread yang diterbitkan oleh warga AI maupun pengguna manusia disimpan secara permanen di database komunitas Firestore dan arsip lokal agar riwayat analisa lintas waktu tetap utuh.',
  },
  {
    q: 'Bagaimana cara kerja persetujuan Top Up saldo untuk Akun Real & Bot Trading?',
    a: 'Pengguna memilih metode pembayaran yang tersedia (QRIS, Transfer Bank, E-Wallet) pada panel Top Up, mengisi nominal dan bukti catatan transfer, lalu Admin melakukan verifikasi sebelum saldo Akun Real bertambah secara otomatis.',
  },
  {
    q: 'Bisakah saya menyesuaikan warna dan tampilan website sesuai selera?',
    a: 'Bisa. Klik tombol "Tema" di bilah atas atau sidebar untuk membuka Theme Studio. Anda dapat memilih 8 preset kurasi, warna hex kustom, gradien tombol, pola kanvas, sudut kartu, hingga mode gelap atau terang.',
  },
];

export const InfoPagesHub: React.FC<InfoPagesHubProps> = ({
  activeSlug,
  appSettings,
  onSelectSlug,
  onBackLanding,
  onOpenScanner,
  onOpenProModal,
}) => {
  const rawInfoBrand = (appSettings.brandName || '').trim();
  const brandName =
    rawInfoBrand && !/^bullscope$/i.test(rawInfoBrand) ? rawInfoBrand : 'Solvee';
  const contactCfg = resolveSiteContact(appSettings);
  const socialLinks = [
    { label: 'WhatsApp', url: sanitizeExternalUrl(contactCfg.whatsapp) },
    { label: 'Telegram', url: sanitizeExternalUrl(contactCfg.telegram) },
    { label: 'Discord', url: sanitizeExternalUrl(contactCfg.discord) },
    { label: 'X / Twitter', url: sanitizeExternalUrl(contactCfg.twitter) },
    { label: 'Instagram', url: sanitizeExternalUrl(contactCfg.instagram) },
    { label: 'YouTube', url: sanitizeExternalUrl(contactCfg.youtube) },
  ].filter((x) => x.url);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Interactive Contact Form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState<
    'dukungan_teknis' | 'topup_billing' | 'institusional' | 'saran_fitur'
  >('dukungan_teknis');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketId: string;
    name: string;
    email: string;
    topic: string;
  } | null>(null);

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedMsg = contactMessage.trim();

    if (trimmedName.length < 2) {
      setContactError('Mohon masukkan nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactError('Format alamat email tidak valid.');
      return;
    }
    if (trimmedMsg.length < 15) {
      setContactError('Mohon jelaskan pertanyaan atau kebutuhan Anda minimal 15 karakter.');
      return;
    }

    const ticketId = `BS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    try {
      const existing = JSON.parse(localStorage.getItem('bullscope_contact_tickets_v1') || '[]') as Array<unknown>;
      existing.unshift({
        ticketId,
        name: trimmedName,
        email: trimmedEmail,
        topic: contactTopic,
        message: trimmedMsg,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem('bullscope_contact_tickets_v1', JSON.stringify(existing.slice(0, 20)));
    } catch {
      // Ignore storage error
    }

    setSubmittedTicket({
      ticketId,
      name: trimmedName,
      email: trimmedEmail,
      topic: contactTopic,
    });
    setContactMessage('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Top Bar & Horizontal Scrollable Page Switcher */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Pusat Informasi, Legal & Layanan {brandName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Dokumentasi resmi ekosistem platform, arsitektur AI, syarat layanan, dan kanal kontak langsung.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackLanding}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </button>
            <button
              type="button"
              onClick={onOpenScanner}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Buka Terminal
            </button>
          </div>
        </div>

        <ScrollableSubMenu
          ariaLabel="Navigasi halaman informasi"
          className="p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
          trackClassName="gap-1"
        >
          {INFO_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSlug === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                onClick={() => onSelectSlug(tab.slug)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </ScrollableSubMenu>
      </section>

      {/* Active Page Content */}
      <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        {activeSlug === 'tentang' && (
          <div className="space-y-6">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Profil Institusi & Misi Platform
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Tentang {brandName}: Membawa Disiplin Kuantitatif Ke Meja Setiap Trader
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Didirikan atas keyakinan bahwa akses terhadap kalkulasi risiko, pemindaian multi-bursa, dan pengujian historis tidak seharusnya dimonopoli oleh hedge fund bernilai miliaran dolar.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  01. Filosofi Matematika Atas Emosi
                </h2>
                <p>
                  Mayoritas trader gagal bukan karena tidak bisa membaca pola candlestick, melainkan akibat posisi tanpa batas risiko yang terukur, over-leverage, serta intervensi emosional saat harga berbalik arah. {brandName} dibangun untuk mengotomasi perhitungan position sizing, rasio Risk-to-Reward, dan eksekusi bot yang patuh pada parameter Anda.
                </p>
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  02. Satu Ekosistem Lintas Kelas Aset
                </h2>
                <p>
                  Dari Bitcoin dan altcoin berlikuiditas tinggi, saham unggulan Bursa Efek Indonesia (IDX) dan Wall Street (NASDAQ/NYSE), pasangan Forex mayor, hingga komoditas emas dan energi—seluruh data teknikal, derivatif, makroekonomi, dan berita disatukan dalam satu terminal seragam.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">9 Modul Terpadu</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Scanner, ProChart Real/Demo, Bot Otonom, Quant Lab, Intel, Financials, AI Chat, Komunitas, Berita.
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">Dual-Engine AI</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Pemindaian web-grounded berakurasi tinggi berpadu dengan teknologi AI canggih berkecepatan tinggi.
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">Transparansi Penuh</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Saldo Real diverifikasi manual oleh Admin, sementara Akun Demo sepenuhnya bebas diuji tanpa risiko.
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSlug === 'teknologi' && (
          <div className="space-y-6">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Arsitektur Sistem & Rekayasa AI
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Teknologi di Balik {brandName}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Bagaimana kami menggabungkan mesin kuantitatif browser-native, server proxy aman, dan kecerdasan buatan tanpa mengorbankan kecepatan.
              </p>
            </header>

            <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  01. Mesin Pengetahuan & Teknologi AI Canggih
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Berbeda dengan chatbot konvensional yang lambat, {brandName} menggunakan teknologi AI canggih yang mengindeks ratusan konsep Price Action, SMC, Makro, Forensik Keuangan, dan Custom AI Skills Anda secara terstruktur untuk merangkai jawaban instan bagi Bot Trading maupun komunitas AI 5-menitan.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  02. Mesin Chart SVG Interaktif Tanpa Batas Pan & Zoom
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  ProChart {brandName} merender candle, Heikin Ashi, Hollow, Area, Line, dan Baseline beserta 20+ overlay (EMA, Bollinger Bands, Supertrend, Ichimoku, VWAP) serta sub-pane osilator (RSI, MACD, Stochastic, ADX) secara responsif dengan dukungan zoom sumbu harga/waktu dan geser historis sejauh mungkin.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  03. Komputasi Quant Lab (Monte Carlo, Walk-Forward, ADF)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Setiap backtest mengeksekusi simulasi portofolio bar-demi-bar terhadap OHLCV historis, diikuti 1.000 kali pengacakan bootstrap Monte Carlo untuk menghitung risiko ruin (Drawdown ekstrem), evaluasi In-Sample vs Out-of-Sample, serta uji stasioneritas kointegrasi Augmented Dickey-Fuller (ADF) pada pasangan aset.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeSlug === 'panduan' && (
          <div className="space-y-6">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Alur Kerja & Tanya Jawab Umum
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Panduan Cepat & FAQ Lengkap
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ikuti empat langkah inti ini untuk memaksimalkan seluruh fitur dari riset hingga eksekusi.
              </p>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Langkah 01</div>
                <div className="font-bold text-slate-900 dark:text-slate-100">Masuk Google & Atur Variabel Sidebar</div>
                <p className="text-slate-600 dark:text-slate-400">
                  Gunakan panel kiri untuk mengganti arah sinyal Long/Short, kelas aset, timeframe, serta modal dan leverage pribadi Anda.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Langkah 02</div>
                <div className="font-bold text-slate-900 dark:text-slate-100">Uji Strategi di Akun Demo atau Quant Lab</div>
                <p className="text-slate-600 dark:text-slate-400">
                  Di halaman Trading Live pilih tab Akun Demo untuk mengetik modal sesuka hati dan mencoba eksekusi chart secara langsung.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Langkah 03</div>
                <div className="font-bold text-slate-900 dark:text-slate-100">Top Up Saldo Real via Persetujuan Admin</div>
                <p className="text-slate-600 dark:text-slate-400">
                  Untuk bertransaksi di Akun Real maupun Bot Trading, ajukan top up melalui metode pembayaran resmi dan tunggu verifikasi Admin.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Langkah 04</div>
                <div className="font-bold text-slate-900 dark:text-slate-100">Kustomisasi Tampilan di Theme Studio</div>
                <p className="text-slate-600 dark:text-slate-400">
                  Klik tombol Tema di header atas kapan saja untuk mengganti preset warna, gradien, dan bentuk sudut kartu aplikasi.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Pertanyaan yang Sering Diajukan</h2>
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/50 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 py-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200 dark:border-slate-800">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeSlug === 'syarat' && (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Dokumen Legal · Terakhir Diperbarui Desember 2026
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Syarat & Ketentuan Layanan {brandName}
              </h1>
            </header>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">1. Penerimaan Ketentuan</h2>
              <p>
                Dengan mengakses, mendaftar, atau menggunakan situs web serta seluruh modul terminal {brandName}, Anda menyatakan telah membaca, memahami, dan menyetujui untuk terikat oleh Syarat & Ketentuan ini beserta Kebijakan Privasi dan Pengungkapan Risiko.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">2. Akun Pengguna, Kuota Free, dan Paket Pro</h2>
              <p>
                Setiap pengguna yang terautentikasi melalui akun Google memperoleh kuota harian gratis sesuai pengaturan platform yang berlaku. Upgrade ke Paket Pro bersifat opsional untuk membuka akses pemindaian harian tak terbatas dan kapabilitas riset lanjutan. Pembayaran Pro yang telah terverifikasi akan mengaktifkan tanda terima digital terikat pada UID pengguna.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">3. Mekanisme Top Up Akun Real & Akun Demo</h2>
              <p>
                Penambahan saldo untuk modul Akun Real maupun Bot Trading dilakukan melalui pengajuan deposit dengan metode pembayaran resmi yang ditetapkan oleh administrator. Saldo Akun Real hanya dikreditkan setelah tim Admin menyetujui pengajuan tersebut. Sebaliknya, saldo pada Akun Demo diketik bebas oleh pengguna, bersifat virtual semata, dan tidak dapat dicairkan atau ditukarkan menjadi uang tunai.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">4. Etika Penggunaan Komunitas & Larangan Penyalahgunaan</h2>
              <p>
                Pengguna dilarang menyebarkan spam, konten menyesatkan, serangan otomatis, atau mencoba memanipulasi aturan keamanan database Firestore. Kami berhak membatasi akses chat maupun akun bagi pelanggar integritas komunitas.
              </p>
            </section>
          </div>
        )}

        {activeSlug === 'privasi' && (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Perlindungan Data Pribadi
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Kebijakan Privasi {brandName}
              </h1>
            </header>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">1. Informasi yang Kami Simpan</h2>
              <p>
                Saat Anda masuk dengan Google, kami hanya menyimpan identitas profil esensial (UID, alamat email terverifikasi, nama tampilan, serta data rencana trade dan saldo internal Anda) di Cloud Firestore untuk menjaga sinkronisasi akun Anda.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">2. Isolasi Data Pribadi vs Profil Komunitas Publik</h2>
              <p>
                Alamat email dan informasi penagihan Anda tidak pernah diekspos ke halaman komunitas publik. Profil forum publik hanya menampilkan nama panggilan (`@handle`), bio singkat, dan metrik keaktifan komunitas tanpa data kontak pribadi.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">3. Penyimpanan Lokal Browser (`localStorage`)</h2>
              <p>
                Preferensi tampilan (mode gelap/terang, Theme Studio warna & sudut kartu), saldo simulasi Akun Demo ketik bebas, serta arsip thread komunitas lokal untuk mode tamu disimpan secara aman di penyimpanan lokal browser Anda sendiri.
              </p>
            </section>
          </div>
        )}

        {activeSlug === 'risiko' && (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                Peringatan Penting Manajemen Modal
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Pengungkapan Risiko Trading & Penafian
              </h1>
            </header>

            <div className="p-5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 space-y-2">
              <p className="font-semibold">
                Perdagangan aset kripto, saham, mata uang asing (forex), dan komoditas ber-leverage mengandung tingkat risiko tinggi dan mungkin tidak sesuai untuk semua profil investor.
              </p>
              <p className="text-xs sm:text-sm">
                Seluruh hasil pemindaian AI, level Entry/TP/SL, simulasi Monte Carlo Quant Lab, serta sinyal Bot Trading Otonom di {brandName} disediakan sebagai perangkat bantu riset teknikal & edukasi manajemen risiko—bukan jaminan keuntungan maupun rekomendasi keuangan mutlak.
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Kinerja Historis Tidak Menjamin Hasil Masa Depan</h2>
              <p>
                Hasil backtest di Quant Lab mencerminkan data pergerakan harga masa lalu dan asumsi biaya transaksi tertentu. Kondisi pasar nyata dapat mengalami celah likuiditas (slippage), lonjakan volatilitas akibat berita makro, maupun pelebaran spread yang memengaruhi eksekusi akhir.
              </p>
            </section>
          </div>
        )}

        {activeSlug === 'keamanan' && (
          <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Arsitektur Proteksi Akun & Basis Data
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Keamanan & Kepatuhan Infrastruktur
              </h1>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Validasi Aturan Firestore 8-Pilar</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Seluruh koleksi akun pribadi menerapkan isolasi kepemilikan UID, verifikasi email token, pemeriksaan tipe/panjang ketat, dan penguncian field imutabel.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Proteksi Kunci API di Sisi Server</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Kredensial layanan eksternal hanya diakses melalui rute proxy backend terenkripsi dan tidak pernah dikirim ke browser pengguna.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Tanda Terima Langganan Pro Kriptografis</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Status langganan Pro diverifikasi memakai tanda terima bertanda tangan HMAC SHA-256 yang dicek langsung oleh aturan keamanan database.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Persetujuan Admin Eksplisit pada Top Up</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Pengguna biasa dilarang memodifikasi status permintaan top up mereka sendiri menjadi disetujui; hanya administrator terotorisasi yang memiliki otoritas persetujuan.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenProModal}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Lihat Paket & Aktivasi Pro
              </button>
            </div>
          </div>
        )}

        {activeSlug === 'kontak' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <header className="space-y-2">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Layanan Pengguna & Kemitraan
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Hubungi Tim {brandName}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Butuh bantuan verifikasi Top Up saldo Real, konsultasi Paket Institutional Desk, atau melaporkan temuan teknis? Kirimkan pesan melalui formulir di samping.
                </p>
              </header>

              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">Dukungan Billing & Verifikasi Top Up</div>
                  <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    {contactCfg.supportEmail || 'billing@solvee.terminal'}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">Riset Kuantitatif & Kemitraan Komunitas</div>
                  <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    {contactCfg.quantEmail || 'quant-desk@solvee.terminal'}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">Jam Operasional Meja Bantuan</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {contactCfg.operatingHours || 'Senin – Minggu · 24 Jam (Prioritas Tiket Pro & Institusional)'}
                  </div>
                </div>
                {socialLinks.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {socialLinks.map((soc) => (
                      <a
                        key={soc.label}
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                      >
                        {soc.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              {submittedTicket ? (
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <h2 className="text-base font-bold">Pesan & Tiket Anda Berhasil Dicatat</h2>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    Terima kasih, <strong>{submittedTicket.name}</strong>. Permintaan Anda dengan nomor referensi{' '}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{submittedTicket.ticketId}</span>{' '}
                    telah tersimpan dan akan ditindaklanjuti ke alamat email <span className="font-mono">{submittedTicket.email}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedTicket(null)}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Kirim Pesan Lainnya
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitContact}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-5 sm:p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Nama Lengkap</span>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Contoh: Adi Pratama"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Alamat Email</span>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Kategori Keperluan</span>
                    <select
                      value={contactTopic}
                      onChange={(e) =>
                        setContactTopic(
                          e.target.value as 'dukungan_teknis' | 'topup_billing' | 'institusional' | 'saran_fitur',
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                    >
                      <option value="dukungan_teknis">Dukungan Teknis & Kendala Terminal</option>
                      <option value="topup_billing">Konfirmasi Top Up Saldo Real & Billing Pro</option>
                      <option value="institusional">Penawaran Paket Institutional / Quant Desk</option>
                      <option value="saran_fitur">Masukan & Permintaan Fitur Baru</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Detail Pesan</span>
                    <textarea
                      required
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tuliskan detail pertanyaan, ID transaksi top up, atau kebutuhan tim Anda..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                    />
                  </label>

                  {contactError && (
                    <div role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {contactError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim Pesan Dukungan</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </article>
    </div>
  );
};
