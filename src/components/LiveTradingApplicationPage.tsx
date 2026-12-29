import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Send,
  ArrowLeft,
  Building2,
  UserCheck,
  FileSignature,
  ExternalLink,
} from 'lucide-react';
import {
  submitLiveTradingApplication,
  listUserLiveTradingApplications,
} from '../lib/firebase';
import type {
  LiveTradingApplicationRecord,
  LiveTradingIdType,
} from '../types/trading';

interface LiveTradingApplicationPageProps {
  user: User | null;
  onRequireSignIn: () => void;
  onBackToDemo: () => void;
}

export const LiveTradingApplicationPage: React.FC<LiveTradingApplicationPageProps> = ({
  user,
  onRequireSignIn,
  onBackToDemo,
}) => {
  const [applications, setApplications] = useState<LiveTradingApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form states
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [birthDate, setBirthDate] = useState('1995-01-01');
  const [nationality, setNationality] = useState('Indonesia');
  const [country, setCountry] = useState('Indonesia');
  const [province, setProvince] = useState('DKI Jakarta');
  const [city, setCity] = useState('Jakarta Selatan');
  const [address, setAddress] = useState('');
  const [idType, setIdType] = useState<LiveTradingIdType>('KTP');
  const [idNumber, setIdNumber] = useState('');
  const [occupation, setOccupation] = useState('Profesional / Karyawan');
  const [sourceOfFunds, setSourceOfFunds] = useState('Gaji / Pendapatan Pribadi');
  const [annualIncomeRange, setAnnualIncomeRange] = useState('Rp 100 juta - Rp 500 juta');
  const [tradingExperience, setTradingExperience] = useState('1 - 3 Tahun');
  const [riskTolerance, setRiskTolerance] = useState<'Konservatif' | 'Moderat' | 'Agresif'>('Moderat');
  const [interestedInstruments, setInterestedInstruments] = useState<string[]>(['Crypto', 'Saham US']);
  const [initialCapitalPlan, setInitialCapitalPlan] = useState('USD $5,000');
  const [notes, setNotes] = useState('');

  // Legal Agreements
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeRisk, setAgreeRisk] = useState(false);
  const [agreeNonBroker, setAgreeNonBroker] = useState(false);
  const [agreeDataTruth, setAgreeDataTruth] = useState(false);
  const [electronicSignature, setElectronicSignature] = useState('');

  const [activeTab, setActiveTab] = useState<'form' | 'status'>('form');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let isMounted = true;
    listUserLiveTradingApplications(user.uid)
      .then((res) => {
        if (isMounted) {
          setApplications(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [user]);

  const handleInstrumentToggle = (inst: string) => {
    if (interestedInstruments.includes(inst)) {
      if (interestedInstruments.length > 1) {
        setInterestedInstruments(interestedInstruments.filter((i) => i !== inst));
      }
    } else {
      setInterestedInstruments([...interestedInstruments, inst]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!fullName.trim() || !phoneNumber.trim() || !address.trim() || !idNumber.trim() || !electronicSignature.trim()) {
      setErrorMsg('Harap lengkapi seluruh kolom wajib bertanda bintang dan tanda tangan elektronik.');
      return;
    }
    if (!agreeTerms || !agreeRisk || !agreeNonBroker || !agreeDataTruth) {
      setErrorMsg('Anda wajib menyetujui seluruh 4 pernyataan Syarat & Ketentuan Hukum dan Risiko.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const newApp = await submitLiveTradingApplication(user, {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        birthDate,
        nationality,
        country,
        province,
        city,
        address: address.trim(),
        idType,
        idNumber: idNumber.trim(),
        occupation,
        sourceOfFunds,
        annualIncomeRange,
        tradingExperience,
        riskTolerance,
        interestedInstruments,
        initialCapitalPlan,
        notes: notes.trim(),
        termsVersion: 'ID-LEGAL-v1.0',
        agreeTerms,
        agreeRisk,
        agreeNonBroker,
        agreeDataTruth,
        electronicSignature: electronicSignature.trim(),
      });

      setApplications((prev) => [newApp, ...prev]);
      setSuccessMsg('Pengajuan Akun Trading Live berhasil dikirim! Tim Kepatuhan & Risiko Solvee akan memverifikasi dokumen Anda.');
      setActiveTab('status');
      setSubmitting(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengirim pengajuan. Periksa kembali koneksi atau izin akun Anda.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 text-slate-900 dark:text-slate-100">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8 pb-4 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onBackToDemo}
          className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Workspace Demo</span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'form'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Formulir Pengajuan Baru
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer relative ${
              activeTab === 'status'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span>Status Pengajuan Saya</span>
            {applications.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                {applications.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 p-6 sm:p-8 text-white shadow-xl mb-8">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7 text-emerald-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-emerald-300 mb-1.5">
              Legal &amp; Kepatuhan RI (ID-LEGAL-v1.0)
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mb-2 text-balance">
              Pengajuan Akun Trading Live Solvee
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              Tingkatkan status akun demo Anda ke mode eksekusi real dengan verifikasi identitas (KYC) dan kepatuhan penuh terhadap undang-undang pasar keuangan Republik Indonesia (UU P2SK No. 4/2023, UU Pasar Modal, dan Peraturan Bappebti/OJK terkait).
            </p>
          </div>
        </div>
      </div>

      {!user ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-8 text-center">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-amber-900 dark:text-amber-200 mb-2">Autentikasi Diperlukan</h2>
          <p className="text-xs sm:text-sm text-amber-700 dark:text-amber-300 max-w-md mx-auto mb-6">
            Anda harus masuk dengan akun Google terverifikasi untuk mengajukan verifikasi KYC dan pembukaan Akun Live Trading Solvee.
          </p>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md cursor-pointer"
          >
            Masuk dengan Google Sekarang
          </button>
        </div>
      ) : activeTab === 'status' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Riwayat & Status Pengajuan Live Anda</h2>
            <span className="text-xs text-slate-500">UID: {user.uid}</span>
          </div>

          {loading ? (
            <div className="text-center py-12 text-xs text-slate-500">Memuat status pengajuan...</div>
          ) : applications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Belum Ada Pengajuan</h3>
              <p className="text-xs text-slate-500 mb-4">Anda belum mengirimkan formulir permohonan Akun Trading Live.</p>
              <button
                type="button"
                onClick={() => setActiveTab('form')}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
              >
                Isi Formulir Pengajuan
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">#{app.id}</span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">{new Date(app.createdAt).toLocaleString('id-ID')}</span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{app.nationality}</span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{app.fullName}</div>
                      <div className="text-xs text-slate-500">{app.idType}: {app.idNumber} | Telp: {app.phoneNumber}</div>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {app.interestedInstruments.map((inst) => (
                        <span key={inst} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                          {inst}
                        </span>
                      ))}
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Modal Rencana: {app.initialCapitalPlan}
                      </span>
                    </div>
                    {app.adminNote && (
                      <div className="mt-2 text-xs bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 p-2.5 rounded-lg text-amber-900 dark:text-amber-200">
                        <strong>Catatan Admin / Kepatuhan:</strong> {app.adminNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end justify-between gap-3 shrink-0">
                    <div>
                      {app.status === 'approved' ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Disetujui (Live Aktif)</span>
                        </div>
                      ) : app.status === 'rejected' ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-bold">
                          <XCircle className="w-4 h-4 text-rose-600" />
                          <span>Ditolak / Perlu Revisi</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-xs font-bold">
                          <Clock className="w-4 h-4 text-amber-600 animate-spin" />
                          <span>Menunggu Verifikasi Kepatuhan</span>
                        </div>
                      )}
                    </div>
                    {app.status === 'approved' && (
                      <button
                        type="button"
                        onClick={onBackToDemo}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm cursor-pointer"
                      >
                        Buka Terminal Live Anda
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8">
          {successMsg && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Identitas Pribadi & Kontak */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Data Identitas Pribadi & Kontak (KYC)</h2>
                <p className="text-xs text-slate-500">Sesuai dengan Kartu Identitas Resmi yang berlaku.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Lengkap Sesuai Identitas *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="cth. Budi Prakoso"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nomor Telepon / WhatsApp Aktif *
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="cth. +6281234567890"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tanggal Lahir *
                </label>
                <input
                  type="date"
                  required
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Kewarganegaraan *
                </label>
                <input
                  type="text"
                  required
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Jenis Identitas *
                </label>
                <select
                  value={idType}
                  onChange={(e) => setIdType(e.target.value as LiveTradingIdType)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="KTP">KTP (Kartu Tanda Penduduk)</option>
                  <option value="PASPOR">Paspor</option>
                  <option value="SIM">SIM (Surat Izin Mengemudi)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nomor Identitas (NIK / Paspor / SIM) *
                </label>
                <input
                  type="text"
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="cth. 3171012345670001"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Provinsi *</label>
                <input
                  type="text"
                  required
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="cth. Jawa Barat"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kabupaten / Kota *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="cth. Bandung"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Negara Domisili *</label>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Alamat Tempat Tinggal Sesuai KTP *</label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="cth. Jl. Sudirman No. 45, RT 02 / RW 05, Kel. Senayan, Kec. Kebayoran Baru"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Section 2: Profil Keuangan & Pengalaman Trading */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">2. Profil Keuangan & Kuesioner Risiko</h2>
                <p className="text-xs text-slate-500">Kepatuhan asesmen kecocokan instrumen dan profil risiko investor.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Pekerjaan / Profesi *</label>
                <input
                  type="text"
                  required
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Sumber Dana Utama *</label>
                <select
                  value={sourceOfFunds}
                  onChange={(e) => setSourceOfFunds(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Gaji / Pendapatan Pribadi">Gaji / Pendapatan Pribadi</option>
                  <option value="Hasil Investasi / Dividen">Hasil Investasi / Dividen</option>
                  <option value="Hasil Usaha / Bisnis">Hasil Usaha / Bisnis</option>
                  <option value="Tabungan / Warisan">Tabungan / Warisan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Rentang Penghasilan Tahunan *</label>
                <select
                  value={annualIncomeRange}
                  onChange={(e) => setAnnualIncomeRange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Di bawah Rp 50 juta">Di bawah Rp 50 juta</option>
                  <option value="Rp 50 juta - Rp 100 juta">Rp 50 juta - Rp 100 juta</option>
                  <option value="Rp 100 juta - Rp 500 juta">Rp 100 juta - Rp 500 juta</option>
                  <option value="Di atas Rp 500 juta">Di atas Rp 500 juta</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Pengalaman Trading *</label>
                <select
                  value={tradingExperience}
                  onChange={(e) => setTradingExperience(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Kurang dari 1 Tahun">Kurang dari 1 Tahun</option>
                  <option value="1 - 3 Tahun">1 - 3 Tahun</option>
                  <option value="3 - 5 Tahun">3 - 5 Tahun</option>
                  <option value="Lebih dari 5 Tahun">Lebih dari 5 Tahun</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Toleransi Risiko *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Konservatif', 'Moderat', 'Agresif'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setRiskTolerance(lvl)}
                      className={`py-2 px-3 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                        riskTolerance === lvl
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Rencana Modal Awal *</label>
                <input
                  type="text"
                  required
                  value={initialCapitalPlan}
                  onChange={(e) => setInitialCapitalPlan(e.target.value)}
                  placeholder="cth. USD $5,000 / Rp 75 Juta"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Instrumen yang Diminati (Pilih minimal 1) *</label>
              <div className="flex flex-wrap gap-2">
                {['Crypto', 'Saham US', 'Saham IDX', 'Forex', 'Komoditas (Emas/Minyak)'].map((inst) => {
                  const active = interestedInstruments.includes(inst);
                  return (
                    <button
                      key={inst}
                      type="button"
                      onClick={() => handleInstrumentToggle(inst)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {active ? '✓ ' : '+ '} {inst}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Catatan Tambahan (Opsional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="cth. Saya memerlukan akses API trading untuk bot kuantitatif."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Section 3: 12 Pasal S&K Hukum Indonesia (ID-LEGAL-v1.0) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <FileSignature className="w-5 h-5 text-amber-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Syarat & Ketentuan Pengikatan Hukum Indonesia (ID-LEGAL-v1.0)</h2>
                <p className="text-xs text-slate-500">Pelepasan Tanggung Jawab Hukum, Kepatuhan Perundangan, & Penyelesaian Sengketa.</p>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
              <p className="font-bold text-slate-900 dark:text-white">
                DOKUMEN HUKUM PERJANJIAN PEMBUKAAN AKUN TRADING LIVE SOLVEE (VERSI ID-LEGAL-v1.0)
              </p>
              <p>
                Dengan mencentang persetujuan di bawah ini, Pemohon menyatakan tunduk dan terikat secara sah pada ketentuan hukum Republik Indonesia, termasuk namun tidak terbatas pada Undang-Undang Pengembangan dan Penguatan Sektor Keuangan (UU P2SK No. 4/2023), Undang-Undang Pasar Modal No. 8/1995, Undang-Undang Perdagangan Berjangka Komoditi No. 10/2011, Kitab Undang-Undang Hukum Perdata (Pasal 1320 tentang sahnya perjanjian), Undang-Undang Tindak Pidana Pencucian Uang (UU TPPU No. 8/2010), Undang-Undang ITE No. 11/2008 jo. UU No. 1/2024, serta Undang-Undang Pelindungan Data Pribadi (UU PDP No. 27/2022).
              </p>
              <div className="space-y-2">
                <p><strong>Pasal 1 (Definisi & Subjek):</strong> Solvee menyediakan fasilitas analitika dan jembatan eksekusi pasar keuangan global. Pemohon menjamin kebenaran seluruh data identitas yang diserahkan.</p>
                <p><strong>Pasal 2 (Pelepasan Tanggung Jawab Risiko / Disclaimer):</strong> Perdagangan derivatif, saham, crypto, dan valas mengandung risiko kerugian finansial yang signifikan. Pemohon bertanggung jawab penuh atas segala keputusan transaksi.</p>
                <p><strong>Pasal 3 (Kepatuhan Anti-Pencucian Uang / APU-PPT):</strong> Pemohon menjamin bahwa seluruh sumber dana yang disetorkan berasal dari sumber yang sah secara hukum dan bukan tindak pidana.</p>
                <p><strong>Pasal 4 (Penyelesaian Sengketa):</strong> Segala perselisihan yang timbul akan diselesaikan secara musyawarah, atau melalui Badan Arbitrase Nasional Indonesia (BANI) apabila diperlukan.</p>
                <p><strong>Pasal 5 s.d. 12 (Kerahasiaan, Keamanan API, Keadaan Kahar / Force Majeure, & Yurisdiksi):</strong> Tunduk pada hukum yang berlaku di wilayah yurisdiksi Republik Indonesia.</p>
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  Saya telah membaca, memahami, dan menyetujui seluruh 12 Pasal Syarat & Ketentuan Hukum (ID-LEGAL-v1.0). *
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={agreeRisk}
                  onChange={(e) => setAgreeRisk(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  Saya menyadari sepenuhnya bahwa trading instrumen finansial berisiko tinggi dan saya siap menanggung seluruh risiko kerugian. *
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={agreeNonBroker}
                  onChange={(e) => setAgreeNonBroker(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  Saya memahami bahwa Solvee bertindak sebagai platform teknologi riset dan analitika canggih yang bermitra dengan likuidator terverifikasi. *
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={agreeDataTruth}
                  onChange={(e) => setAgreeDataTruth(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  Saya menjamin bahwa seluruh data identitas, nomor telepon, dan dokumen KYC yang saya berikan adalah benar, valid, dan milik pribadi. *
                </span>
              </label>
            </div>

            {/* Signature */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tanda Tangan Elektronik (Ketik Nama Lengkap sebagai Tanda Tangan Sah) *
              </label>
              <input
                type="text"
                required
                value={electronicSignature}
                onChange={(e) => setElectronicSignature(e.target.value)}
                placeholder="cth. Budi Prakoso"
                className="w-full sm:w-96 px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-serif italic text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Ketik nama lengkap Anda di atas sebagai meterai tanda tangan elektronik yang sah secara hukum (UU ITE).
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 pt-4">
            <button
              type="button"
              onClick={onBackToDemo}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>Mengirim Pengajuan...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim Pengajuan Akun Live</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
