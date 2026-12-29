import type { CartoonIdea, CartoonStoryboard } from '../types/cartoonShort';

export const CARTOON_REFERENCE_VIDEO_URL = '/assets/aistudio/Ref-1_7b31a8fd.mp4';
export const CARTOON_REFERENCE_VIDEO_2_URL = '/assets/aistudio/Ref-2_4425839e.mp4';
export const CARTOON_REFERENCE_VIDEO_3_URL = '/assets/aistudio/Ref-3_d11a29ec.mp4';
export const CARTOON_REFERENCE_VIDEO_5_URL = '/assets/aistudio/Ref-5_63ea7f7e.mp4';
export const CARTOON_REFERENCE_VIDEO_6_URL = '/assets/aistudio/Ref-6_cff86214.mp4';
export const CARTOON_SKILL_MD_URL = '/assets/aistudio/SKILL_2ac0bf5f.md';
export const CARTOON_PLAYBOOK_PDF_URL =
  '/assets/aistudio/Master_Playbook___Interactive_Cartoon_Shorts_Producer_d1405c5e.pdf';

export interface CartoonReferenceVideo {
  id: 'ref-1' | 'ref-2' | 'ref-3' | 'ref-5' | 'ref-6';
  shortLabel: string;
  title: string;
  subtitle: string;
  url: string;
  aspect: string;
  themeTag: string;
  isUploadedPreset?: boolean;
  traits: Array<{ label: string; value: string }>;
  promptDigest: string;
}

export const CARTOON_SKILL_TRANSLATION_ID = {
  name: 'cartoon-audio-short (Bahasa Indonesia)',
  tagline: 'Ide → 2 Versi Naskah → Voiceover → Video Kartun Vertikal 9:16 (1080×1920, 30 fps)',
  lookSummary:
    'Karakter kartun 2D kepala kacang (bean-head) datar dengan garis tepi plum gelap di dalam dunia 3D cel-shaded bergaris tinta hitam, tekstur cat tangan, depth-of-field halus, dan kamera melayang dinamis.',
  coreRules: [
    'Cerita, karakter, dan susunan shot wajib orisinal—tidak meniru video kreator lain secara mentah.',
    'Tidak memakai tokoh nyata yang masih hidup sebagai bahan lelucon, maskot merek, atau logo.',
    'Tanpa subtitle bawaan kecuali diminta pengguna; teks diegetik (prasasti, papan kayu, gulungan, diagram) diperbolehkan dan tidak boleh terbalik.',
    'Suara narator (voiceover) pengguna tidak diubah atau dipotong temponya; semua reaksi visual mendarat 0–3 frame sebelum kata terkait.',
    'Level audio terkunci: musik latar tepat 50% dari level narator (−6 dB gated RMS), SFX 50% atau sedikit di bawahnya, dan musik dipotong hening tepat sebelum kalimat twist.',
    'Selalu periksa lembar kontak still (contact sheet) sebelum ekspor penuh 1080×1920 30 fps.',
  ],
  phases: [
    { id: 1, title: 'Fase 1 · Skill & Referensi', desc: 'Aktifkan aturan cartoon-audio-short dan pelajari video referensi.' },
    { id: 2, title: 'Fase 2 · 10 Ide Viral', desc: 'Hasilkan 10 ide orisinal lintas 4 kategori lengkap dengan hook & twist.' },
    { id: 3, title: 'Fase 3 · 2 Naskah & Suara', desc: 'Tulis Versi Natural & Hook Tinggi, lalu buat/unggah voiceover.' },
    { id: 4, title: 'Fase 4 · Sutradara & Video', desc: 'Susun shot bergaya referensi, cek contact sheet, lalu ekspor MP4.' },
    { id: 5, title: 'Fase 5 · Judul & Dubbing', desc: 'Buat judul/deskripsi YouTube Shorts dan naskah dubbing sinkron.' },
    { id: 6, title: 'Fase 6 · Thumbnail HD 9:16', desc: 'Buat thumbnail bean-head 9:16 dengan teks hook 2–3 kata.' },
  ],
};

export const REF_1_STYLE_DNA = {
  title: 'Analisis Gaya Referensi (Ref-1)',
  aspect: '9:16 (576×1024 → 1080×1920, 30 fps · 64,9 dtk)',
  traits: [
    { label: 'Gaya Karakter', value: 'Bean-head 2D datar, topi pejabat/mahkota kekaisaran, lengan garis tipis, garis tepi plum gelap' },
    { label: 'Dunia & Arsitektur 3D', value: 'Aula singgasana beludru merah, halaman pasukan istana massal, dan gerbang benteng batu di bawah bulan purnama' },
    { label: 'Prop & Cutaway Mekanisme', value: 'Guci naga perunggu dengan deretan katak terbuka, bola jatuh di malam biru, dan cutaway 3D batang tuas & bandul' },
    { label: 'Dinamika Cahaya', value: 'Berubah per babak: siang istana → golden hour pengusiran → malam biru purnama → fajar ledakan twist' },
    { label: 'Kamera & Ritme', value: 'Ganti visual tiap 2–4 detik: hook MCU panik, crane wide pasukan, close-up guci & tuas dalam, Dutch roll' },
    { label: 'Audio & Twist', value: 'Musik latar −6 dB, hening mendadak sebelum twist, efek sting/gemuruh gempa di akhir' },
  ],
};

