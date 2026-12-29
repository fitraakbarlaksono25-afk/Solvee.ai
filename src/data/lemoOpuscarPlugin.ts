import type { OpuscarFilmProject, OpuscarStyleDef } from '../types/opuscar';

export interface LemoPluginModule {
  id: 'skill' | 'director' | 'technique' | 'style';
  fileName: string;
  label: string;
  description: string;
  claudeRole: string;
  solveeMapping: string;
  defaultEnabled: boolean;
  rules: string[];
}

export const LEMO_OPUSCAR_PLUGIN_META = {
  name: 'lemo-opuscar',
  version: '2.0',
  repoUrl: 'https://github.com/lemomo-ai/lemo-opuscar',
  marketplaceCmd: 'claude plugin marketplace add lemomo-ai/lemo-opuscar',
  installCmd: 'claude plugin install lemo-opuscar@lemolab',
  stylesCount: 99,
  categoriesCount: 15,
};

export const LEMO_PLUGIN_MODULES: LemoPluginModule[] = [
  {
    id: 'skill',
    fileName: 'SKILL.md',
    label: 'Alur Sutradara',
    description: 'Menyusun topik, durasi, gaya visual, dan naskah ke storyboard siap render.',
    claudeRole: 'Instruksi agen di Claude Code untuk bertanya setup awal & menjalankan pipeline.',
    solveeMapping: 'Langkah 1–3 Studio Video Solvee (Ide/Template → Naskah & Tampilan → Ekspor HD).',
    defaultEnabled: true,
    rules: [
      'Susun 1 konflik pembuka, 1 titik balik utama, dan 1 penutup yang memantulkan pembuka.',
      'Potong setiap babak berdurasi 3–6 detik agar ritme visual tetap lincah.',
      'Pastikan tiap babak punya tujuan naratif jelas dan satu objek visual utama.',
    ],
  },
  {
    id: 'director',
    fileName: 'DIRECTOR.md',
    label: 'Bahasa Sinematik',
    description: 'Mengatur variasi kamera, transisi native, hook 3 detik, dan kontras emosi.',
    claudeRole: 'Panduan penyutradaraan film: pacing, komposisi, hook, dan self-check.',
    solveeMapping: 'Sutradara AI server (/api/studio/opuscar-direct) + matriks kamera & transisi Canvas.',
    defaultEnabled: true,
    rules: [
      'Mulai langsung dari hook visual/angka kuat di 3 detik pertama tanpa intro logo lambat.',
      'Variasikan minimal 4 gerakan kamera (push-in, pan, beat-punch, pull-out) antar babak.',
      'Gunakan transisi sesuai medium gaya: wipe-up, iris-open, ink-bloom, atau flash-snap.',
    ],
  },
  {
    id: 'technique',
    fileName: 'TECHNIQUE.md',
    label: 'Mesin Render & Audio',
    description: 'Mengganti FFmpeg/Python lokal dengan Canvas 2D, Web Audio Synthesizer, dan MediaRecorder.',
    claudeRole: 'Rendering HTML5/WebGL frame-by-frame, TTS offline Python, dan kompilasi FFmpeg.',
    solveeMapping: 'Renderer HTML5 Canvas + 47 ilustrasi animasi + Foley/BGM Web Audio + ekspor MP4 HD.',
    defaultEnabled: true,
    rules: [
      'Gunakan objek ilustrasi berlapis dengan animasi spring, orbit, dan partikel latar.',
      'Selaraskan minimal 1 efek suara foley halus pada pergantian babak penting.',
      'Ekspor 1080×1920/1080×1080/1280×720 langsung di browser tanpa watermark.',
    ],
  },
  {
    id: 'style',
    fileName: 'STYLE.md',
    label: 'Katalog Gaya Visual',
    description: 'Palet warna, tipografi, tekstur kertas/CRT/blueprint, dan komposisi panggung.',
    claudeRole: 'Prompt spesifikasi tiap folder styles/*/STYLE.md (cat air, blueprint, Swiss, dll).',
    solveeMapping: '102 tema visual Solvee + 38 template siap pakai yang otomatis mengatur warna & objek.',
    defaultEnabled: true,
    rules: [
      'Pertahankan satu dunia material & palet konsisten dari babak pembuka hingga penutup.',
      'Padukan objek utama dan objek pendukung yang relevan secara tematik dengan naskah.',
      'Jaga kontras teks subtitle terhadap latar dan beri ruang aman vertikal 9:16.',
    ],
  },
];

export const LEMO_BRIDGE_COMPARISON: Array<{
  layer: string;
  claudeCode: string;
  solveeNative: string;
}> = [
  {
    layer: 'Otak Sutradara',
    claudeCode: 'Claude Code membaca SKILL.md & DIRECTOR.md',
    solveeNative: 'Sutradara AI Solvee membaca aturan adapter plugin otomatis',
  },
  {
    layer: 'Visual & Animasi',
    claudeCode: 'Menulis file HTML5/Canvas/Three.js baru tiap proyek',
    solveeNative: 'Engine Canvas langsung dengan 47 ilustrasi kreatif + 102 tema',
  },
  {
    layer: 'Narasi & Musik',
    claudeCode: 'Python TTS lokal + script synthesizer offline',
    solveeNative: 'Suara AI Indonesia + rekam mikrofon + Foley & BGM Web Audio',
  },
  {
    layer: 'Ekspor Video',
    claudeCode: 'FFmpeg CLI lokal menghasilkan file MP4',
    solveeNative: 'MediaRecorder di browser + konversi FFmpeg server ke MP4 HD (H.264/AAC)',
  },
];

export function buildClaudeHandoffPrompt(
  project: OpuscarFilmProject,
  style: OpuscarStyleDef,
  enabledModuleIds: Array<LemoPluginModule['id']>,
): string {
  const activeModules = LEMO_PLUGIN_MODULES.filter((m) => enabledModuleIds.includes(m.id));
  const sceneLines = project.scenes
    .map(
      (s, i) =>
        `${i + 1}. [${s.chapter}] "${s.headline}" | objek: ${s.objectPrimary}${
          s.objectSecondary && s.objectSecondary !== 'none' ? ` + ${s.objectSecondary}` : ''
        } | kamera: ${s.camera} | transisi: ${s.transition} | durasi: ${s.durationSec.toFixed(1)}s`,
    )
    .join('\n');

  return [
    `# Lemo-Opuscar Film Brief (Ekspor dari Solvee)`,
    `Gaya: ${style.name} (${style.slug}) | Rasio: ${project.aspect} | Target: ${Math.round(project.totalDurationSec)}s`,
    `Judul: ${project.title}`,
    `Ringkasan: ${project.logline}`,
    `Modul aktif: ${activeModules.map((m) => m.fileName).join(', ')}`,
    ``,
    `## Rencana Babak`,
    sceneLines,
    ``,
    `## Instruksi Claude Code`,
    `Jalankan skill lemo-opuscar menggunakan gaya "${style.slug}" dengan naskah dan alur babak di atas. Jaga hook 3 detik pertama, animasi ilustratif berlapis, serta foley selaras setiap babak.`,
  ].join('\n');
}
