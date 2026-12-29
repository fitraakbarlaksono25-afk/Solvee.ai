import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  ExternalLink,
  Flame,
  Gift,
  Plus,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { callFreeAiChatBrowser } from '../utils/freeAiClient';
import { useWorkspaceSettings } from '../utils/i18n';
import type { MarketSubmissionRecord } from '../types/trading';
import {
  adminDeleteMarketSubmission,
  listApprovedMarketSubmissions,
  submitMarketSubmission,
} from '../lib/firebase';

const VALID_AIRDROP_CATEGORIES: AirdropCategory[] = [
  'Layer 1',
  'Layer 2',
  'DeFi',
  'AI & DePIN',
  'Restaking',
  'NFT / Gaming',
  'SocialFi',
];
const VALID_AIRDROP_STATUSES: AirdropStatus[] = [
  'Testnet Gratis',
  'Confirmed',
  'Mainnet / Epoch',
  'Retrospektif',
];
const VALID_AIRDROP_COSTS: AirdropCost[] = ['Gratis ($0)', 'Gas Kecil (<$10)', 'Modal / LP'];

function mapSubmissionToAirdrop(sub: MarketSubmissionRecord): AirdropItem & { submissionId?: string } {
  const category: AirdropCategory = VALID_AIRDROP_CATEGORIES.includes(
    sub.categoryOrSector as AirdropCategory,
  )
    ? (sub.categoryOrSector as AirdropCategory)
    : 'Layer 2';
  const status: AirdropStatus = VALID_AIRDROP_STATUSES.includes(sub.stageOrStatus as AirdropStatus)
    ? (sub.stageOrStatus as AirdropStatus)
    : 'Testnet Gratis';
  const cost: AirdropCost = VALID_AIRDROP_COSTS.includes(sub.costOrCurrency as AirdropCost)
    ? (sub.costOrCurrency as AirdropCost)
    : 'Gratis ($0)';
  const maxReward = Math.max(50, Number(sub.numericHigh || 1000));
  const minReward = Math.max(0, Number(sub.numericLow || Math.round(maxReward * 0.25)));
  const cleanUrl = /^https?:\/\/.+$/i.test(sub.officialUrl || '')
    ? sub.officialUrl
    : 'https://defillama.com';

  return {
    id: sub.id,
    submissionId: sub.id,
    name: sub.title || 'Airdrop Komunitas',
    ticker: (sub.ticker || 'TBA').toUpperCase(),
    network: sub.marketOrNetwork || 'EVM / Multi-Chain',
    category,
    status,
    cost,
    difficulty: 'Mudah',
    estRewardMin: minReward,
    estRewardMax: maxReward,
    estTimePerWeek: 'Fleksibel',
    funding: `Kurasi Komunitas · ${sub.submittedByName || 'Member'}`,
    deadline: 'Pantau Berkala',
    description:
      sub.summary || 'Proyek airdrop yang telah diverifikasi kurator untuk radar komunitas Solvee.',
    whyInteresting: `Diajukan oleh ${sub.submittedByName || 'anggota komunitas Solvee'} & disetujui kurator.`,
    antiSybilTips:
      'Selalu cek ulang tautan resmi dari akun terverifikasi sebelum menghubungkan wallet.',
    officialUrl: cleanUrl,
    tasks: [
      {
        id: 'c1',
        text: 'Riset tautan resmi & audit keamanan smart contract',
        hint: 'Hindari iklan pencarian palsu.',
      },
      {
        id: 'c2',
        text: 'Lakukan interaksi awal sesuai aturan proyek',
        hint: 'Simpan bukti transaksi penting.',
      },
    ],
    isCustom: true,
    sourceLabel: 'Komunitas Terkurasi',
  };
}

export type AirdropCategory =
  | 'Layer 1'
  | 'Layer 2'
  | 'DeFi'
  | 'AI & DePIN'
  | 'Restaking'
  | 'NFT / Gaming'
  | 'SocialFi';

export type AirdropStatus = 'Testnet Gratis' | 'Confirmed' | 'Mainnet / Epoch' | 'Retrospektif';
export type AirdropCost = 'Gratis ($0)' | 'Gas Kecil (<$10)' | 'Modal / LP';
export type AirdropDifficulty = 'Mudah' | 'Sedang' | 'Lanjutan';

export interface AirdropTaskItem {
  id: string;
  text: string;
  hint: string;
}

export interface AirdropItem {
  id: string;
  name: string;
  ticker: string;
  network: string;
  category: AirdropCategory;
  status: AirdropStatus;
  cost: AirdropCost;
  difficulty: AirdropDifficulty;
  estRewardMin: number;
  estRewardMax: number;
  estTimePerWeek: string;
  funding: string;
  deadline: string;
  description: string;
  whyInteresting: string;
  antiSybilTips: string;
  officialUrl: string;
  faucetUrl?: string;
  tasks: AirdropTaskItem[];
  isCustom?: boolean;
  isAutoDiscovered?: boolean;
  autoDiscoveredAt?: string;
  sourceLabel?: string;
}

interface CryptoEventItem {
  id: string;
  title: string;
  category: 'Mainnet' | 'Token Unlock' | 'Upgrade' | 'Konferensi' | 'TGE / Snapshot';
  isoDate: string;
  dateLabel: string;
  token?: string;
  impact: 'Tinggi' | 'Sedang' | 'Rendah';
  summary: string;
  whatToWatch: string;
}

interface LiveTokenlessProtocol {
  name: string;
  slug: string;
  category: string;
  chains: string[];
  tvlUsd: number;
  change1d: number | null;
  change7d: number | null;
  url: string;
  logo: string;
}

interface LiveTrendingCoin {
  id: string;
  name: string;
  symbol: string;
  marketCapRank: number | null;
  priceBtc: number | null;
  change24hPct: number | null;
  thumb: string;
}

interface LiveRecentRaise {
  id: string;
  name: string;
  round: string;
  amountMillions: number;
  category: string;
  chains: string[];
  investors: string[];
  dateIso: string;
  sourceUrl: string;
}

interface LiveCryptoEvent {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  category: string;
}

interface TrackedWallet {
  id: string;
  label: string;
  publicAddress: string;
  network: string;
  weeklyTx: number;
  uniqueDays: number;
  hasSeparateFunding: boolean;
  notes: string;
}

const STORAGE_KEYS = {
  tasks: 'bullscope_airdrop_tasks_v2',
  bookmarks: 'bullscope_airdrop_bookmarks_v2',
  customAirdrops: 'bullscope_airdrop_custom_v2',
  wallets: 'bullscope_airdrop_wallets_v2',
};