export const CARTOON_REFERENCE_VIDEOS: CartoonReferenceVideo[] = [
  {
    id: 'ref-1',
    shortLabel: 'Ref-1',
    title: 'Guci Naga & Gempa Istana',
    subtitle: 'Sejarah · Cutaway Mekanisme',
    url: CARTOON_REFERENCE_VIDEO_URL,
    aspect: '9:16 (576×1024 → 1080×1920, 30 fps · 64,9 dtk)',
    themeTag: 'Sejarah & Mekanisme',
    isUploadedPreset: true,
    traits: REF_1_STYLE_DNA.traits,
    promptDigest:
      'Ref-1 (Sejarah Istana & Gempa, 64.9s MP4): flat-2D bean-head scholar & emperor characters inside cel-shaded inked 3D royal throne hall, massive palace army courtyard, moonlit castle city gate, bronze dragon seismoscope jar with open-mouthed frogs, internal 3D brass pendulum & trigger-rod cutaway, lighting shifts daylight -> golden-hour -> night -> dramatic dawn.',
  },
  {
    id: 'ref-2',
    shortLabel: 'Ref-2',
    title: 'Celah Ekspansi Rel Ngarai',
    subtitle: 'Sains & Rekayasa · Prop Diegetik',
    url: CARTOON_REFERENCE_VIDEO_2_URL,
    aspect: '9:16 (1080×1920, 30 fps)',
    themeTag: 'Sains & Eskalasi',
    traits: [
      { label: 'Hook Kontras Tinggi', value: 'Insinyur menggergaji celah rel tepat di depan lokomotif yang melaju di ngarai curam' },
      { label: 'Dunia & Warna Kaya', value: 'Ngarai batu berlapis merah-oranye-ungu, jembatan baja tinggi, kerikil rel detail, stasiun bata merah' },
      { label: 'Prop Diegetik Cerita', value: 'Koran judul besar, kalender Mei→Juli, termometer, kaliper koin/kertas & spanduk stasiun (tidak terbalik)' },
      { label: 'Akting Komedi Ekstrem', value: 'Wajah bos memerah-ungu murka dengan uap keluar dari kedua telinga, senyum licik insinyur, keringat dingin' },
      { label: 'Eskalasi Warna Panas', value: 'Rel besi berpendar ungu → merah muda → kuning panas saat musim panas sebelum melengkung bak ular' },
      { label: 'Payoff & Ledakan Twist', value: 'Drone tracking melintasi jembatan → rel bengkok mendadak → kereta anjlok dan ledakan dramatis' },
    ],
    promptDigest:
      'Ref-2 (Rekayasa Rel Ngarai): deep layered red-orange canyon bridges and brick stations, extreme rage face flush turning purple with ear steam, diegetic close-up props (newspaper headline, calendar progression, caliper/gauge), thermal color shift glow before dramatic buckling explosion.',
  },
  {
    id: 'ref-3',
    shortLabel: 'Ref-3',
    title: 'Pohon Tunggal & Fiksasi Target',
    subtitle: 'Psikologi · Badai & POV',
    url: CARTOON_REFERENCE_VIDEO_3_URL,
    aspect: '9:16 (576×1024 → 1080×1920, 30 fps · 59,5 dtk)',
    themeTag: 'Psikologi & Aksi',
    isUploadedPreset: true,
    traits: [
      { label: 'Hook Jalan Kosong & Pohon', value: 'Pohon tunggal di tepi jalan lurus berumput cerah langsung memicu kecelakaan mobil sejak detik awal' },
      { label: 'Prop Diegetik Ikonik', value: 'Panah neon merah-kuning berkedip "DON\'T HIT THIS TREE", papan radar "YOUR SPEED 15", dan rambu hijau "TARGET FIXATION"' },
      { label: 'Perubahan Waktu & Cuaca', value: 'Siang biru cerah → senja redup papan neon menyala → malam badai hujan deras dengan sorot lampu mobil' },
      { label: 'Kamera & POV Kabin', value: 'Medium shot polisi melaju pelan, sopir derek duduk santai di kursi lipat, lalu POV dasbor & wiper di tengah hujan' },
      { label: 'Visualisasi Psikologi', value: 'Sorot lampu malam mengunci papan panah neon untuk menjelaskan mengapa setir mengikuti arah mata' },
      { label: 'Callback Twist Tajam', value: 'Komedi ironis setelah semua usaha peringatan & penebangan, bahaya yang ditatap tetap ditabrak di akhir cerita' },
    ],
    promptDigest:
      'Ref-3 (Psikologi Fiksasi Target, 59.5s MP4): bright straight countryside road with lone oak tree, giant glowing red-yellow flashing arrow sign ("DON\'T HIT THIS TREE"), sheriff SUV passing "YOUR SPEED 15" radar, tow-truck guy relaxing in lawn chair, dramatic shift into dark rainstorm first-person dashboard POV under green "TARGET FIXATION" highway sign.',
  },
  {
    id: 'ref-5',
    shortLabel: 'Ref-5',
    title: 'Minyak Badai & Kapal Bajak Laut',
    subtitle: 'Sains Kelautan · Cutaway Analogi',
    url: CARTOON_REFERENCE_VIDEO_5_URL,
    aspect: '9:16 (1080×1920, 30 fps)',
    themeTag: 'Aksi Laut & Fisika',
    isUploadedPreset: true,
    traits: [
      { label: 'Hook Aksi Absurd 0–3 dtk', value: 'Koki menuang panci tembaga berisi minyak ke tengah ombak laut biru di belakang kapal GRAVY BOAT saat dikejar kapal bajak laut' },
      { label: 'Karakter & Ekspresi Komedi', value: 'Bean-head koki topi putih, kapten seragam biru berkumis panik dengan bola mata membesar, serta bajak laut bertopeng tengkorak' },
      { label: 'Dunia 3D Laut & Ombak Berkontur', value: 'Laut cel-shaded tinta hitam dengan gulungan puncak ombak putih bergaya ukiran, papan nama kapal GRAVY BOAT, dan bendera tengkorak' },
      { label: 'Prop Diegetik & Label Jelas', value: 'Kaleng kuning merah STORM OIL di rak kabin dapur dan lambung kapal berpenampilan hiu/hyena' },
      { label: 'Analogi Fisika Cutaway', value: 'Visual potong-samping meniup permukaan sup berminyak untuk menjelaskan mengapa ombak gagal memecah di atas lapisan minyak tipis' },
      { label: 'Payoff Ombak Raksasa & Ledakan', value: 'Ombak raksasa meluncur mulus di bawah kapal ber-minyak lalu menghantam dan meledakkan kapal bajak laut di belakangnya' },
    ],
    promptDigest:
      'Ref-5 (Aksi Laut & Fisika Minyak Badai): 9:16 bean-head cartoon inside cel-shaded inked 3D ocean with curling stylized waves, urgent 0-3s hook pouring cooking oil off stern of labeled wooden ship chased by skull-flag pirate boat, exaggerated mustache captain panic & eye-pop acting, diegetic label props (GRAVY BOAT, STORM OIL can), clever cutaway physics analogy (blowing across oily soup), dramatic giant wave payoff smashing pursuer.',
  },
  {
    id: 'ref-6',
    shortLabel: 'Ref-6',
    title: 'Lonceng Kubur S. Holt',
    subtitle: 'Sejarah Kelam · Ironi & Twist',
    url: CARTOON_REFERENCE_VIDEO_6_URL,
    aspect: '9:16 (1080×1920, 30 fps)',
    themeTag: 'Misteri & Plot Twist',
    isUploadedPreset: true,
    traits: [
      { label: 'Hook Klastrofobik Instan', value: 'Pria berkumis di dalam peti mati bawah tanah dengan tali belang putih-oranye terikat ke pergelangan tangan menuju lonceng atas' },
      { label: 'Cutaway Lapisan Tanah 3D', value: 'Penampang tanah berlapis cokelat dengan cacing kartun, peti mati kayu, tali vertikal, dan tiang lonceng kuningan bertulis S. HOLT 1849–1894' },
      { label: 'Pergantian Pencahayaan Ekstrem', value: 'Salju malam dingin ber-siluet lentera & sekop pukul 02:00 → interior ruang gelap kursi goyang → fajar jingga hangat saat twist' },
      { label: 'Prop Diegetik Kontras', value: 'Sertifikat resmi CERTIFICATE OF DEATH milik dokter, catatan sandi Morse •••— = Dad, dan buku besar utang tebal (DEBT)' },
      { label: 'Pacing Dialog & Ketegangan', value: 'Detak lonceng nyaring menggema memicu tetangga berlari membawa lentera, lalu ritme melambat sunyi di ruang gelap sang istri' },
      { label: 'Twist Cerdas & Sunyi Sebelum Akhir', value: 'Sang istri tersenyum menyeruput teh hangat sambil menyuruh membuang buku utang agar dikubur bersama suaminya saat matahari terbit' },
    ],
    promptDigest:
      'Ref-6 (Misteri Lonceng Kubur & Plot Twist Ironis): 9:16 cel-shaded inked 3D graveyard & dark interior, striking opening hook inside coffin with safety bell cord, underground soil-strata cutaway with animated earthworms & engraved headstone (S. HOLT 1849-1894), snowy 2 AM lantern rescue montage, diegetic documents (CERTIFICATE OF DEATH, Morse code note, DEBT ledger), silent-drop twist ending where smiling wife buries his debts at sunrise.',
  },
];

export type CartoonReferencePreset = 'all' | 'ref-1' | 'ref-2' | 'ref-3' | 'ref-5' | 'ref-6';

export function buildReferenceStyleDigest(preset: CartoonReferencePreset = 'all'): string {
  if (preset === 'all') {
    return CARTOON_REFERENCE_VIDEOS.map((v) => v.promptDigest).join(' || ');
  }
  const found = CARTOON_REFERENCE_VIDEOS.find((v) => v.id === preset);
  return found ? found.promptDigest : CARTOON_REFERENCE_VIDEOS[0].promptDigest;
}

