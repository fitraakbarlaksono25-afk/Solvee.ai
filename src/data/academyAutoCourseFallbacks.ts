import type { AcademyCourse, AcademyCourseLevel } from '../types/trading';

export interface HumanInstructorPersona {
  name: string;
  role: string;
  voiceStyle: string;
  specialty: string;
}

export const HUMAN_INSTRUCTOR_PERSONAS: HumanInstructorPersona[] = [
  {
    name: 'Raka Pratama',
    role: 'Head of Execution Desk',
    voiceStyle:
      'Gaya mentoring langsung dari meja eksekusi: lugas, akrab, jujur menceritakan kesalahan pemula seperti FOMO dan geser stop-loss, serta selalu menekankan disiplin eksekusi.',
    specialty: 'Price Action, Liquidity Sweep, Session Overlap, Manajemen Eksekusi',
  },
  {
    name: 'Nadia Kusuma',
    role: 'Macro & Derivatives Strategist',
    voiceStyle:
      'Analitis namun membumi seperti rekan riset senior yang sedang ngopi pagi membahas yield obligasi, suku bunga bank sentral, M2, dan dampaknya ke kripto/saham.',
    specialty: 'Makroekonomi, Suku Bunga, M2 Money Supply, Funding Rate & Open Interest',
  },
  {
    name: 'Bima Saputra',
    role: 'Quantitative Research Lead',
    voiceStyle:
      'Tenang, berbasis data historis, suka mengajak pembaca menguji asumsi sendiri memakai statistik sederhana, expectancy, dan drawdown nyata tanpa jargon berlebihan.',
    specialty: 'Backtesting, Winrate vs Payoff Ratio, Risk Sizing ATR, Mean Reversion',
  },
  {
    name: 'Sinta Maharani',
    role: 'On-Chain & Swing Desk Lead',
    voiceStyle:
      'Terstruktur, sabar membimbing langkah demi langkah, gemar memakai analogi sehari-hari yang mudah dicerna saat membedah rotasi modal dan arus institusi.',
    specialty: 'Arus Dana Smart Money, Rotasi Altcoin, Swing Multi-Minggu, Saham US & IDX',
  },
  {
    name: 'Dimas Wijaya',
    role: 'Senior Technical Analyst',
    voiceStyle:
      'Tajam membaca struktur grafik dan sabar menunggu konfirmasi; sering mengingatkan bahwa tidak masuk pasar pun adalah keputusan trading yang sah.',
    specialty: 'Market Structure Shift, Order Block, Multi-Timeframe Alignment, Volume Profile',
  },
  {
    name: 'Ayu Lestari',
    role: 'Risk & Portfolio Director',
    voiceStyle:
      'Hangat namun tegas dalam menjaga modal; memandang trading sebagai maraton bertahun-tahun dan selalu memulai kelas dari psikologi serta ukuran risiko.',
    specialty: 'Psikologi Trading, Capital Preservation, Diversifikasi, Portofolio Multi-Aset',
  },
];

export interface AutoCourseBlueprint {
  topic: string;
  category: string;
  level: AcademyCourseLevel;
  coverTone: AcademyCourse['coverTone'];
  tags: string[];
  targetPage: 'dashboard' | 'demo' | 'intel' | 'bot' | 'quant' | 'spreadsheet' | 'financials' | 'macro' | 'news';
  sampleTicker: string;
}

