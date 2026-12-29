import type {
  AcademyCourse,
  AcademyInsight,
  AcademySubscriptionConfig,
} from '../types/trading';

const nowIso = (hoursAgo = 0) =>
  new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();

export const EDITORIAL_DESK_AUTHORS = [
  { name: 'Raka Pratama', role: 'Head of Execution Desk' },
  { name: 'Nadia Kusuma', role: 'Macro & Derivatives Strategist' },
  { name: 'Bima Saputra', role: 'Quantitative Research Lead' },
  { name: 'Sinta Maharani', role: 'On-Chain & Alpha Desk' },
  { name: 'Dimas Wijaya', role: 'Senior Technical Analyst' },
  { name: 'Ayu Lestari', role: 'Risk & Portfolio Director' },
  { name: 'Tim Riset Institusi', role: 'Editorial Research Desk' },
];

export const DEFAULT_ACADEMY_SUBSCRIPTION_CONFIG: AcademySubscriptionConfig = {
  accessMode: 'hybrid',
  headline: 'Solvee Trader Academy — Kurikulum Institusi Lengkap',
  subtitle:
    'Kuasai seluruh terminal Solvee, struktur likuiditas Smart Money, strategi high-probability multi-aset, derivatif CoinGlass, hingga kuantitatif profesional.',
  promoBadge: 'Akses Editorial Update Tiap 3 Jam',
  freePreviewLessons: 1,
  benefits: [
    'Akses penuh ke 8+ kurikulum terstruktur (Video Masterclass, Artikel Mendalam & Kuis)',
    'Panduan lengkap semua fitur website: Live Chart Insepsi, Scanner 50, CoinGlass, Bot & Quant Lab',
    'Playbook eksekusi probabilitas tinggi: Liquidity Sweep, Order Block, Funding Squeeze & Risk Sizing',
    'Insight Desk segar terbit otomatis setiap 3 jam dari tim riset pasar',
    'Kuis interaktif dengan penjelasan detail, pelacak XP, dan sertifikat kelulusan',
    'Akses khusus terpisah dari paket Solvee Pro — harga fleksibel & diatur transparan',
  ],
  plans: [
    {
      id: 'monthly',
      name: 'Academy Bulanan',
      priceIdr: 149000,
      priceUsd: 9.5,
      durationDays: 30,
      description: 'Akses penuh seluruh kursus, video masterclass, insight desk 3 jam & kuis selama 30 hari.',
    },
    {
      id: 'yearly',
      name: 'Academy Tahunan',
      priceIdr: 990000,
      priceUsd: 62,
      durationDays: 365,
      badge: 'HEMAT 45%',
      description: 'Pilihan terbaik untuk trader konsisten: seluruh update kurikulum & playbook 1 tahun penuh.',
    },
    {
      id: 'lifetime',
      name: 'Academy Lifetime Pass',
      priceIdr: 1890000,
      priceUsd: 118,
      durationDays: 36500,
      badge: 'SEKALI BAYAR',
      description: 'Bayar sekali untuk akses seumur hidup ke semua kursus baru, masterclass & arsip riset.',
    },
  ],
  autoPublishEnabled: true,
  autoPublishIntervalHours: 3,
  autoCourseEnabled: true,
  autoCourseIntervalHours: 5,
  updatedAt: nowIso(0),
};