export const DEFAULT_SAMPLE_IDEAS: CartoonIdea[] = [
  {
    id: 'sample-seismoscope',
    title: 'Guci Naga Peramal Gempa Pertama',
    hookLine: 'Ia menaruh bola perunggu di mulut naga, lalu menyuruh raja lari jika jatuh.',
    twistLine: 'Bola kedelapan jatuh bersamaan tepat sebelum istana rata oleh gempa besar.',
    visualMoments: ['Close-up bola emas di mulut naga', 'Raja tertawa sampai menangis', 'Potongan dalam bandul mekanik & retakan bumi'],
    truthStatus: 'Sejarah Terdokumentasi',
    category: 'Sejarah Nyata',
    topPick: true,
  },
  {
    id: 'sample-eiffel-scam',
    title: 'Pria yang Menjual Menara Besi Dua Kali',
    hookLine: 'Seorang penipu menjual menara paling terkenal di kota. Dua kali.',
    twistLine: 'Korban pertama terlalu malu melapor, sehingga pembeli kedua pun langsung percaya.',
    visualMoments: ['Pria berjas menunjukkan kontrak besi palsu', 'Pedagang besi tua kebingungan', 'Uang koper berpindah di malam hari'],
    truthStatus: 'Sejarah Terdokumentasi',
    category: 'Psikologi & Celah Cerdas',
    topPick: true,
  },
];

export const DEFAULT_SAMPLE_STORYBOARD: CartoonStoryboard = {
  title: 'Guci Naga Peramal Gempa',
  logline: 'Kisah penemu yang ditertawakan istana karena guci naga pendeteksi gempa, sampai delapan bola jatuh bersamaan.',
  hookText: 'RAJA TERTAWA!',
  totalDurationSec: 24,
  twistShotIndex: 5,
  styleNotes: 'Diadaptasi langsung dari DNA visual Ref-1: dunia istana cel-shaded tinta hitam, karakter bean-head outline plum, pergantian cahaya siang → golden hour → malam → fajar dramatis, dan potongan mekanisme bandul.',
  engine: 'Templat Referensi Ref-1',
  shots: [
    {
      id: 'cs-1',
      index: 0,
      title: 'Hook · Bola di Mulut Naga',
      narration: 'Ia menaruh bola perunggu di mulut naga, lalu berkata: kalau ini jatuh, lari.',
      startSec: 0,
      endSec: 4,
      durationSec: 4,
      setting: 'palace-hall',
      lighting: 'daylight',
      shotSize: 'hook-mcu',
      camera: 'push-in',
      propFocus: 'guci-naga',
      diegeticText: 'AWAS GEMPA',
      fx: 'sparkle',
      sfx: 'ting',
      actors: [
        { id: 'a1', label: 'Penemu', role: 'scholar', x: -0.36, depth: 0.25, pose: 'point', expr: 'determined', facing: 1 },
      ],
    },
    {
      id: 'cs-2',
      index: 1,
      title: 'Seluruh Istana Menertawakan',
      narration: 'Seluruh istana langsung meledak tertawa. Mereka punya pasukan terbesar di dunia.',
      startSec: 4,
      endSec: 8,
      durationSec: 4,
      setting: 'palace-hall',
      lighting: 'daylight',
      shotSize: 'two-shot',
      camera: 'pan-right',
      propFocus: 'none',
      fx: 'laugh-tears',
      sfx: 'laugh',
      actors: [
        { id: 'a2', label: 'Pengawal', role: 'guard', x: -0.45, depth: 0.45, pose: 'laugh', expr: 'laugh', facing: 1 },
        { id: 'a3', label: 'Raja', role: 'emperor', x: 0.0, depth: 0.3, pose: 'laugh', expr: 'laugh', facing: 0 },
        { id: 'a4', label: 'Pengawal', role: 'guard', x: 0.45, depth: 0.45, pose: 'laugh', expr: 'laugh', facing: -1 },
      ],
    },
    {
      id: 'cs-3',
      index: 2,
      title: 'Diusir Saat Matahari Terbenam',
      narration: 'Karena satu bola jatuh tanpa guncangan, sang penemu diusir ke luar gerbang kota.',
      startSec: 8,
      endSec: 12,
      durationSec: 4,
      setting: 'city-gate',
      lighting: 'golden-hour',
      shotSize: 'wide',
      camera: 'pull-out',
      propFocus: 'guci-naga',
      fx: 'dust',
      sfx: 'creak',
      flashIn: true,
      actors: [
        { id: 'a5', label: 'Penemu', role: 'scholar', x: -0.22, depth: 0.5, pose: 'think', expr: 'sad', facing: 1 },
      ],
    },
    {
      id: 'cs-4',
      index: 3,
      title: 'Malam · Semua Bola Jatuh',
      narration: 'Suatu malam, satu bola jatuh. Lalu dua. Lalu kedelapannya jatuh bersamaan.',
      startSec: 12,
      endSec: 16,
      durationSec: 4,
      setting: 'courtyard',
      lighting: 'night',
      shotSize: 'reaction',
      camera: 'dutch-roll',
      propFocus: 'guci-naga',
      fx: 'steam',
      sfx: 'thunk',
      flashIn: true,
      actors: [
        { id: 'a6', label: 'Penemu', role: 'scholar', x: 0.0, depth: 0.25, pose: 'shock', expr: 'shock', facing: 0 },
      ],
    },
    {
      id: 'cs-5',
      index: 4,
      title: 'Mekanisme Rahasia di Dalam',
      narration: 'Di dalam guci tergantung bandul berat yang memukul tuas naga saat tanah bergetar.',
      startSec: 16,
      endSec: 20,
      durationSec: 4,
      setting: 'cutaway-chamber',
      lighting: 'twilight',
      shotSize: 'cutaway',
      camera: 'push-in',
      propFocus: 'bandul-dalam',
      diegeticText: 'BANDUL SEISMIK',
      fx: 'sparkle',
      sfx: 'whoosh',
      actors: [
        { id: 'a7', label: 'Penemu', role: 'inventor', x: -0.58, depth: 0.55, pose: 'present', expr: 'sly', facing: 1 },
      ],
    },
    {
      id: 'cs-6',
      index: 5,
      title: 'Twist · Istana Runtuh',
      narration: 'Delapan bola sekaligus berarti gempa terbesar dalam sejarah tepat di bawah kaki mereka.',
      startSec: 20,
      endSec: 24,
      durationSec: 4,
      setting: 'mountain-cross',
      lighting: 'dramatic',
      shotSize: 'payoff-wide',
      camera: 'shake',
      propFocus: 'none',
      fx: 'crack',
      sfx: 'sting',
      isTwist: true,
      flashIn: true,
      actors: [
        { id: 'a8', label: 'Penemu', role: 'scholar', x: -0.45, depth: 0.4, pose: 'arms-up', expr: 'shock', facing: 1 },
        { id: 'a9', label: 'Raja', role: 'emperor', x: 0.42, depth: 0.45, pose: 'shock', expr: 'shock', facing: -1 },
      ],
    },
  ],
};