export const AUTO_COURSE_BLUEPRINTS: AutoCourseBlueprint[] = [
  {
    topic: 'Psikologi Drawdown: Cara Mengembalikan Ritme Eksekusi Setelah 3 Loss Beruntun',
    category: 'Psikologi & Disiplin',
    level: 'Pemula',
    coverTone: 'indigo',
    tags: ['Psikologi', 'Drawdown', 'Jurnal Trading', 'Disiplin'],
    targetPage: 'demo',
    sampleTicker: 'BTC/USDT',
  },
  {
    topic: 'Membaca Rotasi Likuiditas Global: Dari DXY, Treasury 10Y ke Pasar Kripto & Saham',
    category: 'Makro & Derivatif',
    level: 'Menengah',
    coverTone: 'cyan',
    tags: ['Makro', 'Likuiditas M2', 'DXY', 'Yield 10Y'],
    targetPage: 'dashboard',
    sampleTicker: 'XAU/USD',
  },
  {
    topic: 'Playbook Breakout Palsu (Fakeout) di Area Supply-Demand Harian & 4 Jam',
    category: 'Price Action & Struktur',
    level: 'Menengah',
    coverTone: 'emerald',
    tags: ['Fakeout', 'Liquidity Sweep', 'Price Action', 'Entry Presisi'],
    targetPage: 'demo',
    sampleTicker: 'ETH/USDT',
  },
  {
    topic: 'Membangun Sistem Sizing Berbasis Volatilitas ATR Agar Risiko Tetap Stabil',
    category: 'Manajemen Risiko',
    level: 'Menengah',
    coverTone: 'amber',
    tags: ['ATR', 'Position Sizing', 'Risk Management', 'Expectancy'],
    targetPage: 'quant',
    sampleTicker: 'SOL/USDT',
  },
  {
    topic: 'Anatomi Funding Rate & Open Interest: Membedakan Reli Sehat vs Jebakan Leverage',
    category: 'Makro & Derivatif',
    level: 'Mahir',
    coverTone: 'rose',
    tags: ['Funding Rate', 'Open Interest', 'Short Squeeze', 'Derivatif'],
    targetPage: 'intel',
    sampleTicker: 'BTC/USDT',
  },
  {
    topic: 'Menyaring Saham Berkualitas di BEI & Wall Street Lewat Arus Kas Bebas (FCF)',
    category: 'Fundamental & Valuasi',
    level: 'Pemula',
    coverTone: 'slate',
    tags: ['Fundamental', 'Free Cash Flow', 'Valuasi', 'Saham IDX'],
    targetPage: 'financials',
    sampleTicker: 'BBCA.JK',
  },
  {
    topic: 'Multi-Timeframe Alignment: Menyelaraskan Tren Mingguan, Harian, dan Eksekusi 15 Menit',
    category: 'Price Action & Struktur',
    level: 'Pemula',
    coverTone: 'emerald',
    tags: ['MTF', 'Struktur Tren', 'Konfluensi', 'Swing'],
    targetPage: 'demo',
    sampleTicker: 'NVDA',
  },
  {
    topic: 'Strategi Mean Reversion Sederhana: Kapan Harga Sudah Terlalu Jauh dari Rata-Rata',
    category: 'Kuantitatif',
    level: 'Mahir',
    coverTone: 'cyan',
    tags: ['Mean Reversion', 'VWAP', 'Statistik', 'Backtest'],
    targetPage: 'quant',
    sampleTicker: 'ETH/USDT',
  },
  {
    topic: 'Panduan Lengkap Menyusun Portofolio Inti & Satelit Tahan Inflasi di Era Suku Bunga Tinggi',
    category: 'Manajemen Risiko',
    level: 'Pemula',
    coverTone: 'amber',
    tags: ['Portofolio', 'Inflasi', 'Obligasi', 'Emas'],
    targetPage: 'spreadsheet',
    sampleTicker: 'XAU/USD',
  },
  {
    topic: 'Membaca Akumulasi & Distribusi Melalui Volume Profile dan Pergerakan Sesi Asia-London-NY',
    category: 'Price Action & Struktur',
    level: 'Mahir',
    coverTone: 'indigo',
    tags: ['Volume Profile', 'POC', 'Sesi Trading', 'Order Flow'],
    targetPage: 'demo',
    sampleTicker: 'BTC/USDT',
  },
  {
    topic: 'Evaluasi Kinerja Strategi Lewat Jurnal: Winrate, Profit Factor, dan Maximum Drawdown',
    category: 'Kuantitatif',
    level: 'Menengah',
    coverTone: 'slate',
    tags: ['Jurnal', 'Profit Factor', 'Drawdown', 'Audit Strategi'],
    targetPage: 'quant',
    sampleTicker: 'AAPL',
  },
  {
    topic: 'Strategi Menghadapi Rilis Berita Besar (FOMC, CPI, NFP) Tanpa Terkena Slippage Berlebih',
    category: 'Makro & Derivatif',
    level: 'Institusional',
    coverTone: 'rose',
    tags: ['FOMC', 'CPI', 'NFP', 'Volatilitas'],
    targetPage: 'news',
    sampleTicker: 'XAU/USD',
  },
];