const CURATED_AIRDROPS: AirdropItem[] = [
  {
    id: 'air_monad',
    name: 'Monad Network',
    ticker: 'MON',
    network: 'Monad L1 (EVM)',
    category: 'Layer 1',
    status: 'Testnet Gratis',
    cost: 'Gratis ($0)',
    difficulty: 'Mudah',
    estRewardMin: 800,
    estRewardMax: 4500,
    estTimePerWeek: '15–20 menit',
    funding: '$225M (Paradigm)',
    deadline: 'Q2–Q3 2027',
    description: 'Blockchain Layer 1 kompatibel EVM dengan eksekusi paralel ultra-cepat hingga 10.000 TPS.',
    whyInteresting: 'Didukung investor Tier-1 besar ($225 juta). Tidak perlu modal uang asli untuk mulai di testnet.',
    antiSybilTips: 'Lakukan interaksi tersebar di beberapa hari berbeda tiap minggu, jangan klaim faucet dan langsung berhenti.',
    officialUrl: 'https://testnet.monad.xyz',
    faucetUrl: 'https://testnet.monad.xyz/faucet',
    tasks: [
      { id: 't1', text: 'Klaim token MON testnet dari faucet resmi', hint: 'Cukup masukkan alamat wallet EVM (MetaMask/Rabby).' },
      { id: 't2', text: 'Lakukan swap & tambah likuiditas di 2–3 DEX ekosistem', hint: 'Variasikan jumlah transaksi agar terlihat natural.' },
      { id: 't3', text: 'Coba mint NFT komunitas atau deploy smart contract ringan', hint: 'Interaksi kontrak unik biasanya memberi bobot poin ekstra.' },
    ],
  },
  {
    id: 'air_berachain',
    name: 'Berachain Ecosystem',
    ticker: 'BERA',
    network: 'Berachain (PoL)',
    category: 'Layer 1',
    status: 'Mainnet / Epoch',
    cost: 'Modal / LP',
    difficulty: 'Sedang',
    estRewardMin: 500,
    estRewardMax: 3000,
    estTimePerWeek: '30 menit',
    funding: '$142M (Polychain)',
    deadline: 'Epoch Berjalan',
    description: 'Jaringan Layer 1 dengan mekanisme Proof-of-Liquidity (PoL) yang memberi insentif ke penyedia likuiditas.',
    whyInteresting: 'Insentif BGT didistribusikan ke pool aktif setiap epoch dan bisa didelegasikan ke validator.',
    antiSybilTips: 'Pertahankan likuiditas minimal beberapa minggu (jangan keluar-masuk cepat dalam 1 jam).',
    officialUrl: 'https://berachain.com',
    tasks: [
      { id: 't1', text: 'Sediakan likuiditas di BEX (mis. HONEY / USDC)', hint: 'Pilih pool stabil jika ingin meminimalkan impermanent loss.' },
      { id: 't2', text: 'Stake LP token ke reward vault untuk mengumpulkan BGT', hint: 'Klaim BGT berkala dan periksa APY vault.' },
      { id: 't3', text: 'Delegasikan BGT ke validator dan ikut voting governance', hint: 'Aktivitas voting menunjukkan pengguna asli ekosistem.' },
    ],
  },
  {
    id: 'air_abstract',
    name: 'Abstract Chain',
    ticker: 'ABS',
    network: 'Abstract L2 (ZK)',
    category: 'Layer 2',
    status: 'Retrospektif',
    cost: 'Gas Kecil (<$10)',
    difficulty: 'Mudah',
    estRewardMin: 350,
    estRewardMax: 2200,
    estTimePerWeek: '15 menit',
    funding: 'Igloo Inc (Pudgy)',
    deadline: 'XP Musim Aktif',
    description: 'Layer 2 konsumen berbasis ZK Stack dari pencipta Pudgy Penguins dengan fokus aplikasi harian & gaming.',
    whyInteresting: 'Sistem XP mingguan transparan, mudah dipahami pemula, dan komunitas konsumen yang sangat aktif.',
    antiSybilTips: 'Gunakan satu wallet utama dengan aktivitas aplikasi sosial/game yang konsisten.',
    officialUrl: 'https://abs.xyz',
    tasks: [
      { id: 't1', text: 'Buat Abstract Global Wallet & hubungkan akun sosial', hint: 'Ikuti verifikasi dasar untuk membuka badge awal.' },
      { id: 't2', text: 'Bridge sedikit ETH ke jaringan Abstract', hint: 'Gunakan bridge resmi untuk keamanan maksimal.' },
      { id: 't3', text: 'Klaim XP & badge mingguan dari dApp unggulan', hint: 'Cek tab Discover setiap awal pekan.' },
    ],
  },
  {
    id: 'air_megaeth',
    name: 'MegaETH Testnet',
    ticker: 'MEGA',
    network: 'MegaETH L2 (EVM)',
    category: 'Layer 2',
    status: 'Testnet Gratis',
    cost: 'Gratis ($0)',
    difficulty: 'Mudah',
    estRewardMin: 400,
    estRewardMax: 2800,
    estTimePerWeek: '15 menit',
    funding: '$20M+ (Vitalik, Dragonfly)',
    deadline: 'Tahap Testnet',
    description: 'Layer 2 real-time Ethereum dengan target blok sub-10ms untuk aplikasi trading & game berkecepatan tinggi.',
    whyInteresting: 'Didukung tokoh Ethereum termasuk Vitalik Buterin. Uji coba testnet gratis tanpa risiko modal.',
    antiSybilTips: 'Simpan riwayat interaksi minimal 2 minggu berturut-turut dan gunakan beberapa dApp berbeda.',
    officialUrl: 'https://megaeth.com',
    tasks: [
      { id: 't1', text: 'Tambahkan RPC Testnet MegaETH ke wallet', hint: 'Pastikan mengambil konfigurasi dari situs resmi.' },
      { id: 't2', text: 'Klaim ETH testnet & coba transaksi DEX', hint: 'Uji kecepatan swap dan limit order.' },
      { id: 't3', text: 'Ikut misi komunitas & kumpulkan peran Discord', hint: 'Peran kontributor kadang masuk kriteria tambahan.' },
    ],
  },
  {
    id: 'air_grass',
    name: 'Grass Network (Epoch 2)',
    ticker: 'GRASS',
    network: 'Solana DePIN',
    category: 'AI & DePIN',
    status: 'Confirmed',
    cost: 'Gratis ($0)',
    difficulty: 'Mudah',
    estRewardMin: 200,
    estRewardMax: 1800,
    estTimePerWeek: '5 menit (Pasif)',
    funding: '$4.5M (Polychain)',
    deadline: 'Season 2 Berjalan',
    description: 'Jaringan DePIN yang memanfaatkan bandwidth internet menganggur untuk pengumpulan data pelatihan AI.',
    whyInteresting: 'Cocok untuk pemula: cukup pasang ekstensi/aplikasi resmi dan biarkan aktif saat bekerja.',
    antiSybilTips: 'Jangan gunakan VPN murahan atau banyak akun di satu IP rumah yang sama.',
    officialUrl: 'https://app.getgrass.io',
    tasks: [
      { id: 't1', text: 'Daftar akun & verifikasi email di portal resmi', hint: 'Gunakan email aktif agar aman saat klaim reward.' },
      { id: 't2', text: 'Pasang aplikasi desktop/ekstensi untuk multiplier poin', hint: 'Koneksi stabil meningkatkan kualitas skor node.' },
      { id: 't3', text: 'Hubungkan & verifikasi wallet Solana Anda', hint: 'Wajib dilakukan sebelum penutupan epoch.' },
    ],
  },
  {
    id: 'air_dawn',
    name: 'DAWN Validator',
    ticker: 'DAWN',
    network: 'Solana / DePIN',
    category: 'AI & DePIN',
    status: 'Testnet Gratis',
    cost: 'Gratis ($0)',
    difficulty: 'Mudah',
    estRewardMin: 180,
    estRewardMax: 1200,
    estTimePerWeek: '5 menit (Pasif)',
    funding: '$33M (Dragonfly)',
    deadline: 'Berjalan',
    description: 'Protokol internet nirkabel terdesentralisasi (DePIN) yang memberi poin harian bagi validator browser.',
    whyInteresting: 'Pendanaan besar untuk kategori DePIN dan sangat ringan dijalankan tanpa modal.',
    antiSybilTips: 'Satu IP residensial untuk satu akun validator, hindari script bot otomatis.',
    officialUrl: 'https://dawnvalidator.com',
    tasks: [
      { id: 't1', text: 'Install ekstensi resmi DAWN Validator', hint: 'Periksa ulasan dan tautan dari akun resmi.' },
      { id: 't2', text: 'Selesaikan tugas sosial tambahan untuk bonus poin', hint: 'Menambah total poin dasar sebelum TGE.' },
    ],
  },
  {
    id: 'air_layerzero',
    name: 'LayerZero Ecosystem S2',
    ticker: 'ZRO',
    network: 'Omnichain (Stargate)',
    category: 'DeFi',
    status: 'Retrospektif',
    cost: 'Gas Kecil (<$10)',
    difficulty: 'Lanjutan',
    estRewardMin: 300,
    estRewardMax: 1800,
    estTimePerWeek: '25 menit',
    funding: '$263M (a16z, Sequoia)',
    deadline: 'Berkelanjutan',
    description: 'Protokol pesan lintas blockchain. Mengirim aset atau voting lewat aplikasi omnichain berpotensi mendapat alokasi lanjutan.',
    whyInteresting: 'Infrastruktur standar industri dengan ratusan dApp terintegrasi di Arbitrum, Optimism, dan Base.',
    antiSybilTips: 'Hindari pola bridge bolak-balik nominal sama persis antar 2 chain saja.',
    officialUrl: 'https://layerzero.network',
    tasks: [
      { id: 't1', text: 'Lakukan bridge lintas rantai melalui Stargate', hint: 'Pilih jaringan murah seperti Arbitrum ↔ Base.' },
      { id: 't2', text: 'Stake sedikit ZRO & ikut voting governance', hint: 'Staker aktif sering mendapat prioritas ekosistem.' },
      { id: 't3', text: 'Gunakan dApp berbasis standar OFT', hint: 'Perluas jumlah kontrak unik yang disentuh.' },
    ],
  },
  {
    id: 'air_hyperliquid',
    name: 'Hyperliquid Ecosystem',
    ticker: 'HYPE',
    network: 'HyperEVM / L1',
    category: 'DeFi',
    status: 'Mainnet / Epoch',
    cost: 'Modal / LP',
    difficulty: 'Lanjutan',
    estRewardMin: 600,
    estRewardMax: 5000,
    estTimePerWeek: '45 menit',
    funding: 'Mandiri (Self-funded)',
    deadline: 'Ekosistem HyperEVM',
    description: 'DEX perpetual on-chain terbesar dengan ekosistem HyperEVM baru yang banyak protokolnya belum merilis token.',
    whyInteresting: 'Airdrop musim pertamanya sangat besar; banyak proyek DeFi baru di HyperEVM sedang membangun program poin.',
    antiSybilTips: 'Gunakan manajemen risiko ketat saat trading futures/perps, jangan mengejar volume dengan leverage ekstrem.',
    officialUrl: 'https://app.hyperliquid.xyz',
    tasks: [
      { id: 't1', text: 'Lakukan swap spot organik & coba protokol lending HyperEVM', hint: 'Prioritaskan transaksi spot jika ingin risiko rendah.' },
      { id: 't2', text: 'Catat protokol ekosistem yang belum punya token', hint: 'Gunakan tab Radar Live untuk memantau TVL.' },
    ],
  },
  {
    id: 'air_eigenlayer',
    name: 'EigenLayer & AVS',
    ticker: 'EIGEN',
    network: 'Ethereum / Restaking',
    category: 'Restaking',
    status: 'Mainnet / Epoch',
    cost: 'Modal / LP',
    difficulty: 'Sedang',
    estRewardMin: 400,
    estRewardMax: 3200,
    estTimePerWeek: '15 menit',
    funding: '$170M+ (a16z)',
    deadline: 'Ongoing Rewards',
    description: 'Ekosistem restaking terbesar di Ethereum untuk mengamankan layanan aktif (AVS) dengan imbal hasil ganda.',
    whyInteresting: 'Banyak AVS baru berpotensi mendistribusikan token langsung kepada delegator/restaker aktif.',
    antiSybilTips: 'Selalu cek biaya gas Ethereum sebelum transaksi dan pilih operator bereputasi tinggi.',
    officialUrl: 'https://eigenlayer.xyz',
    tasks: [
      { id: 't1', text: 'Stake Liquid Restaking Token (seperti eETH / ezETH)', hint: 'Bandingkan yield dasar dan risiko smart contract.' },
      { id: 't2', text: 'Delegasikan ke operator AVS aktif', hint: 'Periksa daftar layanan AVS yang diamankan operator.' },
    ],
  },
  {
    id: 'air_polymarket',
    name: 'Polymarket Activity',
    ticker: 'POLY',
    network: 'Polygon (USDC)',
    category: 'SocialFi',
    status: 'Retrospektif',
    cost: 'Modal / LP',
    difficulty: 'Sedang',
    estRewardMin: 300,
    estRewardMax: 2500,
    estTimePerWeek: '20 menit',
    funding: '$74M (Founders Fund)',
    deadline: 'Spekulatif',
    description: 'Platform prediksi pasar terdesentralisasi terbesar di dunia untuk event ekonomi, olahraga, dan kripto.',
    whyInteresting: 'Volume transaksi miliaran dolar dan sangat populer di arus utama tanpa token resmi yang sudah rilis.',
    antiSybilTips: 'Berpartisipasi wajar dengan analisis nyata — hindari wash trading dua sisi di akun berbeda.',
    officialUrl: 'https://polymarket.com',
    tasks: [
      { id: 't1', text: 'Sediakan likuiditas atau lakukan prediksi nominal wajar', hint: 'Pilih pasar dengan likuiditas dalam dan spread tipis.' },
      { id: 't2', text: 'Aktif di beberapa kategori event berbeda', hint: 'Menunjukkan pola penggunaan organik.' },
    ],
  },
  {
    id: 'air_farcaster',
    name: 'Farcaster & Warpcast',
    ticker: 'WARP',
    network: 'Optimism / Base',
    category: 'SocialFi',
    status: 'Retrospektif',
    cost: 'Gas Kecil (<$10)',
    difficulty: 'Mudah',
    estRewardMin: 150,
    estRewardMax: 1500,
    estTimePerWeek: '20 menit',
    funding: '$180M (Paradigm)',
    deadline: 'Berkelanjutan',
    description: 'Jaringan sosial Web3 terbuka tempat kreator & developer berbagi proyek mini (Frames) serta sering menerima airdrop komunitas.',
    whyInteresting: 'Pemegang akun aktif & Power Badge sering langsung memenuhi syarat airdrop koin komunitas ekosistem Base.',
    antiSybilTips: 'Berinteraksi seperti pengguna sosial nyata: buat diskusi berkualitas, bukan spam link.',
    officialUrl: 'https://warpcast.com',
    tasks: [
      { id: 't1', text: 'Lengkapi profil & hubungkan wallet Base/Ethereum', hint: 'Gunakan wallet khusus komunitas Web3.' },
      { id: 't2', text: 'Bergabung ke channel edukasi/DeFi & posting rutin', hint: 'Konsistensi membangun reputasi on-chain.' },
    ],
  },
  {
    id: 'air_magiceden',
    name: 'Magic Eden Diamonds',
    ticker: 'ME',
    network: 'Solana / Base / BTC',
    category: 'NFT / Gaming',
    status: 'Confirmed',
    cost: 'Gas Kecil (<$10)',
    difficulty: 'Mudah',
    estRewardMin: 200,
    estRewardMax: 1400,
    estTimePerWeek: '15 menit',
    funding: '$147M (Paradigm)',
    deadline: 'Reward Aktif',
    description: 'Marketplace NFT multi-chain dengan program loyalitas Diamonds harian bagi pengguna aktif.',
    whyInteresting: 'Mendukung Solana, Base, Ethereum, hingga Bitcoin Ordinals dalam satu dashboard.',
    antiSybilTips: 'Hindari membeli/menjual NFT yang sama bolak-balik antar wallet sendiri.',
    officialUrl: 'https://magiceden.io',
    tasks: [
      { id: 't1', text: 'Tautkan wallet multi-chain Anda di profil', hint: 'Pastikan hanya memakai situs resmi.' },
      { id: 't2', text: 'Lakukan listing atau penawaran organik koleksi terverifikasi', hint: 'Fokus pada koleksi berlikuiditas baik.' },
    ],
  },
];