export const REF_2_SAMPLE_STORYBOARD: CartoonStoryboard = {
  title: 'Celah Ekspansi Rel Ngarai',
  logline: 'Insinyur muda sengaja memotong celah di rel kereta di atas ngarai dalam, membuat bosnya murka sampai musim panas tiba.',
  hookText: 'REL MELEDAK!',
  totalDurationSec: 24,
  twistShotIndex: 5,
  styleNotes: 'Diadaptasi dari DNA visual Ref-2: jembatan ngarai merah-oranye, bos murka wajah ungu dengan uap, close-up prop diegetik (koran, kalender Mei→Juli, kaliper), dan rel memanas sebelum meledak.',
  engine: 'Templat Referensi Ref-2',
  shots: [
    {
      id: 'r2-1',
      index: 0,
      title: 'Hook · Gergaji Celah di Depan Kereta',
      narration: 'Ia sengaja menggergaji celah di rel kereta setiap dua belas meter tepat di atas ngarai dalam.',
      startSec: 0,
      endSec: 4,
      durationSec: 4,
      setting: 'bridge-river',
      lighting: 'morning',
      shotSize: 'hook-mcu',
      camera: 'push-in',
      propFocus: 'papan-tanda',
      diegeticText: 'CELAH 39 KAKI',
      fx: 'sparkle',
      sfx: 'creak',
      actors: [
        { id: 'r2a1', label: 'Insinyur', role: 'inventor', x: -0.25, depth: 0.25, pose: 'present', expr: 'smug', facing: 1 },
      ],
    },
    {
      id: 'r2-2',
      index: 1,
      title: 'Bos Murka Sampai Wajah Ungu',
      narration: 'Saat bosnya melihat celah selebar jari di setiap rel, wajahnya berubah ungu penuh uap panas.',
      startSec: 4,
      endSec: 8,
      durationSec: 4,
      setting: 'desert-ruins',
      lighting: 'daylight',
      shotSize: 'two-shot',
      camera: 'shake',
      propFocus: 'none',
      fx: 'steam',
      sfx: 'whoosh',
      actors: [
        { id: 'r2a2', label: 'Insinyur', role: 'inventor', x: -0.42, depth: 0.35, pose: 'think', expr: 'sly', facing: 1 },
        { id: 'r2a3', label: 'Bos Rel', role: 'merchant', x: 0.32, depth: 0.25, pose: 'arms-up', expr: 'angry', facing: -1 },
      ],
    },
    {
      id: 'r2-3',
      index: 2,
      title: 'Diejek Koran & Stasiun Kota',
      narration: 'Koran mengejek jalurnya berisik klak-klik, sementara pesaing membangun rel mulus tanpa celah.',
      startSec: 8,
      endSec: 12,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'daylight',
      shotSize: 'closeup-prop',
      camera: 'pan-right',
      propFocus: 'gulungan',
      diegeticText: 'JALUR KLAK-KLIK',
      fx: 'dust',
      sfx: 'laugh',
      flashIn: true,
      actors: [
        { id: 'r2a4', label: 'Warga', role: 'villager', x: -0.4, depth: 0.45, pose: 'laugh', expr: 'laugh', facing: 1 },
        { id: 'r2a5', label: 'Bos Rel', role: 'merchant', x: 0.35, depth: 0.4, pose: 'cross', expr: 'sad', facing: -1 },
      ],
    },
    {
      id: 'r2-4',
      index: 3,
      title: 'Mei ke Juli · Celah Menyempit',
      narration: 'Saat musim panas memuncak, celah yang tadinya muat koin menyempit hingga selembar kertas.',
      startSec: 12,
      endSec: 16,
      durationSec: 4,
      setting: 'cutaway-chamber',
      lighting: 'golden-hour',
      shotSize: 'cutaway',
      camera: 'push-in',
      propFocus: 'termometer',
      diegeticText: 'JULI: 0,1 MM',
      fx: 'steam',
      sfx: 'ting',
      flashIn: true,
      actors: [
        { id: 'r2a6', label: 'Insinyur', role: 'inventor', x: -0.55, depth: 0.5, pose: 'point', expr: 'determined', facing: 1 },
      ],
    },
    {
      id: 'r2-5',
      index: 4,
      title: 'Rel Pesaing Mulai Mengerang',
      narration: 'Di hari terpanas, celah sang insinyur menutup rapat—sedangkan rel pesaing tidak punya ruang memuai.',
      startSec: 16,
      endSec: 20,
      durationSec: 4,
      setting: 'bridge-river',
      lighting: 'twilight',
      shotSize: 'reaction',
      camera: 'dutch-roll',
      propFocus: 'none',
      fx: 'rumble',
      sfx: 'rumble',
      actors: [
        { id: 'r2a7', label: 'Pesaing', role: 'explorer', x: 0.0, depth: 0.3, pose: 'shock', expr: 'shock', facing: 0 },
      ],
    },
    {
      id: 'r2-6',
      index: 5,
      title: 'Twist · Rel Melengkung & Meledak',
      narration: 'Tepat di tengah jembatan, rel mulus itu melenting bak ular saat kereta melaju di atasnya.',
      startSec: 20,
      endSec: 24,
      durationSec: 4,
      setting: 'bridge-river',
      lighting: 'dramatic',
      shotSize: 'payoff-wide',
      camera: 'shake',
      propFocus: 'rel-kereta',
      fx: 'crack',
      sfx: 'sting',
      isTwist: true,
      flashIn: true,
      actors: [
        { id: 'r2a8', label: 'Insinyur', role: 'inventor', x: -0.45, depth: 0.4, pose: 'present', expr: 'smug', facing: 1 },
        { id: 'r2a9', label: 'Bos Rel', role: 'merchant', x: 0.4, depth: 0.4, pose: 'shock', expr: 'shock', facing: -1 },
      ],
    },
  ],
};

export const REF_3_SAMPLE_STORYBOARD: CartoonStoryboard = {
  title: 'Pohon Tunggal & Fiksasi Target',
  logline: 'Satu pohon di pinggir jalan lurus kosong memicu kecelakaan tiap minggu akibat efek psikologi fiksasi target.',
  hookText: 'JANGAN TABRAK!',
  totalDurationSec: 24,
  twistShotIndex: 5,
  styleNotes: 'Diadaptasi dari DNA visual Ref-3: action hook cepat 0–2 detik, perubahan cuaca siang → senja papan neon → badai hujan malam, komedi sopir derek & sheriff murka, serta callback twist tunggul pohon.',
  engine: 'Templat Referensi Ref-3',
  shots: [
    {
      id: 'r3-1',
      index: 0,
      title: 'Hook · Mobil Langsung Menabrak',
      narration: 'Kalau kamu menanam satu pohon di pinggir jalan kosong, mobil akan langsung menabraknya.',
      startSec: 0,
      endSec: 4,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'daylight',
      shotSize: 'hook-mcu',
      camera: 'shake',
      propFocus: 'pohon',
      diegeticText: 'HARI KE-0',
      fx: 'dust',
      sfx: 'crash',
      actors: [
        { id: 'r3a1', label: 'Tukang', role: 'villager', x: -0.35, depth: 0.3, pose: 'shock', expr: 'shock', facing: 1 },
      ],
    },
    {
      id: 'r3-2',
      index: 1,
      title: 'Panah Neon Raksasa Dipasang',
      narration: 'Kota memasang papan panah neon besar bertuliskan jangan tabrak, tapi kecelakaan justru naik dua kali lipat.',
      startSec: 4,
      endSec: 8,
      durationSec: 4,
      setting: 'hill-sunset',
      lighting: 'golden-hour',
      shotSize: 'two-shot',
      camera: 'pan-left',
      propFocus: 'panah-neon',
      diegeticText: 'JANGAN TABRAK',
      fx: 'sparkle',
      sfx: 'ting',
      actors: [
        { id: 'r3a2', label: 'Petugas', role: 'guard', x: -0.4, depth: 0.35, pose: 'point', expr: 'determined', facing: 1 },
        { id: 'r3a3', label: 'Sopir Derek', role: 'merchant', x: 0.4, depth: 0.35, pose: 'wave', expr: 'smug', facing: -1 },
      ],
    },
    {
      id: 'r3-3',
      index: 2,
      title: 'Sheriff Murka & Menebang Pohon',
      narration: 'Sheriff datang dengan kecepatan sangat pelan, tetap menabraknya, lalu marah besar menebang pohon itu.',
      startSec: 8,
      endSec: 12,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'twilight',
      shotSize: 'reaction',
      camera: 'dutch-roll',
      propFocus: 'mobil',
      fx: 'steam',
      sfx: 'crash',
      flashIn: true,
      actors: [
        { id: 'r3a4', label: 'Sheriff', role: 'guard', x: -0.1, depth: 0.25, pose: 'arms-up', expr: 'angry', facing: 0 },
      ],
    },
    {
      id: 'r3-4',
      index: 3,
      title: 'Badai Malam · Fiksasi Target',
      narration: 'Otak kita mengunci pandangan pada satu-satunya benda di tengah kehampaan malam hujan.',
      startSec: 12,
      endSec: 16,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'rain',
      shotSize: 'closeup-prop',
      camera: 'creep',
      propFocus: 'panah-neon',
      diegeticText: 'FIKSASI TARGET',
      fx: 'rain',
      sfx: 'whoosh',
      flashIn: true,
      actors: [
        { id: 'r3a5', label: 'Ilmuwan', role: 'scientist', x: 0.0, depth: 0.3, pose: 'present', expr: 'determined', facing: 0 },
      ],
    },
    {
      id: 'r3-5',
      index: 4,
      title: 'Tangan Mengikuti Arah Mata',
      narration: 'Semakin keras pengemudi menatap papan neon, semakin cepat setirnya berbelok ke arah itu.',
      startSec: 16,
      endSec: 20,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'night',
      shotSize: 'cutaway',
      camera: 'push-in',
      propFocus: 'mobil',
      diegeticText: 'FOKUS = BELOK',
      fx: 'sparkle',
      sfx: 'creak',
      actors: [
        { id: 'r3a6', label: 'Ilmuwan', role: 'scientist', x: -0.52, depth: 0.5, pose: 'point', expr: 'sly', facing: 1 },
      ],
    },
    {
      id: 'r3-6',
      index: 5,
      title: 'Twist · Tetap Menabrak Tunggul',
      narration: 'Saat kembali ke jalan kosong yang tenang itu, sheriff tetap menghantam tunggul sisanya.',
      startSec: 20,
      endSec: 24,
      durationSec: 4,
      setting: 'village-street',
      lighting: 'dramatic',
      shotSize: 'payoff-wide',
      camera: 'shake',
      propFocus: 'pohon',
      fx: 'crack',
      sfx: 'sting',
      isTwist: true,
      flashIn: true,
      actors: [
        { id: 'r3a7', label: 'Sheriff', role: 'guard', x: -0.38, depth: 0.4, pose: 'shock', expr: 'shock', facing: 1 },
        { id: 'r3a8', label: 'Sopir Derek', role: 'merchant', x: 0.42, depth: 0.4, pose: 'laugh', expr: 'laugh', facing: -1 },
      ],
    },
  ],
};