export const INITIAL_ACADEMY_COURSES: AcademyCourse[] = [
  {
    id: 'course_live_terminal',
    slug: 'mastery-trading-live-insepsi',
    title: 'Mastery Terminal Trading Live & Grafik Insepsi (All-Time)',
    subtitle: 'Pelajari cara mengeksekusi order Market/Limit zero-delay, membaca Order Book L2, menarik chart hingga hari pertama aset melantai, dan mengelola floating PnL secara presisi.',
    category: 'Panduan Platform',
    level: 'Pemula',
    instructorName: 'Raka Pratama',
    instructorRole: 'Head of Execution Desk',
    coverTone: 'emerald',
    isFeatured: true,
    isPublished: true,
    isPremium: false,
    sortOrder: 1,
    estimatedHours: 2.5,
    tags: ['Trading Live', 'Order Book', 'All-Time Chart', 'Floating PnL'],
    createdAt: nowIso(120),
    updatedAt: nowIso(6),
    lessons: [
      {
        id: 'les_live_1',
        title: 'Tur Lengkap Terminal Eksekusi & Pembacaan All-Time Inception Chart',
        format: 'video',
        durationMinutes: 14,
        isFreePreview: true,
        targetPage: 'demo',
        videoUrl: 'https://www.youtube.com/watch?v=_I1omSmy44Q',
        summary: 'Cara mengoptimalkan tombol ALL · INSEPSI, preset rentang 1B–5T, garis Genesis, serta penarikan data historis tanpa batas.',
        videoChapters: [
          {
            id: 'ch_1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Mengapa Konteks Historis Sejak Hari Pertama (Insepsi) Krusial',
            bulletPoints: [
              'Klik tombol ALL · INSEPSI pada header chart untuk memuat riwayat sejak hari pertama IPO atau listing spot.',
              'Identifikasi siklus makro 4-tahunan dan zona akumulasi historis yang sering terlewat oleh chart 30 hari.',
              'Gunakan tombol Awal Terbit & Live untuk melompat cepat antara harga genesis dan candle aktif.',
            ],
            chartCue: 'ALL-TIME GENESIS MARKER · BTC 2014 / AAPL 1980 / BBCA 2004',
          },
          {
            id: 'ch_2',
            timestampSec: 280,
            label: '04:40',
            headline: 'Anatomi Tiket Order: Isolated Margin, Leverage & Harga Likuidasi',
            bulletPoints: [
              'Selalu tentukan Stop Loss (SL) sebelum memasukkan jumlah margin.',
              'Pastikan harga likuidasi jauh berada di luar titik SL agar risiko tetap terukur.',
              'Gunakan Limit Order untuk entry di area Order Block/Demand alih-alih mengejar candle impulsif.',
            ],
            chartCue: 'SL BUFFER < LIQUIDATION DISTANCE · MAX RISK 1%–2%',
          },
          {
            id: 'ch_3',
            timestampSec: 590,
            label: '09:50',
            headline: 'Floating PnL Zero-Delay & Eksekusi Disiplin',
            bulletPoints: [
              'Status LIVE TICK hijau menandakan harga mark & floating PnL mengalir real-time tanpa jeda.',
              'Gunakan tombol Edit TP/SL langsung dari tabel Posisi Terbuka untuk mengamankan profit (trailing/breakeven).',
              'Uji setiap strategi di mode Simulasi Demo sebelum mengeksekusi modal Real.',
            ],
            chartCue: 'LIVE TICK STREAM · SUB-100MS MARK PRICE SYNC',
          },
        ],
        keyTakeaways: [
          'Selalu mulai analisa dari struktur All-Time/Weekly sebelum turun ke TF 15m/1H.',
          'Floating PnL real-time berguna memantau momentum, bukan untuk panik menutup posisi sebelum SL/TP.',
          'Gunakan Limit Order untuk menekan slippage dan memperbaiki rasio Risk:Reward.',
        ],
      },
      {
        id: 'les_live_2',
        title: 'Panduan Mendalam: Order Book L2, Indikator Confluence & Pengaturan Chart',
        format: 'article',
        durationMinutes: 12,
        targetPage: 'demo',
        summary: 'Cara membaca tekanan Bid/Ask, menggabungkan EMA 9/20/50/200 dengan Pivot & Fibonacci otomatis, serta menyimpan setup teknikal.',
        articleMarkdown: `### 1. Memahami Tekanan Order Book (Bid vs Ask)
Di panel Order Book Terminal Live, perhatikan rasio **Bid Pressure %**. Ketika harga mendekati area support historis dan Bid Pressure meningkat di atas **58%**, artinya buyer institusional mulai menyerap tekanan jual (absorption).

> **Tip Desk Profesional:** Jangan pernah entry hanya karena 1 indikator. Cari minimal 3 konfluensi: **Struktur Tren + Zona Likuiditas + Konfirmasi Order Flow/Momentum**.

### 2. Preset Indikator Terbaik di Solvee Chart
- **Trend Filter:** EMA 20 & EMA 50 (saat harga di atas keduanya dan kemiringan naik, prioritaskan setup LONG).
- **Dynamic Support:** VWAP untuk sesi intraday Crypto & Saham US.
- **Exhaustion Filter:** RSI(14) dikombinasikan dengan divergensi terhadap harga saat menembus High/Low sebelumnya.

### 3. Protokol Menarik Data Historis Mundur
Tarik grafik ke kiri secara kontinu saat berada di timeframe intraday (15m/1H/4H) — sistem akan otomatis mengambil potongan candle historis yang lebih tua di latar belakang. Untuk melihat seluruh siklus dari hari pertama listing, cukup klik **ALL · INSEPSI**.

### Checklist Sebelum Klik Buka Posisi
1. Apakah arah entry searah tren HTF (Daily/4H)?
2. Apakah Risk:Reward minimal **1:2** setelah memperhitungkan biaya transaksi?
3. Apakah risiko maksimal per transaksi **≤ 1%–2%** dari total ekuitas?
4. Apakah harga likuidasi lebih jauh dari Stop Loss?`,
        keyTakeaways: [
          'Bid Pressure > 58% di support penting memberi probabilitas pantulan lebih tinggi.',
          'Gunakan VWAP + EMA 50 sebagai jangkar eksekusi intraday.',
          'Wajib patuhi checklist 4 langkah sebelum mengeksekusi order.',
        ],
      },
      {
        id: 'les_live_3',
        title: 'Kuis Evaluasi: Eksekusi Terminal Trading Live',
        format: 'quiz',
        durationMinutes: 6,
        targetPage: 'demo',
        summary: 'Uji pemahaman Anda mengenai fitur All-Time Chart, risiko likuidasi, dan pembacaan Floating PnL.',
        quizQuestions: [
          {
            id: 'q_live_1',
            question: 'Mengapa harga likuidasi wajib berada lebih jauh dari Stop Loss (SL) saat memakai leverage?',
            options: [
              'Agar profit otomatis menjadi dua kali lipat',
              'Agar posisi keluar sesuai risiko terukur di SL sebelum modal margin terlikuidasi penuh',
              'Agar order limit berubah menjadi market order',
              'Karena leverage tidak memengaruhi jarak likuidasi',
            ],
            correctIndex: 1,
            explanation: 'Jika likuidasi lebih dekat daripada SL, posisi akan ditutup paksa oleh sistem dengan kehilangan margin lebih besar sebelum SL sempat tersentuh.',
          },
          {
            id: 'q_live_2',
            question: 'Fungsi utama tombol "ALL · INSEPSI" pada grafik Trading Live adalah:',
            options: [
              'Menghapus semua posisi terbuka',
              'Mengubah semua indikator menjadi merah',
              'Memuat riwayat harga lengkap sejak hari pertama aset diperdagangkan ke publik',
              'Menonaktifkan streaming harga real-time',
            ],
            correctIndex: 2,
            explanation: 'ALL · INSEPSI menarik histori sejak awal listing/IPO agar trader bisa membaca struktur siklus penuh dan level harga historis penting.',
          },
          {
            id: 'q_live_3',
            question: 'Pendekatan entry yang paling efisien untuk menjaga rasio Risk:Reward di area Order Block adalah:',
            options: [
              'Mengejar candle hijau panjang dengan Market Order',
              'Menempatkan Limit Order di area retracement dengan SL terstruktur di luar swing low',
              'Membuka posisi tanpa SL lalu menambah margin saat minus',
              'Menutup posisi setiap kali floating minus 0.1%',
            ],
            correctIndex: 1,
            explanation: 'Limit Order di area demand/Order Block menghasilkan harga entry optimal dan jarak SL yang ringkas sehingga R:R menjadi jauh lebih menarik.',
          },
        ],
      },
    ],
  },
  {
    id: 'course_smc_edge',
    slug: 'rahasia-desk-institusi-liquidity-sweep',
    title: 'Rahasia Desk Institusi: Liquidity Sweep & Setup Probabilitas Tinggi',
    subtitle: 'Bukan janji profit pasti — ini adalah kerangka kerja nyata yang dipakai trader profesional untuk membaca jebakan ritel, sweep stop-loss, dan entry berprobabilitas tinggi.',
    category: 'Strategi Pro',
    level: 'Mahir',
    instructorName: 'Dimas Wijaya',
    instructorRole: 'Senior Technical Analyst',
    coverTone: 'indigo',
    isFeatured: true,
    isPublished: true,
    isPremium: true,
    sortOrder: 2,
    estimatedHours: 3.5,
    tags: ['Smart Money', 'Liquidity Sweep', 'Order Block', 'R:R Asimetris'],
    createdAt: nowIso(96),
    updatedAt: nowIso(4),
    lessons: [
      {
        id: 'les_smc_1',
        title: 'Anatomi Stop Hunt & Liquidity Sweep Sebelum Ekspansi Besar',
        format: 'video',
        durationMinutes: 18,
        isFreePreview: true,
        targetPage: 'demo',
        videoUrl: 'https://www.youtube.com/watch?v=RjR2kTErlq4',
        summary: 'Cara mengenali jebakan breakout palsu (fakeout) dan membalik posisi searah uang besar.',
        videoChapters: [
          {
            id: 'smc_c1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Di Mana Institusi Mencari Likuiditas?',
            bulletPoints: [
              'Equal Highs (EQH) dan Equal Lows (EQL) adalah kolam stop-loss ritel.',
              'Sebelum harga bergerak naik besar, pasar kerap menyapu EQL terlebih dahulu untuk mengisi order beli raksasa.',
              'Waspadai breakout tanpa penutupan body candle yang kuat dan tanpa lonjakan volume.',
            ],
            chartCue: 'EQUAL LOWS -> WICK SWEEP -> MARKET STRUCTURE SHIFT (MSS)',
          },
          {
            id: 'smc_c2',
            timestampSec: 420,
            label: '07:00',
            headline: 'Pola 3-Langkah Konfirmasi: Sweep -> MSS -> FVG Retest',
            bulletPoints: [
              'Langkah 1: Harga menembus High/Low sebelumnya lalu segera ditarik masuk kembali (long wick).',
              'Langkah 2: Terjadi perpindahan struktur tajam (Market Structure Shift) meninggalkan Fair Value Gap (FVG).',
              'Langkah 3: Pasang Limit Order di FVG/Order Block dengan SL tipis di ujung sumbu sweep.',
            ],
            chartCue: 'ENTRY: FVG 50% CE · INVALIDATION: SWEEP WICK LOW',
          },
          {
            id: 'smc_c3',
            timestampSec: 840,
            label: '14:00',
            headline: 'Matematika Konsistensi: Mengapa Win Rate 45% Bisa Sangat Profitabel',
            bulletPoints: [
              'Dengan rata-rata Risk:Reward 1:3, menang 4 kali dan kalah 6 kali dari 10 trade tetap menghasilkan +6R!',
              'Kunci konsistensi jangka panjang bukan "benar 100%", melainkan memotong rugi kecil dan memaksimalkan pemenang besar.',
              'Hindari memindahkan Stop Loss menjauh saat harga berbalik arah.',
            ],
            chartCue: 'EXPECTANCY = (WIN% × AVG_WIN) - (LOSS% × AVG_LOSS)',
          },
        ],
        keyTakeaways: [
          'Jangan kejar breakout pertama; tunggu sweep + reclaim atau retest FVG.',
          'Rumus expectancy membuktikan rasio R:R lebih menentukan ketahanan akun dibanding sekadar menebak arah.',
        ],
      },
      {
        id: 'les_smc_2',
        title: 'Playbook Trik Eksekusi: Session Killzone, Confluence & Anti-FOMO',
        format: 'article',
        durationMinutes: 16,
        targetPage: 'dashboard',
        summary: 'Jadwal waktu likuiditas tertinggi (London/NY Overlap) dan cara menyaring sinyal palsu menggunakan Scanner 50 Aset.',
        articleMarkdown: `### Mengapa Trader Profesional Jarang Entry di Tengah Hari Sepi?
Volatilitas berkualitas terkonsentrasi di **Session Killzones** — Anda bisa memantau status bursa aktif langsung di **Telemetry Bar atas** (IDX, TYO, LDN, NYC, DEX):
- **London Open (14:00–17:00 WIB):** Sering membentuk Low/High harian palsu (Judas Swing).
- **NY Open / Overlap (19:30–22:30 WIB):** Volume institusional tertinggi untuk Crypto, Gold (XAU/USD), EUR/USD, dan Saham US.

### Framework "3-Pass Confluence" Sebelum Entry
1. **Pass 1 — Macro & Derivatives (CoinGlass Terminal):** Pastikan Funding Rate tidak terlalu ekstrem searah posisi Anda. Jika semua orang euforia Long (funding > +0.05%), risiko Long Squeeze sangat besar.
2. **Pass 2 — Pemindai 50 Aset:** Saring aset dengan struktur tren bersih (EMA Alignment kuat) dan ruang gerak menuju resistance/support mayor minimal 2.5× jarak ATR.
3. **Pass 3 — Trigger Eksekusi (Chart Live):** Tunggu Liquidity Sweep pada timeframe 15m/1H ke dalam POI (Point of Interest) 4H/Daily.

### Rahasia Bertahan di Semua Kondisi Pasar
> Tidak ada metode di dunia yang memberi akurasi 100%. Keunggulan sejati trader profesional ada pada **asimetri risiko**: membatasi rugi maksimal **1R**, mengamankan **Break Even di +1R**, dan membiarkan pemenang berjalan ke **+3R hingga +5R**.

### Aturan Disiplin "Two-Strike Rule"
Jika dalam satu sesi Anda terkena Stop Loss **2 kali berturut-turut**, segera hentikan eksekusi baru selama minimal 6 jam. Ini melindungi akun dari *revenge trading* yang menghancurkan statistik bulanan.`,
        keyTakeaways: [
          'Trading paling efektif saat overlap London–New York ketika likuiditas maksimum.',
          'Selalu cek Funding Rate & Open Interest sebelum mengikuti sinyal breakout.',
          'Terapkan Two-Strike Rule untuk mematikan risiko emosional.',
        ],
      },
      {
        id: 'les_smc_3',
        title: 'Kuis Masterclass: Expectancy & Liquidity Sweep',
        format: 'quiz',
        durationMinutes: 8,
        targetPage: 'demo',
        summary: 'Hitung expectancy matematis dan verifikasi pemahaman Anda terhadap setup sweep & FVG.',
        quizQuestions: [
          {
            id: 'q_smc_1',
            question: 'Jika trader memiliki Win Rate 40% dengan rata-rata Risk:Reward 1:3, berapa hasil bersih setelah 10 trade (risiko 1R per trade)?',
            options: [
              '-2R (Rugi)',
              '0R (Impas)',
              '+6R (Profit)',
              '+12R (Profit)',
            ],
            correctIndex: 2,
            explanation: '4 kemenangan × 3R = +12R. 6 kekalahan × 1R = -6R. Bersih = +12R - 6R = +6R!',
          },
          {
            id: 'q_smc_2',
            question: 'Urutan konfirmasi paling aman setelah harga menyapu Equal Lows (liquidity sweep) adalah:',
            options: [
              'Langsung entry saat candle merah masih terjun bebas',
              'Tunggu Market Structure Shift (MSS) lalu entry di retest FVG/Order Block',
              'Short sekuat mungkin tepat di bawah support',
              'Menunggu RSI menyentuh 90',
            ],
            correctIndex: 1,
            explanation: 'MSS membuktikan institusi benar-benar menyerap likuiditas dan membalik momentum. Entry di retest FVG memberi SL ketat dan R:R optimal.',
          },
        ],
      },
    ],
  },
  {
    id: 'course_coinglass_macro',
    slug: 'coinglass-derivatif-etf-obligasi',
    title: 'CoinGlass Terminal: Funding Rate, OI, Likuidasi & Yield Curve',
    subtitle: 'Ubah data derivatif mentah, arus ETF spot, dan imbal hasil obligasi AS menjadi keunggulan arah pasar sebelum harga bergerak besar.',
    category: 'Makro & Derivatif',
    level: 'Menengah',
    instructorName: 'Nadia Kusuma',
    instructorRole: 'Macro & Derivatives Strategist',
    coverTone: 'cyan',
    isPublished: true,
    isPremium: true,
    sortOrder: 3,
    estimatedHours: 2.5,
    tags: ['Open Interest', 'Funding Rate', 'ETF Flow', 'Yield Curve'],
    createdAt: nowIso(84),
    updatedAt: nowIso(5),
    lessons: [
      {
        id: 'les_cg_1',
        title: 'Matriks 4 Kuadran: Harga vs Open Interest (OI)',
        format: 'video',
        durationMinutes: 15,
        isFreePreview: true,
        targetPage: 'intel',
        videoUrl: 'https://www.youtube.com/watch?v=jTRWo4dPZSU',
        summary: 'Cara membaca apakah reli saat ini didukung uang baru atau sekadar short covering sementara.',
        videoChapters: [
          {
            id: 'cg_1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Harga Naik + OI Naik vs Harga Naik + OI Turun',
            bulletPoints: [
              'Harga Naik + OI Naik = Uang baru agresif masuk (tren bullish sehat).',
              'Harga Naik + OI Turun = Short covering sementara (rawan reversal cepat).',
              'Harga Turun + OI Naik = Tekanan short baru atau posisi long keras kepala terjebak.',
            ],
            chartCue: 'OI + PRICE REGIME MATRIX · 4 KUADRAN',
          },
          {
            id: 'cg_2',
            timestampSec: 390,
            label: '06:30',
            headline: 'Membaca Bahaya Funding Rate Ekstrem & Liquidation Cluster',
            bulletPoints: [
              'Funding sangat positif + OI rekor tinggi = pasar terlalu penuh posisi Long (rawan flush turun).',
              'Funding negatif tajam saat harga di support makro = bahan bakar Short Squeeze eksplosif.',
              'Gunakan peta likuidasi di halaman CoinGlass Terminal sebagai magnet target Take Profit.',
            ],
            chartCue: 'EXTREME FUNDING FLUSH · SQUEEZE SIGNAL',
          },
        ],
        keyTakeaways: [
          'Korelasi harga dan Open Interest mengungkap siapa sebenarnya penggerak tren.',
          'Funding rate ekstrem adalah sinyal kewaspadaan contrarian, bukan alasan mengejar tren.',
        ],
      },
      {
        id: 'les_cg_2',
        title: 'Kuis: Derivatif, ETF Flow & Obligasi',
        format: 'quiz',
        durationMinutes: 5,
        targetPage: 'intel',
        summary: 'Pastikan Anda menguasai cara membaca arus institusional di halaman CoinGlass Terminal.',
        quizQuestions: [
          {
            id: 'q_cg_1',
            question: 'Harga BTC naik tajam, namun Open Interest (OI) justru turun drastis. Ini mengindikasikan:',
            options: [
              'Uang baru sangat agresif masuk membeli spot & futures',
              'Short covering (posisi short banyak yang ditutup/terlikuidasi)',
              'Pasar pasti turun 90% besok',
              'Tidak ada hubungan antara OI dan harga',
            ],
            correctIndex: 1,
            explanation: 'Penurunan OI saat harga naik menandakan kontrak derivatif berkurang karena trader short menutup posisi atau terlikuidasi.',
          },
        ],
      },
    ],
  },
  {
    id: 'course_scanner_50',
    slug: 'pemindai-50-aset-playbook',
    title: 'Pemindai 50 Aset: Menyaring Momentum Multi-Aset dalam 30 Detik',
    subtitle: 'Teknik membangun watchlist harian berisi 3–5 setup terkuat dari 50 aset Crypto, Saham US, IDX, Forex, dan Komoditas.',
    category: 'Panduan Platform',
    level: 'Pemula',
    instructorName: 'Raka Pratama',
    instructorRole: 'Head of Execution Desk',
    coverTone: 'amber',
    isPublished: true,
    isPremium: false,
    sortOrder: 4,
    estimatedHours: 1.5,
    tags: ['Scanner 50', 'Watchlist', 'Multi-Aset', 'RSI & EMA'],
    createdAt: nowIso(72),
    updatedAt: nowIso(9),
    lessons: [
      {
        id: 'les_sc_vid_1',
        title: 'Video Panduan: Membaca Momentum Candlestick & Struktur Multi-Aset',
        format: 'video',
        durationMinutes: 16,
        isFreePreview: true,
        targetPage: 'dashboard',
        videoUrl: 'https://www.youtube.com/watch?v=fNf8iMeusNo',
        summary: 'Cara cepat menyaring momentum candlestick sehat dari 50 aset teratas sebelum masuk ke grafik eksekusi.',
        videoChapters: [
          {
            id: 'sc_v1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Membaca Psikologi Buyer & Seller pada Candlestick',
            bulletPoints: [
              'Perhatikan rasio body vs wick di level support dan resistance penting.',
              'Gabungkan sinyal Pemindai 50 dengan struktur tren 4H/Daily.',
            ],
            chartCue: 'CANDLE MOMENTUM + SCANNER 50',
          },
        ],
        keyTakeaways: [
          'Konfirmasi arah candlestick selalu di area level kunci, bukan di tengah range.',
        ],
      },
      {
        id: 'les_sc_1',
        title: 'Workflow Harian 10 Menit dengan Pemindai 50 Aset',
        format: 'article',
        durationMinutes: 10,
        isFreePreview: true,
        targetPage: 'dashboard',
        summary: 'Filter paling efektif untuk menemukan kandidat Long/Short terbaik tanpa memantau puluhan chart secara manual.',
        articleMarkdown: `### Langkah 1: Pilih Scope & Arah Sinyal
Buka halaman **Pemindai Pasar**, pilih cakupan aset (*Crypto*, *Saham US*, *Saham IDX*, *Forex*, atau *Semua*), lalu sesuaikan bias arah (Long/Short) dengan tren Bitcoin/IHSG/S&P 500 pada timeframe 4H/Daily.

### Langkah 2: Saring Conviction "Tinggi" & RSI Ideal
- Untuk setup **LONG breakout sehat**: cari RSI(14) di rentang **50–66** (belum overbought ekstrem).
- Untuk setup **SHORT breakdown**: cari RSI(14) di rentang **34–50** dengan EMA Alignment bearish.

### Langkah 3: Validasi Langsung di Live Chart
Klik aset peringkat teratas untuk langsung membuka grafik di **Trading Live** atau simpan perhitungannya di **Kalkulator Risiko**.`,
        keyTakeaways: [
          'Fokus hanya pada 3 setup terbaik setiap hari agar eksekusi tetap selektif.',
          'Selaraskan bias aset individu dengan indeks acuan pasarnya.',
        ],
      },
    ],
  },
  {
    id: 'course_bot_risk',
    slug: 'bot-trading-otonom-manajemen-risiko',
    title: 'Bot Trading Otonom & Arsitektur Drawdown Guard Profesional',
    subtitle: 'Cara menyetel parameter modal, rasio R:R, Auto-Breakeven 1R, Trailing Stop 1.5R, dan Daily Drawdown Guard agar bot disiplin 24/7.',
    category: 'Otomasi & Risiko',
    level: 'Menengah',
    instructorName: 'Ayu Lestari',
    instructorRole: 'Risk & Portfolio Director',
    coverTone: 'emerald',
    isPublished: true,
    isPremium: true,
    sortOrder: 5,
    estimatedHours: 2.0,
    tags: ['Bot Trading', 'Drawdown Guard', 'Auto-Breakeven', 'Trailing Stop'],
    createdAt: nowIso(60),
    updatedAt: nowIso(7),
    lessons: [
      {
        id: 'les_bot_1',
        title: 'Mengonfigurasi Bot agar Tidak Pernah Blow-Up Akun',
        format: 'video',
        durationMinutes: 13,
        targetPage: 'bot',
        videoUrl: 'https://www.youtube.com/watch?v=w8eSCFPyGgQ',
        summary: 'Setting konservatif, moderat, dan agresif terukur lengkap dengan perhitungan batas max drawdown harian.',
        videoChapters: [
          {
            id: 'bt_1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Aturan Emas Alokasi Modal Bot: Risk ≤ 1% & Max Open ≤ 3',
            bulletPoints: [
              'Jangan biarkan bot membuka 10 posisi aset berkorelasi tinggi secara bersamaan (risiko serentak saat BTC dump).',
              'Gunakan Risk per Trade 0.5%–1.5% dan target rasio minimal 1:2.2.',
              'Aktifkan Daily Drawdown Circuit Breaker di angka 3%–5% agar bot berhenti otomatis di kondisi pasar choppy.',
            ],
            chartCue: 'CORRELATION CAP · MAX DAILY DRAWDOWN 4%',
          },
          {
            id: 'bt_2',
            timestampSec: 360,
            label: '06:00',
            headline: 'Sinergi Auto-Breakeven 1R & Trailing Stop 1.5R',
            bulletPoints: [
              'Saat posisi menyentuh +1R, SL otomatis digeser ke harga entry sehingga risiko menjadi nol.',
              'Pada +1.5R, Trailing Stop mengunci profit bertahap mengikuti pergerakan harga live.',
              'Pantau floating PnL real-time dan log keputusan bot setiap siklus pemindaian.',
            ],
            chartCue: '1R -> BREAKEVEN · 1.5R -> TRAILING LOCK',
          },
        ],
        keyTakeaways: [
          'Bot yang profitabel jangka panjang adalah bot yang selamat dari pasar sideways ekstrem.',
          'Daily Drawdown Guard adalah sabuk pengaman utama bagi trader algoritmik.',
        ],
      },
    ],
  },
  {
    id: 'course_quant_lab',
    slug: 'quant-lab-statarb-monte-carlo',
    title: 'Quant Lab: Backtesting, Cointegration, Kelly & Monte Carlo',
    subtitle: 'Uji hipotesis trading dengan matematika statistik: cegah overfitting, ukur Sharpe/Sortino/Calmar, dan temukan half-life mean reversion.',
    category: 'Kuantitatif',
    level: 'Institusional',
    instructorName: 'Bima Saputra',
    instructorRole: 'Quantitative Research Lead',
    coverTone: 'slate',
    isPublished: true,
    isPremium: true,
    sortOrder: 6,
    estimatedHours: 4.0,
    tags: ['Quant Lab', 'Monte Carlo', 'Pairs Trading', 'Kelly Criterion'],
    createdAt: nowIso(48),
    updatedAt: nowIso(3),
    lessons: [
      {
        id: 'les_qt_vid_1',
        title: 'Video Masterclass: Algorithmic & Quantitative Trading dengan Python',
        format: 'video',
        durationMinutes: 25,
        isFreePreview: true,
        targetPage: 'quant',
        videoUrl: 'https://www.youtube.com/watch?v=xfzGZB4HhEE',
        summary: 'Bangun fondasi strategi kuantitatif, momentum ranking, dan evaluasi backtest sistematis.',
        videoChapters: [
          {
            id: 'qt_v1',
            timestampSec: 0,
            label: '00:00',
            headline: 'Dari Hipotesis Kuantitatif ke Backtest Bebas Bias',
            bulletPoints: [
              'Selalu masukkan biaya komisi dan slippage realistis dalam simulasi.',
              'Uji konsistensi parameter pada data Out-of-Sample.',
            ],
            chartCue: 'QUANT BACKTEST PIPELINE',
          },
        ],
        keyTakeaways: [
          'Strategi kuantitatif yang tangguh memiliki hasil stabil lintas rentang parameter.',
        ],
      },
      {
        id: 'les_qt_1',
        title: 'Uji Kointegrasi ADF, Half-Life & Deteksi Overfitting',
        format: 'article',
        durationMinutes: 17,
        targetPage: 'quant',
        summary: 'Cara membedakan strategi yang benar-benar punya edge matematis dari strategi hasil curve-fitting historis.',
        articleMarkdown: `### 1. Pairs Trading & Z-Score Spread
Di **Quant Lab**, uji pasangan aset berkarakteristik serupa (mis. \`BTC/ETH\` atau \`BBCA/BBRI\`). Jika p-value **Engle-Granger ADF < 0.05**, kedua aset memiliki hubungan kointegrasi jangka panjang:
- **Z-Score > +2.0:** Pertimbangkan Short Spread (jual aset overextended, beli aset tertinggal).
- **Z-Score < -2.0:** Pertimbangkan Long Spread.
- **Z-Score ≈ 0:** Area take profit normalisasi mean reversion.

### 2. Mengapa Fractional Kelly Jauh Lebih Aman dari Full Kelly?
Rumus Full Kelly sering menghasilkan volatilitas ekuitas ekstrem (drawdown > 40%). Gunakan **Quarter Kelly (0.25×)** atau **Half Kelly (0.5×)** agar pertumbuhan majemuk tetap maksimal namun risiko kehancuran mendekati nol.

### 3. Validasi 3 Tanda Strategi Overfit
- Profit factor > 5.0 namun jumlah trade kurang dari 25 transaksi.
- Hasil turun drastis hanya karena parameter digeser 1 angka (cek heatmap sensitivitas).
- Slippage & komisi disetel 0%. Selalu masukkan **5–10 bps slippage**!`,
        keyTakeaways: [
          'Gunakan minimal 5–10 bps slippage dan komisi realistis pada setiap backtest.',
          'Quarter/Half Kelly menjaga psikologi dan drawdown tetap terkendali.',
        ],
      },
    ],
  },
  {
    id: 'course_ecosystem_tools',
    slug: 'hyperion-coding-spreadsheet-forensik',
    title: 'Ekosistem Riset Lengkap: Console, Koding, Spreadsheet & Audit Forensik',
    subtitle: 'Optimalkan seluruh senjata analisis Solvee: membuat indikator Pine/Python, model DCF di Spreadsheet, dan audit Piotroski/Altman.',
    category: 'Panduan Platform',
    level: 'Menengah',
    instructorName: 'Bima Saputra',
    instructorRole: 'Quantitative Research Lead',
    coverTone: 'indigo',
    isPublished: true,
    isPremium: true,
    sortOrder: 7,
    estimatedHours: 2.5,
    tags: ['Spreadsheet DCF', 'Audit Forensik', 'Pine Script', 'Research Console'],
    createdAt: nowIso(36),
    updatedAt: nowIso(2),
    lessons: [
      {
        id: 'les_ec_1',
        title: 'Menggabungkan Audit Forensik + Model DCF Spreadsheet + Terminal Koding',
        format: 'article',
        durationMinutes: 14,
        targetPage: 'spreadsheet',
        summary: 'Workflow riset fundamental & kuantitatif end-to-end seperti analis hedge fund.',
        articleMarkdown: `### 1. Audit Kesehatan Emiten (Laporan & Makro)
Sebelum berinvestasi jangka menengah di Saham IDX/US, periksa **Piotroski F-Score** (target **≥ 7/9**) dan **Altman Z-Score** (zona aman **> 2.99**) untuk memfilter perusahaan berisiko kebangkrutan.

### 2. Membangun Jurnal & Kalkulator Risiko di Spreadsheet
Gunakan halaman **Spreadsheet** (mendukung formula \`=SUM\`, \`=AVERAGE\`, \`=IF\`, \`=NPV\`, \`=IRR\`, \`=VLOOKUP\`) untuk memantau:
- Equity curve & maksimum drawdown portofolio lintas broker.
- Kalkulasi Position Sizing berbasis volatilitas ATR.
- Valuasi skenario Bear / Base / Bull menggunakan DCF sederhana.

### 3. Mengotomasi Indikator di Terminal Koding
Gunakan **Terminal Koding Bahasa Indonesia** untuk menghasilkan skrip Pine Script v5, skrip backtesting Python Backtrader, atau kueri SQL dalam hitungan detik lalu langsung diterapkan ke workflow riset Anda.

### 4. Tanya Mendalam di Hyperion Console
Gunakan halaman **Chat Console** untuk membedah narasi makro, menyusun checklist risiko sebelum rilis FOMC/CPI, atau meminta review tesis investasi lintas sektor.`,
        keyTakeaways: [
          'Kombinasi Piotroski ≥ 7 dan Altman Z > 2.99 menyaring emiten fundamental lemah.',
          'Catat setiap trade di Spreadsheet agar kelemahan eksekusi terlihat jelas dari data.',
        ],
      },
    ],
  },
  {
    id: 'course_airdrop_alpha',
    slug: 'radar-airdrop-testnet-anti-sybil',
    title: 'Radar Airdrop, Testnet Alpha & Protokol Keamanan Anti-Sybil',
    subtitle: 'Cara menemukan proyek tokenless dengan pendanaan VC tier-1, mengatur jadwal interaksi on-chain efisien, dan melindungi wallet utama.',
    category: 'Web3 & On-Chain',
    level: 'Pemula',
    instructorName: 'Sinta Maharani',
    instructorRole: 'On-Chain & Alpha Desk',
    coverTone: 'rose',
    isPublished: true,
    isPremium: false,
    sortOrder: 8,
    estimatedHours: 1.5,
    tags: ['Airdrop', 'Tokenless', 'Anti-Sybil', 'Wallet Hygiene'],
    createdAt: nowIso(24),
    updatedAt: nowIso(1),
    lessons: [
      {
        id: 'les_ad_1',
        title: 'Strategi Farming Efisien & Isolasi Wallet Anti-Drain',
        format: 'article',
        durationMinutes: 9,
        isFreePreview: true,
        targetPage: 'airdrops',
        summary: 'Cara memprioritaskan kampanye testnet/mainnet dengan nilai ekspektasi tertinggi tanpa membahayakan aset utama.',
        articleMarkdown: `### 1. Aturan Isolasi 3-Wallet
- **Cold Vault:** Menyimpan aset inti (BTC/ETH/Stablecoin jangka panjang), tidak pernah dipakai connect ke dApp baru.
- **Mainnet Active Wallet:** Digunakan khusus protokol teraudit dengan TVL besar.
- **Burner Testnet Wallet:** Khusus klaim faucet, testnet eksperimental, dan quest harian.

### 2. Menghindari Flag Sybil
- Lakukan transaksi secara organik dan terdistribusi lintas minggu (bukan sekaligus dalam 1 jam).
- Hindari transfer saldo melingkar antar puluhan wallet yang sama.
- Gunakan halaman **Airdrop & Event** untuk memantau proyek tokenless dengan pertumbuhan TVL tercepat.`,
        keyTakeaways: [
          'Selalu pisahkan Burner Wallet dari Cold Vault untuk meminimalkan risiko exploit smart contract.',
          'Konsistensi aktivitas mingguan lebih dihargai protokol daripada spam transaksi satu hari.',
        ],
      },
    ],
  },
];