export function stripUnwantedMachineMentions(text: string): string {
  return text
    .replace(/\b(AI|A\.I\.|artificial intelligence|kecerdasan buatan|ChatGPT|GPT-?\d*|LLM|Gemini|OpenAI|Anthropic|Pollinations|OpenRouter|Groq)\b/gi, 'tim riset')
    .replace(/\b(dibuat otomatis oleh sistem|dihasilkan otomatis|bot pembuat konten|auto-generated|generated automatically)\b/gi, 'disusun oleh tim pengajar')
    .trim();
}

export function slugifyCourseTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 62) || `kursus-${Date.now()}`
  );
}

export function buildFallbackHumanCourse(
  existingTitles: Set<string>,
  minSortOrder: number,
): AcademyCourse {
  const freshBlueprints = AUTO_COURSE_BLUEPRINTS.filter(
    (bp) => !existingTitles.has(bp.topic.toLowerCase()),
  );
  const bp =
    freshBlueprints.length > 0
      ? freshBlueprints[Math.floor(Math.random() * freshBlueprints.length)]
      : AUTO_COURSE_BLUEPRINTS[Math.floor(Math.random() * AUTO_COURSE_BLUEPRINTS.length)];
  const instructor =
    HUMAN_INSTRUCTOR_PERSONAS[Math.floor(Math.random() * HUMAN_INSTRUCTOR_PERSONAS.length)];
  const now = new Date().toISOString();
  const stamp = Date.now();
  const rnd = Math.random().toString(36).slice(2, 6);

  const uniqueTitle = existingTitles.has(bp.topic.toLowerCase())
    ? `${bp.topic} — Edisi Praktik ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`
    : bp.topic;

  return {
    id: `course_ed_${stamp}_${rnd}`,
    slug: `${slugifyCourseTitle(uniqueTitle)}-${rnd}`,
    title: uniqueTitle,
    subtitle: `Catatan praktik langsung dari ${instructor.name} tentang ${bp.topic.toLowerCase()}, disusun lengkap dengan contoh kasus, checklist eksekusi, dan kuis evaluasi.`,
    category: bp.category,
    level: bp.level,
    instructorName: instructor.name,
    instructorRole: instructor.role,
    coverTone: bp.coverTone,
    isFeatured: false,
    isPublished: true,
    isPremium: false,
    sortOrder: minSortOrder - 1,
    estimatedHours: 1.5,
    tags: bp.tags,
    createdAt: now,
    updatedAt: now,
    lessons: [
      {
        id: `les_${stamp}_1`,
        title: 'Pengalaman Lapangan & Kerangka Berpikir Inti',
        format: 'article',
        durationMinutes: 12,
        isFreePreview: true,
        targetPage: bp.targetPage === 'macro' ? 'dashboard' : bp.targetPage,
        summary: `Alasan praktis mengapa topik "${bp.topic}" sering menjadi pembeda antara trader yang bertahan lama dan yang kehabisan modal.`,
        articleMarkdown: `### Cerita Singkat dari Meja Trading\nHampir setiap trader berpengalaman pernah melewati fase ketika analisis di atas kertas tampak benar, namun hasil eksekusi justru tidak sesuai harapan. Dalam topik **${bp.topic}**, hal yang paling sering luput bukan indikator canggih, melainkan cara kita membaca konteks pasar dan menjaga emosi tetap stabil saat harga bergerak melawan posisi.\n\n### Tiga Prinsip Utama yang Kami Pegang\n1. **Konteks dulu, sinyal belakangan**: Sebelum melihat pola entry di grafik kecil, selalu pastikan posisi ${bp.sampleTicker} terhadap struktur tren besar dan jadwal rilis makro.\n2. **Risiko harus terkunci sejak awal**: Tentukan batas salah (invalidasi) dalam rupiah atau dolar yang tidak mengganggu ketenangan tidur Anda.\n3. **Konsistensi mengalahkan tebakan jitu**: Satu transaksi besar yang beruntung sering kali menumbuhkan kebiasaan buruk. Fokus pada proses yang bisa diulang ratusan kali.\n\n### Kesalahan yang Paling Sering Terjadi\n- Menggeser Stop Loss lebih jauh saat harga hampir menyentuhnya.\n- Memperbesar ukuran lot karena ingin segera mengembalikan kerugian sebelumnya.\n- Masuk pasar hanya karena takut ketinggalan gerak harga (*FOMO*).\n\nLuangkan lima menit untuk meninjau ulang tiga transaksi terakhir Anda sebelum lanjut ke modul praktik berikutnya.`,
        keyTakeaways: [
          'Selalu mulai dari konteks struktur besar sebelum mencari titik entry.',
          'Tetapkan batas kerugian pasti sebelum menekan tombol eksekusi.',
          'Evaluasi kualitas keputusan dari kepatuhan rencana, bukan hasil satu trade.',
        ],
      },
      {
        id: `les_${stamp}_2`,
        title: `Panduan Praktik: Checklist Eksekusi di ${bp.sampleTicker}`,
        format: 'walkthrough',
        durationMinutes: 15,
        isFreePreview: false,
        targetPage: bp.targetPage === 'macro' ? 'dashboard' : bp.targetPage,
        summary: 'Langkah berurutan dari persiapan sebelum market aktif, verifikasi konfluensi, hingga pencatatan jurnal pasca-transaksi.',
        articleMarkdown: `### Tahap 1 — Pemetaan Sebelum Eksekusi\nBuka grafik **${bp.sampleTicker}** dan tandai area tinggi/rendah hari sebelumnya serta zona reaksi harga terdekat. Pastikan tidak ada rilis berita berdampak tinggi dalam 30 menit ke depan yang berpotensi memicu lonjakan spread.\n\n### Tahap 2 — Validasi Konfluensi\n- Apakah arah posisi selaras dengan tren timeframe utama (H4 / Harian)?\n- Apakah volume dan struktur candle menunjukkan penerimaan atau penolakan yang jelas?\n- Apakah jarak menuju target realistis menghasilkan rasio Risk:Reward minimal **1:2**?\n\n### Tahap 3 — Pengelolaan Posisi Aktif\nSetelah order terisi, biarkan rencana bekerja. Jika Anda mengambil profit sebagian pada target pertama (misalnya 1.5R), pertimbangkan memindahkan Stop Loss ke titik impas (*breakeven*) hanya bila struktur pasar memang telah bergeser mendukung posisi Anda.\n\n### Tahap 4 — Catatan Jurnal Singkat\nTuliskan satu kalimat jujur setelah posisi ditutup: apa yang sudah dilakukan dengan baik, dan satu detail kecil apa yang perlu diperbaiki pada kesempatan berikutnya.`,
        keyTakeaways: [
          'Minimal rasio Risk:Reward 1:2 menjaga expectancy tetap sehat.',
          'Hindari entry tergesa-gesa menjelang rilis data makro berdampak tinggi.',
          'Catatan jurnal satu kalimat jauh lebih efektif daripada teori panjang tanpa evaluasi.',
        ],
      },
      {
        id: `les_${stamp}_3`,
        title: 'Sesi Pembahasan & Poin Evaluasi Kelas',
        format: 'video',
        durationMinutes: 10,
        isFreePreview: false,
        targetPage: bp.targetPage === 'macro' ? 'dashboard' : bp.targetPage,
        summary: `Ringkasan visual bersama ${instructor.name} untuk mengunci pemahaman inti sebelum mengerjakan kuis evaluasi.`,
        videoChapters: [
          {
            id: `vc_${stamp}_1`,
            timestampSec: 0,
            label: '00:00',
            headline: 'Membaca Situasi & Kesalahan Klasik',
            bulletPoints: [
              `Studi kasus nyata penerapan ${bp.category.toLowerCase()} pada ${bp.sampleTicker}.`,
              'Mengapa kesabaran menunggu konfirmasi menghemat banyak biaya stop-loss.',
            ],
            chartCue: `${bp.sampleTicker} · CONTEXT FIRST`,
          },
          {
            id: `vc_${stamp}_2`,
            timestampSec: 210,
            label: '03:30',
            headline: 'Alur Kerja Praktis & Validasi Risiko',
            bulletPoints: [
              'Menghitung ukuran posisi yang proporsional terhadap volatilitas.',
              'Menentukan titik keluar sebagian dan batas invalidasi tegas.',
            ],
            chartCue: 'RISK CAP 0.5%–1.5% / TRADE',
          },
          {
            id: `vc_${stamp}_3`,
            timestampSec: 420,
            label: '07:00',
            headline: 'Tugas Latihan Mandiri Pekan Ini',
            bulletPoints: [
              'Uji minimal 10 contoh historis di grafik sebelum memakai modal riil.',
              'Tulis kesimpulan pola keberhasilan dan kegagalan di jurnal pribadi.',
            ],
            chartCue: 'FORWARD TEST CHECKLIST',
          },
        ],
      },
      {
        id: `les_${stamp}_4`,
        title: 'Kuis Evaluasi & Studi Kasus Singkat',
        format: 'quiz',
        durationMinutes: 8,
        isFreePreview: false,
        summary: 'Uji pemahaman Anda melalui skenario realistis yang sering ditemui saat pasar sedang bergerak aktif.',
        quizQuestions: [
          {
            id: `qq_${stamp}_1`,
            question: `Dalam menerapkan materi "${bp.topic}", hal pertama apa yang wajib dipastikan sebelum menekan tombol entry?`,
            options: [
              'Menentukan batas invalidasi (Stop Loss) dan ukuran posisi sesuai batas risiko',
              'Memastikan ukuran lot lebih besar dari transaksi sebelumnya',
              'Menunggu komentar ramai di media sosial sebagai konfirmasi utama',
              'Masuk pasar secepat mungkin agar tidak ketinggalan candle hijau pertama',
            ],
            correctIndex: 0,
            explanation:
              'Mengunci batas risiko dan invalidasi di awal adalah fondasi utama agar satu transaksi yang salah tidak mengganggu keseluruhan portofolio.',
          },
          {
            id: `qq_${stamp}_2`,
            question: 'Mengapa mencatat jurnal pasca-transaksi tetap penting meskipun hasilnya profit?',
            options: [
              'Agar bisa memamerkan tangkapan layar keuntungan harian',
              'Untuk membedakan apakah profit berasal dari disiplin rencana atau sekadar keberuntungan',
              'Supaya tidak perlu lagi memantau kalender ekonomi',
              'Karena strategi yang sudah profit tidak pernah bisa gagal',
            ],
            correctIndex: 1,
            explanation:
              'Profit dari kebiasaan yang salah (misalnya tanpa SL) justru berbahaya jangka panjang. Jurnal membantu menjaga kualitas proses tetap konsisten.',
          },
        ],
      },
    ],
  };
}