export const REF_5_SAMPLE_STORYBOARD: CartoonStoryboard = {
  title: 'Minyak Badai & Kapal Bajak Laut',
  logline: 'Koki kapal nekat menuang panci minyak goreng ke laut ganas untuk lolos dari kejaran kapal bajak laut tepat sebelum ombak raksasa menerjang.',
  hookText: 'MINYAK VS BADAI!',
  totalDurationSec: 26,
  twistShotIndex: 5,
  styleNotes: 'Diadaptasi langsung dari DNA visual Ref-5: lautan 3D cel-shaded tinta hitam dengan ombak menggulung, karakter koki & kapten berkumis panik, label kapal GRAVY BOAT, analogi cutaway meniup sup berminyak, dan payoff ombak raksasa.',
  engine: 'Templat Referensi Ref-5',
  shots: [
    {
      id: 'r5-1',
      index: 0,
      title: 'Hook · Menuang Minyak di Tengah Badai',
      narration: 'Koki ini menuangkan sepanci minyak panas ke laut badai sementara kapal bajak laut mengejar tepat di belakang.',
      startSec: 0,
      endSec: 4.5,
      durationSec: 4.5,
      setting: 'ocean-ship',
      lighting: 'rain',
      shotSize: 'hook-mcu',
      camera: 'push-in',
      propFocus: 'minyak-badai',
      diegeticText: 'GRAVY BOAT',
      fx: 'steam',
      sfx: 'splash',
      actors: [
        { id: 'r5a1', label: 'Koki', role: 'merchant', x: -0.25, depth: 0.25, pose: 'present', expr: 'determined', facing: 1 },
      ],
    },
    {
      id: 'r5-2',
      index: 1,
      title: 'Kapten Panik Melihat Minyak Mahal',
      narration: 'Kapten kapal langsung panik mengira koki gila karena membuang cadangan minyak dapur saat badai datang.',
      startSec: 4.5,
      endSec: 9,
      durationSec: 4.5,
      setting: 'ocean-ship',
      lighting: 'twilight',
      shotSize: 'two-shot',
      camera: 'shake',
      propFocus: 'minyak-badai',
      diegeticText: 'STORM OIL',
      fx: 'rain',
      sfx: 'whoosh',
      actors: [
        { id: 'r5a2', label: 'Kapten', role: 'guard', x: -0.35, depth: 0.3, pose: 'arms-up', expr: 'shock', facing: 1 },
        { id: 'r5a3', label: 'Koki', role: 'merchant', x: 0.35, depth: 0.35, pose: 'point', expr: 'smug', facing: -1 },
      ],
    },
    {
      id: 'r5-3',
      index: 2,
      title: 'Bajak Laut Menyalip di Belakang',
      narration: 'Kapal tengkorak bajak laut memacu layar makin dekat, siap menabrak lambung kapal sebelum hujan mereda.',
      startSec: 9,
      endSec: 13.5,
      durationSec: 4.5,
      setting: 'ocean-ship',
      lighting: 'night',
      shotSize: 'wide',
      camera: 'pan-right',
      propFocus: 'none',
      fx: 'rumble',
      sfx: 'rumble',
      flashIn: true,
      actors: [
        { id: 'r5a4', label: 'Bajak Laut', role: 'explorer', x: 0.42, depth: 0.4, pose: 'point', expr: 'laugh', facing: -1 },
        { id: 'r5a5', label: 'Kapten', role: 'guard', x: -0.4, depth: 0.35, pose: 'shock', expr: 'shock', facing: 1 },
      ],
    },
    {
      id: 'r5-4',
      index: 3,
      title: 'Analogi Fisika · Sup Berminyak',
      narration: 'Seperti meniup sup berminyak, lapisan minyak tipis memutus cengkeraman angin sehingga puncak ombak gagal pecah.',
      startSec: 13.5,
      endSec: 18,
      durationSec: 4.5,
      setting: 'cutaway-chamber',
      lighting: 'daylight',
      shotSize: 'cutaway',
      camera: 'push-in',
      propFocus: 'minyak-badai',
      diegeticText: 'TENAGA ANGIN PUTUS',
      fx: 'sparkle',
      sfx: 'ting',
      flashIn: true,
      actors: [
        { id: 'r5a6', label: 'Koki', role: 'scientist', x: -0.48, depth: 0.5, pose: 'present', expr: 'sly', facing: 1 },
      ],
    },
    {
      id: 'r5-5',
      index: 4,
      title: 'Gelombang Menggulung Laut',
      narration: 'Satu dinding ombak raksasa terbentuk di lautan, namun zona berminyak di sekitar Gravy Boat berubah licin sempurna.',
      startSec: 18,
      endSec: 22,
      durationSec: 4,
      setting: 'ocean-ship',
      lighting: 'golden-hour',
      shotSize: 'reaction',
      camera: 'dutch-roll',
      propFocus: 'none',
      fx: 'steam',
      sfx: 'rumble',
      actors: [
        { id: 'r5a7', label: 'Kapten', role: 'guard', x: -0.1, depth: 0.3, pose: 'think', expr: 'determined', facing: 0 },
      ],
    },
    {
      id: 'r5-6',
      index: 5,
      title: 'Twist · Bajak Laut Hancur Dihantam Ombak',
      narration: 'Ombak meluncur mulus di bawah Gravy Boat, lalu memecah ganas menghantam kapal bajak laut hingga berkeping-keping.',
      startSec: 22,
      endSec: 26,
      durationSec: 4,
      setting: 'ocean-ship',
      lighting: 'dramatic',
      shotSize: 'payoff-wide',
      camera: 'shake',
      propFocus: 'none',
      fx: 'crack',
      sfx: 'sting',
      isTwist: true,
      flashIn: true,
      actors: [
        { id: 'r5a8', label: 'Koki', role: 'merchant', x: -0.42, depth: 0.4, pose: 'wave', expr: 'smug', facing: 1 },
        { id: 'r5a9', label: 'Bajak Laut', role: 'explorer', x: 0.42, depth: 0.45, pose: 'shock', expr: 'shock', facing: -1 },
      ],
    },
  ],
};

