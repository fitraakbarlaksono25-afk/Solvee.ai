import { recalcOpuscarTimings } from './opuscarCatalog';
import { computeWordTimingsFromText } from './studioPresets';
import type {
  OpuscarAspect,
  OpuscarBgmPreset,
  OpuscarFilmProject,
  OpuscarObjectId,
  OpuscarScene,
  OpuscarSubtitleStyle,
} from '../types/opuscar';

export interface UploadedReferenceVideoDef {
  id: string;
  title: string;
  shortTitle: string;
  creatorTag: string;
  categoryLabel: string;
  videoUrl: string;
  durationSec: number;
  styleSlug: string;
  styleLabel: string;
  subtitleStyle: OpuscarSubtitleStyle;
  bgmPreset: OpuscarBgmPreset;
  motionEnergy: 'calm' | 'dynamic' | 'extreme';
  voice: string;
  primaryObject: OpuscarObjectId;
  accentBg: string;
  accentInk: string;
  accentColor: string;
  accentSecondary: string;
  summary: string;
  visualSignature: string[];
  pacingFormula: string[];
  promptIdea: string;
  scenes: Array<{
    chapter: string;
    kicker: string;
    headline: string;
    highlightWord: string;
    subline: string;
    narration: string;
    durationSec: number;
    camera: OpuscarScene['camera'];
    transition: OpuscarScene['transition'];
    objectPrimary: OpuscarObjectId;
    objectSecondary: OpuscarObjectId;
    objectLabel: string;
    bigNumber?: string;
    bigNumberLabel?: string;
    cardTitle: string;
    cardRows: Array<{ key: string; value: string }>;
    sfxCue: OpuscarScene['sfxCue'];
  }>;
}

