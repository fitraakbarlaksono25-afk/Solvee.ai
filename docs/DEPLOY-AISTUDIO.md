# Panduan Sinkronisasi & Deploy Solvee ke Google AI Studio

Proyek Google AI Studio:
https://ai.studio/apps/a2dc2e0e-c753-4cf4-81c3-2473fc50099f

## 1. Membuat Paket Siap Upload (1-Klik)

Jalankan di PowerShell dari root folder Solvee:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\prepare-aistudio-sync.ps1
```

Script otomatis melakukan:
1. `npm.cmd run lint` (`tsc --noEmit`)
2. `npm.cmd run build` (`vite build`)
3. Menyaring semua secret & file besar (`.env*`, `node_modules/`, `dist/`, `.antigravity/`, `.aistudio/`, `.git/`, `data/qris-uploads/`)
4. Menghasilkan 2 arsip siap pakai di `deploy-sync/`:
   - `solvee-aistudio-patch.zip` — hanya **13 file yang diubah** (paling cepat untuk ditinjau/disinkronkan)
   - `solvee-full-clean.zip` — seluruh source code bersih siap import ke AI Studio / GitHub

> **PENTING:** Folder `deploy-sync/` otomatis diabaikan oleh `.gitignore` sehingga tidak pernah ikut ter-commit.

---

## 2. Opsi A — Sinkronisasi via GitHub (Direkomendasikan untuk Rutin)

### a. Install Git & GitHub CLI (sekali saja)
```powershell
winget install --id Git.Git -e --source winget
winget install --id GitHub.cli -e --source winget
```
Tutup dan buka ulang PowerShell setelah instalasi.

### b. Hubungkan repo lokal ke GitHub (sekali saja)
```powershell
cd C:\Users\Akbar\antigravity\Solvee
git init
git branch -M main
git add .
git commit -m "chore: initial Solvee sync"
gh auth login
gh repo create solvee-app --private --source=. --remote=origin --push
```
*(Ganti `solvee-app` dengan nama repo Anda jika repo sudah ada, lalu pakai `git remote add origin https://github.com/<USER>/<REPO>.git` dan `git push -u origin main`.)*

### c. Hubungkan repo di Google AI Studio
Buka proyek Solvee di AI Studio -> sambungkan ke repository GitHub tersebut -> setiap kali ada perubahan lokal, cukup jalankan:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\prepare-aistudio-sync.ps1 -PushGitHub
```
Lalu klik **Sync / Deploy / Publish** di Google AI Studio.

---

## 3. Opsi B — Sinkronisasi Langsung ke Google AI Studio (Tanpa Git)

1. Ekstrak `deploy-sync/solvee-aistudio-patch.zip` (atau buka folder `deploy-sync/solvee-changed-files/`).
2. Buka `https://ai.studio/apps/a2dc2e0e-c753-4cf4-81c3-2473fc50099f` di tab **Code**.
3. Perbarui/ganti **13 file** berikut:
   - `package.json`
   - `vite.config.ts`
   - `server.ts`
   - `src/App.tsx`
   - `src/components/ErrorBoundary.tsx`
   - `src/components/StudioPage.tsx`
   - `src/components/DemoTradingWorkspace.tsx`
   - `src/components/BullishAssetTable.tsx`
   - `src/components/TradeCalculatorPanel.tsx`
   - `src/components/LivePulseBar.tsx`
   - `src/lib/firebase.ts`
   - `src/utils/tradeMath.ts`
   - `src/utils/siteControl.ts`
4. Klik **Run / Preview** di AI Studio untuk verifikasi.
5. Klik **Deploy / Publish** agar perubahan live ke pengguna publik.

*(Jika AI Studio menyediakan import ZIP penuh, gunakan `deploy-sync/solvee-full-clean.zip`.)*

---

## 4. Checklist Secrets di Google AI Studio (Wajib Dicek Sebelum Publish)

Pastikan variabel berikut diatur lewat panel **Secrets / Environment Variables** di AI Studio (JANGAN pernah di-commit ke Git):

- `GEMINI_API_KEY` (opsional, fallback Gemini)
- `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `POLLINATIONS_API_KEY`, `GITHUB_TOKEN` (opsional, AI pool)
- `MIDTRANS_SERVER_KEY` & `MIDTRANS_CLIENT_KEY`
- `MIDTRANS_IS_PRODUCTION` -> **WAJIB bernilai `true` atau `false`** (saat ini di `.env` lokal nilainya tidak valid / bukan boolean)
- `STRIPE_SECRET_KEY` -> **ganti dengan live/test key asli** jika mengaktifkan Stripe (saat ini di `.env` lokal masih nilai dummy)
- `APP_URL` -> URL publik website Solvee Anda

---

## 5. Catatan CLI Tambahan (Opsional jika suatu saat pindah ke Firebase/Cloud Run)

- Firebase CLI: `npm.cmd install -g firebase-tools`
- Google Cloud CLI: `winget install --id Google.CloudSDK -e`