export const REF_6_SAMPLE_STORYBOARD: CartoonStoryboard = {
  title: 'Lonceng Kubur S. Holt',
  logline: 'Seorang pria dikubur lengkap dengan tali lonceng keselamatan jam 2 pagi, tapi sang istri membiarkannya berdering karena satu alasan dingin.',
  hookText: 'LONCENG JAM 2!',
  totalDurationSec: 26,
  twistShotIndex: 5,
  styleNotes: 'Diadaptasi langsung dari DNA visual Ref-6: cutaway lapisan tanah kuburan S. HOLT 1849–1894 beserta cacing kartun, malam salju dingin lentera tetangga, prop diegetik CERTIFICATE OF DEATH & buku DEBT, hingga hening sebelum twist fajar.',
  engine: 'Templat Referensi Ref-6',
  shots: [
    {
      id: 'r6-1',
      index: 0,
      title: 'Hook · Terbangun di Peti Mati',
      narration: 'Terjebak di dalam peti mati, pria ini menarik tali gelang tangannya hingga lonceng kuningan di atas kubur berdering.',
      startSec: 0,
      endSec: 4.5,
      durationSec: 4.5,
      setting: 'cutaway-chamber',
      lighting: 'night',
      shotSize: 'hook-mcu',
      camera: 'push-in',
      propFocus: 'peti-mati',
      diegeticText: 'S. HOLT 1849-1894',
      fx: 'rumble',
      sfx: 'ting',
      actors: [
        { id: 'r6a1', label: 'S. Holt', role: 'merchant', x: 0.0, depth: 0.35, pose: 'shock', expr: 'shock', facing: 0 },
      ],
    },
    {
      id: 'r6-2',
      index: 1,
      title: 'Cutaway Tanah & Lonceng Malam Salju',
      narration: 'Lonceng keselamatan memang dirancang agar orang yang terkubur hidup-hidup bisa meminta tolong menembus tanah bersalju.',
      startSec: 4.5,
      endSec: 9,
      durationSec: 4.5,
      setting: 'village-street',
      lighting: 'night',
      shotSize: 'wide',
      camera: 'crane-up',
      propFocus: 'lonceng',
      diegeticText: '02:00 PAGI',
      fx: 'sparkle',
      sfx: 'ting',
      actors: [
        { id: 'r6a2', label: 'Tetangga', role: 'villager', x: -0.4, depth: 0.45, pose: 'point', expr: 'shock', facing: 1 },
        { id: 'r6a3', label: 'Penggali', role: 'guard', x: 0.4, depth: 0.45, pose: 'run', expr: 'determined', facing: -1 },
      ],
    },
    {
      id: 'r6-3',
      index: 2,
      title: 'Dokter Menunjukkan Sertifikat Kematian',
      narration: 'Tetangga berlari membawa lentera dan sekop, tetapi dokter desa bersikeras menunjukkan sertifikat kematian resmi.',
      startSec: 9,
      endSec: 13.5,
      durationSec: 4.5,
      setting: 'village-street',
      lighting: 'twilight',
      shotSize: 'two-shot',
      camera: 'pan-left',
      propFocus: 'sertifikat',
      diegeticText: 'SURAT KEMATIAN',
      fx: 'dust',
      sfx: 'creak',
      flashIn: true,
      actors: [
        { id: 'r6a4', label: 'Dokter', role: 'scientist', x: -0.32, depth: 0.3, pose: 'present', expr: 'determined', facing: 1 },
        { id: 'r6a5', label: 'Tetangga', role: 'villager', x: 0.38, depth: 0.35, pose: 'think', expr: 'shock', facing: -1 },
      ],
    },
    {
      id: 'r6-4',
      index: 3,
      title: 'Sandi Morse & Kursi Goyang Gelap',
      narration: 'Di ruang gelap rumah, istri Holt mendengarkan kode Morse dari tali kubur yang terus bergetar: tolong, ini ayah.',
      startSec: 13.5,
      endSec: 18,
      durationSec: 4.5,
      setting: 'lab-workshop',
      lighting: 'night',
      shotSize: 'closeup-prop',
      camera: 'creep',
      propFocus: 'gulungan',
      diegeticText: '...- = AYAH',
      fx: 'none',
      sfx: 'ting',
      flashIn: true,
      actors: [
        { id: 'r6a6', label: 'Istri', role: 'scholar', x: -0.22, depth: 0.3, pose: 'think', expr: 'sly', facing: 1 },
      ],
    },
    {
      id: 'r6-5',
      index: 4,
      title: 'Buku Besar Utang Penuh Tagihan',
      narration: 'Namun di samping cangkir tehnya tergeletak buku besar utang tebal yang hampir membuat rumah mereka disita.',
      startSec: 18,
      endSec: 22,
      durationSec: 4,
      setting: 'lab-workshop',
      lighting: 'twilight',
      shotSize: 'reaction',
      camera: 'dutch-roll',
      propFocus: 'buku-utang',
      diegeticText: 'BUKU UTANG',
      fx: 'sparkle',
      sfx: 'creak',
      actors: [
        { id: 'r6a7', label: 'Istri', role: 'scholar', x: 0.0, depth: 0.25, pose: 'present', expr: 'smug', facing: 0 },
      ],
    },
    {
      id: 'r6-6',
      index: 5,
      title: 'Twist · Kubur Semua Utangnya',
      narration: 'Sambil tersenyum menatap fajar, sang istri memerintahkan buku utang itu dilempar ikut terkubur agar rumahnya tetap aman.',
      startSec: 22,
      endSec: 26,
      durationSec: 4,
      setting: 'hill-sunset',
      lighting: 'golden-hour',
      shotSize: 'payoff-wide',
      camera: 'pull-out',
      propFocus: 'lonceng',
      fx: 'sparkle',
      sfx: 'sting',
      isTwist: true,
      flashIn: true,
      actors: [
        { id: 'r6a8', label: 'Istri', role: 'scholar', x: -0.35, depth: 0.35, pose: 'wave', expr: 'smug', facing: 1 },
        { id: 'r6a9', label: 'Penggali', role: 'guard', x: 0.42, depth: 0.45, pose: 'shock', expr: 'shock', facing: -1 },
      ],
    },
  ],
};

export const REFERENCE_SAMPLE_STORYBOARDS: Record<'ref-1' | 'ref-2' | 'ref-3' | 'ref-5' | 'ref-6', CartoonStoryboard> = {
  'ref-1': DEFAULT_SAMPLE_STORYBOARD,
  'ref-2': REF_2_SAMPLE_STORYBOARD,
  'ref-3': REF_3_SAMPLE_STORYBOARD,
  'ref-5': REF_5_SAMPLE_STORYBOARD,
  'ref-6': REF_6_SAMPLE_STORYBOARD,
};