export const UPLOADED_REFERENCE_VIDEOS: UploadedReferenceVideoDef[] = [
  {
    id: 'ref-island-versus',
    title: '10 Orang Impulsif vs 1 Strategis di Pulau Kosong',
    shortTitle: 'Pulau Versus 2D/3D',
    creatorTag: 'Storytelling Eksperimen',
    categoryLabel: 'Cerita & Perbandingan',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    durationSec: 42,
    styleSlug: 'island-story-2d',
    styleLabel: 'Tropis Cerah · Kartun Kontras',
    subtitleStyle: 'outline-bold',
    bgmPreset: 'lo-fi-editorial',
    motionEnergy: 'extreme',
    voice: 'Puck',
    primaryObject: 'island-versus',
    accentBg: '#0ea5e9',
    accentInk: '#0f172a',
    accentColor: '#ef4444',
    accentSecondary: '#2563eb',
    summary:
      'Gaya storytelling viral perbandingan 2 kubu di latar cerah tropis dengan label warna merah-biru, ekspresi karakter, cuaca dramatis, dan ajakan pilih di akhir.',
    visualSignature: [
      'Split pulau/kubu dengan label kontras merah vs biru',
      'Transisi whip-pan cepat antar kubu & pergantian siang ke hujan',
      'Counter interaktif penonton (Subscribe vs Like) di atas adegan',
      'Subtitle putih tebal ber-outline hitam di tengah bawah',
    ],
    pacingFormula: [
      'Hook dilema ekstrem di 2 detik pertama',
      'Tekankan kondisi awal sama persis agar adil',
      'Kontras aksi cerdas vs keputusan tergesa',
      'Tutup dengan cliffhanger ajakan komentar',
    ],
    promptIdea:
      'Cerita perbandingan dua kubu dengan sumber daya sama persis: strategi tenang vs keputusan impulsif',
    scenes: [
      {
        chapter: '01 · DILEMA',
        kicker: 'EKSPERIMEN',
        headline: '10 orang impulsif lawan 1 orang strategis.',
        highlightWord: '1 orang strategis',
        subline: 'Pulau sama persis · pohon sama · bambu sama.',
        narration:
          'Sepuluh orang impulsif lawan satu orang strategis. Kalau sama-sama terdampar di pulau kosong, siapa yang bertahan lebih lama?',
        durationSec: 5.5,
        camera: 'beat-punch',
        transition: 'flash-snap',
        objectPrimary: 'island-versus',
        objectSecondary: 'none',
        objectLabel: '10 VS 1 · PULAU SAMA',
        bigNumber: '10:1',
        bigNumberLabel: 'SKALA KUBU',
        cardTitle: 'kondisi-awal.map',
        cardRows: [
          { key: 'pulau', value: 'identik' },
          { key: 'bantuan_hari_1', value: 'nol (0)' },
        ],
        sfxCue: 'whoosh',
      },
      {
        chapter: '02 · INTERAKSI',
        kicker: 'PILIHAN PENONTON',
        headline: 'Nasib mereka ditentukan komentar & pilihanmu.',
        highlightWord: 'pilihanmu',
        subline: 'Follow bantu kubu ramai · Like bantu kubu tunggal.',
        narration:
          'Hari pertama bantuan masih nol. Jadi mereka harus mengandalkan keputusan dan kerja keras masing-masing.',
        durationSec: 5.2,
        camera: 'pan-right',
        transition: 'wipe-left',
        objectPrimary: 'quiz-burst',
        objectSecondary: 'island-versus',
        objectLabel: 'BANTUAN HARI KE-1',
        bigNumber: '0',
        bigNumberLabel: 'SUPLAI AWAL',
        cardTitle: 'skor-bantuan.live',
        cardRows: [
          { key: 'kubu_kiri', value: 'vote follow' },
          { key: 'kubu_kanan', value: 'vote like' },
        ],
        sfxCue: 'beep',
      },
      {
        chapter: '03 · STRATEGIS',
        kicker: 'LANGKAH PERTAMA',
        headline: 'Fokus kebutuhan dasar: cari makan dulu.',
        highlightWord: 'cari makan',
        subline: 'Susun perangkap batu saat air pasang surut.',
        narration:
          'Si strategis berpikir sederhana: hari ini harus makan. Dia susun batu di pantai jadi perangkap ikan.',
        durationSec: 5.6,
        camera: 'push-in',
        transition: 'wipe-up',
        objectPrimary: 'brain-spark',
        objectSecondary: 'compass-map',
        objectLabel: 'PRIORITAS #1 · MAKAN',
        cardTitle: 'rencana-harian.log',
        cardRows: [
          { key: 'target', value: 'energi & makan' },
          { key: 'hasil', value: 'tercukupi' },
        ],
        sfxCue: 'tick',
      },
      {
        chapter: '04 · IMPULSIF',
        kicker: 'SALAH HITUNG',
        headline: 'Rakit muat tiga orang dinaiki sepuluh.',
        highlightWord: 'dinaiki sepuluh',
        subline: 'Kerja cepat tanpa ukur daya tahan berujung tenggelam.',
        narration:
          'Kubu sepuluh memilih langsung pulang. Rakit cepat jadi, tapi hanya muat tiga orang. Begitu semua naik, langsung tenggelam.',
        durationSec: 6.2,
        camera: 'beat-punch',
        transition: 'flash-snap',
        objectPrimary: 'balance-scale',
        objectSecondary: 'island-versus',
        objectLabel: 'OVERLOAD · 10/3',
        bigNumber: '3×',
        bigNumberLabel: 'KELEBIHAN BEBAN',
        cardTitle: 'uji-rakit.log',
        cardRows: [
          { key: 'kapasitas', value: '3 orang' },
          { key: 'status', value: 'tenggelam' },
        ],
        sfxCue: 'stamp',
      },
      {
        chapter: '05 · BADAI',
        kicker: 'MALAM PERTAMA',
        headline: 'Hujan turun, semua kelemahan langsung terlihat.',
        highlightWord: 'Hujan turun',
        subline: 'Atap setengah jadi vs tanpa atap sama sekali.',
        narration:
          'Malamnya hujan deras. Yang sendiri sudah kenyang dan setengah terlindung, sedangkan yang sepuluh basah kuyup dan lapar.',
        durationSec: 5.8,
        camera: 'dolly-tilt',
        transition: 'ink-bloom',
        objectPrimary: 'ghost-lantern',
        objectSecondary: 'hourglass-time',
        objectLabel: 'CUACA · BADAI MALAM',
        cardTitle: 'akhir-hari-1.log',
        cardRows: [
          { key: 'kubu_1', value: 'kenyang · teduh' },
          { key: 'kubu_10', value: 'lapar · kehujanan' },
        ],
        sfxCue: 'whoosh',
      },
      {
        chapter: '06 · PENUTUP',
        kicker: 'LANJUT HARI 2',
        headline: 'Hari pertama semua selamat. Kamu dukung siapa?',
        highlightWord: 'dukung siapa?',
        subline: 'Strategi tenang atau kekuatan jumlah orang?',
        narration:
          'Hari pertama semuanya selamat. Besok tantangan baru datang. Menurutmu siapa yang bakal menang di hari kedua?',
        durationSec: 5.4,
        camera: 'pull-out',
        transition: 'fade-smooth',
        objectPrimary: 'island-versus',
        objectSecondary: 'trophy-podium',
        objectLabel: 'LANJUT HARI KE-2',
        bigNumber: 'HARI 2',
        bigNumberLabel: 'VOTE SEKARANG',
        cardTitle: 'hasil-voting.end',
        cardRows: [
          { key: 'kubu_merah', value: 'kekuatan tim' },
          { key: 'kubu_biru', value: 'strategi rapi' },
        ],
        sfxCue: 'chime',
      },
    ],
  },
  {
    id: 'ref-dividend-wheel',
    title: 'Kalender Dividen Dolar 12/12 Bulan Penuh',
    shortTitle: 'Roda Dividen Dark Fintech',
    creatorTag: 'Fintech Grid · @sahamus40',
    categoryLabel: 'Keuangan & Infografis',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    durationSec: 39,
    styleSlug: 'dividend-wheel-dark',
    styleLabel: 'Dark Grid · Emerald Fintech',
    subtitleStyle: 'selection-box',
    bgmPreset: 'synthwave-drive',
    motionEnergy: 'dynamic',
    voice: 'Charon',
    primaryObject: 'dividend-wheel',
    accentBg: '#061412',
    accentInk: '#f8fafc',
    accentColor: '#10b981',
    accentSecondary: '#3b82f6',
    summary:
      'Infografis fintech super rapi di latar gelap ber-grid emerald: highlight kata pakai kotak seleksi desainer, roda kalender 12 bulan berputar, grafik batang rekor dividen, dan kartu yield jujur.',
    visualSignature: [
      'Subtitle aktif dibungkus kotak seleksi bergaris sudut (selection box)',
      'Roda kalender 12 bulan berwarna (merah, biru, hijau) membentuk 12/12 penuh',
      'Grafik batang merah bertumbuh untuk rekor historis 64 tahun',
      'Penutup perbandingan yield + bar komentar + animasi klik Follow',
    ],
    pacingFormula: [
      'Janji konkret + grid 12 bulan di pembuka',
      'Isi 3–4 bulan per emiten hingga roda penuh',
      'Tambahkan bukti konsistensi + opsi 1 saham simpel',
      'Sertakan realitas yield jujur + CTA pilih emiten',
    ],
    promptIdea:
      'Rencana kalender dividen dolar 12 bulan penuh dari 3 saham biru + rekor kenaikan tahunan + realitas yield',
    scenes: [
      {
        chapter: '01 · KALENDER',
        kicker: 'GAJIAN DOLAR',
        headline: 'Tiga saham global isi penuh 12 bulan dividen.',
        highlightWord: '12 bulan dividen',
        subline: 'Atur jadwal kuartalan biar arus kas jalan terus.',
        narration:
          'Lima saham Amerika ini bikin kalender dividen dolar kamu terisi penuh dua belas bulan sepanjang tahun.',
        durationSec: 5.0,
        camera: 'push-in',
        transition: 'wipe-up',
        objectPrimary: 'dividend-wheel',
        objectSecondary: 'none',
        objectLabel: 'KALENDER 12/12 BULAN',
        bigNumber: '12/12',
        bigNumberLabel: 'BULAN TERISI',
        cardTitle: 'dividen-jadwal.grid',
        cardRows: [
          { key: 'target', value: 'arus kas bulanan' },
          { key: 'mata_uang', value: 'USD ($)' },
        ],
        sfxCue: 'whoosh',
      },
      {
        chapter: '02 · ROTASI',
        kicker: 'MCD · PG · JPM',
        headline: 'Jadwal kuartalan saling bergantian tiap bulan.',
        highlightWord: 'bergantian',
        subline: 'Merah Mar–Des · Biru Feb–Nov · Hijau Jan–Okt.',
        narration:
          'McDonald’s bayar Maret, Juni, September, Desember. Procter & Gamble isi Februari, Mei, Agustus, November. JPMorgan menutup sisanya.',
        durationSec: 6.4,
        camera: 'beat-punch',
        transition: 'iris-open',
        objectPrimary: 'dividend-wheel',
        objectSecondary: 'coin-stack-flow',
        objectLabel: 'ROTASI 3 EMITEN',
        bigNumber: '3 SAHAM',
        bigNumberLabel: 'PENUH SETAHUN',
        cardTitle: 'rotasi-kuartal.map',
        cardRows: [
          { key: 'MCD · PG', value: '$1,93 / $1,09' },
          { key: 'JPM', value: '$1,65 / lembar' },
        ],
        sfxCue: 'tick',
      },
      {
        chapter: '03 · REKOR',
        kicker: 'KONSISTENSI',
        headline: '64 tahun berturut-turut menaikkan dividen.',
        highlightWord: '64 tahun',
        subline: 'Pertumbuhan jangka panjang mengalahkan spekulasi cepat.',
        narration:
          'Coca-Cola tercatat enam puluh empat tahun berturut-turut terus menaikkan nilai dividennya tanpa terputus.',
        durationSec: 5.5,
        camera: 'pan-right',
        transition: 'wipe-left',
        objectPrimary: 'bar-growth',
        objectSecondary: 'coin-stack-flow',
        objectLabel: 'REKOR NAIK 1963–2026',
        bigNumber: '64 THN',
        bigNumberLabel: 'NAIK BERUNTUN',
        cardTitle: 'dividend-king.log',
        cardRows: [
          { key: 'kode', value: 'KO (Coca-Cola)' },
          { key: 'tren', value: 'naik konsisten' },
        ],
        sfxCue: 'stamp',
      },
      {
        chapter: '04 · REALITAS',
        kicker: 'HITUNG JUJUR',
        headline: 'Yield memang kecil, 2% sampai 6% setahun.',
        highlightWord: '2% sampai 6%',
        subline: 'Konsisten lebih penting daripada janji cepat kaya.',
        narration:
          'Ingat, yield dividen itu kecil di kisaran dua sampai enam persen setahun. Ini soal disiplin, bukan cepat kaya.',
        durationSec: 5.4,
        camera: 'push-in',
        transition: 'fade-smooth',
        objectPrimary: 'balance-scale',
        objectSecondary: 'shield-vault',
        objectLabel: 'KONSISTEN > CEPAT KAYA',
        bigNumber: '2–6%',
        bigNumberLabel: 'YIELD TAHUNAN',
        cardTitle: 'perbandingan-yield.tb',
        cardRows: [
          { key: 'MCD / PG / JPM', value: '2,2% – 2,8%' },
          { key: 'Realty Income (O)', value: '±5,6% bulanan' },
        ],
        sfxCue: 'beep',
      },
      {
        chapter: '05 · CTA',
        kicker: 'EDUKASI SAJA',
        headline: 'Kalau pilih satu, kamu mulai dari yang mana?',
        highlightWord: 'pilih satu',
        subline: 'Bukan ajakan beli/jual · tulis pilihanmu di komentar.',
        narration:
          'Kalau harus memilih satu buat belajar dividen dolar, kamu pilih yang mana? Tulis di kolom komentar.',
        durationSec: 4.8,
        camera: 'pull-out',
        transition: 'fade-smooth',
        objectPrimary: 'dividend-wheel',
        objectSecondary: 'checklist-board',
        objectLabel: 'PILIH & SIMPAN',
        cardTitle: 'catatan-edukasi.end',
        cardRows: [
          { key: 'sifat_konten', value: 'edukasi risiko' },
          { key: 'langkah', value: 'riset mandiri' },
        ],
        sfxCue: 'chime',
      },
    ],
  },
  {
    id: 'ref-broker-flow',
    title: 'Order Buy di HP Masuk ke Mana? A-Book vs B-Book',
    shortTitle: 'Dapur Broker Emerald',
    creatorTag: 'Broadcast Explainer · Realistis FX',
    categoryLabel: 'Edukasi Trading & Alur',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackSeeTheWorld.mp4',
    durationSec: 48,
    styleSlug: 'broker-stage-emerald',
    styleLabel: 'Emerald Stage · Diagram Alur',
    subtitleStyle: 'karaoke-pill',
    bgmPreset: 'tension-pulse',
    motionEnergy: 'dynamic',
    voice: 'Charon',
    primaryObject: 'broker-flow-split',
    accentBg: '#042117',
    accentInk: '#f8fafc',
    accentColor: '#10b981',
    accentSecondary: '#ef4444',
    summary:
      'Gaya edukasi trading elegan di panggung hijau emerald gelap: diagram alur order dengan palang peringatan merah, kartu perbandingan A-Book vs B-Book, dan checklist 3 syarat tercentang animasi.',
    visualSignature: [
      'Panggung hijau zamrud bergradasi dengan garis horizon halus',
      'Diagram alur order BUY/SELL ke pasar dunia dengan gerbang pengecekan',
      'Perbandingan kartu merah (Full B-Book) vs hijau (Hybrid A+B)',
      'Penutup 3 syarat wajib tercentang satu per satu dengan subtitle kapsul hijau',
    ],
    pacingFormula: [
      'Pertanyakan kebiasaan harian klik BUY di HP',
      'Kenalkan 2 kategori utama secara berdampingan',
      'Bedah risiko konflik kepentingan secara jujur',
      'Ringkas jadi 3 syarat praktis sebelum deposit',
    ],
    promptIdea:
      'Penjelasan jernih perbedaan eksekusi broker Full Market Maker (B-Book) vs Hybrid (A-Book + B-Book) dan 3 syarat cek broker',
    scenes: [
      {
        chapter: '01 · PERTANYAAN',
        kicker: 'ORDER LU KE MANA?',
        headline: 'Klik BUY di HP belum tentu masuk pasar dunia.',
        highlightWord: 'belum tentu',
        subline: 'Cek dulu jalur eksekusi sebelum menilai hasil trading.',
        narration:
          'Pas kamu klik Buy atau Sell di HP, order kamu belum tentu langsung masuk ke pasar dunia.',
        durationSec: 5.0,
        camera: 'push-in',
        transition: 'wipe-left',
        objectPrimary: 'broker-flow-split',
        objectSecondary: 'none',
        objectLabel: 'STOP · CEK JALUR ORDER',
        cardTitle: 'trace-order.fx',
        cardRows: [
          { key: 'aksi_user', value: 'klik BUY / SELL' },
          { key: 'tujuan', value: 'cek dapur broker' },
        ],
        sfxCue: 'whoosh',
      },
      {
        chapter: '02 · DUA TIPE',
        kicker: 'DAPUR BROKER',
        headline: 'Pahami dua sistem utama: B-Book dan Hybrid.',
        highlightWord: 'dua sistem utama',
        subline: 'Biar nggak gampang menyalahkan & tetap kritis.',
        narration:
          'Ada dua dapur broker yang wajib kamu pahami: Full Market Maker atau B-Book, dan sistem Hybrid.',
        durationSec: 5.2,
        camera: 'beat-punch',
        transition: 'wipe-up',
        objectPrimary: 'balance-scale',
        objectSecondary: 'broker-flow-split',
        objectLabel: 'TIPE 01 VS TIPE 02',
        bigNumber: '2 TIPE',
        bigNumberLabel: 'MODEL EKSEKUSI',
        cardTitle: 'perbandingan.spec',
        cardRows: [
          { key: 'tipe_01', value: 'Full B-Book (internal)' },
          { key: 'tipe_02', value: 'Hybrid (A + B Book)' },
        ],
        sfxCue: 'tick',
      },
      {
        chapter: '03 · B-BOOK',
        kicker: 'KOTAK TERTUTUP',
        headline: 'Di Full B-Book, lawan transaksimu broker sendiri.',
        highlightWord: 'broker sendiri',
        subline: 'Order tidak dilempar keluar ke penyedia likuiditas.',
        narration:
          'Di Full Market Maker, order kamu diputar di dalam. Kalau kamu rugi jadi untung broker, kalau profit broker yang membayar.',
        durationSec: 6.0,
        camera: 'pan-left',
        transition: 'flash-snap',
        objectPrimary: 'broker-flow-split',
        objectSecondary: 'shield-vault',
        objectLabel: 'B-BOOK · INTERNAL DESK',
        cardTitle: 'risiko-bbook.log',
        cardRows: [
          { key: 'aliran_order', value: 'tidak ke pasar luar' },
          { key: 'potensi', value: 'konflik kepentingan' },
        ],
        sfxCue: 'stamp',
      },
      {
        chapter: '04 · HYBRID',
        kicker: 'DUA JALUR',
        headline: 'Broker besar memisahkan jalur A-Book & B-Book.',
        highlightWord: 'memisahkan jalur',
        subline: 'Profit konsisten dialihkan ke pasar luar (Bank/LP).',
        narration:
          'Pada broker Hybrid, trader yang masih asal-asalan diputar internal, sedangkan yang konsisten profit langsung dilempar ke pasar luar lewat A-Book.',
        durationSec: 6.4,
        camera: 'push-in',
        transition: 'iris-open',
        objectPrimary: 'broker-flow-split',
        objectSecondary: 'radar-globe',
        objectLabel: 'A-BOOK → PASAR LUAR',
        cardTitle: 'hybrid-router.fx',
        cardRows: [
          { key: 'jalur_atas', value: 'A-Book (spread/komisi)' },
          { key: 'jalur_bawah', value: 'B-Book (internal)' },
        ],
        sfxCue: 'beep',
      },
      {
        chapter: '05 · CHECKLIST',
        kicker: '3 SYARAT WAJIB',
        headline: 'Bukan sekadar label, cek tiga hal penting ini.',
        highlightWord: 'tiga hal penting',
        subline: 'Regulasi jelas · eksekusi jujur · withdraw lancar.',
        narration:
          'Broker itu bisnis. Yang paling penting adalah regulasinya jelas, eksekusinya jujur, dan penarikan dana lancar saat profit.',
        durationSec: 5.8,
        camera: 'pull-out',
        transition: 'fade-smooth',
        objectPrimary: 'checklist-board',
        objectSecondary: 'shield-vault',
        objectLabel: '3/3 · CEK SEBELUM DEPOSIT',
        bigNumber: '3/3',
        bigNumberLabel: 'SYARAT AMAN',
        cardTitle: 'audit-broker.check',
        cardRows: [
          { key: '1 & 2', value: 'regulasi + eksekusi' },
          { key: '3', value: 'withdraw lancar' },
        ],
        sfxCue: 'chime',
      },
    ],
  },
];