export const INITIAL_ACADEMY_INSIGHTS: AcademyInsight[] = [
  {
    id: 'ins_seed_1',
    title: 'Briefing Desk: Cara Memanfaatkan Kompresi Volatilitas Sebelum Breakout Besar',
    category: 'Price Action & Struktur',
    format: 'playbook',
    authorName: 'Raka Pratama',
    authorRole: 'Head of Execution Desk',
    readMinutes: 5,
    summary: 'Mengapa periode Bollinger Band Squeeze yang dibarengi lonjakan Open Interest tenang sering melahirkan pergerakan ekspansi 2x–3x ATR dalam 48 jam.',
    bodyMarkdown: `### Ringkasan Kondisi Desk
Saat rentang harga menyempit di bawah rata-rata ATR 14 periode selama lebih dari 12 candle pada grafik 4H, energi pasar sedang terakumulasi. Trader pemula biasanya terjebak membuka posisi terlalu cepat di dalam kotak sideways.

### Playbook Eksekusi Terukur
1. Tandai batas High dan Low dari kotak kompresi volatilitas.
2. Pantau lonjakan **Volume & Open Interest** saat salah satu sisi ditembus.
3. Tunggu retest pertama yang bertahan di luar kotak dengan sumbu penolakan (rejection wick).
4. Pasang SL kembali ke dalam kotak tengah dan targetkan ekspansi sebesar **1.618× – 2.0× lebar kotak**.

> **Catatan Risiko:** Abaikan sinyal breakout jika terjadi di jam likuiditas tipis akhir pekan tanpa konfirmasi volume spot.`,
    keyLevels: ['Trigger: Close 4H di luar rentang kompresi', 'Invalidation: Return close ke dalam 50% range', 'Target: 1.618x – 2.0x tinggi kotak'],
    relatedTicker: 'BTC/USDT',
    targetPage: 'demo',
    isPremium: false,
    publishedAt: nowIso(1),
  },
  {
    id: 'ins_seed_2',
    title: 'Catatan Strategis: Membaca Divergensi Imbal Hasil Obligasi AS 10Y–2Y untuk Aset Berisiko',
    category: 'Makro & Derivatif',
    format: 'artikel',
    authorName: 'Nadia Kusuma',
    authorRole: 'Macro & Derivatives Strategist',
    readMinutes: 6,
    summary: 'Pengaruh pergerakan yield curve terhadap rotasi modal dari obligasi ke saham teknologi US dan aset kripto berkapitalisasi besar.',
    bodyMarkdown: `### Mengapa Trader Kripto Wajib Memantau Yield 10Y?
Di halaman **CoinGlass Terminal**, panel obligasi negara menunjukkan biaya modal bebas risiko global. Ketika yield 10Y turun tajam disertai stabilnya spread kredit (HYG/LQD), valuasi aset pertumbuhan seperti **NVDA, QQQ, dan BTC** cenderung mendapat dukungan likuiditas.

### Sinyal Rotasi yang Perlu Dicermati
- **Yield 10Y naik mendadak > +15 bps/minggu:** Waspadai tekanan koreksi jangka pendek pada aset high-beta.
- **Yield 10Y stabil/turun + ETF Inflow positif:** Lingkungan kondusif untuk mengikuti tren bullish swing.`,
    keyLevels: ['Monitor: US10Y Yield', 'Spread Acuan: 10Y – 2Y', 'Konfirmasi: HYG / LQD Credit Ratio'],
    relatedTicker: 'NVDA',
    targetPage: 'intel',
    isPremium: false,
    publishedAt: nowIso(4),
  },
  {
    id: 'ins_seed_3',
    title: 'Video Briefing: Teknik Scaling Out 3-Tahap Agar Profit Tidak Berbalik Rugi',
    category: 'Manajemen Risiko',
    format: 'video',
    authorName: 'Ayu Lestari',
    authorRole: 'Risk & Portfolio Director',
    readMinutes: 4,
    videoUrl: 'https://www.youtube.com/watch?v=w8eSCFPyGgQ',
    summary: 'Struktur penutupan posisi parsial 40% / 35% / 25% untuk mengunci profit awal sekaligus tetap menangkap tren besar.',
    bodyMarkdown: `Banyak trader gagal bukan karena titik entry yang buruk, melainkan karena tidak punya rencana keluar saat sudah floating profit +2R.

### Skema Scaling Out Institusional
- **TP1 (+1.5R):** Tutup **40%** posisi & langsung geser Stop Loss sisa posisi ke titik Entry (Break Even).
- **TP2 (+3.0R):** Tutup **35%** posisi untuk mengunci keuntungan inti.
- **Runner (25%):** Biarkan berjalan dengan Trailing Stop di bawah swing low EMA 20 hingga tren benar-benar patah.`,
    videoChapters: [
      {
        id: 'ins_v1',
        timestampSec: 0,
        label: '00:00',
        headline: 'Masalah Klasik: Floating +2.5R Berbalik Menjadi -1R',
        bulletPoints: [
          'Menunggu satu titik TP absolut sering membuat profit menguap saat harga berbalik tipis.',
          'Penutupan parsial menurunkan stres psikologis dan menstabilkan kurva ekuitas.',
        ],
        chartCue: 'PARTIAL TP: 40% @ 1.5R · 35% @ 3R · 25% RUNNER',
      },
      {
        id: 'ins_v2',
        timestampSec: 180,
        label: '03:00',
        headline: 'Kapan Menggeser Stop Loss ke Break Even?',
        bulletPoints: [
          'Geser ke BE hanya setelah struktur harga menembus resistance/support minor terdekat atau mencapai minimal +1R.',
          'Berikan ruang napas kecil agar tidak tersapu retest normal.',
        ],
        chartCue: 'BE LOCK AFTER STRUCTURE BREAK',
      },
    ],
    keyLevels: ['TP1: +1.5R (40%)', 'TP2: +3.0R (35%)', 'Runner: 25% Trailing EMA20'],
    relatedTicker: 'ETH/USDT',
    targetPage: 'bot',
    isPremium: false,
    publishedAt: nowIso(7),
  },
];