export function generateFullKitStoryJs(board: CartoonStoryboard): string {
  const fps = 30;
  const totalFrames = Math.max(30, Math.round(board.totalDurationSec * fps));
  const shotsData = board.shots.map((s, idx) => {
    const f0 = Math.round(s.startSec * fps);
    const f1 = idx === board.shots.length - 1 ? totalFrames - 1 : Math.round(s.endSec * fps) - 1;
    const lightMap: Record<string, string> = {
      morning: 'morning',
      daylight: 'day',
      'golden-hour': 'golden',
      twilight: 'twilight',
      night: 'night',
      rain: 'rain',
      dramatic: 'dramatic',
    };
    return {
      id: s.id.replace(/[^a-zA-Z0-9_]/g, '_') || `shot_${idx + 1}`,
      a: f0,
      b: Math.max(f0 + 1, f1),
      light: lightMap[s.lighting] || 'day',
      setting: s.setting || 'bridge-river',
      shotSize: s.shotSize || 'wide',
      title: s.title,
      narration: s.narration,
      camera: s.camera,
      propFocus: s.propFocus || 'none',
      diegeticText: s.diegeticText || '',
      fx: s.fx,
      sfx: s.sfx,
      isTwist: Boolean(s.isTwist),
      flashIn: Boolean(s.flashIn),
      actors: s.actors,
    };
  });

  const shotsArrayStr = JSON.stringify(shotsData, null, 2);

  // Anchor coordinates per 3D stage setting so camera and actors always frame coherently
  const anchorForSetting = (setting: string): [number, number, number] => {
    switch (setting) {
      case 'ocean-ship':
        return [0, 1.4, 0];
      case 'cutaway-chamber':
      case 'mountain-cross':
      case 'village-street':
        return [0, 0.2, 0];
      case 'lab-workshop':
        return [0, 0.2, 0];
      default:
        return [-21.5, 6, 0];
    }
  };

  const camBlocks = shotsData
    .map((s) => {
      const startF = s.a;
      const endF = s.b;
      const anchor = anchorForSetting(s.setting);
      const ax = anchor[0];
      const ay = anchor[1];
      const az = anchor[2];
      const zoomBoost = s.shotSize === 'hook-mcu' || s.shotSize === 'closeup-prop' || s.shotSize === 'cutaway' ? 0.72 : s.shotSize === 'payoff-wide' || s.shotSize === 'wide' ? 1.35 : 1.0;

      let p0: number[];
      let p1: number[];
      let l0: number[] = [ax, ay + 1.3, az];
      let l1: number[] = [ax, ay + 1.3, az];
      let fov0 = 36;
      let fov1 = 34;
      let roll0 = 0;
      let roll1 = 0;

      switch (s.camera) {
        case 'push-in':
          p0 = [ax + 2.8 * zoomBoost, ay + 1.5, az + 2.4 * zoomBoost];
          p1 = [ax + 1.6 * zoomBoost, ay + 1.35, az + 1.4 * zoomBoost];
          fov0 = 38;
          fov1 = 30;
          break;
        case 'pull-out':
          p0 = [ax + 1.7 * zoomBoost, ay + 1.35, az + 1.5 * zoomBoost];
          p1 = [ax + 3.6 * zoomBoost, ay + 1.8, az + 3.2 * zoomBoost];
          fov0 = 31;
          fov1 = 42;
          break;
        case 'crane-up':
          p0 = [ax + 2.2 * zoomBoost, ay + 1.2, az + 2.0 * zoomBoost];
          p1 = [ax + 4.5 * zoomBoost, ay + 4.2, az + 4.8 * zoomBoost];
          l1 = [ax, ay + 0.8, az];
          fov0 = 36;
          fov1 = 44;
          break;
        case 'pan-left':
          p0 = [ax + 3.4, ay + 1.45, az + 2.8];
          p1 = [ax - 1.2, ay + 1.45, az + 2.8];
          l0 = [ax + 0.8, ay + 1.25, az];
          l1 = [ax - 0.8, ay + 1.25, az];
          break;
        case 'pan-right':
          p0 = [ax - 1.2, ay + 1.45, az + 2.8];
          p1 = [ax + 3.4, ay + 1.45, az + 2.8];
          l0 = [ax - 0.8, ay + 1.25, az];
          l1 = [ax + 0.8, ay + 1.25, az];
          break;
        case 'dutch-roll':
          p0 = [ax + 2.3 * zoomBoost, ay + 1.4, az + 2.2 * zoomBoost];
          p1 = [ax + 1.9 * zoomBoost, ay + 1.4, az + 1.8 * zoomBoost];
          roll0 = -4;
          roll1 = 5;
          break;
        case 'shake':
          p0 = [ax + 2.2 * zoomBoost, ay + 1.4, az + 2.1 * zoomBoost];
          p1 = [ax + 2.0 * zoomBoost, ay + 1.4, az + 1.9 * zoomBoost];
          fov0 = 32;
          fov1 = 31;
          roll0 = 2.5;
          roll1 = -2.5;
          break;
        case 'creep':
        default:
          p0 = [ax + 2.6 * zoomBoost, ay + 1.45, az + 2.4 * zoomBoost];
          p1 = [ax + 2.2 * zoomBoost, ay + 1.42, az + 2.0 * zoomBoost];
          fov0 = 35;
          fov1 = 33;
          break;
      }

      return `  ${JSON.stringify(s.id)}: [
    { f: ${startF}, pos: ${JSON.stringify(p0)}, look: ${JSON.stringify(l0)}, fov: ${fov0}${roll0 ? `, roll: ${roll0}` : ''} },
    { f: ${endF}, pos: ${JSON.stringify(p1)}, look: ${JSON.stringify(l1)}, fov: ${fov1}${roll1 ? `, roll: ${roll1}` : ''} },
  ],`;
    })
    .join('\n');

  return `// Dihasilkan otomatis oleh Solvee Studio (cartoon-short-kit 3D Three.js + cartoon.ts / toon.ts)
// Judul: ${board.title}
// Durasi: ${board.totalDurationSec.toFixed(1)}s (${totalFrames} frame @ ${fps} fps)

export const FPS = ${fps}, TOTAL = ${totalFrames}, DECK = 6;

export const SHOTS = ${shotsArrayStr};

export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------- lights ----------
export const LIGHTS = {
  morning: { az: 115, el: 34, sky: '#dce8ff', ground: '#948b6c', hemi: 1.2, sun: '#fff4dc', sunI: 2.35, fog: '#d7e6f8', fogNear: 65, fogFar: 860,
    skyTop: '#5690e0', skyHor: '#d6e6fa', sat: 1.08, waterDeep: '#2e7294', waterShal: '#66b8cc', glint: '#ffffff', vig: 0.16, shadowExt: 22 },
  day: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 22 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
    skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.15, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
    glint: '#ffe2a8', vig: 0.26, shadowExt: 22 },
  twilight: { az: 350, el: 14, sky: '#8076b8', ground: '#4a3d5a', hemi: 0.9, sun: '#ff9678', sunI: 2.1, fog: '#8e74a8', fogNear: 45, fogFar: 620,
    skyTop: '#2e2a5e', skyHor: '#c77c94', sat: 1.12, gain: '#f4e6ff', waterDeep: '#23365a', waterShal: '#5f6896', glint: '#ffd5b8', vig: 0.3, shadowExt: 22 },
  night: { az: 220, el: 28, sky: '#49639c', ground: '#212638', hemi: 0.72, sun: '#9cbdff', sunI: 1.45, fog: '#202b47', fogNear: 32, fogFar: 480,
    skyTop: '#0d152a', skyHor: '#253960', sat: 0.92, gain: '#dce8ff', waterDeep: '#13253e', waterShal: '#28466e', glint: '#b7d4ff', vig: 0.36, shadowExt: 22 },
  rain: { az: 165, el: 38, sky: '#6f87a6', ground: '#3e4d59', hemi: 0.95, sun: '#b9cfe6', sunI: 1.4, fog: '#4e637a', fogNear: 28, fogFar: 420,
    skyTop: '#2e3e54', skyHor: '#677f99', sat: 0.88, gain: '#e3edf7', waterDeep: '#1c405c', waterShal: '#3a6f8c', glint: '#d4ebff', vig: 0.32, shadowExt: 22 },
  dramatic: { az: 18, el: 16, sky: '#c97856', ground: '#4a2926', hemi: 0.95, sun: '#ff904f', sunI: 3.1, fog: '#d98862', fogNear: 40, fogFar: 600,
    skyTop: '#2f1a38', skyHor: '#eb7a54', sunDisc: '#fff0bd', sunSize: 0.004, sat: 1.24, gain: '#ffeede', waterDeep: '#2b3254', waterShal: '#a85e58',
    glint: '#ffdf9e', vig: 0.34, shadowExt: 24 },
};

export const lightFor = (S) => ({ ...(LIGHTS[S.light] || LIGHTS.day), shadowExt: 22 });

// ---------- cameras ----------
const anchorFor = (setting) => {
  if (setting === 'ocean-ship') return [0, 1.4, 0];
  if (setting === 'cutaway-chamber' || setting === 'mountain-cross' || setting === 'village-street' || setting === 'lab-workshop') return [0, 0.2, 0];
  return [-21.5, DECK, 0];
};
const CAMS = {
${camBlocks}
};

const KICKS = SHOTS.filter((s) => s.isTwist || s.camera === 'shake').map((s) => ({ f: s.a + 1, a: s.isTwist ? 0.07 : 0.04 }));

export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id] || CAMS[Object.keys(CAMS)[0]];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / Math.max(1, K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 8) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 8); c.look = [c.look[0], c.look[1] + s * 2.5, c.look[2] + s * 1.8]; c.roll = (c.roll || 0) + s * 18; } }
  c.flash = S.flashIn && f - S.a < 5 ? (1 - (f - S.a) / 5) * 0.75 : 0;
  c.shadowAt = anchorFor(S.setting);
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f), A = anchorFor(S.setting);
  return { focus: dist(C.pos, [A[0], A[1] + 1.3, A[2]]), cinf: S.shotSize === 'wide' ? 4 : 8, near: 1 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  return {
    setting: S.setting,
    propFocus: S.propFocus,
    diegeticText: S.diegeticText,
    collapse: S.isTwist && (S.setting === 'mountain-cross' || S.setting === 'palace-hall') ? clamp((f - S.a) / 36, 0, 1) : 0,
    banner: S.light === 'night' ? 'gone' : 'stay',
    old: false,
    braceFall: 0,
    helmet: null,
  };
};

// ---------- actors (2D cards from toon.js) ----------
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const roleToWho = (role, idx) => {
  if (role === 'emperor') return 'toga';
  if (role === 'guard' || role === 'explorer') return 'legion';
  if (role === 'merchant' || role === 'inventor') return 'workA';
  if (role === 'scientist' || role === 'scholar') return 'civB';
  return idx % 2 === 0 ? 'civA' : 'civC';
};
const exprMap = (expr) => ({ determined: 'stern', smug: 'grin', angry: 'stubborn', sly: 'squint', sad: 'nervous' }[expr] || expr || 'neutral');
const armPair = (pose) => {
  if (pose === 'point') return ['hang', 'point'];
  if (pose === 'present') return ['hip', 'point'];
  if (pose === 'wave') return ['hang', 'wave'];
  if (pose === 'arms-up') return ['up', 'up'];
  if (pose === 'shock') return ['cheek', 'cheek'];
  if (pose === 'think') return ['cross', 'temple'];
  if (pose === 'laugh') return ['belly', 'belly'];
  return ['hang', 'hang'];
};

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [], anchor = anchorFor(S.setting);
  const tint = S.light === 'night' ? '#cfdfff' : S.light === 'golden' ? '#ffe0c2' : '#ffffff';
  const actors = S.actors || [];
  actors.forEach((a, idx) => {
    const who = roleToWho(a.role, idx);
    const [L, R] = armPair(a.pose);
    const seed = 10 + idx * 7;
    const opts = {
      seed,
      L,
      R,
      expr: exprMap(a.expr),
      facing: a.facing || 0,
      look: (a.facing || 0) * 0.45,
      blink: a.expr === 'shock' ? 0 : blinkAt(f, seed),
      bob: a.pose === 'run' || a.pose === 'laugh' ? Math.abs(Math.sin(f * 0.35 + idx)) * 0.025 : 0,
    };
    const px = anchor[0] + (Number(a.x) || 0) * 2.4;
    const py = anchor[1];
    const pz = anchor[2] + ((Number(a.depth) || 0.35) - 0.35) * 1.8;
    out.push({
      key: who + JSON.stringify(opts),
      draw: (p) => T.romanFront(p, who, opts),
      x: px,
      y: py,
      z: pz,
      ground: anchor[1],
      tint,
      order: 3,
    });
  });
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [], anchor = anchorFor(S.setting);
  const k = ((f - S.a) % 28) / 28;
  if (S.fx === 'zzz' && T.fxZ) out.push(FX('z' + k.toFixed(2), (p) => T.fxZ(p, k), [anchor[0] + 0.15, anchor[1] + 1.5, anchor[2] + 0.2], 0.55));
  if ((S.fx === 'dust' || S.fx === 'crack' || S.fx === 'rumble') && T.fxDust) out.push(FX('dust' + k.toFixed(2), (p) => T.fxDust(p, k), [anchor[0], anchor[1] + 0.1, anchor[2] + 0.3], 2.2));
  if (S.fx === 'steam' && T.fxPuff) out.push(FX('puff' + k.toFixed(2), (p) => { p.g.translate(150, 500); T.fxPuff(p, k); }, [anchor[0], anchor[1] + 1.1, anchor[2] + 0.2], 0.75));
  if (S.fx === 'sparkle' && T.fxStars) out.push(FX('stars' + k.toFixed(2), (p) => T.fxStars(p, k), [anchor[0], anchor[1] + 1.5, anchor[2] + 0.2], 0.8));
  return out;
};
`;
}

