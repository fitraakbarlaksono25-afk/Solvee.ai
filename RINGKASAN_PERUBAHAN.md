# Ringkasan Perubahan — Halaman Analitik Bola & Parlay

Arsip ini berisi seluruh file penciptaan dan perubahan untuk halaman khusus admin **Analitik Bola & Parlay** (`/#probabilitas`), siap diimpor atau disalin ke project remix Solvee.

## Daftar File
1. `src/components/RiskProbabilityLabPage.tsx` (file halaman utama — baru)
   - Pencarian statistik live dengan auto-fill parameter laga & laporan ringkas (form 5 laga, H2H, catatan tren, sumber resmi ESPN yang bisa diklik).
   - 4 contoh skenario cepat yang bebas diedit manual.
   - 4 tab analitik interaktif:
     - **Pasar & Value (Single Bet)**: 1X2, Over/Under 2.5, BTTS, Double Chance, Draw No Bet, fair odds, edge no-vig, EV%, referensi Kelly ¼×, dan tombol `+ Parlay`.
     - **Matriks Skor 7×7**: Heatmap probabilitas skor `0–6` vs `0–6` interaktif & distribusi gol per tim.
     - **O/U & Asian Handicap**: Garis Over/Under `0.5–4.5` & Asian Handicap `-1.5` s.d. `+1.5` lengkap dengan peluang win/push/loss.
     - **Slip Parlay & Uji Stres**: Builder multi-leg tersimpan di `localStorage`, input modal tiket, tambah leg manual, margin majemuk (compound vig), peringatan korelasi, EV tiket, dan simulasi 30 tiket.
2. `src/utils/footballAnalyticsMath.ts` (engine matematika — baru)
   - Model Poisson + penyesuaian skor rendah Dixon-Coles, perhitungan market implied/no-vig/EV/Kelly, serta kalkulator parlay & simulasi varians.
3. `src/utils/i18n.tsx` (diubah)
   - Menambahkan/memperbarui label `nav.riskProb` (`Analitik Bola & Parlay` / `Football & Parlay Lab`).
4. `src/App.tsx` (diubah)
   - Menambahkan route `#probabilitas` / `#risk-prob` / `#ev`, lazy import `RiskProbabilityLabPage`, judul halaman, item menu sidebar khusus admin, dan gate akses `isAdmin && user`.
5. `server.ts` (diubah)
   - Menambahkan endpoint khusus admin `POST /api/admin/football-analyze` (terproteksi `verifyAdminBearer(req)`).
   - Mengambil statistik live tanpa kuota dari **API publik resmi ESPN Soccer** untuk 12 liga utama (`ita.1`, `eng.1`, `esp.1`, `ger.1`, `fra.1`, `idn.1`, `ned.1`, `por.1`, `eng.2`, `sco.1`, `usa.1`, `uefa.champions`), termasuk hasil 10 laga terakhir, blend kandang/tandang, form 5 laga, H2H musim ini, jadwal berikutnya, dan odds DraftKings bila tersedia di scoreboard ESPN.

## Dependensi yang Digunakan
- Tidak memerlukan paket npm baru dan tidak memerlukan perubahan skema Firestore atau `firestore.rules`.
- Menggunakan `getCurrentUserAuthHeaders()` dari `src/lib/firebase.ts` yang sudah ada di project.
- Tidak memerlukan kuota pencarian Gemini untuk pengambilan data laga (menggunakan API publik ESPN secara langsung).

## Cara Impor ke Remix Project
1. Ekstrak seluruh isi zip ke root project remix (pertahankan struktur folder `src/` dan `server.ts`).
2. Jika `src/App.tsx`, `src/utils/i18n.tsx`, atau `server.ts` di project remix Anda sudah memiliki perubahan lokal lain, gabungkan hanya bagian terkait `risk-prob` / `RiskProbabilityLabPage` / `/api/admin/football-analyze`.
3. Jalankan `npm run build` dan `npm run lint` lalu restart dev server.