const CRYPTO_EVENTS: CryptoEventItem[] = [
  {
    id: 'ev_1',
    title: 'Upgrade Ethereum Pectra & Optimasi Staking Validator',
    category: 'Upgrade',
    isoDate: '2027-01-20',
    dateLabel: '20 Jan 2027',
    token: 'ETH',
    impact: 'Tinggi',
    summary: 'Peningkatan pengalaman dompet (account abstraction) dan efisiensi batas saldo validator.',
    whatToWatch: 'Pantau biaya gas L2, volume staking ETH, serta pergerakan LST/LRT.',
  },
  {
    id: 'ev_2',
    title: 'Token Unlock Bulanan Arbitrum (ARB)',
    category: 'Token Unlock',
    isoDate: '2027-01-16',
    dateLabel: '16 Jan 2027',
    token: 'ARB',
    impact: 'Tinggi',
    summary: 'Pelepasan suplai berkala ke kontributor awal dan investor ekosistem L2.',
    whatToWatch: 'Waspadai volatilitas jangka pendek 48 jam sebelum dan sesudah unlock.',
  },
  {
    id: 'ev_3',
    title: 'Token Unlock Optimism (OP) & Ekosistem Superchain',
    category: 'Token Unlock',
    isoDate: '2027-01-31',
    dateLabel: '31 Jan 2027',
    token: 'OP',
    impact: 'Sedang',
    summary: 'Jadwal distribusi token bulanan tim dan investor awal Optimism.',
    whatToWatch: 'Perhatikan rasio suplai beredar terhadap kapitalisasi pasar dan volume bursa.',
  },
  {
    id: 'ev_4',
    title: 'Gelombang Snapshot Musim Baru DePIN & AI',
    category: 'TGE / Snapshot',
    isoDate: '2027-02-12',
    dateLabel: '12 Feb 2027',
    token: 'GRASS',
    impact: 'Sedang',
    summary: 'Evaluasi akhir aktivitas epoch bagi kontributor bandwidth dan validator browser.',
    whatToWatch: 'Pastikan alamat wallet penerima sudah terhubung dan terverifikasi sebelum batas waktu.',
  },
  {
    id: 'ev_5',
    title: 'Peluncuran Fase Mainnet Publik L1 Paralel',
    category: 'Mainnet',
    isoDate: '2027-03-05',
    dateLabel: '05 Mar 2027',
    token: 'MON',
    impact: 'Tinggi',
    summary: 'Transisi dari fase pengujian testnet menuju blok produksi mainnet pertama.',
    whatToWatch: 'Cek pengumuman checker eligibilitas resmi; jangan pernah klik tautan DM pribadi.',
  },
  {
    id: 'ev_6',
    title: 'Konferensi Web3 Global & Demo Day VC',
    category: 'Konferensi',
    isoDate: '2027-04-18',
    dateLabel: '18 Apr 2027',
    impact: 'Sedang',
    summary: 'Pertemuan founder, developer, dan modal ventura yang kerap mengumumkan program testnet baru.',
    whatToWatch: 'Biasanya diikuti rilis narasi sektor baru seperti AI Agent, RWA, dan ZK Rollups.',
  },
];