export function buildProjectFromReferenceVideo(
  refDef: UploadedReferenceVideoDef,
  aspect: OpuscarAspect = '9:16',
  handle = '@solvee.id',
): OpuscarFilmProject {
  const rawScenes: OpuscarScene[] = refDef.scenes.map((sc, idx) => ({
    id: `refv-${refDef.id}-${idx + 1}`,
    chapter: sc.chapter,
    kicker: sc.kicker,
    headline: sc.headline,
    highlightWord: sc.highlightWord,
    subline: sc.subline,
    narration: sc.narration,
    durationSec: sc.durationSec,
    startSec: 0,
    endSec: sc.durationSec,
    camera: sc.camera,
    transition: sc.transition,
    objectPrimary: sc.objectPrimary,
    objectSecondary: sc.objectSecondary,
    objectLabel: sc.objectLabel,
    bigNumber: sc.bigNumber,
    bigNumberLabel: sc.bigNumberLabel,
    cardTitle: '',
    cardRows: [],
    sfxCue: sc.sfxCue,
  }));

  const timing = recalcOpuscarTimings(rawScenes);
  const fullNarration = timing.scenes.map((s) => s.narration).join(' ');
  const handleByRef =
    refDef.id === 'ref-dividend-wheel'
      ? '@sahamus40'
      : refDef.id === 'ref-broker-flow'
        ? '@realistis.fx'
        : handle;
  return {
    id: `refv-proj-${refDef.id}-${Date.now()}`,
    title: refDef.title,
    logline: refDef.summary,
    handle: handle || handleByRef,
    styleSlug: refDef.styleSlug,
    aspect,
    fps: 30,
    showSubtitles: true,
    subtitleStyle: refDef.subtitleStyle,
    showProgressBar: false,
    showTopMotif: false,
    showBottomCard: false,
    showFilmGrain: false,
    enableFoley: true,
    foleyVolume: 0.52,
    enableBgm: true,
    bgmPreset: refDef.bgmPreset,
    bgmVolume: 0.3,
    directorEngine: `Referensi Video (${refDef.shortTitle})`,
    activeSkillIds: ['lemo-opuscar', 'motion-graphics-skills'],
    referenceStyleId: refDef.id as OpuscarFilmProject['referenceStyleId'],
    ...timing,
    fullNarration,
    wordTimings: computeWordTimingsFromText(fullNarration, timing.totalDurationSec),
  };
}
