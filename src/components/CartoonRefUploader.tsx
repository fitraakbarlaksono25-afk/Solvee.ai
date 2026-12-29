import React, { useRef, useState } from 'react';
import { Link2, Loader2, Sparkles, Upload, Video, X } from 'lucide-react';
import {
  ALLOWED_REF_VIDEO_MIMES,
  MAX_REF_VIDEO_BYTES,
  buildDefaultCustomTraits,
  formatRefAspect,
  formatRefBytes,
  isValidSafeVideoUrl,
  probeVideoMetadataAndFrames,
  type CartoonRefTrait,
  type CustomCartoonRefRecord,
} from '../utils/cartoonRefStorage';
import { getCurrentUserAuthHeaders } from '../lib/firebase';

export interface AnalyzedStyleResult {
  traits: CartoonRefTrait[];
  promptDigest: string;
  subtitle: string;
  engineLabel: string;
}

export async function analyzeReferenceFramesWithAi(params: {
  name: string;
  durationSec: number;
  width: number;
  height: number;
  note: string;
  frames: string[];
}): Promise<AnalyzedStyleResult | null> {
  try {
    const headers = await getCurrentUserAuthHeaders();
    const res = await fetch('/api/studio/analyze-style', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        references: [
          {
            name: params.name,
            durationSec: params.durationSec,
            width: params.width,
            height: params.height,
            note: params.note,
            frames: params.frames.slice(0, 2),
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      styleName?: string;
      paceLabel?: string;
      cutIntervalSec?: number;
      hookTimingSec?: number;
      colorGrade?: { summary?: string };
      captionStyle?: string;
      zoomPunchRule?: string;
      soundDesign?: string;
      editingSteps?: string[];
      engine?: string;
    };
    if (!data?.styleName) return null;

    const traits: CartoonRefTrait[] = [
      {
        label: 'Nama Gaya & Ritme',
        value: `${data.styleName} · Tempo ${data.paceLabel || 'dinamis'} (ganti shot ±${Number(data.cutIntervalSec || 2.5).toFixed(1)} dtk, hook ${Number(data.hookTimingSec || 2).toFixed(1)} dtk).`,
      },
    ];
    if (data.colorGrade?.summary) {
      traits.push({ label: 'Palet & Pencahayaan', value: data.colorGrade.summary });
    }
    if (data.zoomPunchRule) {
      traits.push({ label: 'Kamera & Gerakan', value: data.zoomPunchRule });
    }
    if (data.soundDesign) {
      traits.push({ label: 'Audio & Efek', value: data.soundDesign });
    }
    if (data.captionStyle) {
      traits.push({ label: 'Teks & Komposisi', value: data.captionStyle });
    }
    if (Array.isArray(data.editingSteps) && data.editingSteps.length > 0) {
      traits.push({ label: 'Pola Eksekusi Utama', value: data.editingSteps.slice(0, 2).join(' · ') });
    }

    const promptDigest = `Custom Ref (${params.name} - ${data.styleName}): pace ${data.paceLabel || 'fast'}, cut every ${Number(data.cutIntervalSec || 2.5).toFixed(1)}s, lighting/color: ${data.colorGrade?.summary || 'high contrast'}, camera: ${data.zoomPunchRule || 'dynamic push-in'}, audio: ${data.soundDesign || 'punchy SFX & twist silence'}${params.note ? `, user note: ${params.note}` : ''}.`;

    return {
      traits,
      promptDigest,
      subtitle: `${data.styleName} · ${data.paceLabel || 'Kustom'}`,
      engineLabel: data.engine || 'AI Vision',
    };
  } catch {
    return null;
  }
}

interface CartoonRefUploaderProps {
  nextIndex: number;
  onSaveRef: (record: CustomCartoonRefRecord, blob?: Blob, analyzedLabel?: string) => Promise<void>;
  onClose: () => void;
}

export const CartoonRefUploader: React.FC<CartoonRefUploaderProps> = ({
  nextIndex,
  onSaveRef,
  onClose,
}) => {
  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [title, setTitle] = useState('');
  const [themeTag, setThemeTag] = useState('Gaya Kustom');
  const [note, setNote] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pickFile = (file: File | null) => {
    setError(null);
    if (!file) return;
    const isExtOk = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i.test(file.name);
    if (!ALLOWED_REF_VIDEO_MIMES.has(file.type) && !isExtOk) {
      setError('Format video belum didukung. Gunakan MP4, WebM, MOV, atau M4V.');
      return;
    }
    if (file.size > MAX_REF_VIDEO_BYTES) {
      setError(`Ukuran file terlalu besar (${formatRefBytes(file.size)}). Batas maksimal 150 MB.`);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 64));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'file' && !selectedFile) {
      setError('Pilih atau tarik file video referensi terlebih dahulu.');
      return;
    }
    const cleanUrl = videoUrl.trim();
    if (mode === 'url' && !isValidSafeVideoUrl(cleanUrl)) {
      setError('Masukkan tautan video yang valid diawali https:// atau http://.');
      return;
    }

    setIsProcessing(true);
    let tempObjUrl: string | null = null;
    try {
      const id = `custom-${Date.now()}`;
      const shortLabel = `Ref-U${nextIndex}`;
      const finalTitle =
        title.trim().slice(0, 64) ||
        (mode === 'file' && selectedFile
          ? selectedFile.name.replace(/\.[^.]+$/, '').slice(0, 64)
          : `Referensi Kustom ${nextIndex}`);
      const finalTheme = themeTag.trim().slice(0, 32) || 'Gaya Kustom';
      const finalNote = note.trim().slice(0, 260);

      setStatusText('Membaca metadata & cuplikan frame video...');
      const probeSrc =
        mode === 'file' && selectedFile ? (tempObjUrl = URL.createObjectURL(selectedFile)) : cleanUrl;
      const meta = await probeVideoMetadataAndFrames(probeSrc, {
        captureFrames: true,
        maxFrameWidth: 480,
      });

      const aspect = formatRefAspect(meta.width, meta.height, meta.durationSec);
      let traits = buildDefaultCustomTraits(finalTitle, finalNote, aspect);
      let subtitle = mode === 'file' ? 'Unggahan Lokal' : 'Tautan Eksternal';
      let promptDigest = `${shortLabel} (${finalTitle} - ${finalTheme}): ${finalNote || 'ikuti komposisi, tempo potongan, pencahayaan, dan gaya visual video referensi ini'}. Format ${aspect}.`;
      let analyzedLabel: string | undefined;

      if (autoAnalyze && meta.frames.length > 0) {
        setStatusText('Menganalisis DNA gaya visual dengan AI...');
        const aiRes = await analyzeReferenceFramesWithAi({
          name: finalTitle,
          durationSec: meta.durationSec,
          width: meta.width,
          height: meta.height,
          note: finalNote,
          frames: meta.frames,
        });
        if (aiRes) {
          traits = aiRes.traits;
          promptDigest = aiRes.promptDigest;
          subtitle = aiRes.subtitle;
          analyzedLabel = aiRes.engineLabel;
        }
      }

      const record: CustomCartoonRefRecord = {
        id,
        shortLabel,
        title: finalTitle,
        subtitle,
        themeTag: finalTheme,
        aspect,
        sourceType: mode === 'file' ? 'upload' : 'url',
        externalUrl: mode === 'url' ? cleanUrl : undefined,
        fileName: mode === 'file' ? selectedFile?.name : undefined,
        fileSizeBytes: mode === 'file' ? selectedFile?.size : undefined,
        mimeType: mode === 'file' ? selectedFile?.type || 'video/mp4' : undefined,
        durationSec: meta.durationSec || undefined,
        width: meta.width || undefined,
        height: meta.height || undefined,
        posterDataUrl: meta.posterDataUrl,
        note: finalNote || undefined,
        traits,
        promptDigest,
        isCustom: true,
        createdAt: new Date().toISOString(),
      };

      setStatusText('Menyimpan ke pustaka referensi browser...');
      await onSaveRef(record, mode === 'file' && selectedFile ? selectedFile : undefined, analyzedLabel);

      setSelectedFile(null);
      setVideoUrl('');
      setTitle('');
      setNote('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan video referensi.');
    } finally {
      if (tempObjUrl) URL.revokeObjectURL(tempObjUrl);
      setIsProcessing(false);
      setStatusText('');
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-xl border border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            Tambah Video Referensi Kustom
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer disabled:opacity-50"
          aria-label="Tutup form unggah referensi"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode Switch */}
      <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-0.5 text-[11px]">
        <button
          type="button"
          onClick={() => {
            setMode('file');
            setError(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium cursor-pointer ${
            mode === 'file'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Upload className="w-3 h-3" />
          Unggah File
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('url');
            setError(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium cursor-pointer ${
            mode === 'url'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Link2 className="w-3 h-3" />
          Tautan URL
        </button>
      </div>

      {mode === 'file' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            pickFile(e.dataTransfer.files?.[0] || null);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-lg border-2 border-dashed px-4 py-5 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-slate-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-950/70 hover:border-emerald-500/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,.mp4,.webm,.mov,.m4v"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0] || null)}
          />
          {selectedFile ? (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                {selectedFile.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                {formatRefBytes(selectedFile.size)} · Klik untuk ganti file
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Upload className="w-5 h-5 mx-auto text-emerald-600 dark:text-emerald-400" />
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                Tarik video ke sini atau klik untuk memilih file
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                MP4, WebM, MOV, atau M4V (maks 150 MB). Disimpan lokal di browser tanpa memperbesar ukuran aplikasi.
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-700 dark:text-zinc-300">
            URL Video Langsung (HTTPS)
          </label>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://contoh.com/referensi-animasi.mp4"
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-slate-700 dark:text-zinc-300">Judul Referensi</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={64}
            placeholder="Mis: Gaya 3D Komedi Cepat"
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
          />
        </label>
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-slate-700 dark:text-zinc-300">Tag Gaya / Tema</span>
          <input
            type="text"
            value={themeTag}
            onChange={(e) => setThemeTag(e.target.value)}
            maxLength={32}
            placeholder="Mis: Aksi & Twist"
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
          />
        </label>
      </div>

      <label className="block space-y-1 text-[11px]">
        <span className="font-medium text-slate-700 dark:text-zinc-300">
          Catatan Gaya Visual & Ritme (Opsional)
        </span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={260}
          placeholder="Contoh: Warna hangat kontras tinggi, zoom punch tiap kalimat penting, potongan cepat sebelum twist..."
          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100 resize-none"
        />
      </label>

      <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 dark:text-zinc-300 cursor-pointer">
        <input
          type="checkbox"
          checked={autoAnalyze}
          onChange={(e) => setAutoAnalyze(e.target.checked)}
          className="accent-emerald-600"
        />
        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Analisis otomatis DNA visual dari frame video dengan AI</span>
      </label>

      {error && (
        <div className="rounded-md border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[11px] text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
          {statusText || 'Siap ditambahkan ke Pustaka Referensi Video.'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isProcessing}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {isProcessing ? 'Memproses...' : 'Simpan Referensi'}
          </button>
        </div>
      </div>
    </form>
  );
};