const FAUCET_DIRECTORY = [
  { name: 'Google Cloud Web3 Faucet', networks: 'Ethereum Sepolia, Holesky', type: 'Gratis (Akun Google)', url: 'https://cloud.google.com/application/web3/faucet' },
  { name: 'Alchemy Sepolia Faucet', networks: 'Ethereum Sepolia, Base Sepolia', type: 'Gratis (Login)', url: 'https://www.alchemy.com/faucets' },
  { name: 'Solana Devnet Faucet', networks: 'Solana Devnet / Testnet', type: 'Gratis', url: 'https://faucet.solana.com' },
  { name: 'Circle Testnet USDC Faucet', networks: 'ETH, Base, Arbitrum, Avalanche', type: 'Gratis (10 USDC/2j)', url: 'https://faucet.circle.com' },
  { name: 'Monad Official Testnet Faucet', networks: 'Monad Testnet', type: 'Gratis', url: 'https://testnet.monad.xyz/faucet' },
  { name: 'Paradigm MultiFaucet', networks: 'Optimism, Base, Sepolia', type: 'Gratis', url: 'https://faucet.paradigm.xyz' },
];

const GLOSSARY_ITEMS = [
  { term: 'Airdrop', meaning: 'Distribusi token kripto gratis dari proyek baru kepada pengguna awal yang mencoba aplikasi atau membantu jaringan.' },
  { term: 'Testnet', meaning: 'Jaringan uji coba dengan uang "mainan" (gratis). Anda tidak keluar modal uang asli, cocok untuk belajar.' },
  { term: 'Snapshot', meaning: 'Tanggal dan jam saat proyek memotret saldo/aktivitas wallet Anda untuk menentukan siapa yang berhak dapat hadiah.' },
  { term: 'TGE (Token Generation Event)', meaning: 'Hari resmi token proyek pertama kali diluncurkan ke pasar dan bisa diklaim atau diperdagangkan.' },
  { term: 'Sybil', meaning: 'Aturan anti-kecurangan untuk menyaring orang yang membuat puluhan akun palsu dengan pola identik.' },
  { term: 'Gas Fee', meaning: 'Biaya transaksi kecil di jaringan blockchain (seperti biaya admin transfer).' },
  { term: 'Faucet', meaning: 'Situs resmi yang membagikan koin uji coba gratis khusus untuk keperluan testnet.' },
  { term: 'Bridge', meaning: 'Jembatan untuk memindahkan aset kripto dari satu jaringan ke jaringan lain (mis. dari Arbitrum ke Base).' },
  { term: 'TVL (Total Value Locked)', meaning: 'Total uang yang disimpan pengguna di suatu protokol. TVL besar biasanya menandakan proyek kuat dan dipercaya.' },
  { term: 'Vesting / Token Unlock', meaning: 'Jadwal pelepasan bertahap token tim atau investor awal ke pasar. Unlock besar bisa memicu volatilitas harga.' },
];

