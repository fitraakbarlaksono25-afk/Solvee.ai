import type { KnowledgeEntry } from '../types/trading';

export type KnowledgeSeedInput = Omit<KnowledgeEntry, 'createdByUid' | 'createdAt' | 'updatedAt'>;

export const BULLSCOPE_KNOWLEDGE_SEED: KnowledgeSeedInput[] = [
  {
    id: 'kb_seed_quant_statarb',
    category: 'Quant & StatArb',
    agentIds: ['alpha_quant'],
    title: 'Statistical Arbitrage, Cointegration & Z-Score Pair Trading (BTC/ETH)',
    keywords: ['z-score', 'pair trading', 'cointegration', 'statarb', 'spread', 'btc', 'eth', 'mean reversion', 'kuantitatif'],
    summary: 'Panduan matematis menghitung Z-Score spread, uji kointegrasi Engle-Granger, dan eksekusi pair trading netral-pasar pada BTC/ETH maupun saham sektor sejenis.',
    insightMarkdown: `### Metodologi Pair Trading & Z-Score Spread

1. **Uji Kointegrasi (Engle-Granger / Johansen):**
   Pastikan dua aset (misal \`BTC\` dan \`ETH\`, atau \`BBCA\` dan \`BMRI\`) memiliki rasio stasioner jangka panjang menggunakan regresi OLS:
   \`Spread_t = ln(P_A,t) - β × ln(P_B,t)\`
   Nilai hedge ratio \`β\` dihitung secara rolling (misal window 60–90 hari) atau adaptif via **Kalman Filter**.

2. **Formula Z-Score Real-Time:**
   \`Z_t = (Spread_t - μ_rolling) / σ_rolling\`
   Di mana \`μ_rolling\` adalah rata-rata spread dalam lookback window (umumnya 20–30 bar pada 4H) dan \`σ_rolling\` adalah standar deviasi spread.

3. **Aturan Eksekusi Kuantitatif:**
   - **Entry Long Spread** (Long A, Short B senilai \`β\`): Ketika \`Z_t <= -2.0\` (spread terdiskon ekstrem > 2 standar deviasi).
   - **Entry Short Spread** (Short A, Long B senilai \`β\`): Ketika \`Z_t >= +2.0\`.
   - **Take Profit (Mean Reversion):** Saat \`Z_t\` kembali menyentuh \`0.0\` atau \`±0.2\`.
   - **Stop-Loss Structural Break:** Cut-loss otomatis jika \`|Z_t| >= 3.5\` untuk menghindari kerugian saat hubungan kointegrasi patah.`,
    actionableTips: [
      'Gunakan Half-Life of Mean Reversion (Ornstein-Uhlenbeck) untuk memilih lookback period yang presisi.',
      'Perhitungkan biaya taker fee 2 sisi + funding rate perpetual agar alpha tidak tergerus.',
      'Uji di Quant Lab dengan strategi Mean Reversion Z-Score sebelum eksekusi real.'
    ],
    relatedSymbols: ['BTCUSDT', 'ETHUSDT', 'BBCA.JK', 'BMRI.JK'],
    suggestedActionType: 'open_quant',
    suggestedActionSymbol: 'ETHUSDT',
    suggestedActionLabel: 'Uji Strategi di Quant Lab',
    source: 'Solvee Quant Desk Research',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_quant_regime',
    category: 'Quant & StatArb',
    agentIds: ['alpha_quant', 'risk_sentinel'],
    title: 'Deteksi Rezim Volatilitas Pasar (ATR, Bollinger Bandwidth & Volatility Clustering)',
    keywords: ['volatilitas', 'rezim', 'regime', 'atr', 'bollinger', 'garch', 'indikator', 'kuantitatif', 'volatility'],
    summary: 'Cara mengidentifikasi pergeseran rezim pasar (Low-Vol Compression vs High-Vol Expansion) agar strategi trend-following dan mean-reversion tidak salah fase.',
    insightMarkdown: `### Deteksi Rezim Volatilitas Institusional

Pasar finansial bergerak dalam rezim yang saling berganti (**Volatility Clustering**): periode tenang selalu diikuti ledakan volatilitas, dan sebaliknya.

1. **ATR Percentile Rank (ATR-PR):**
   Bandingkan \`ATR(14)\` saat ini terhadap distribusi ATR selama 100–252 periode terakhir.
   - **Low-Vol Regime (< 25th percentile):** Pasar dalam kompresi/akumulasi. Strategi *breakout* memiliki rasio Risk:Reward tertinggi, sementara *scalping* memiliki range sempit.
   - **High-Vol Regime (> 80th percentile):** Pasar sedang ekspansi/panik. Kurangi ukuran posisi sebesar 40–50% dan lebarkan stop-loss berbasis \`2.0 × ATR\`.

2. **Bollinger Bandwidth (BBW) & Hurst Exponent:**
   - \`BBW = (UpperBand - LowerBand) / MiddleBand\`. Ketika BBW menyentuh titik terendah 6 bulan (*Squeeze*), bersiaplah untuk ekspansi tren besar.
   - **Hurst Exponent (H):** \`H > 0.55\` menandakan pasar *trending* (gunakan Momentum/Breakout); \`H < 0.45\` menandakan *mean-reverting* (gunakan Z-Score/RSI Rebound).`,
    actionableTips: [
      'Filter sinyal Mean Reversion agar HANYA aktif saat ADX < 25 atau Hurst < 0.50.',
      'Aktifkan Volatility-Adjusted Position Sizing agar risiko dolar per trade tetap konstan.',
      'Pantau tab Regime & Risk Matrix di halaman Quant Lab untuk melihat status rezim terkini.'
    ],
    relatedSymbols: ['BTCUSDT', 'SOLUSDT', 'NVDA'],
    suggestedActionType: 'open_quant',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Buka Regime Matrix di Quant Lab',
    source: 'Solvee Quant Desk Research',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_quant_drawdown',
    category: 'Quant & StatArb',
    agentIds: ['alpha_quant', 'risk_sentinel'],
    title: 'Mengukur Maximum Drawdown, Value at Risk (VaR 95%) & Monte Carlo Stress Test',
    keywords: ['drawdown', 'maximum drawdown', 'var', 'value at risk', 'monte carlo', 'sharpe', 'sortino', 'profit factor'],
    summary: 'Panduan menghitung VaR 95%, Expected Shortfall (CVaR), dan simulasi Monte Carlo 1.000 jalur untuk memastikan ketahanan modal jangka panjang.',
    insightMarkdown: `### Metrik Risiko Kuantitatif Wajib Trader Profesional

1. **Maximum Drawdown (MDD):**
   Mengukur penurunan persentase terbesar dari puncak ekuitas (*Peak*) ke lembah terdalam (*Trough*) sebelum mencetak rekor tertinggi baru:
   \`MDD = (Trough_Equity - Peak_Equity) / Peak_Equity × 100%\`
   *Ingat matematika asimetris:* Drawdown 50% membutuhkan keuntungan +100% hanya untuk balik modal (BEP).

2. **Value at Risk (VaR 95%) & Conditional VaR (CVaR):**
   - **Historical VaR 95%:** Urutkan return harian dari terburuk ke terbaik; ambil persentil ke-5. Artinya ada probabilitas 5% kerugian harian akan melampaui angka tersebut.
   - **Parametric VaR:** \`VaR_95 = μ - 1.645 × σ\` (atau \`1.65 × σ\` untuk distribusi normal).
   - **CVaR (Expected Shortfall):** Rata-rata kerugian pada skenario 5% terburuk (mengukur ekor distribusi *fat-tail* kripto).

3. **Simulasi Monte Carlo (Bootstrapping):**
   Acak urutan hasil trade historis sebanyak 500–1.000 kali untuk melihat **95th Percentile Worst-Case Drawdown**. Jangan pernah menaikkan leverage jika MDD Monte Carlo 95% melebihi batas toleransi psikologis Anda (>25%).`,
    actionableTips: [
      'Targetkan Sharpe Ratio > 1.5 dan Sortino Ratio > 2.0 untuk sistem yang layak dijalankan.',
      'Gunakan Circuit Breaker: hentikan trading otomatis jika drawdown harian menyentuh 2× VaR 95%.',
      'Jalankan tab Monte Carlo di Quant Lab Solvee untuk melihat kurva probabilitas ekuitas Anda.'
    ],
    relatedSymbols: ['BTCUSDT', 'ETHUSDT', 'XAUUSD'],
    suggestedActionType: 'open_quant',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Jalankan Monte Carlo di Quant Lab',
    source: 'Solvee Risk Engineering',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_quant_walkforward',
    category: 'Quant & StatArb',
    agentIds: ['alpha_quant'],
    title: 'Walk-Forward Optimization & Pencegahan Curve-Fitting (Overfitting Bias)',
    keywords: ['walk-forward', 'backtest', 'overfitting', 'curve fitting', 'out of sample', 'in sample', 'optimasi'],
    summary: 'Cara menguji kestabilan parameter strategi kuantitatif menggunakan pembagian In-Sample dan Out-of-Sample agar performa live tidak anjlok.',
    insightMarkdown: `### Mencegah Jebakan Backtest Sempurna (Overfitting)

Backtest dengan Sharpe 4.0 sering kali gagal saat live karena **Data-Snooping Bias** dan **Degrees of Freedom** berlebih.

1. **Protokol Walk-Forward Analysis (WFA):**
   - Bagi data historis menjadi beberapa segmen bergulir, misal **70% In-Sample (Optimasi)** dan **30% Out-of-Sample (Validasi Murni)**.
   - Geser jendela waktu ke depan (*rolling window*) dan gabungkan hanya hasil *Out-of-Sample* untuk menilai performa sejati.
   - Hitung **Walk-Forward Efficiency (WFE):** \`Return_OOS / Return_IS\`. Strategi sehat memiliki \`WFE >= 50%\`.

2. **Aturan Parameter Sederhana:**
   - Hindari memiliki lebih dari 3–4 parameter bebas (*lookback*, threshold, multiplier).
   - Parameter harus membentuk **plateau performa** (jika EMA 20 bagus, EMA 18 dan EMA 22 juga harus tetap profit). Jika profit hanya muncul di satu angka spesifik (misal RSI 13.4), itu tanda kuat overfitting.`,
    actionableTips: [
      'Selalu masukkan asumsi slippage realistis (0.05% - 0.15%) dan biaya komisi dua arah.',
      'Gunakan fitur AI Quant Audit di Quant Lab untuk mengevaluasi risiko overfitting strategi Anda.',
      'Uji strategi yang sama pada minimal 3 aset berbeda dalam kelas aset serupa.'
    ],
    relatedSymbols: ['ETHUSDT', 'SOLUSDT', 'AAPL'],
    suggestedActionType: 'open_quant',
    suggestedActionSymbol: 'ETHUSDT',
    suggestedActionLabel: 'Audit Strategi di Quant Lab',
    source: 'Solvee Quant Desk Research',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_smc_liquidity',
    category: 'Price Action & SMC',
    agentIds: ['price_action'],
    title: 'Institutional Liquidity Pool, Stop Hunt & Liquidity Sweep Setup',
    keywords: ['liquidity', 'liquidity pool', 'smc', 'smart money', 'stop hunt', 'sweep', 'equal highs', 'equal lows', 'chart'],
    summary: 'Memetakan lokasi stop-loss ritel (Equal Highs/Lows, Swing High/Low) yang menjadi target likuiditas institusi dan cara entry setelah Liquidity Sweep.',
    insightMarkdown: `### Peta Likuiditas Institusional (Smart Money Concepts)

Institusi besar membutuhkan likuiditas lawan arah (*counterparty liquidity*) untuk mengisi order berukuran jutaan dolar tanpa memicu slippage ekstrem.

1. **Di Mana Letak Institutional Liquidity Pool?**
   - **BSL (Buy-Side Liquidity):** Berada tepat di atas *Equal Highs (EQH)*, puncak trendline, dan *Previous Day/Week High (PDH/PWH)* — tempat berkumpulnya stop-loss trader short dan buy-stop breakout ritel.
   - **SSL (Sell-Side Liquidity):** Berada tepat di bawah *Equal Lows (EQL)* dan *Previous Day/Week Low (PDL/PWL)* — tempat berkumpulnya stop-loss trader long.

2. **Pola Entry "Turtle Soup / Liquidity Sweep":**
   - Harga menembus level EQH/EQL dengan *wick* (ekor candle) tajam, memicu stop-loss ritel.
   - Candle ditutup kembali masuk ke dalam range (*Rejection / Fakeout*).
   - Tunggu **Market Structure Shift (MSS / ChoCH)** di timeframe lebih rendah (misal 4H sweep → konfirmasi di 15m) disertai **Displacement** (candle impulsif bervolume besar) dan **Fair Value Gap (FVG)** untuk entry.`,
    actionableTips: [
      'Jangan menaruh stop-loss tepat di angka bulat atau tepat di garis support/resistance kasat mata.',
      'Gunakan drawing tools di halaman Trading Live (Trendline, Horizontal Ray, Fibo) untuk menandai PDH/PDL dan EQH/EQL.',
      'Konfirmasi sweep paling akurat terjadi di sesi pembukaan London dan New York.'
    ],
    relatedSymbols: ['BTCUSDT', 'XAUUSD', 'EURUSD'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Tandai Likuiditas di Chart Live',
    source: 'Solvee Price Action Desk',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_smc_orderblock',
    category: 'Price Action & SMC',
    agentIds: ['price_action'],
    title: 'Konfirmasi Validitas Bullish Order Block & Fair Value Gap (FVG) Rebalancing',
    keywords: ['order block', 'ob', 'fvg', 'fair value gap', 'breakout', 'imbalance', 'smc', 'bos', 'choch'],
    summary: 'Kriteria objektif membedakan Order Block valid vs jebakan, peran Fair Value Gap (Imbalance), dan strategi entry mitigasi beresiko rendah.',
    insightMarkdown: `### Anatomi Bullish Order Block (OB) yang Valid

Tidak semua candle merah sebelum kenaikan adalah Order Block yang layak di-entry. Gunakan 4 filter validasi ketat ini:

1. **4 Syarat Mutlak Order Block Valid:**
   - **Liquidity Sweep:** Candle OB atau area sekitarnya terlebih dahulu menyapu likuiditas (*low* sebelumnya).
   - **Displacement & Imbalance (FVG):** Terjadi dorongan harga naik yang sangat agresif meninggalkan celah **Fair Value Gap (FVG)** antara *high* candle ke-1 dan *low* candle ke-3.
   - **Break of Structure (BOS):** Pergerakan naik tersebut berhasil menembus dan *close* di atas struktur *swing high* sebelumnya.
   - **Unmitigated (Fresh):** Area OB tersebut belum pernah disentuh ulang (*retested*) oleh harga setelah BOS terjadi.

2. **Eksekusi Optimal Trade Entry (OTE):**
   - Pasang limit order di batas atas OB (*Proximal Line*) atau di titik keseimbangan 50% FVG (*Consequent Encroachment*).
   - Letakkan Stop Loss beberapa tick di bawah *Distal Line* (ekor terendah OB) untuk mendapatkan rasio R:R 1:3 hingga 1:5.`,
    actionableTips: [
      'Prioritaskan Order Block yang berada di zona Discount (< 50% Fibonacci range swing terbaru).',
      'Jika harga menembus OB tanpa memantul, area tersebut berbalik menjadi Breaker Block untuk setup berlawanan.',
      'Latih penandaan Order Block langsung dengan kotak persegi di chart Trading Live Solvee.'
    ],
    relatedSymbols: ['BTCUSDT', 'ETHUSDT', 'NVDA'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'ETHUSDT',
    suggestedActionLabel: 'Gambar Order Block di Trading Live',
    source: 'Solvee Price Action Desk',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_wyckoff_cycle',
    category: 'Price Action & SMC',
    agentIds: ['price_action', 'onchain_whale'],
    title: 'Fase Akumulasi & Distribusi Wyckoff pada Kripto & Saham Big-Cap',
    keywords: ['wyckoff', 'akumulasi', 'accumulation', 'distribusi', 'spring', 'sos', 'phase', 'volume'],
    summary: 'Mengenali 5 fase Skema Akumulasi Wyckoff (Phase A–E), cara menangkap Spring sebagai titik entry institusional, dan mendeteksi sinyal distribusi puncak.',
    insightMarkdown: `### Membaca Jejak Composite Operator ala Richard Wyckoff

Institusi mengakumulasi aset secara diam-diam di dalam *Trading Range* agar harga tidak melonjak terlalu cepat sebelum muatan penuh.

1. **5 Fase Akumulasi Wyckoff:**
   - **Phase A (Stopping Action):** Selling Climax (SC) dengan volume raksasa diikuti Automatic Rally (AR) dan Secondary Test (ST). Penurunan mulai tertahan.
   - **Phase B (Building a Cause):** Harga bergerak sideways. Volume cenderung mengecil saat turun dan membesar saat naik (penyerapan suplai).
   - **Phase C (The Spring):** Harga turun menembus support Phase A/B sebentar untuk menyingkirkan *weak hands*, lalu berbalik naik cepat dengan volume tinggi. **Ini entry terbaik dengan risiko terkecil.**
   - **Phase D (Sign of Strength - SOS):** Breakout menembus resistance dengan volume besar, diikuti *Last Point of Support (LPS)* yang membentuk Higher Low.
   - **Phase E (Markup):** Tren naik utama dimulai keluar dari area akumulasi.

2. **Tanda Bahaya Distribusi (UTAD):**
   Waspadai *Upthrust After Distribution (UTAD)*: harga menembus ATH/resistance baru dengan volume besar namun gagal bertahan dan langsung turun tajam kembali ke dalam range.`,
    actionableTips: [
      'Gunakan indikator Volume dan RSI Divergence di Phase C (Spring) untuk konfirmasi kelelahan seller.',
      'Hindari agresif buy di tengah Phase B karena sering terjadi fakeout dua arah.',
      'Bandingkan pola Wyckoff dengan On-Chain Exchange Outflow untuk validasi akumulasi.'
    ],
    relatedSymbols: ['BTCUSDT', 'SOLUSDT', 'BBCA.JK'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Analisa Chart Wyckoff di Live',
    source: 'Solvee Market Structure Archive',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_macro_fed_rates',
    category: 'Makroekonomi',
    agentIds: ['macro_globetrotter'],
    title: 'Kebijakan Suku Bunga The Fed (FOMC), Real Yield & Dampak ke Emas & Kripto',
    keywords: ['fed', 'fomc', 'suku bunga', 'inflasi', 'cpi', 'pce', 'emas', 'gold', 'bitcoin', 'makro', 'yield'],
    summary: 'Mekanisme transmisi suku bunga Federal Reserve, US Real Yield (TIPS 10Y), dan dot-plot FOMC terhadap valuasi Bitcoin, emas, serta saham teknologi.',
    insightMarkdown: `### Mekanisme Likuiditas Global & Kebijakan The Fed

Harga aset berisiko (*Risk-On Assets*) sangat sensitif terhadap ekspektasi likuiditas dolar global yang dikendalikan oleh Federal Reserve.

1. **Dampak Siklus Suku Bunga & Dot-Plot FOMC:**
   - **Dovish Pivot / Rate Cut Cycle:** Penurunan suku bunga menurunkan biaya pinjaman (*cost of capital*), mendorong investor keluar dari Money Market Fund menuju saham pertumbuhan (Nasdaq) dan kripto (BTC/Altcoins).
   - **Hawkish Pause / Hike:** Suku bunga tinggi berkepanjangan menaikkan imbal hasil obligasi bebas risiko (US Treasury), menekan valuasi P/E saham teknologi.

2. **Kunci Emas (XAU/USD): US 10Y Real Yield:**
   - Emas tidak memberikan kupon/dividen, sehingga pesaing utamanya adalah **Real Yield** (\`Nominal 10Y Yield - Ekspektasi Inflasi\`).
   - Saat *Real Yield* turun atau *Fiscal Deficit* AS membengkak (*fiscal dominance*), emas dan Bitcoin menjadi aset pelindung nilai utama terhadap devaluasi mata uang fiat.`,
    actionableTips: [
      'Pantau Core PCE dan Non-Farm Payrolls (NFP) setiap awal bulan sebagai indikator awal sikap FOMC.',
      'Perhatikan perbedaan antara keputusan suku bunga aktual vs nada konferensi pers Ketua Fed (Forward Guidance).',
      'Cek kalender makro & fundamental emas di halaman Laporan & Makro Solvee.'
    ],
    relatedSymbols: ['XAUUSD', 'BTCUSDT', 'NVDA'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'XAUUSD',
    suggestedActionLabel: 'Buka Fundamental Makro & Emas',
    source: 'Solvee Global Macro Desk',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_macro_dxy_corr',
    category: 'Makroekonomi',
    agentIds: ['macro_globetrotter', 'price_action'],
    title: 'Korelasi DXY (Indeks Dolar AS), Yield Obligasi & Reli Bursa Saham Global',
    keywords: ['dxy', 'dolar', 'usd', 'korelasi', 'ihsg', 'rupiah', 'nasdaq', 'sp500', 'makro'],
    summary: 'Memahami korelasi terbalik DXY terhadap pasar negara berkembang (IHSG), EUR/USD, emas, dan kripto, serta cara mendeteksi divergensi makro.',
    insightMarkdown: `### DXY sebagai Barometer Likuiditas Dunia

Indeks Dolar AS (**DXY**) mengukur kekuatan USD terhadap sekeranjang 6 mata uang utama dunia (EUR 57.6%, JPY 13.6%, GBP 11.9%, CAD, SEK, CHF).

1. **Korelasi Terbalik (Inverse Correlation):**
   - **DXY Melemah (< 102–100):** Kondisi likuiditas global melonggar. Arus modal asing (*Foreign Inflow*) mengalir deras ke pasar *Emerging Markets* termasuk **IHSG (Saham Indonesia)**, serta mendongkrak **Crypto** dan **Komoditas**.
   - **DXY Menguat Tajam (> 105):** Terjadi pengetatan likuiditas dolar. Mata uang Asia (termasuk IDR) tertekan, memicu aksi jual asing di saham blue-chip dan koreksi pada aset berisiko.

2. **Trik Membaca Divergensi Makro:**
   Jika DXY mencetak *Higher High* namun **Bitcoin** atau **Emas** menolak turun dan tetap bertahan di support, itu sinyal kekuatan permintaan struktural (*Relative Strength*) yang sangat bullish begitu DXY mulai berbalik turun.`,
    actionableTips: [
      'Selalu cek tren DXY harian sebelum mengambil posisi besar di Crypto, Emas, atau Saham Blue-Chip IDX.',
      'Perhatikan pergerakan USD/JPY karena Carry Trade Yen sering memicu gejolak likuiditas mendadak.',
      'Pantau aliran berita makro terbaru melalui tab Berita Pasar Solvee.'
    ],
    relatedSymbols: ['EURUSD', 'XAUUSD', 'BBCA.JK'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'BBCA.JK',
    suggestedActionLabel: 'Lihat Dampak Makro di Laporan',
    source: 'Solvee Global Macro Desk',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_macro_oil_geopolitik',
    category: 'Makroekonomi',
    agentIds: ['macro_globetrotter'],
    title: 'Dinamika Harga Minyak Mentah (WTI/Brent), Kebijakan OPEC+ & Risiko Geopolitik',
    keywords: ['minyak', 'oil', 'wti', 'brent', 'opec', 'geopolitik', 'inflasi', 'energi', 'komoditas'],
    summary: 'Analisis supply-demand energi global, dampak pemangkasan kuota OPEC+, risiko rantai pasok geopolitik terhadap inflasi dan sektor energi.',
    insightMarkdown: `### Geopolitik Energi & Transmisi Inflasi

Minyak mentah (WTI & Brent) adalah penggerak utama inflasi headline dunia dan biaya logistik industri.

1. **Pilar Penentu Harga Minyak:**
   - **Kuota Produksi OPEC+:** Pemangkasan suplai sukarela menjaga lantai harga (*price floor*), sedangkan peningkatan produksi AS (Permian Basin) bertindak sebagai penyeimbang.
   - **Premi Risiko Geopolitik:** Konflik di Timur Tengah atau gangguan jalur pelayaran (Selat Hormuz / Laut Merah) langsung memicu lonjakan volatilitas jangka pendek (*Risk Premium*).
   - **Data Inventori Mingguan (EIA):** Penurunan stok minyak komersial AS di luar ekspektasi menandakan permintaan industri dan transportasi yang solid.

2. **Efek Domino ke Pasar Saham:**
   Kenaikan harga minyak yang terlalu ekstrem (> $95–$100/barel) berisiko memicu **Inflasi Kedua**, membuat bank sentral menunda penurunan suku bunga (buruk untuk saham tech, namun menguntungkan emiten energi/komoditas).`,
    actionableTips: [
      'Amati spread antara harga kontrak futures bulan depan vs 6 bulan ke depan (Backwardation menandakan suplai fisik ketat).',
      'Gunakan aset energi sebagai lindung nilai (*hedge*) saat ketegangan geopolitik meningkat.',
      'Periksa data fundamental komoditas energi di halaman Laporan & Makro.'
    ],
    relatedSymbols: ['CL=F', 'XOM', 'ADRO.JK'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'XOM',
    suggestedActionLabel: 'Analisa Sektor Energi & Komoditas',
    source: 'Solvee Commodity Research',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_forensic_piotroski',
    category: 'Forensik Keuangan',
    agentIds: ['forensic_ledger'],
    title: 'Menghitung Piotroski F-Score (0–9) untuk Menilai Kekuatan Fundamental Emiten',
    keywords: ['piotroski', 'f-score', 'fundamental', 'laporan keuangan', 'perbankan', 'emiten', 'tbk', 'roa', 'roe', 'saham'],
    summary: 'Panduan lengkap 9 kriteria Piotroski F-Score untuk menyaring emiten Tbk dan global berkualitas tinggi serta menghindari value trap.',
    insightMarkdown: `### Skor Piotroski F-Score (Skala 0–9)

Dikembangkan oleh Prof. Joseph Piotroski, skor ini menilai 3 pilar kesehatan keuangan perusahaan menggunakan **9 poin biner (1 atau 0)**:

1. **Profitabilitas (Maksimal 4 Poin):**
   - **ROA > 0:** Laba bersih positif tahun berjalan (+1).
   - **Operating Cash Flow (OCF) > 0:** Arus kas operasi positif (+1).
   - **ΔROA > 0:** ROA tahun ini lebih tinggi daripada tahun lalu (+1).
   - **Accruals (OCF > Net Income):** Arus kas operasi lebih besar dari laba akuntansi, menandakan kualitas laba riil (+1).

2. **Leverage, Likuiditas & Sumber Dana (Maksimal 3 Poin):**
   - **ΔLeverage <= 0:** Rasio utang jangka panjang terhadap aset menurun (+1).
   - **ΔCurrent Ratio > 0:** Likuiditas jangka pendek membaik (+1).
   - **Tidak Ada Dilusi Saham:** Tidak menerbitkan saham baru (*rights issue* dilutif) tahun ini (+1).

3. **Efisiensi Operasional (Maksimal 2 Poin):**
   - **ΔGross Margin > 0:** Margin laba kotor meningkat (+1).
   - **ΔAsset Turnover > 0:** Efisiensi perputaran aset menghasilkan pendapatan naik (+1).

**Interpretasi:** Skor **7–9** = Fundamental Sangat Kuat (*Value Winner*); Skor **0–3** = Berisiko tinggi / *Value Trap*.`,
    actionableTips: [
      'Untuk emiten perbankan (seperti BBCA, BBRI, BMRI), fokus pada NIM, CASA Ratio, NPL Gross/Net, dan ROE daripada Current Ratio.',
      'Selalu bandingkan Laba Bersih dengan Arus Kas Operasi (CFO) untuk memastikan kas benar-benar masuk.',
      'Cek skor Piotroski & Altman Z otomatis untuk emiten IDX & US di halaman Laporan & Makro.'
    ],
    relatedSymbols: ['BBCA.JK', 'BBRI.JK', 'BMRI.JK', 'AAPL'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'BBCA.JK',
    suggestedActionLabel: 'Cek F-Score di Laporan Keuangan',
    source: 'Solvee Forensic Accounting',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_forensic_beneish',
    category: 'Forensik Keuangan',
    agentIds: ['forensic_ledger'],
    title: 'Deteksi Manipulasi Laba (Beneish M-Score) & Red Flags Laporan Keuangan',
    keywords: ['beneish', 'm-score', 'manipulasi', 'laba', 'red flags', 'forensik', 'akuntansi', 'piutang', 'audit'],
    summary: 'Cara mengenali potensi rekayasa laporan keuangan menggunakan Beneish M-Score, lonjakan piutang tak wajar, dan perubahan kebijakan akuntansi.',
    insightMarkdown: `### Forensik Laporan Keuangan: Mendeteksi Rekayasa Laba

Perusahaan yang bermasalah sering memoles laba akuntansi (*creative accounting*) sebelum harga sahamnya ambruk.

1. **8 Rasio Kunci Beneish M-Score:**
   Jika skor **M-Score > -1.78**, terdapat probabilitas statistik perusahaan melakukan manipulasi laba:
   - **DSRI (Days Sales in Receivables Index):** Piutang tumbuh jauh lebih cepat daripada pendapatan (indikasi pencatatan pendapatan fiktif/*channel stuffing*).
   - **GMI (Gross Margin Index):** Margin kotor menyusut, memberi tekanan pada manajemen untuk memanipulasi angka lain.
   - **AQI (Asset Quality Index):** Peningkatan aset tak berwujud atau aset ditangguhkan yang tidak produktif (*kapitlisasi beban*).
   - **TATA (Total Accruals to Total Assets):** Laba bersih tinggi tetapi kas operasi (CFO) negatif berturut-turut.

2. **Checklist Red Flags Cepat:**
   - Laba naik tajam namun **Free Cash Flow (FCF)** negatif 3 tahun beruntun.
   - Pergantian auditor eksternal secara mendadak sebelum rilis laporan tahunan.
   - Peningkatan transaksi pihak berelasi (*Related Party Transactions*) tanpa justifikasi bisnis jelas.`,
    actionableTips: [
      'Gunakan rasio Cash Conversion = Operating Cash Flow / Net Income. Angka ideal > 0.85x.',
      'Hindari emiten dengan pertumbuhan utang jangka pendek lebih cepat dari pertumbuhan pendapatan.',
      'Bandingkan rasio utang dan arus kas peer-group di fitur Peer Comparison halaman Laporan & Makro.'
    ],
    relatedSymbols: ['TLKM.JK', 'ASII.JK', 'MSFT'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'TLKM.JK',
    suggestedActionLabel: 'Audit Laporan di Halaman Laporan',
    source: 'Solvee Forensic Accounting',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_forensic_altman_liq',
    category: 'Forensik Keuangan',
    agentIds: ['forensic_ledger'],
    title: 'Menilai Likuiditas Jangka Pendek, Working Capital & Altman Z-Score Kebangkrutan',
    keywords: ['altman', 'z-score', 'likuiditas', 'working capital', 'current ratio', 'fcf', 'free cash flow', 'solvabilitas'],
    summary: 'Panduan mengukur ketahanan neraca melalui Working Capital, Quick Ratio, Interest Coverage Ratio, dan batas aman Altman Z-Score (> 2.99).',
    insightMarkdown: `### Uji Ketahanan Neraca & Solvabilitas Perusahaan

1. **Menilai Likuiditas Jangka Pendek:**
   - **Net Working Capital (NWC):** \`Aset Lancar - Liabilitas Lancar\`. Pastikan positif dan bertumbuh seiring skala bisnis.
   - **Quick Ratio (Acid-Test):** \`(Kas + Investasi Jangka Pendek + Piutang) / Liabilitas Lancar\`. Ideal \`>= 1.0x\` karena tidak bergantung pada penjualan stok/persediaan.
   - **Interest Coverage Ratio (ICR):** \`EBIT / Beban Bunga\`. Jika \`ICR < 1.5x\`, emiten terancam gagal bayar saat suku bunga tinggi.

2. **Altman Z-Score (Model Manufaktur & Korporasi Non-Bank):**
   Menggabungkan 5 rasio (Working Capital/Assets, Retained Earnings/Assets, EBIT/Assets, Market Cap/Liabilities, Sales/Assets):
   - **Z > 2.99:** *Safe Zone* (Sehat, risiko kebangkrutan sangat rendah).
   - **1.81 <= Z <= 2.99:** *Grey Zone* (Waspada, pantau restrukturisasi utang).
   - **Z < 1.81:** *Distress Zone* (Risiko gagal bayar/kebangkrutan tinggi).`,
    actionableTips: [
      'Periksa jadwal jatuh tempo utang obligasi dan rasio Net Debt / EBITDA (batas nyaman < 3.0x).',
      'Free Cash Flow Yield (\`FCF / Market Cap\`) > 5% sering menandakan saham undervalued dengan kas melimpah.',
      'Gunakan Kalkulator Valuasi DCF & Margin of Safety di halaman Laporan & Makro.'
    ],
    relatedSymbols: ['ASII.JK', 'AAPL', 'GOOGL'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'AAPL',
    suggestedActionLabel: 'Buka Valuasi & Neraca di Laporan',
    source: 'Solvee Forensic Accounting',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_onchain_inflow',
    category: 'OnChain & Whale',
    agentIds: ['onchain_whale'],
    title: 'Membaca Exchange Stablecoin Inflow vs BTC Outflow & Akumulasi Whale Wallet',
    keywords: ['whale', 'on-chain', 'onchain', 'inflow', 'outflow', 'stablecoin', 'exchange', 'akumulasi', 'btc'],
    summary: 'Interpretasi aliran dana on-chain: mengapa lonjakan stablecoin ke exchange bersifat bullish, sementara inflow BTC masif menandakan potensi tekanan jual.',
    insightMarkdown: `### Dinamika Aliran Dana On-Chain (Whale Intelligence)

Blockchain bersifat transparan; pergerakan dompet paus (*Whale* >= 1.000 BTC) dan saldo bursa (*Exchange Reserves*) memberikan sinyal awal sebelum harga bergerak.

1. **Matriks Sinyal Inflow / Outflow:**
   - **Stablecoin Exchange Inflow Tinggi (USDT/USDC masuk ke CEX):** *Dry powder* (amunisi beli) sedang diparkir di bursa. Ketika harga mendekati resistance, ini sering memicu *breakout* bertenaga karena daya beli siap eksekusi.
   - **BTC/ETH Exchange Outflow Tinggi (Keluar ke Cold Wallet):** Institusi dan whale menarik koin untuk penyimpanan jangka panjang (*HODL*). Suplai beredar di buku order menyusut (**Supply Shock** → Bullish).
   - **BTC Exchange Inflow Mendadak Tinggi (Whale Ratio > 0.85):** Sinyal waspada aksi jual (*distribution/hedging*) di area puncak.

2. **Metrik Konfirmasi Tambahan:**
   - **MVRV Z-Score & SOPR:** Jika \`SOPR > 1\` saat tren naik dan memantul tepat di \`1.0\` saat koreksi, bull market masih sehat.`,
    actionableTips: [
      'Bedakan transfer internal antar-wallet bursa dengan deposit murni dari dompet eksternal.',
      'Kombinasikan sinyal Stablecoin Inflow dengan breakout harga pada timeframe 4H untuk akurasi maksimal.',
      'Amati pergerakan harga live dan order book imbalance di halaman Trading Live.'
    ],
    relatedSymbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Pantau Order Book di Trading Live',
    source: 'Solvee On-Chain Analytics',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_onchain_funding',
    category: 'OnChain & Whale',
    agentIds: ['onchain_whale', 'price_action'],
    title: 'Membaca Perpetual Funding Rate, Open Interest & Liquidation Leverage Map',
    keywords: ['funding rate', 'open interest', 'oi', 'likuidasi', 'liquidation', 'perpetual', 'futures', 'leverage', 'squeeze'],
    summary: 'Cara membaca sentimen pasar derivatif melalui Funding Rate ekstrem, divergensi Open Interest, dan deteksi Short Squeeze / Long Flush.',
    insightMarkdown: `### Derivatif Kripto: Funding Rate & Open Interest Matrix

Pasar kripto sering digerakkan oleh likuidasi kontrak derivatif perpetual futures (*Long/Short Squeeze*).

1. **Membaca Funding Rate (per 8 jam):**
   - **Normal / Sehat:** \`+0.005% s/d +0.015%\`.
   - **Overheated Long (> +0.05% hingga +0.10%):** Pasar terlalu penuh posisi Long ber-leverage. Rawan terjadi *Long Flush* (koreksi cepat -5% hingga -12% untuk mereset funding).
   - **Negatif Ekstrem (< -0.02%):** Trader ritel agresif membuka Short saat harga di support kuat → Bahan bakar utama **Short Squeeze** eksplosif!

2. **Matriks Harga vs Open Interest (OI):**
   - **Harga Naik + OI Naik:** Tren naik didukung aliran modal baru (Konfirmasi Bullish Kuat).
   - **Harga Naik + OI Turun:** Kenaikan hanya disebabkan penutupan posisi Short (*Short Covering*), rawan melemah jika tak ada buyer baru.
   - **Harga Turun + OI Naik:** Short baru masuk agresif; jika gagal menjebol support, siap memicu pembalikan arah tajam.`,
    actionableTips: [
      'Jangan membuka posisi Long baru tepat saat Funding Rate berada di persentil > 95% tanpa pullback.',
      'Jika terjadi lonjakan likuidasi long besar yang langsung diserap volume beli (Long Lower Wick), itu sering menjadi titik bottom lokal.',
      'Latih eksekusi limit order & manajemen leverage di terminal Trading Live Solvee.'
    ],
    relatedSymbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Uji Leverage di Trading Live',
    source: 'Solvee Derivatives Intelligence',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_risk_kelly',
    category: 'Manajemen Risiko',
    agentIds: ['risk_sentinel', 'alpha_quant'],
    title: 'Position Sizing dengan Fractional Kelly Criterion & Aturan Risiko 1%–2% Modal',
    keywords: ['kelly', 'kelly criterion', 'position sizing', 'risk', 'modal', 'leverage', 'stop loss', 'win rate', 'live trading'],
    summary: 'Rumus matematika Kelly Criterion dan Half-Kelly / Quarter-Kelly untuk menentukan ukuran posisi optimal tanpa risiko kebangkrutan (Risk of Ruin 0%).',
    insightMarkdown: `### Rumus Kelly Criterion untuk Trader Modern

**Kelly Criterion** menghitung persentase modal optimal yang harus dipertaruhkan per trade untuk memaksimalkan pertumbuhan majemuk jangka panjang:

\`f* = W - ((1 - W) / R)\`

Di mana:
- \`W\` = Win Rate probabilitas (misal 55% = \`0.55\`)
- \`R\` = Rasio rata-rata profit terhadap rata-rata loss / Payoff Ratio (misal R:R \`2.0\`)

**Contoh Perhitungan Nyata (\`W = 0.55\`, \`R = 2.0\`):**
\`f* = 0.55 - (0.45 / 2.0) = 0.55 - 0.225 = 0.325 (32.5%)\`

⚠️ **Peringatan Institusional:** *Full Kelly* terlalu fluktuatif karena estimasi Win Rate bisa meleset.
- Gunakan **Quarter-Kelly (0.25 × f*)** atau batas praktis **1% – 2% risiko modal per trade** berdasarkan jarak Stop Loss:
  \`Ukuran Posisi = (Modal × %Risiko) / |Harga Entry - Harga Stop Loss|\`
Dengan cara ini, bahkan jika Anda mengalami **10 kekalahan beruntun**, modal Anda masih tersisa > 81% untuk bangkit kembali.`,
    actionableTips: [
      'Gunakan Kalkulator Eksekusi Trade di halaman utama Solvee untuk menghitung otomatis ukuran lot dan harga likuidasi.',
      'Turunkan risiko ke 0.5% per posisi saat Anda berada dalam fase drawdown > 5%.',
      'Disiplin pada Stop Loss adalah satu-satunya asuransi nyawa akun trading Anda.'
    ],
    relatedSymbols: ['BTCUSDT', 'XAUUSD', 'BBCA.JK'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Praktek Sizing di Trading Live',
    source: 'Solvee Risk Architecture',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_risk_correlation',
    category: 'Manajemen Risiko',
    agentIds: ['risk_sentinel', 'macro_globetrotter'],
    title: 'Diversifikasi Portofolio & Antisipasi Systemic Correlation Risk Saat Market Crash',
    keywords: ['korelasi', 'diversifikasi', 'portofolio', 'systemic', 'crash', 'hedging', 'tail risk', 'emas'],
    summary: 'Mengapa korelasi antar aset melonjak mendekati 1.0 saat krisis likuiditas dan cara merancang portofolio multi-aset anti-rapuh dengan korelasi rendah.',
    insightMarkdown: `### Bahaya Systemic Correlation Risk

Banyak trader merasa sudah terdiversifikasi karena memegang 5 altcoin berbeda sekaligus (misal BTC, ETH, SOL, AVAX, LINK). Padahal, korelasi harian antar kripto adalah **0.80 – 0.92**. Jika masing-masing diberi risiko 2%, Anda sebenarnya sedang mempertaruhkan **10% modal pada satu taruhan arah pasar yang sama**!

1. **Fenomena "Correlations Go to 1" Saat Krisis:**
   Ketika terjadi kepanikan makro global, investor menjual aset berisiko secara bersamaan untuk mendapatkan uang tunai (USD).

2. **Arsitektur Diversifikasi Sejati (Multi-Asset Uncorrelated):**
   - **Growth / Beta Tinggi:** Saham AI/US atau Crypto Layer-1.
   - **Defensive Value & Dividen:** Saham perbankan blue-chip IDX atau konsumen primer.
   - **Tail-Risk Hedge & Safe Haven:** Emas fisik/spot (\`XAU/USD\`), Obligasi jangka pendek, atau Cadangan Stablecoin/Kas 20–30%.
   - **Alpha Non-Direksional:** Strategi *Market-Neutral Pair Trading* dari Quant Lab.`,
    actionableTips: [
      'Batasi Total Portfolio Heat (akumulasi seluruh posisi terbuka jika semua kena SL bersamaan) maksimal 6% dari ekuitas.',
      'Jangan membuka lebih dari 2 posisi searah pada sektor dengan korelasi > 0.75.',
      'Gunakan tab Matriks Korelasi di halaman Quant Lab untuk memantau koefisien korelasi antar aset.'
    ],
    relatedSymbols: ['XAUUSD', 'BTCUSDT', 'BBCA.JK', 'NVDA'],
    suggestedActionType: 'open_quant',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Cek Korelasi di Quant Lab',
    source: 'Solvee Risk Architecture',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_idx_bluechip',
    category: 'Saham IDX & US',
    agentIds: ['forensic_ledger', 'macro_globetrotter', 'price_action'],
    title: 'Karakteristik Saham Blue-Chip IDX (BBCA, BBRI, BMRI, TLKM) & Arus Asing (Foreign Flow)',
    keywords: ['idx', 'ihsg', 'bbca', 'bbri', 'bmri', 'tlkm', 'asii', 'saham indonesia', 'foreign flow', 'dividen'],
    summary: 'Panduan analisa emiten berkapitalisasi besar BEI (IDX): rasio perbankan kunci (NIM, CASA, NPL), siklus dividen tahunan, dan peran Net Foreign Buy.',
    insightMarkdown: `### Kunci Menguasai Saham Blue-Chip Bursa Efek Indonesia (IDX)

Pergerakan indeks **IHSG** sangat didominasi oleh emiten perbankan raksasa (**BBCA, BBRI, BMRI, BBNI**) serta telekomunikasi (**TLKM**) dan energi/otomotif (**ASII, ADRO**).

1. **Metrik Wajib Bank Besar IDX:**
   - **CASA Ratio (Dana Murah):** Semakin tinggi CASA (> 70–80% seperti BBCA/BMRI), semakin rendah *Cost of Fund* sehingga margin bunga bersih (**NIM**) tetap tebal saat suku bunga tinggi.
   - **NPL (Non-Performing Loan) & Cost of Credit (CoC):** Pastikan NPL Gross terkendali < 2.5% dan pencadangan (*Coverage Ratio*) > 150–200%.
   - **PBV vs ROE Matrix:** Bank dengan ROE 18–22% wajar dihargai pada valuasi PBV premium.

2. **Katalis Musiman & Foreign Flow:**
   - **Musim Rapat Umum Pemegang Saham (RUPS) Maret–Mei:** Pengumuman dividen jumbo (sering *Dividend Yield* 5–8% pada bank BUMN) memicu reli menjelang *Cum Date*.
   - Pantau **Net Foreign Buy/Sell** sebagai konfirmasi akumulasi dana institusi global.`,
    actionableTips: [
      'Gunakan filter "Saham Indonesia (IDX)" pada Pemindai Solvee untuk menemukan momentum breakout teknikal harian.',
      'Periksa laporan keuangan kuartalan & valuasi Fair Value di halaman Laporan & Makro.',
      'Hindari mengejar harga tepat di hari Ex-Date dividen karena sering terjadi Dividend Trap jangka pendek.'
    ],
    relatedSymbols: ['BBCA.JK', 'BBRI.JK', 'BMRI.JK', 'TLKM.JK'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'BBCA.JK',
    suggestedActionLabel: 'Analisa Saham IDX di Laporan',
    source: 'Solvee IDX Equity Desk',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_us_tech_gold',
    category: 'Saham IDX & US',
    agentIds: ['forensic_ledger', 'macro_globetrotter'],
    title: 'Analisa Saham Teknologi AI US (NVDA, AAPL, MSFT) vs Safe-Haven Emas (XAU/USD)',
    keywords: ['us', 'nvda', 'aapl', 'msft', 'tsla', 'nasdaq', 'tech', 'ai', 'xauusd', 'emas', 'gold'],
    summary: 'Kerangka evaluasi saham megacap Amerika (Rule of 40, Capex AI, Gross Margin) serta peran strategis Emas (XAU/USD) sebagai jangkar kekayaan.',
    insightMarkdown: `### Saham Teknologi US vs Safe-Haven Emas

1. **Pilar Evaluasi Saham Megacap US (NVDA, MSFT, AAPL, GOOGL):**
   - **Pertumbuhan Pendapatan Data Center / Cloud:** Penggerak utama valuasi AI. Perhatikan panduan kuartal berikutnya (*Forward Guidance*) dan tingkat *Gross Margin* (di atas 70% menandakan *pricing power* monopolistik seperti NVDA).
   - **PEG Ratio & Forward P/E:** Jangan hanya melihat P/E trailing; bandingkan P/E terhadap laju pertumbuhan EPS 3 tahun ke depan (\`PEG < 1.5\` masih menarik).
   - **Share Buyback & R&D:** Perusahaan kas tebal melakukan *buyback* rutin yang menopang EPS jangka panjang.

2. **Pilar Fundamental Emas (XAU/USD):**
   - Pembelian emas bersih oleh Bank Sentral dunia (*Central Bank Gold Buying*) mencapai rekor historis sebagai diversifikasi cadangan devisa.
   - Emas unggul dalam skenario **Stagflasi** maupun **Pemangkasan Suku Bunga**.`,
    actionableTips: [
      'Waspadai volatilitas tinggi menjelang rilis laporan kinerja kuartalan (Earnings Call) saham US.',
      'Gunakan level psikologis kelipatan $50 dan $100 pada XAU/USD sebagai area reaksi likuiditas penting.',
      'Bandingkan rasio P/E dan EV/EBITDA emiten US secara langsung di halaman Laporan & Makro.'
    ],
    relatedSymbols: ['NVDA', 'AAPL', 'MSFT', 'XAUUSD'],
    suggestedActionType: 'open_report',
    suggestedActionSymbol: 'NVDA',
    suggestedActionLabel: 'Cek Laporan Emiten US',
    source: 'Solvee Global Equity & Metals',
    hitCount: 0,
    isActive: true,
  },
  {
    id: 'kb_seed_platform_guide',
    category: 'Platform & Fitur',
    agentIds: ['alpha_quant', 'price_action', 'macro_globetrotter', 'forensic_ledger', 'onchain_whale', 'risk_sentinel'],
    title: 'Panduan Lengkap Fitur Solvee Trading Terminal & Cara Mengoptimalkannya',
    keywords: ['solvee', 'fitur', 'cara pakai', 'pemindai', 'live trading', 'quant lab', 'laporan', 'komunitas', 'pro', 'custom skill'],
    summary: 'Ringkasan arsitektur lengkap Solvee: Pemindai 10 Aset Bullish, Live Trading dengan Tools TradingView, Quant Lab, Laporan Keuangan ala InvestingPro, dan AI Agents.',
    insightMarkdown: `### Ekosistem Terpadu Solvee Terminal

Anda dapat menggabungkan seluruh modul Solvee menjadi alur kerja riset hingga eksekusi profesional:

1. **Pemindai 10 Peluang Bullish (Halaman Utama):**
   Pilih kelas aset (*Crypto, Saham IDX, Saham US, Forex, Komoditas*) dan timeframe (*5m hingga 1M*) + profil risiko. Dapatkan 10 kandidat dengan skor sinyal, entry zone, SL, TP1–TP3, dan **Kalkulator Eksekusi Trade** terintegrasi.

2. **Trading Live & Drawing Tools Ala TradingView:**
   Kelola eksekusi strategi secara real-time dengan grafik interaktif, drawing tools (Trendline, Fibo Retracement, Long/Short Position Tool, Brush, Text), Order Book live, dan manajemen TP/SL otomatis.

3. **Quant Trading Lab:**
   Uji strategi algoritmik (*Momentum, Mean Reversion, Pairs StatArb, Breakout*) melalui Backtesting Engine, Monte Carlo Stress Test, Walk-Forward Optimization, dan Code Editor.

4. **Laporan Keuangan & Makro (ala InvestingPro):**
   Audit mendalam laporan laba rugi, neraca, arus kas, Piotroski F-Score, Altman Z-Score, Valuasi DCF, serta fundamental aset komoditas/kripto.

5. **AI Agents & Custom Skills:**
   Konsultasi langsung dengan 6 AI Agent spesialis berbasis Database Knowledge & Live Market Engine yang ditenagai teknologi AI canggih, serta ciptakan **Custom AI Skill** sesuai strategi pribadi Anda!`,
    actionableTips: [
      'Mulailah dari Pemindai Pasar untuk mencari kandidat, klik "Buka di Trading Live" untuk menggambar struktur chart, lalu eksekusi order Anda.',
      'Simpan rencana trade Anda ke Jurnal Tersimpan agar bisa dievaluasi kedisiplinannya.',
      'Gunakan Komunitas bergaya Reddit & Ruang Diskusi untuk bertukar setup dengan trader lain maupun agen AI.'
    ],
    relatedSymbols: ['BTCUSDT', 'BBCA.JK', 'XAUUSD'],
    suggestedActionType: 'open_demo',
    suggestedActionSymbol: 'BTCUSDT',
    suggestedActionLabel: 'Mulai di Trading Live',
    source: 'Solvee Official Documentation',
    hitCount: 0,
    isActive: true,
  }
];