export function generateKitExportBundle(board: CartoonStoryboard): {
  storyJs: string;
  audioPy: string;
  threeStoryJs: string;
} {
  const threeStoryJs = generateFullKitStoryJs(board);

  const cues = board.shots
    .filter((s) => s.sfx !== 'none')
    .map((s) => `    (${s.startSec.toFixed(2)}, "${s.sfx}", "${s.title.replace(/"/g, "'")}")`)
    .join(',\n');

  const twistStopSec =
    board.twistShotIndex >= 0 && board.shots[board.twistShotIndex]
      ? board.shots[board.twistShotIndex].startSec.toFixed(2)
      : board.totalDurationSec.toFixed(2);

  const audioPy = `# Dihasilkan otomatis oleh Solvee Studio (cartoon-short-kit & cartoon.ts)
# Level aturan skill: musik = 50% (-6 dB gated RMS), SFX <= 50%, drop hening sebelum twist!

TITLE = ${JSON.stringify(board.title)}
DURATION_SEC = ${board.totalDurationSec.toFixed(2)}
MUSIC_STOP_SEC = ${twistStopSec}

SFX_CUES = [
${cues}
]

print(f"Siap merender stem audio untuk '{TITLE}' ({DURATION_SEC}s, stop musik @ {MUSIC_STOP_SEC}s, {len(SFX_CUES)} SFX cues).")
`;

  return { storyJs: threeStoryJs, audioPy, threeStoryJs };
}