function formatCompactUsd(val: number): string {
  if (!Number.isFinite(val)) return '$0';
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

function daysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T00:00:00Z`).getTime();
  const now = Date.now();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

function maskAddress(addr: string): string {
  const clean = addr.trim();
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

function computeAntiSybilScore(w: TrackedWallet): number {
  let score = 20;
  if (w.weeklyTx >= 3) score += 25;
  else if (w.weeklyTx >= 1) score += 12;
  if (w.uniqueDays >= 3) score += 25;
  else if (w.uniqueDays >= 2) score += 15;
  if (w.hasSeparateFunding) score += 20;
  if (w.notes.trim().length > 0) score += 10;
  return Math.min(100, score);
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export interface AirdropEventsPageProps {
  user?: any;
  isAdmin?: boolean;
  onRequireSignIn?: () => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

export const AirdropEventsPage: React.FC<AirdropEventsPageProps> = ({
  user,
  isAdmin = false,
  onRequireSignIn,
  onRequestManualRefresh,
}) => {
  const { formatMoneyGlobal } = useWorkspaceSettings();

  const [activeTab, setActiveTab] = useState<
    'airdrops' | 'radar' | 'events' | 'wallets' | 'calculator' | 'guide'
  >('airdrops');

  // Filter states for Airdrops tab
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [costFilter, setCostFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'reward' | 'easy' | 'progress'>('reward');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  // Persisted user states
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>(() =>
    readStorage(STORAGE_KEYS.tasks, {}),
  );
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>(() =>
    readStorage(STORAGE_KEYS.bookmarks, {}),
  );
  const [marketAirdrops, setMarketAirdrops] = useState<AirdropItem[]>([]);
  const [isSubmittingAirdrop, setIsSubmittingAirdrop] = useState(false);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listApprovedMarketSubmissions('airdrop')
      .then((records) => {
        if (!active) return;
        setMarketAirdrops(records.map(mapSubmissionToAirdrop));
      })
      .catch((err) => {
        console.error('Failed to load approved airdrop submissions:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  const [wallets, setWallets] = useState<TrackedWallet[]>(() =>
    readStorage(STORAGE_KEYS.wallets, []),
  );

  // Modals
  const [selectedAirdrop, setSelectedAirdrop] = useState<AirdropItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAirdropForm, setNewAirdropForm] = useState({
    name: '',
    ticker: '',
    network: '',
    category: 'Layer 2' as AirdropCategory,
    status: 'Testnet Gratis' as AirdropStatus,
    cost: 'Gratis ($0)' as AirdropCost,
    estRewardMax: '1000',
    officialUrl: '',
    description: '',
  });

  // Wallet form
  const [walletForm, setWalletForm] = useState({
    label: '',
    publicAddress: '',
    network: 'Multi-Chain EVM',
    weeklyTx: '4',
    uniqueDays: '3',
    hasSeparateFunding: true,
    notes: '',
  });

  // Calculator reactive state
  const [calcWallets, setCalcWallets] = useState(3);
  const [calcRewardPerWallet, setCalcRewardPerWallet] = useState(1200);
  const [calcGasPerWallet, setCalcGasPerWallet] = useState(15);
  const [calcHitRatePct, setCalcHitRatePct] = useState(65);
  const [calcScenario, setCalcScenario] = useState<'conservative' | 'moderate' | 'bullish'>('moderate');

  // Event filter
  const [eventCategoryFilter, setEventCategoryFilter] = useState<string>('Semua');

  // Live Radar API state (auto-synced every 60s so brand new events appear immediately)
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<string | null>(null);
  const [liveProtocols, setLiveProtocols] = useState<LiveTokenlessProtocol[]>([]);
  const [liveTrending, setLiveTrending] = useState<LiveTrendingCoin[]>([]);
  const [liveRaises, setLiveRaises] = useState<LiveRecentRaise[]>([]);
  const [liveFeedEvents, setLiveFeedEvents] = useState<LiveCryptoEvent[]>([]);
  const [autoAirdrops, setAutoAirdrops] = useState<AirdropItem[]>(() => {
    try {
      const cached = localStorage.getItem('bullscope_auto_airdrops_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [autoAddedToast, setAutoAddedToast] = useState<number>(0);
  const [liveCountdown, setLiveCountdown] = useState<number>(60);
  const [liveEventFilter, setLiveEventFilter] = useState<string>('Semua');
  const [radarSearch, setRadarSearch] = useState('');

  // AI Copilot state
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [activeAirdropForAi, setActiveAirdropForAi] = useState<AirdropItem | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [aiBusy, setAiBusy] = useState(false);

  const persist = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage limits
    }
  };

  const fetchLiveRadar = useCallback(async (force = false, isManual = false) => {
    let extraHeaders: Record<string, string> = {};
    if (isManual && onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    setLiveLoading(true);
    try {
      const resp = await fetch(`/api/airdrops/live${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
        headers: extraHeaders,
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          updatedAt?: string;
          tokenlessProtocols?: LiveTokenlessProtocol[];
          trendingCoins?: LiveTrendingCoin[];
          recentRaises?: LiveRecentRaise[];
          liveEvents?: LiveCryptoEvent[];
          autoAirdrops?: AirdropItem[];
          newlyAddedCount?: number;
        };
        setLiveProtocols(Array.isArray(json.tokenlessProtocols) ? json.tokenlessProtocols : []);
        setLiveTrending(Array.isArray(json.trendingCoins) ? json.trendingCoins : []);
        setLiveRaises(Array.isArray(json.recentRaises) ? json.recentRaises : []);
        setLiveFeedEvents(Array.isArray(json.liveEvents) ? json.liveEvents : []);
        if (Array.isArray(json.autoAirdrops) && json.autoAirdrops.length > 0) {
          setAutoAirdrops(json.autoAirdrops);
          persist('bullscope_auto_airdrops_v1', json.autoAirdrops);
        }
        if (typeof json.newlyAddedCount === 'number' && json.newlyAddedCount > 0) {
          setAutoAddedToast(json.newlyAddedCount);
        }
        if (json.updatedAt) setLiveUpdatedAt(json.updatedAt);
        setLiveCountdown(60);
      }
    } catch {
      // silently keep cached state
    } finally {
      setLiveLoading(false);
    }
  }, [onRequestManualRefresh]);

  // Always hydrate immediately & poll dynamically every 60s so every new event appears live
  useEffect(() => {
    void fetchLiveRadar(false, false);
    const tickTimer = window.setInterval(() => {
      setLiveCountdown((prev) => {
        if (prev <= 1) {
          void fetchLiveRadar(true, false);
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tickTimer);
  }, [fetchLiveRadar]);

  const allAirdrops = useMemo(() => {
    const merged: AirdropItem[] = [];
    const seenNames = new Set<string>();
    for (const item of [...marketAirdrops, ...autoAirdrops, ...CURATED_AIRDROPS]) {
      const key = item.name.toLowerCase().trim();
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      merged.push(item);
    }
    return merged;
  }, [marketAirdrops, autoAirdrops]);

  const getProgress = useCallback(
    (item: AirdropItem) => {
      if (item.tasks.length === 0) return { done: 0, total: 0, pct: 0 };
      const done = item.tasks.filter((t) => Boolean(completedTasks[`${item.id}_${t.id}`])).length;
      return { done, total: item.tasks.length, pct: Math.round((done / item.tasks.length) * 100) };
    },
    [completedTasks],
  );

  const toggleTask = (airdropId: string, taskId: string) => {
    const key = `${airdropId}_${taskId}`;
    setCompletedTasks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persist(STORAGE_KEYS.tasks, next);
      return next;
    });
  };

  const toggleBookmark = (airdropId: string) => {
    setBookmarks((prev) => {
      const next = { ...prev, [airdropId]: !prev[airdropId] };
      persist(STORAGE_KEYS.bookmarks, next);
      return next;
    });
  };

  const handleAddCustomAirdrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAirdropForm.name.trim()) return;

    if (!user) {
      onRequireSignIn?.();
      setSubmissionNotice('Silakan login terlebih dahulu untuk mengajukan airdrop ke antrean kurator komunitas.');
      return;
    }

    const maxReward = Math.max(50, Number(newAirdropForm.estRewardMax) || 1000);
    const minReward = Math.round(maxReward * 0.25);
    const cleanName = newAirdropForm.name.trim();
    const cleanTicker = (newAirdropForm.ticker.trim() || 'TBA').toUpperCase();
    const cleanNetwork = newAirdropForm.network.trim() || 'EVM / Multi-Chain';
    const cleanDesc =
      newAirdropForm.description.trim() ||
      'Proyek airdrop yang diajukan ke radar komunitas Solvee.';
    const cleanUrl = newAirdropForm.officialUrl.trim().startsWith('http')
      ? newAirdropForm.officialUrl.trim()
      : 'https://defillama.com';

    setIsSubmittingAirdrop(true);
    try {
      const saved = await submitMarketSubmission({
        submissionType: 'airdrop',
        submittedByUid: user.uid,
        submittedByName: user.displayName || user.email?.split('@')[0] || 'Airdrop Hunter',
        title: cleanName,
        ticker: cleanTicker,
        marketOrNetwork: cleanNetwork,
        categoryOrSector: newAirdropForm.category,
        stageOrStatus: newAirdropForm.status,
        costOrCurrency: newAirdropForm.cost,
        numericLow: minReward,
        numericHigh: maxReward,
        officialUrl: cleanUrl,
        summary: cleanDesc,
        autoApprove: isAdmin,
        reviewerEmail: user.email || '',
      });

      if (saved.status === 'approved') {
        setMarketAirdrops((prev) => [mapSubmissionToAirdrop(saved), ...prev]);
        setSubmissionNotice(`Airdrop ${cleanName} langsung disetujui & tayang publik (Admin Mode).`);
      } else {
        setSubmissionNotice(
          `Pengajuan airdrop ${cleanName} berhasil dikirim ke antrean moderasi Admin sebelum tayang publik.`,
        );
      }

      setNewAirdropForm({
        name: '',
        ticker: '',
        network: '',
        category: 'Layer 2',
        status: 'Testnet Gratis',
        cost: 'Gratis ($0)',
        estRewardMax: '1000',
        officialUrl: '',
        description: '',
      });
      setShowAddModal(false);
    } catch (err: any) {
      console.error('Failed to submit market airdrop:', err);
      setSubmissionNotice(`Gagal mengirim pengajuan: ${err?.message || 'Terjadi kesalahan sistem'}`);
    } finally {
      setIsSubmittingAirdrop(false);
    }
  };

  const handleDeleteCustomAirdrop = async (id: string, submissionId?: string) => {
    if (!isAdmin) return;
    const targetId = submissionId || id;
    try {
      await adminDeleteMarketSubmission(targetId);
      setMarketAirdrops((prev) =>
        prev.filter((item) => item.id !== id && (item as any).submissionId !== targetId),
      );
      if (selectedAirdrop?.id === id) setSelectedAirdrop(null);
      setSubmissionNotice('Entri airdrop komunitas berhasil dihapus oleh Admin.');
    } catch (err: any) {
      console.error('Failed to delete market airdrop:', err);
      setSubmissionNotice(`Gagal menghapus airdrop: ${err?.message || 'Terjadi kesalahan'}`);
    }
  };

  const handleAddWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletForm.label.trim() || !walletForm.publicAddress.trim()) return;
    const item: TrackedWallet = {
      id: `w_${Date.now()}`,
      label: walletForm.label.trim(),
      publicAddress: walletForm.publicAddress.trim(),
      network: walletForm.network,
      weeklyTx: Math.max(0, Number(walletForm.weeklyTx) || 0),
      uniqueDays: Math.max(0, Math.min(7, Number(walletForm.uniqueDays) || 0)),
      hasSeparateFunding: walletForm.hasSeparateFunding,
      notes: walletForm.notes.trim(),
    };
    setWallets((prev) => {
      const next = [item, ...prev];
      persist(STORAGE_KEYS.wallets, next);
      return next;
    });
    setWalletForm({
      label: '',
      publicAddress: '',
      network: 'Multi-Chain EVM',
      weeklyTx: '4',
      uniqueDays: '3',
      hasSeparateFunding: true,
      notes: '',
    });
  };

  const handleDeleteWallet = (id: string) => {
    setWallets((prev) => {
      const next = prev.filter((w) => w.id !== id);
      persist(STORAGE_KEYS.wallets, next);
      return next;
    });
  };

  const filteredAirdrops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allAirdrops.filter((item) => {
      if (onlyBookmarked && !bookmarks[item.id]) return false;
      if (categoryFilter !== 'Semua' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (costFilter !== 'Semua' && item.cost !== costFilter) return false;
      if (
        q &&
        !`${item.name} ${item.ticker} ${item.network} ${item.description} ${item.funding}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    const diffRank: Record<AirdropDifficulty, number> = { Mudah: 1, Sedang: 2, Lanjutan: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === 'reward') return b.estRewardMax - a.estRewardMax;
      if (sortBy === 'easy') return diffRank[a.difficulty] - diffRank[b.difficulty];
      return getProgress(b).pct - getProgress(a).pct;
    });
  }, [allAirdrops, onlyBookmarked, bookmarks, categoryFilter, statusFilter, costFilter, searchQuery, sortBy, getProgress]);

  const filteredEvents = useMemo(() => {
    return CRYPTO_EVENTS.filter(
      (ev) => eventCategoryFilter === 'Semua' || ev.category === eventCategoryFilter,
    );
  }, [eventCategoryFilter]);

  const filteredRadarProtocols = useMemo(() => {
    const q = radarSearch.trim().toLowerCase();
    if (!q) return liveProtocols;
    return liveProtocols.filter((p) =>
      `${p.name} ${p.category} ${p.chains.join(' ')}`.toLowerCase().includes(q),
    );
  }, [liveProtocols, radarSearch]);

  // Global KPI stats
  const totalBookmarked = useMemo(
    () => allAirdrops.filter((a) => bookmarks[a.id]).length,
    [allAirdrops, bookmarks],
  );
  const freeCount = useMemo(
    () => allAirdrops.filter((a) => a.cost === 'Gratis ($0)').length,
    [allAirdrops],
  );
  const totalCompletedTasksCount = useMemo(
    () => Object.values(completedTasks).filter(Boolean).length,
    [completedTasks],
  );

  // Reactive Calculator math
  const scenarioMult = calcScenario === 'conservative' ? 0.55 : calcScenario === 'bullish' ? 1.65 : 1.0;
  const totalGasCost = calcWallets * calcGasPerWallet;
  const grossPotential = Math.round(
    calcWallets * calcRewardPerWallet * (calcHitRatePct / 100) * scenarioMult,
  );
  const netProfit = grossPotential - totalGasCost;
  const roiPct = totalGasCost > 0 ? (netProfit / totalGasCost) * 100 : 0;

  const openAiStrategist = (airdrop: AirdropItem | null) => {
    setActiveAirdropForAi(airdrop);
    setAiMessages([
      {
        role: 'assistant',
        text: airdrop
          ? `Siap membantu! Tanyakan apa saja tentang **${airdrop.name} (${airdrop.ticker})** — misalnya urutan tugas paling hemat gas, cara menghindari filter Sybil, atau rekomendasi untuk pemula.`
          : 'Halo! Saya Asisten Airdrop AI (API AI Publik Gratis). Tanyakan strategi memilih airdrop gratis, cara kerja testnet, atau cara mengamankan wallet Anda.',
      },
    ]);
    setAiModalOpen(true);
  };

  const handleSendAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiPrompt.trim();
    if (!prompt || aiBusy) return;
    setAiPrompt('');
    setAiBusy(true);
    setAiMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    try {
      const ctx = activeAirdropForAi
        ? `Fokus proyek: ${activeAirdropForAi.name} (${activeAirdropForAi.ticker}) di ${activeAirdropForAi.network}, biaya ${activeAirdropForAi.cost}, estimasi $${activeAirdropForAi.estRewardMin}-$${activeAirdropForAi.estRewardMax}.`
        : 'Konteks: panduan umum airdrop kripto dan keamanan Web3 untuk pengguna Indonesia.';
      const res = await callFreeAiChatBrowser({
        messages: [
          {
            role: 'system',
            content:
              'Anda adalah mentor Airdrop Crypto & keamanan Web3 di Solvee. Jawab singkat, jelas, mudah dipahami pemula dalam Bahasa Indonesia, dan selalu ingatkan keamanan wallet (jangan pernah bagikan seed phrase).',
          },
          { role: 'user', content: `${ctx}\n\nPertanyaan: ${prompt}` },
        ],
        preferredProvider: 'auto',
      });
      setAiMessages((prev) => [...prev, { role: 'assistant', text: res.text }]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Gateway AI publik sedang padat. Tips cepat: fokus pada 3–5 proyek berkualitas tinggi, gunakan wallet khusus farming (terpisah dari dana utama), dan lakukan transaksi berkala di hari berbeda.',
        },
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  const tabDefs = [
    { id: 'airdrops' as const, label: `Daftar Airdrop (${allAirdrops.length})`, icon: Gift },
    { id: 'radar' as const, label: 'Radar Live DeFi', icon: Radar },
    { id: 'events' as const, label: `Event Live (${liveFeedEvents.length + CRYPTO_EVENTS.length})`, icon: Calendar },
    { id: 'wallets' as const, label: `Wallet Tracker (${wallets.length})`, icon: Wallet },
    { id: 'calculator' as const, label: 'Kalkulator ROI', icon: Calculator },
    { id: 'guide' as const, label: 'Panduan Pemula & Faucet', icon: BookOpen },
  ];

  return (
    <div className="space-y-6 pb-20">
      {/* Clean Architectural Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Gift className="w-4 h-4 shrink-0" />
              <span>Airdrop Crypto, Radar Tokenless & Kalender Event</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Pusat Airdrop, Event Pasar & Panduan Web3
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pantau peluang airdrop testnet gratis hingga mainnet, lacak checklist tugas pribadi, cek protokol besar tanpa token secara live, dan kelola jadwal unlock dalam satu tempat yang mudah dipahami.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAiStrategist(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Tanya Mentor AI</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Airdrop</span>
            </button>
          </div>
        </div>

        {submissionNotice && !showAddModal && (
          <div className="mt-4 rounded-lg border border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-indigo-800 dark:text-indigo-200">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {submissionNotice}
            </span>
            <button
              type="button"
              onClick={() => setSubmissionNotice(null)}
              className="text-indigo-700 dark:text-indigo-300 hover:opacity-75 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Total Proyek Dipantau</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {allAirdrops.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Gratis ($0 Modal)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {freeCount} proyek
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Tugas Diselesaikan</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalCompletedTasksCount} tugas
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Favorit Disimpan</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {totalBookmarked} proyek
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
          {tabDefs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: DAFTAR AIRDROP */}
      {activeTab === 'airdrops' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama proyek, token, jaringan, atau investor..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter status airdrop"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Testnet Gratis">Testnet Gratis</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Mainnet / Epoch">Mainnet / Epoch</option>
                  <option value="Retrospektif">Retrospektif</option>
                </select>
                <select
                  value={costFilter}
                  onChange={(e) => setCostFilter(e.target.value)}
                  aria-label="Filter biaya airdrop"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                >
                  <option value="Semua">Semua Biaya</option>
                  <option value="Gratis ($0)">Gratis ($0)</option>
                  <option value="Gas Kecil (<$10)">Gas Kecil (&lt;$10)</option>
                  <option value="Modal / LP">Modal / LP</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'reward' | 'easy' | 'progress')}
                  aria-label="Urutkan airdrop"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                >
                  <option value="reward">Urutkan: Potensi Terbesar</option>
                  <option value="easy">Urutkan: Paling Mudah</option>
                  <option value="progress">Urutkan: Progres Saya</option>
                </select>
                <button
                  type="button"
                  onClick={() => setOnlyBookmarked((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    onlyBookmarked
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Favorit</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {['Semua', 'Layer 1', 'Layer 2', 'DeFi', 'AI & DePIN', 'Restaking', 'SocialFi', 'NFT / Gaming'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      categoryFilter === cat
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>
          </div>

          {autoAirdrops.length > 0 && (
            <div className="rounded-xl border border-cyan-200/70 dark:border-cyan-800/60 bg-cyan-50/70 dark:bg-cyan-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-900 dark:text-cyan-200">
              <div className="flex items-center gap-2">
                <Radar className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>
                  <strong>{autoAirdrops.length}</strong> airdrop & event baru ditambahkan otomatis dari feed live
                  {autoAddedToast > 0 ? ` (+${autoAddedToast} baru terdeteksi di sesi ini)` : ''}.
                </span>
              </div>
              <span className="font-mono text-[11px] opacity-80">
                {liveUpdatedAt ? `Sinkron ${new Date(liveUpdatedAt).toLocaleTimeString('id-ID')}` : 'Live sync'} · cek lagi {liveCountdown}d
              </span>
            </div>
          )}

          {filteredAirdrops.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada airdrop yang sesuai filter Anda. Coba reset pencarian atau tambahkan proyek baru.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredAirdrops.map((item) => {
                const prog = getProgress(item);
                const isSaved = Boolean(bookmarks[item.id]);
                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              ${item.ticker}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400 truncate">
                              {item.network}
                            </span>
                            {item.isAutoDiscovered && (
                              <span className="text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                                Auto · {item.sourceLabel || 'Baru'}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                            {item.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item.id)}
                          aria-label="Simpan favorit"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer shrink-0"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-4 h-4 text-amber-500" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      {/* Key Facts Grid */}
                      <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 text-[11px]">
                        <div>
                          <div className="text-slate-400">Estimasi Hadiah</div>
                          <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {formatMoneyGlobal(item.estRewardMin, 'USD')} – {formatMoneyGlobal(item.estRewardMax, 'USD')}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Perkiraan Biaya</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{item.cost}</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Status</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{item.status}</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Kesulitan / Waktu</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {item.difficulty} · {item.estTimePerWeek}
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">
                            Progres tugas: {prog.done}/{prog.total}
                          </span>
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                            {prog.pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 transition-all duration-200"
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAirdrop(item)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
                      >
                        Langkah & Detail
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAiStrategist(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Tips AI</span>
                        </button>
                        {item.isCustom && isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleDeleteCustomAirdrop(item.id, (item as any).submissionId)
                            }
                            aria-label="Hapus airdrop publik (Admin)"
                            title="Hapus dari daftar publik (Admin)"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RADAR LIVE DEFI (DeFiLlama + CoinGecko) */}
      {activeTab === 'radar' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Radar Protokol Besar Tanpa Token (Data Live DeFiLlama)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Protokol dengan dana tersimpan (TVL) tinggi tetapi belum merilis token sering menjadi kandidat airdrop retroaktif di masa depan.
                {liveUpdatedAt && (
                  <span className="ml-1 font-mono">
                    · Update: {new Date(liveUpdatedAt).toLocaleTimeString('id-ID')}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={radarSearch}
                onChange={(e) => setRadarSearch(e.target.value)}
                placeholder="Cari protokol / chain..."
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 w-44"
              />
              <button
                type="button"
                onClick={() => void fetchLiveRadar(true, true)}
                disabled={liveLoading}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* Trending Coins Strip */}
          {liveTrending.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Flame className="w-4 h-4 text-amber-500" />
                <span>Koin Sedang Trending Global (CoinGecko Live)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {liveTrending.map((coin) => (
                  <div
                    key={coin.id || coin.symbol}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2.5"
                  >
                    {coin.thumb ? (
                      <img src={coin.thumb} alt={coin.symbol} className="w-6 h-6 rounded-full shrink-0" />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-emerald-600/20 text-emerald-600 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {coin.symbol.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100 truncate">
                        {coin.symbol}
                      </div>
                      <div
                        className={`text-[10px] font-mono tabular-nums ${
                          (coin.change24hPct ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {coin.change24hPct !== null
                          ? `${coin.change24hPct >= 0 ? '+' : ''}${coin.change24hPct.toFixed(1)}%`
                          : coin.marketCapRank
                            ? `#${coin.marketCapRank}`
                            : 'Trend'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Tokenless Protocols Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {liveLoading ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Mengambil data protokol tokenless terbaru dari DeFiLlama...
              </div>
            ) : filteredRadarProtocols.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 space-y-2">
                <p>Belum ada data live yang dimuat atau API publik sedang sibuk.</p>
                <button
                  type="button"
                  onClick={() => void fetchLiveRadar(true, true)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Coba Muat Ulang
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-medium">
                      <th className="py-2.5 pl-5 pr-2">Protokol</th>
                      <th className="py-2.5 px-2">Kategori</th>
                      <th className="py-2.5 px-2">Jaringan</th>
                      <th className="py-2.5 px-2 text-right">TVL (Live)</th>
                      <th className="py-2.5 px-2 text-right">1 Hari</th>
                      <th className="py-2.5 px-2 text-right">7 Hari</th>
                      <th className="py-2.5 pl-2 pr-5 text-right">Tautan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredRadarProtocols.map((p) => (
                      <tr key={p.slug || p.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-2.5 pl-5 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            {p.logo && (
                              <img src={p.logo} alt="" className="w-5 h-5 rounded-full shrink-0" />
                            )}
                            <span>{p.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{p.category}</td>
                        <td className="py-2.5 px-2 text-slate-500 dark:text-slate-400">
                          {p.chains.join(', ') || '-'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatCompactUsd(p.tvlUsd)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                            (p.change1d ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {p.change1d !== null ? `${p.change1d >= 0 ? '+' : ''}${p.change1d}%` : '-'}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                            (p.change7d ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {p.change7d !== null ? `${p.change7d >= 0 ? '+' : ''}${p.change7d}%` : '-'}
                        </td>
                        <td className="py-2.5 pl-2 pr-5 text-right">
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                          >
                            <span>Buka</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: KALENDER EVENT & UNLOCK */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          {/* Dynamic Real-Time Event Feed (auto-refreshed every 60s) */}
          <div className="rounded-xl border border-emerald-500/30 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  LIVE EVENT STREAM · CEK OTOMATIS TIAP 60 DETIK ({liveCountdown}d)
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  Airdrop, TGE, Testnet & Event Kripto Terbaru ({liveFeedEvents.length})
                </h2>
              </div>
              <button
                type="button"
                disabled={liveLoading}
                onClick={() => void fetchLiveRadar(true, true)}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                Cek Event Baru Sekarang
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['Semua', 'Airdrop', 'Mainnet / TGE', 'Testnet', 'Token Unlock', 'Funding VC', 'Event Kripto'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLiveEventFilter(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                      liveEventFilter === cat
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>

            {liveFeedEvents.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Memuat stream event live terbaru dari berbagai sumber kripto...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveFeedEvents
                  .filter((ev) => liveEventFilter === 'Semua' || ev.category === liveEventFilter)
                  .map((ev) => {
                    const isBrandNew = Date.now() - Date.parse(ev.publishedAt) < 24 * 3600 * 1000;
                    return (
                      <a
                        key={ev.id}
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 bg-slate-50/70 dark:bg-slate-950/60 transition-colors flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                            {ev.category}
                          </span>
                          <span className="text-slate-400">
                            {isBrandNew ? 'BARU · ' : ''}
                            {new Date(ev.publishedAt).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                          {ev.title}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between">
                          <span>{ev.source}</span>
                          <ExternalLink className="w-3 h-3 text-emerald-500" />
                        </div>
                      </a>
                    );
                  })}
              </div>
            )}

            {/* Recent VC Fundraising Rounds (Early Airdrop Signal) */}
            {liveRaises.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pendanaan Proyek Baru (Sinyal Awal Potensi Airdrop) · {liveRaises.length} Proyek
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {liveRaises.slice(0, 9).map((r) => (
                    <a
                      key={r.id}
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 bg-white dark:bg-slate-950 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                          {r.name}
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {r.amountMillions > 0 ? `$${r.amountMillions}M` : r.round}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {r.round} · {r.category} {r.investors.length > 0 ? `· ${r.investors.join(', ')}` : ''}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kalender Event Terjadwal, Unlock & Snapshot
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kenali tanggal penting agar tidak kaget saat harga tiba-tiba bergejolak.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['Semua', 'Mainnet', 'Token Unlock', 'Upgrade', 'TGE / Snapshot', 'Konferensi'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEventCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                      eventCategoryFilter === cat
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="space-y-3">
            {filteredEvents.map((ev) => {
              const remain = daysUntil(ev.isoDate);
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {ev.category}
                      </span>
                      {ev.token && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">${ev.token}</span>
                        </>
                      )}
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          ev.impact === 'Tinggi'
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400 font-semibold'
                        }
                      >
                        Dampak {ev.impact}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{ev.summary}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">Yang perlu diperhatikan:</strong>{' '}
                      {ev.whatToWatch}
                    </p>
                  </div>

                  <div className="md:text-right shrink-0 space-y-0.5">
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                      {ev.dateLabel}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex md:justify-end items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{remain > 0 ? `${remain} hari lagi` : remain === 0 ? 'Hari ini' : 'Sudah lewat'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: WALLET TRACKER & ANTI-SYBIL */}
      {activeTab === 'wallets' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddWallet}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Catat Wallet Farming (Lokal & Privat)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Hanya masukkan alamat publik (0x...). <strong>Jangan pernah</strong> memasukkan seed phrase atau private key di mana pun.
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <input
                type="text"
                required
                placeholder="Label (mis. Wallet Utama Airdrop)"
                value={walletForm.label}
                onChange={(e) => setWalletForm((p) => ({ ...p, label: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                placeholder="Alamat publik (0x... atau alamat Solana)"
                value={walletForm.publicAddress}
                onChange={(e) => setWalletForm((p) => ({ ...p, publicAddress: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <select
                value={walletForm.network}
                onChange={(e) => setWalletForm((p) => ({ ...p, network: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option>Multi-Chain EVM</option>
                <option>Solana</option>
                <option>Bitcoin / Ordinals</option>
                <option>Base / Arbitrum / Optimism</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500">Transaksi / minggu</span>
                  <input
                    type="number"
                    min={0}
                    value={walletForm.weeklyTx}
                    onChange={(e) => setWalletForm((p) => ({ ...p, weeklyTx: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500">Hari aktif / minggu</span>
                  <input
                    type="number"
                    min={0}
                    max={7}
                    value={walletForm.uniqueDays}
                    onChange={(e) => setWalletForm((p) => ({ ...p, uniqueDays: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={walletForm.hasSeparateFunding}
                  onChange={(e) =>
                    setWalletForm((p) => ({ ...p, hasSeparateFunding: e.target.checked }))
                  }
                  className="rounded text-emerald-600"
                />
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  Sumber dana gas terpisah (bukan transfer antar wallet farming)
                </span>
              </label>
              <input
                type="text"
                placeholder="Catatan singkat (opsional)"
                value={walletForm.notes}
                onChange={(e) => setWalletForm((p) => ({ ...p, notes: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Simpan ke Wallet Tracker
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {wallets.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
                Belum ada wallet yang dicatat. Tambahkan label dan alamat publik wallet Anda untuk memantau skor kesehatan anti-Sybil secara otomatis.
              </div>
            ) : (
              wallets.map((w) => {
                const score = computeAntiSybilScore(w);
                return (
                  <div
                    key={w.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {w.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {maskAddress(w.publicAddress)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {w.network} · {w.weeklyTx} tx/minggu · {w.uniqueDays} hari aktif/minggu
                        {w.notes ? ` · ${w.notes}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400">Skor Anti-Sybil</div>
                        <div
                          className={`text-sm font-bold font-mono tabular-nums ${
                            score >= 75
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : score >= 50
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {score}/100
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWallet(w.id)}
                        aria-label="Hapus wallet"
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: KALKULATOR ROI INTERAKTIF */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kalkulator Simulasi ROI Airdrop
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hitung estimasi bersih setelah biaya gas dan peluang lolos seleksi proyek.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Jumlah Wallet Aktif</span>
                <span className="font-mono font-bold">{calcWallets} wallet</span>
              </div>
              <input
                type="range"
                min={1}
                max={25}
                value={calcWallets}
                onChange={(e) => setCalcWallets(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Estimasi Hadiah / Wallet (USD)
                </span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={calcRewardPerWallet}
                  onChange={(e) => setCalcRewardPerWallet(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Biaya Gas & Bridge / Wallet (USD)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={calcGasPerWallet}
                  onChange={(e) => setCalcGasPerWallet(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Asumsi Tingkat Keberhasilan (Hit Rate)
                </span>
                <span className="font-mono font-bold">{calcHitRatePct}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={calcHitRatePct}
                onChange={(e) => setCalcHitRatePct(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">Skenario Pasar</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'conservative', label: 'Konservatif (0.55x)' },
                    { id: 'moderate', label: 'Moderat (1.0x)' },
                    { id: 'bullish', label: 'Bullish (1.65x)' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCalcScenario(s.id)}
                    className={`py-2 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      calcScenario === s.id
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-4 h-4" />
                <span>Hasil Simulasi Langsung</span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-slate-500">Total Biaya Gas</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatMoneyGlobal(totalGasCost, 'USD')}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-slate-500">Estimasi Kotor</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatMoneyGlobal(grossPotential, 'USD')}
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Proyeksi Profit Bersih
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatMoneyGlobal(netProfit, 'USD', true)}
                </div>
                <div className="text-xs font-mono text-emerald-700/80 dark:text-emerald-300/80 mt-1">
                  {totalGasCost > 0
                    ? `Estimasi ROI: ${roiPct.toFixed(0)}% dari total biaya gas`
                    : 'Mode Gratis ($0 modal gas)'}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Simulasi ini bukan jaminan keuntungan. Nilai airdrop asli sangat bergantung pada kriteria akhir proyek, harga token saat listing (TGE), dan disiplin keamanan wallet Anda.
            </p>
          </div>
        </div>
      )}

      {/* TAB 6: PANDUAN PEMULA & FAUCET */}
      {activeTab === 'guide' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: '1. Siapkan Wallet Khusus',
                body: 'Buat wallet baru khusus berburu airdrop (terpisah dari wallet tabungan utama). Simpan seed phrase di kertas secara offline.',
                icon: ShieldCheck,
              },
              {
                title: '2. Mulai dari Testnet Gratis',
                body: 'Pilih proyek berlabel "Gratis ($0)". Gunakan faucet resmi untuk mengambil koin uji coba tanpa risiko kehilangan uang asli.',
                icon: Droplets,
              },
              {
                title: '3. Konsisten & Hindari Spam',
                body: 'Lakukan aktivitas wajar 2–3 kali per minggu. Proyek modern lebih menghargai konsistensi daripada ratusan transaksi sekaligus.',
                icon: CheckCircle2,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                >
                  <Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{step.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{step.body}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/20 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Peringatan Keamanan Wajib:</strong> Jangan pernah menghubungkan wallet utama ke situs dari komentar Twitter/X atau pesan pribadi Telegram/Discord. Cek ulang alamat website lewat direktori resmi sebelum menandatangani transaksi.
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Glossary */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kamus Istilah Airdrop (Bahasa Sederhana)
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {GLOSSARY_ITEMS.map((g) => (
                  <div key={g.term} className="py-2.5 flex flex-col sm:flex-row sm:gap-3">
                    <span className="font-bold text-slate-900 dark:text-slate-100 sm:w-44 shrink-0">
                      {g.term}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400 leading-relaxed">{g.meaning}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Faucet Directory */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Direktori Faucet Testnet Gratis Resmi
              </h2>
              <div className="space-y-2.5">
                {FAUCET_DIRECTORY.map((f) => (
                  <div
                    key={f.name}
                    className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">{f.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {f.networks} · {f.type}
                      </div>
                    </div>
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Ambil</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedAirdrop && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-h-[88vh] flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  ${selectedAirdrop.ticker} · {selectedAirdrop.network}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {selectedAirdrop.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAirdrop(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {selectedAirdrop.description}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-[10px] text-slate-400">Estimasi Hadiah</div>
                  <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {formatMoneyGlobal(selectedAirdrop.estRewardMax, 'USD')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Investor / Funding</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedAirdrop.funding}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Biaya</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedAirdrop.cost}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Jadwal / Batas</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedAirdrop.deadline}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-slate-900 dark:text-slate-100">Kenapa Menarik?</div>
                <p className="text-slate-600 dark:text-slate-400">{selectedAirdrop.whyInteresting}</p>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  Checklist Langkah demi Langkah
                </div>
                {selectedAirdrop.tasks.map((task) => {
                  const isDone = Boolean(completedTasks[`${selectedAirdrop.id}_${task.id}`]);
                  return (
                    <label
                      key={task.id}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer ${
                        isDone
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => toggleTask(selectedAirdrop.id, task.id)}
                        className="mt-0.5 rounded text-emerald-600 cursor-pointer"
                      />
                      <div className="flex-1">
                        <div className={`font-semibold ${isDone ? 'line-through opacity-75' : ''}`}>
                          {task.text}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {task.hint}
                        </div>
                      </div>
                      {isDone && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </label>
                  );
                })}
              </div>

              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200">
                <strong>Tips Anti-Sybil:</strong> {selectedAirdrop.antiSybilTips}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openAiStrategist(selectedAirdrop)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tanya AI Proyek Ini</span>
              </button>
              <div className="flex items-center gap-2">
                {selectedAirdrop.faucetUrl && (
                  <a
                    href={selectedAirdrop.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Droplets className="w-3.5 h-3.5 text-sky-500" />
                    <span>Faucet</span>
                  </a>
                )}
                <a
                  href={selectedAirdrop.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Situs Resmi</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOM AIRDROP MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddCustomAirdrop}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tambah Airdrop Pribadi
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              placeholder="Nama proyek (mis. Eclipse Testnet)"
              value={newAirdropForm.name}
              onChange={(e) => setNewAirdropForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Ticker (mis. ES / TBA)"
                value={newAirdropForm.ticker}
                onChange={(e) => setNewAirdropForm((p) => ({ ...p, ticker: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <input
                placeholder="Jaringan (mis. Solana L2)"
                value={newAirdropForm.network}
                onChange={(e) => setNewAirdropForm((p) => ({ ...p, network: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newAirdropForm.category}
                onChange={(e) =>
                  setNewAirdropForm((p) => ({ ...p, category: e.target.value as AirdropCategory }))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option>Layer 1</option>
                <option>Layer 2</option>
                <option>DeFi</option>
                <option>AI & DePIN</option>
                <option>Restaking</option>
                <option>SocialFi</option>
                <option>NFT / Gaming</option>
              </select>
              <select
                value={newAirdropForm.cost}
                onChange={(e) =>
                  setNewAirdropForm((p) => ({ ...p, cost: e.target.value as AirdropCost }))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option>Gratis ($0)</option>
                <option>Gas Kecil (&lt;$10)</option>
                <option>Modal / LP</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newAirdropForm.status}
                onChange={(e) =>
                  setNewAirdropForm((p) => ({ ...p, status: e.target.value as AirdropStatus }))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option>Testnet Gratis</option>
                <option>Confirmed</option>
                <option>Mainnet / Epoch</option>
                <option>Retrospektif</option>
              </select>
              <input
                type="number"
                placeholder="Est. Max USD"
                value={newAirdropForm.estRewardMax}
                onChange={(e) => setNewAirdropForm((p) => ({ ...p, estRewardMax: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <input
              placeholder="URL situs resmi (https://...)"
              value={newAirdropForm.officialUrl}
              onChange={(e) => setNewAirdropForm((p) => ({ ...p, officialUrl: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <textarea
              rows={2}
              placeholder="Ringkasan singkat proyek..."
              value={newAirdropForm.description}
              onChange={(e) => setNewAirdropForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {submissionNotice && (
              <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
                <span>{submissionNotice}</span>
                <button type="button" onClick={() => setSubmissionNotice(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {!user && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>Anda belum login. Airdrop diajukan ke kurator setelah Anda terotentikasi.</span>
                <button
                  type="button"
                  onClick={() => onRequireSignIn?.()}
                  className="font-bold underline cursor-pointer ml-2"
                >
                  Login
                </button>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingAirdrop}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold cursor-pointer"
              >
                {isSubmittingAirdrop
                  ? 'Mengirim...'
                  : isAdmin
                    ? 'Simpan & Tayang Publik (Admin)'
                    : 'Ajukan ke Kurator Publik'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI STRATEGIST MODAL */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[82vh]">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>
                  {activeAirdropForAi
                    ? `Mentor AI: ${activeAirdropForAi.name}`
                    : 'Mentor AI Airdrop (Gratis)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {aiMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white ml-8'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-8'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {aiBusy && (
                <div className="text-xs text-slate-500 italic">Menyusun rekomendasi strategi...</div>
              )}
            </div>

            <form
              onSubmit={handleSendAi}
              className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Tanya cara aman farming, urutan tugas, dll..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="submit"
                disabled={aiBusy || !aiPrompt.trim()}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                Kirim
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
