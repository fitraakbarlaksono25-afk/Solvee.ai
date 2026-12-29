import type { BondBenchmarkItem, EtfBasketCategory } from '../types/marketIntelligence.ts';

export interface CryptoDerivDef {
  symbol: string;
  baseAsset: string;
  name: string;
  sector: 'Layer 1' | 'Layer 2' | 'DeFi & RWA' | 'AI & DePIN' | 'Meme' | 'Gaming' | 'Privacy & Pay';
}

export interface EtfUniverseDef {
  symbol: string;
  name: string;
  issuer: string;
  category: EtfBasketCategory;
  categoryLabel: string;
  expenseRatioPct: number;
  aumBillionUsd: number;
}

export interface BondBenchmarkDef {
  symbol: string;
  name: string;
  group: BondBenchmarkItem['group'];
  durationLabel: string;
  fallbackPrice: number;
  yieldAnchor: '3m' | '2y' | '5y' | '10y' | '30y';
  yieldSpreadPct: number;
  isFutures?: boolean;
}

export interface SovereignYieldDef {
  country: string;
  code: string;
  flag: string;
  region: 'Americas' | 'Asia-Pacific' | 'Europe' | 'Middle East & Africa';
  bondName: string;
  yield10yPct: number;
  policyRatePct: number;
  inflationPct: number;
  outlook: string;
}

// 101 live Binance USDT Perpetual Futures contracts spanning all major crypto narratives
export const CRYPTO_DERIV_UNIVERSE: CryptoDerivDef[] = [
  // Flagship top 16 (also receive full OI/L/S/Taker historical series)
  { symbol: 'BTCUSDT', baseAsset: 'BTC', name: 'Bitcoin', sector: 'Layer 1' },
  { symbol: 'ETHUSDT', baseAsset: 'ETH', name: 'Ethereum', sector: 'Layer 1' },
  { symbol: 'SOLUSDT', baseAsset: 'SOL', name: 'Solana', sector: 'Layer 1' },
  { symbol: 'BNBUSDT', baseAsset: 'BNB', name: 'BNB', sector: 'Layer 1' },
  { symbol: 'XRPUSDT', baseAsset: 'XRP', name: 'XRP', sector: 'Privacy & Pay' },
  { symbol: 'DOGEUSDT', baseAsset: 'DOGE', name: 'Dogecoin', sector: 'Meme' },
  { symbol: 'ADAUSDT', baseAsset: 'ADA', name: 'Cardano', sector: 'Layer 1' },
  { symbol: 'AVAXUSDT', baseAsset: 'AVAX', name: 'Avalanche', sector: 'Layer 1' },
  { symbol: 'SUIUSDT', baseAsset: 'SUI', name: 'Sui', sector: 'Layer 1' },
  { symbol: 'LINKUSDT', baseAsset: 'LINK', name: 'Chainlink', sector: 'DeFi & RWA' },
  { symbol: 'TONUSDT', baseAsset: 'TON', name: 'Toncoin', sector: 'Layer 1' },
  { symbol: 'NEARUSDT', baseAsset: 'NEAR', name: 'NEAR Protocol', sector: 'Layer 1' },
  { symbol: 'HYPEUSDT', baseAsset: 'HYPE', name: 'Hyperliquid', sector: 'DeFi & RWA' },
  { symbol: 'AAVEUSDT', baseAsset: 'AAVE', name: 'Aave', sector: 'DeFi & RWA' },
  { symbol: '1000PEPEUSDT', baseAsset: 'PEPE', name: 'Pepe (1000x)', sector: 'Meme' },
  { symbol: 'TAOUSDT', baseAsset: 'TAO', name: 'Bittensor', sector: 'AI & DePIN' },

  // Layer 1 & Infrastructure
  { symbol: 'DOTUSDT', baseAsset: 'DOT', name: 'Polkadot', sector: 'Layer 1' },
  { symbol: 'TRXUSDT', baseAsset: 'TRX', name: 'TRON', sector: 'Layer 1' },
  { symbol: 'ICPUSDT', baseAsset: 'ICP', name: 'Internet Computer', sector: 'Layer 1' },
  { symbol: 'APTUSDT', baseAsset: 'APT', name: 'Aptos', sector: 'Layer 1' },
  { symbol: 'SEIUSDT', baseAsset: 'SEI', name: 'Sei', sector: 'Layer 1' },
  { symbol: 'KASUSDT', baseAsset: 'KAS', name: 'Kaspa', sector: 'Layer 1' },
  { symbol: 'HBARUSDT', baseAsset: 'HBAR', name: 'Hedera', sector: 'Layer 1' },
  { symbol: 'ALGOUSDT', baseAsset: 'ALGO', name: 'Algorand', sector: 'Layer 1' },
  { symbol: 'EGLDUSDT', baseAsset: 'EGLD', name: 'MultiversX', sector: 'Layer 1' },
  { symbol: 'ATOMUSDT', baseAsset: 'ATOM', name: 'Cosmos', sector: 'Layer 1' },
  { symbol: 'ETCUSDT', baseAsset: 'ETC', name: 'Ethereum Classic', sector: 'Layer 1' },
  { symbol: 'VETUSDT', baseAsset: 'VET', name: 'VeChain', sector: 'Layer 1' },
  { symbol: 'XTZUSDT', baseAsset: 'XTZ', name: 'Tezos', sector: 'Layer 1' },
  { symbol: 'FLOWUSDT', baseAsset: 'FLOW', name: 'Flow', sector: 'Layer 1' },
  { symbol: 'MINAUSDT', baseAsset: 'MINA', name: 'Mina Protocol', sector: 'Layer 1' },
  { symbol: 'ROSEUSDT', baseAsset: 'ROSE', name: 'Oasis Network', sector: 'Layer 1' },
  { symbol: 'CFXUSDT', baseAsset: 'CFX', name: 'Conflux', sector: 'Layer 1' },
  { symbol: 'FTMUSDT', baseAsset: 'FTM', name: 'Fantom', sector: 'Layer 1' },
  { symbol: 'SUSDT', baseAsset: 'S', name: 'Sonic', sector: 'Layer 1' },
  { symbol: 'INJUSDT', baseAsset: 'INJ', name: 'Injective', sector: 'Layer 1' },
  { symbol: 'OMUSDT', baseAsset: 'OM', name: 'MANTRA', sector: 'DeFi & RWA' },
  { symbol: 'STXUSDT', baseAsset: 'STX', name: 'Stacks', sector: 'Layer 2' },

  // Layer 2 & Modular
  { symbol: 'ARBUSDT', baseAsset: 'ARB', name: 'Arbitrum', sector: 'Layer 2' },
  { symbol: 'OPUSDT', baseAsset: 'OP', name: 'Optimism', sector: 'Layer 2' },
  { symbol: 'POLUSDT', baseAsset: 'POL', name: 'Polygon (POL)', sector: 'Layer 2' },
  { symbol: 'STRKUSDT', baseAsset: 'STRK', name: 'Starknet', sector: 'Layer 2' },
  { symbol: 'ZKUSDT', baseAsset: 'ZK', name: 'ZKsync', sector: 'Layer 2' },
  { symbol: 'MANTAUSDT', baseAsset: 'MANTA', name: 'Manta Network', sector: 'Layer 2' },
  { symbol: 'IMXUSDT', baseAsset: 'IMX', name: 'Immutable', sector: 'Layer 2' },
  { symbol: 'TIAUSDT', baseAsset: 'TIA', name: 'Celestia', sector: 'Layer 2' },

  // DeFi & RWA
  { symbol: 'UNIUSDT', baseAsset: 'UNI', name: 'Uniswap', sector: 'DeFi & RWA' },
  { symbol: 'MKRUSDT', baseAsset: 'MKR', name: 'Maker', sector: 'DeFi & RWA' },
  { symbol: 'CRVUSDT', baseAsset: 'CRV', name: 'Curve DAO', sector: 'DeFi & RWA' },
  { symbol: 'SNXUSDT', baseAsset: 'SNX', name: 'Synthetix', sector: 'DeFi & RWA' },
  { symbol: 'COMPUSDT', baseAsset: 'COMP', name: 'Compound', sector: 'DeFi & RWA' },
  { symbol: 'LDOUSDT', baseAsset: 'LDO', name: 'Lido DAO', sector: 'DeFi & RWA' },
  { symbol: 'ENAUSDT', baseAsset: 'ENA', name: 'Ethena', sector: 'DeFi & RWA' },
  { symbol: 'JUPUSDT', baseAsset: 'JUP', name: 'Jupiter', sector: 'DeFi & RWA' },
  { symbol: 'PYTHUSDT', baseAsset: 'PYTH', name: 'Pyth Network', sector: 'DeFi & RWA' },
  { symbol: 'ONDOUSDT', baseAsset: 'ONDO', name: 'Ondo Finance', sector: 'DeFi & RWA' },
  { symbol: 'PENDLEUSDT', baseAsset: 'PENDLE', name: 'Pendle', sector: 'DeFi & RWA' },
  { symbol: 'RUNEUSDT', baseAsset: 'RUNE', name: 'THORChain', sector: 'DeFi & RWA' },
  { symbol: 'SUSHIUSDT', baseAsset: 'SUSHI', name: 'SushiSwap', sector: 'DeFi & RWA' },
  { symbol: '1INCHUSDT', baseAsset: '1INCH', name: '1inch', sector: 'DeFi & RWA' },
  { symbol: 'DYDXUSDT', baseAsset: 'DYDX', name: 'dYdX', sector: 'DeFi & RWA' },
  { symbol: 'GMXUSDT', baseAsset: 'GMX', name: 'GMX', sector: 'DeFi & RWA' },
  { symbol: 'JTOUSDT', baseAsset: 'JTO', name: 'Jito', sector: 'DeFi & RWA' },
  { symbol: 'EIGENUSDT', baseAsset: 'EIGEN', name: 'EigenLayer', sector: 'DeFi & RWA' },
  { symbol: 'ETHFIUSDT', baseAsset: 'ETHFI', name: 'ether.fi', sector: 'DeFi & RWA' },
  { symbol: 'CAKEUSDT', baseAsset: 'CAKE', name: 'PancakeSwap', sector: 'DeFi & RWA' },
  { symbol: 'RAYUSDT', baseAsset: 'RAY', name: 'Raydium', sector: 'DeFi & RWA' },

  // AI & DePIN
  { symbol: 'RENDERUSDT', baseAsset: 'RENDER', name: 'Render', sector: 'AI & DePIN' },
  { symbol: 'FETUSDT', baseAsset: 'FET', name: 'ASI Alliance (FET)', sector: 'AI & DePIN' },
  { symbol: 'WLDUSDT', baseAsset: 'WLD', name: 'Worldcoin', sector: 'AI & DePIN' },
  { symbol: 'ARKMUSDT', baseAsset: 'ARKM', name: 'Arkham', sector: 'AI & DePIN' },
  { symbol: 'IOUSDT', baseAsset: 'IO', name: 'io.net', sector: 'AI & DePIN' },
  { symbol: 'GRTUSDT', baseAsset: 'GRT', name: 'The Graph', sector: 'AI & DePIN' },
  { symbol: 'THETAUSDT', baseAsset: 'THETA', name: 'Theta Network', sector: 'AI & DePIN' },
  { symbol: 'AKTUSDT', baseAsset: 'AKT', name: 'Akash Network', sector: 'AI & DePIN' },
  { symbol: 'JASMYUSDT', baseAsset: 'JASMY', name: 'JasmyCoin', sector: 'AI & DePIN' },
  { symbol: 'FILUSDT', baseAsset: 'FIL', name: 'Filecoin', sector: 'AI & DePIN' },
  { symbol: 'ARUSDT', baseAsset: 'AR', name: 'Arweave', sector: 'AI & DePIN' },

  // Meme & Culture
  { symbol: '1000SHIBUSDT', baseAsset: 'SHIB', name: 'Shiba Inu (1000x)', sector: 'Meme' },
  { symbol: 'WIFUSDT', baseAsset: 'WIF', name: 'dogwifhat', sector: 'Meme' },
  { symbol: '1000BONKUSDT', baseAsset: 'BONK', name: 'Bonk (1000x)', sector: 'Meme' },
  { symbol: '1000FLOKIUSDT', baseAsset: 'FLOKI', name: 'Floki (1000x)', sector: 'Meme' },
  { symbol: 'BRETTUSDT', baseAsset: 'BRETT', name: 'Brett', sector: 'Meme' },
  { symbol: 'POPCATUSDT', baseAsset: 'POPCAT', name: 'Popcat', sector: 'Meme' },
  { symbol: 'BOMEUSDT', baseAsset: 'BOME', name: 'BOOK OF MEME', sector: 'Meme' },
  { symbol: 'MEMEUSDT', baseAsset: 'MEME', name: 'Memecoin', sector: 'Meme' },
  { symbol: 'NEIROUSDT', baseAsset: 'NEIRO', name: 'Neiro', sector: 'Meme' },
  { symbol: 'TURBOUSDT', baseAsset: 'TURBO', name: 'Turbo', sector: 'Meme' },

  // Gaming & Metaverse
  { symbol: 'GALAUSDT', baseAsset: 'GALA', name: 'Gala', sector: 'Gaming' },
  { symbol: 'SANDUSDT', baseAsset: 'SAND', name: 'The Sandbox', sector: 'Gaming' },
  { symbol: 'MANAUSDT', baseAsset: 'MANA', name: 'Decentraland', sector: 'Gaming' },
  { symbol: 'AXSUSDT', baseAsset: 'AXS', name: 'Axie Infinity', sector: 'Gaming' },
  { symbol: 'APEUSDT', baseAsset: 'APE', name: 'ApeCoin', sector: 'Gaming' },
  { symbol: 'CHZUSDT', baseAsset: 'CHZ', name: 'Chiliz', sector: 'Gaming' },
  { symbol: 'NOTUSDT', baseAsset: 'NOT', name: 'Notcoin', sector: 'Gaming' },

  // Payment & Privacy
  { symbol: 'LTCUSDT', baseAsset: 'LTC', name: 'Litecoin', sector: 'Privacy & Pay' },
  { symbol: 'BCHUSDT', baseAsset: 'BCH', name: 'Bitcoin Cash', sector: 'Privacy & Pay' },
  { symbol: 'XLMUSDT', baseAsset: 'XLM', name: 'Stellar', sector: 'Privacy & Pay' },
  { symbol: 'ZECUSDT', baseAsset: 'ZEC', name: 'Zcash', sector: 'Privacy & Pay' },
  { symbol: 'XMRUSDT', baseAsset: 'XMR', name: 'Monero', sector: 'Privacy & Pay' },
  { symbol: 'DASHUSDT', baseAsset: 'DASH', name: 'Dash', sector: 'Privacy & Pay' },
];

// 82 Global ETFs spanning Crypto Spot, Core Indexes, All 11 Sectors, Country ETFs, Factors, Fixed Income & Commodities
export const ETF_UNIVERSE_DEFS: EtfUniverseDef[] = [
  // Bitcoin Spot ETFs (10)
  { symbol: 'IBIT', name: 'iShares Bitcoin Trust', issuer: 'BlackRock', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 54.2 },
  { symbol: 'FBTC', name: 'Fidelity Wise Origin Bitcoin', issuer: 'Fidelity', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 21.4 },
  { symbol: 'GBTC', name: 'Grayscale Bitcoin Trust', issuer: 'Grayscale', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 1.50, aumBillionUsd: 19.8 },
  { symbol: 'BTC', name: 'Grayscale Bitcoin Mini Trust', issuer: 'Grayscale', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.15, aumBillionUsd: 3.9 },
  { symbol: 'ARKB', name: 'ARK 21Shares Bitcoin ETF', issuer: 'ARK / 21Shares', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.21, aumBillionUsd: 4.9 },
  { symbol: 'BITB', name: 'Bitwise Bitcoin ETF', issuer: 'Bitwise', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.20, aumBillionUsd: 4.1 },
  { symbol: 'HODL', name: 'VanEck Bitcoin ETF', issuer: 'VanEck', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.20, aumBillionUsd: 1.5 },
  { symbol: 'BTCO', name: 'Invesco Galaxy Bitcoin ETF', issuer: 'Invesco', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 0.72 },
  { symbol: 'EZBC', name: 'Franklin Bitcoin ETF', issuer: 'Franklin', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.19, aumBillionUsd: 0.68 },
  { symbol: 'BRRR', name: 'CoinShares Valkyrie Bitcoin', issuer: 'CoinShares', category: 'btc_spot', categoryLabel: 'Bitcoin Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 0.85 },

  // Ethereum Spot ETFs (6)
  { symbol: 'ETHA', name: 'iShares Ethereum Trust', issuer: 'BlackRock', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 3.8 },
  { symbol: 'FETH', name: 'Fidelity Ethereum Fund', issuer: 'Fidelity', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 1.6 },
  { symbol: 'ETHE', name: 'Grayscale Ethereum Trust', issuer: 'Grayscale', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 2.50, aumBillionUsd: 4.7 },
  { symbol: 'ETH', name: 'Grayscale Ethereum Mini Trust', issuer: 'Grayscale', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 0.15, aumBillionUsd: 1.4 },
  { symbol: 'ETHW', name: 'Bitwise Ethereum ETF', issuer: 'Bitwise', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 0.20, aumBillionUsd: 0.45 },
  { symbol: 'QETH', name: 'Invesco Galaxy Ethereum ETF', issuer: 'Invesco', category: 'eth_spot', categoryLabel: 'Ethereum Spot ETF', expenseRatioPct: 0.25, aumBillionUsd: 0.12 },

  // US Core Index ETFs (8)
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', issuer: 'State Street', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.09, aumBillionUsd: 620.0 },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', issuer: 'Vanguard', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.03, aumBillionUsd: 590.0 },
  { symbol: 'IVV', name: 'iShares Core S&P 500 ETF', issuer: 'BlackRock', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.03, aumBillionUsd: 575.0 },
  { symbol: 'VTI', name: 'Vanguard Total Stock Market', issuer: 'Vanguard', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.03, aumBillionUsd: 465.0 },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust (Nasdaq 100)', issuer: 'Invesco', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.20, aumBillionUsd: 315.0 },
  { symbol: 'QQQM', name: 'Invesco Nasdaq 100 ETF', issuer: 'Invesco', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.15, aumBillionUsd: 42.0 },
  { symbol: 'DIA', name: 'SPDR Dow Jones Industrial Avg', issuer: 'State Street', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.16, aumBillionUsd: 36.5 },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', issuer: 'BlackRock', category: 'equity_index', categoryLabel: 'US Core Index', expenseRatioPct: 0.19, aumBillionUsd: 74.0 },

  // US Sectors & Thematic Tech (14)
  { symbol: 'XLK', name: 'Technology Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 74.0 },
  { symbol: 'XLF', name: 'Financial Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 51.0 },
  { symbol: 'XLE', name: 'Energy Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 37.5 },
  { symbol: 'XLV', name: 'Health Care Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 41.2 },
  { symbol: 'XLI', name: 'Industrial Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 22.8 },
  { symbol: 'XLY', name: 'Consumer Discretionary SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 21.4 },
  { symbol: 'XLP', name: 'Consumer Staples Select SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 16.5 },
  { symbol: 'XLU', name: 'Utilities Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 18.2 },
  { symbol: 'XLRE', name: 'Real Estate Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 7.4 },
  { symbol: 'XLB', name: 'Materials Select Sector SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 5.9 },
  { symbol: 'XLC', name: 'Communication Services SPDR', issuer: 'State Street', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.09, aumBillionUsd: 20.1 },
  { symbol: 'SMH', name: 'VanEck Semiconductor ETF', issuer: 'VanEck', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.35, aumBillionUsd: 26.5 },
  { symbol: 'SOXX', name: 'iShares Semiconductor ETF', issuer: 'BlackRock', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.35, aumBillionUsd: 15.8 },
  { symbol: 'ARKK', name: 'ARK Innovation ETF', issuer: 'ARK Invest', category: 'equity_sector', categoryLabel: 'US Sector & Tech', expenseRatioPct: 0.75, aumBillionUsd: 6.4 },

  // International & Country ETFs (14)
  { symbol: 'EIDO', name: 'iShares MSCI Indonesia ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.59, aumBillionUsd: 0.38 },
  { symbol: 'EEM', name: 'iShares MSCI Emerging Markets', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.70, aumBillionUsd: 18.5 },
  { symbol: 'VWO', name: 'Vanguard FTSE Emerging Markets', issuer: 'Vanguard', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.08, aumBillionUsd: 84.0 },
  { symbol: 'EFA', name: 'iShares MSCI EAFE ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.32, aumBillionUsd: 58.0 },
  { symbol: 'VXUS', name: 'Vanguard Total International', issuer: 'Vanguard', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.07, aumBillionUsd: 78.5 },
  { symbol: 'EWJ', name: 'iShares MSCI Japan ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.50, aumBillionUsd: 15.6 },
  { symbol: 'FXI', name: 'iShares China Large-Cap ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.74, aumBillionUsd: 7.4 },
  { symbol: 'MCHI', name: 'iShares MSCI China ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.59, aumBillionUsd: 6.2 },
  { symbol: 'INDA', name: 'iShares MSCI India ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.65, aumBillionUsd: 10.4 },
  { symbol: 'EWY', name: 'iShares MSCI South Korea ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.59, aumBillionUsd: 4.1 },
  { symbol: 'EWT', name: 'iShares MSCI Taiwan ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.59, aumBillionUsd: 5.5 },
  { symbol: 'EWS', name: 'iShares MSCI Singapore ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.50, aumBillionUsd: 0.55 },
  { symbol: 'EWZ', name: 'iShares MSCI Brazil ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.59, aumBillionUsd: 4.6 },
  { symbol: 'EWG', name: 'iShares MSCI Germany ETF', issuer: 'BlackRock', category: 'international', categoryLabel: 'Global & Country ETF', expenseRatioPct: 0.50, aumBillionUsd: 1.4 },

  // Dividend, Factor & Tactical (8)
  { symbol: 'SCHD', name: 'Schwab US Dividend Equity ETF', issuer: 'Charles Schwab', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.06, aumBillionUsd: 66.0 },
  { symbol: 'VYM', name: 'Vanguard High Dividend Yield', issuer: 'Vanguard', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.06, aumBillionUsd: 60.5 },
  { symbol: 'VIG', name: 'Vanguard Dividend Appreciation', issuer: 'Vanguard', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.06, aumBillionUsd: 88.0 },
  { symbol: 'JEPI', name: 'JPMorgan Equity Premium Income', issuer: 'JPMorgan', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.35, aumBillionUsd: 38.2 },
  { symbol: 'JEPQ', name: 'JPMorgan Nasdaq Equity Premium', issuer: 'JPMorgan', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.35, aumBillionUsd: 21.5 },
  { symbol: 'VTV', name: 'Vanguard Value ETF', issuer: 'Vanguard', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.04, aumBillionUsd: 132.0 },
  { symbol: 'VUG', name: 'Vanguard Growth ETF', issuer: 'Vanguard', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.04, aumBillionUsd: 158.0 },
  { symbol: 'TQQQ', name: 'ProShares UltraPro QQQ (3x)', issuer: 'ProShares', category: 'dividend_factor', categoryLabel: 'Dividend & Factor', expenseRatioPct: 0.88, aumBillionUsd: 24.5 },

  // Fixed Income & Bond ETFs (12)
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.15, aumBillionUsd: 61.5 },
  { symbol: 'IEF', name: 'iShares 7-10 Year Treasury Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.15, aumBillionUsd: 32.0 },
  { symbol: 'IEI', name: 'iShares 3-7 Year Treasury Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.15, aumBillionUsd: 14.2 },
  { symbol: 'SHY', name: 'iShares 1-3 Year Treasury Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.15, aumBillionUsd: 23.4 },
  { symbol: 'SGOV', name: 'iShares 0-3 Month Treasury Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.09, aumBillionUsd: 32.5 },
  { symbol: 'BIL', name: 'SPDR Bloomberg 1-3M T-Bill', issuer: 'State Street', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.14, aumBillionUsd: 36.8 },
  { symbol: 'BND', name: 'Vanguard Total Bond Market ETF', issuer: 'Vanguard', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.03, aumBillionUsd: 124.0 },
  { symbol: 'AGG', name: 'iShares Core US Aggregate Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.03, aumBillionUsd: 121.0 },
  { symbol: 'LQD', name: 'iShares iBoxx $ Inv Grade Corp', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.14, aumBillionUsd: 31.2 },
  { symbol: 'HYG', name: 'iShares iBoxx $ High Yield Corp', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.49, aumBillionUsd: 16.4 },
  { symbol: 'TIP', name: 'iShares TIPS Inflation Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.19, aumBillionUsd: 17.8 },
  { symbol: 'EMB', name: 'iShares JPMorgan USD EM Bond', issuer: 'BlackRock', category: 'bond_fixed_income', categoryLabel: 'Bond & Fixed Income', expenseRatioPct: 0.39, aumBillionUsd: 15.2 },

  // Commodities & Currency ETFs (10)
  { symbol: 'GLD', name: 'SPDR Gold Shares', issuer: 'State Street', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.40, aumBillionUsd: 76.0 },
  { symbol: 'IAU', name: 'iShares Gold Trust', issuer: 'BlackRock', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.25, aumBillionUsd: 34.5 },
  { symbol: 'SLV', name: 'iShares Silver Trust', issuer: 'BlackRock', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.50, aumBillionUsd: 14.8 },
  { symbol: 'GDX', name: 'VanEck Gold Miners ETF', issuer: 'VanEck', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.51, aumBillionUsd: 14.2 },
  { symbol: 'USO', name: 'United States Oil Fund', issuer: 'USCF', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.60, aumBillionUsd: 1.4 },
  { symbol: 'UNG', name: 'United States Natural Gas Fund', issuer: 'USCF', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 1.11, aumBillionUsd: 0.9 },
  { symbol: 'DBC', name: 'Invesco DB Commodity Index', issuer: 'Invesco', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.87, aumBillionUsd: 1.6 },
  { symbol: 'CPER', name: 'United States Copper Index', issuer: 'USCF', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.88, aumBillionUsd: 0.18 },
  { symbol: 'PPLT', name: 'abrdn Physical Platinum ETF', issuer: 'abrdn', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.60, aumBillionUsd: 1.1 },
  { symbol: 'UUP', name: 'Invesco DB US Dollar Bullish', issuer: 'Invesco', category: 'commodity_currency', categoryLabel: 'Commodity & Currency', expenseRatioPct: 0.77, aumBillionUsd: 0.42 },
];

// 28 Bond Futures, US Treasuries, TIPS, Aggregate, Corporate Credit, Muni & EM/Global Bond Benchmarks
export const BOND_BENCHMARK_DEFS: BondBenchmarkDef[] = [
  // Treasury Futures (5)
  { symbol: 'UB=F', name: 'Ultra US Treasury Bond Futures', group: 'Treasury Futures', durationLabel: '~23.5Y', fallbackPrice: 122.0, yieldAnchor: '30y', yieldSpreadPct: 0.12, isFutures: true },
  { symbol: 'ZB=F', name: 'US 30-Year Treasury Bond Futures', group: 'Treasury Futures', durationLabel: '~16.8Y', fallbackPrice: 116.5, yieldAnchor: '30y', yieldSpreadPct: 0, isFutures: true },
  { symbol: 'ZN=F', name: 'US 10-Year Treasury Note Futures', group: 'Treasury Futures', durationLabel: '~6.4Y', fallbackPrice: 109.2, yieldAnchor: '10y', yieldSpreadPct: 0, isFutures: true },
  { symbol: 'ZF=F', name: 'US 5-Year Treasury Note Futures', group: 'Treasury Futures', durationLabel: '~4.1Y', fallbackPrice: 106.4, yieldAnchor: '5y', yieldSpreadPct: 0, isFutures: true },
  { symbol: 'ZT=F', name: 'US 2-Year Treasury Note Futures', group: 'Treasury Futures', durationLabel: '~1.9Y', fallbackPrice: 102.8, yieldAnchor: '2y', yieldSpreadPct: 0, isFutures: true },

  // US Treasury ETFs across full curve (8)
  { symbol: 'SGOV', name: 'iShares 0-3 Month Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '0.1Y', fallbackPrice: 100.4, yieldAnchor: '3m', yieldSpreadPct: 0 },
  { symbol: 'BIL', name: 'SPDR Bloomberg 1-3M T-Bill ETF', group: 'US Bond ETF', durationLabel: '0.1Y', fallbackPrice: 91.5, yieldAnchor: '3m', yieldSpreadPct: -0.05 },
  { symbol: 'SHV', name: 'iShares Short Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '0.3Y', fallbackPrice: 110.2, yieldAnchor: '3m', yieldSpreadPct: 0.04 },
  { symbol: 'SHY', name: 'iShares 1-3 Year Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '1.9Y', fallbackPrice: 82.1, yieldAnchor: '2y', yieldSpreadPct: 0 },
  { symbol: 'IEI', name: 'iShares 3-7 Year Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '4.4Y', fallbackPrice: 116.8, yieldAnchor: '5y', yieldSpreadPct: 0 },
  { symbol: 'IEF', name: 'iShares 7-10 Year Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '7.2Y', fallbackPrice: 92.8, yieldAnchor: '10y', yieldSpreadPct: 0 },
  { symbol: 'TLH', name: 'iShares 10-20 Year Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '12.6Y', fallbackPrice: 101.2, yieldAnchor: '30y', yieldSpreadPct: -0.1 },
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury Bond ETF', group: 'US Bond ETF', durationLabel: '16.5Y', fallbackPrice: 88.5, yieldAnchor: '30y', yieldSpreadPct: 0 },

  // TIPS & Inflation-Protected (2)
  { symbol: 'TIP', name: 'iShares TIPS Inflation Bond ETF', group: 'TIPS & Inflation', durationLabel: '6.6Y', fallbackPrice: 107.2, yieldAnchor: '10y', yieldSpreadPct: -2.25 },
  { symbol: 'STIP', name: 'iShares 0-5Y TIPS Bond ETF', group: 'TIPS & Inflation', durationLabel: '2.4Y', fallbackPrice: 98.4, yieldAnchor: '2y', yieldSpreadPct: -2.1 },

  // Muni & Aggregate Core (3)
  { symbol: 'BND', name: 'Vanguard Total Bond Market ETF', group: 'Muni & Aggregate', durationLabel: '6.0Y', fallbackPrice: 72.5, yieldAnchor: '10y', yieldSpreadPct: 0.35 },
  { symbol: 'AGG', name: 'iShares Core US Aggregate Bond ETF', group: 'Muni & Aggregate', durationLabel: '6.1Y', fallbackPrice: 97.4, yieldAnchor: '10y', yieldSpreadPct: 0.38 },
  { symbol: 'MUB', name: 'iShares National Muni Bond ETF', group: 'Muni & Aggregate', durationLabel: '6.3Y', fallbackPrice: 106.2, yieldAnchor: '10y', yieldSpreadPct: -0.85 },

  // Corporate & High-Yield Credit (5)
  { symbol: 'LQD', name: 'iShares IG Corporate Bond ETF', group: 'Corporate & Credit', durationLabel: '8.4Y', fallbackPrice: 107.5, yieldAnchor: '10y', yieldSpreadPct: 0.92 },
  { symbol: 'VCIT', name: 'Vanguard Intermediate Corp Bond ETF', group: 'Corporate & Credit', durationLabel: '6.1Y', fallbackPrice: 81.2, yieldAnchor: '5y', yieldSpreadPct: 0.85 },
  { symbol: 'HYG', name: 'iShares High Yield Corporate Bond ETF', group: 'Corporate & Credit', durationLabel: '3.4Y', fallbackPrice: 78.6, yieldAnchor: '5y', yieldSpreadPct: 3.15 },
  { symbol: 'JNK', name: 'SPDR Bloomberg High Yield Bond ETF', group: 'Corporate & Credit', durationLabel: '3.2Y', fallbackPrice: 95.8, yieldAnchor: '5y', yieldSpreadPct: 3.22 },
  { symbol: 'BKLN', name: 'Invesco Senior Loan Floating ETF', group: 'Corporate & Credit', durationLabel: '0.2Y', fallbackPrice: 21.1, yieldAnchor: '3m', yieldSpreadPct: 3.6 },

  // Emerging Markets & Global Sovereign Bond ETFs (5)
  { symbol: 'EMB', name: 'iShares JPMorgan USD EM Bond ETF', group: 'EM & Global Bonds', durationLabel: '7.1Y', fallbackPrice: 89.4, yieldAnchor: '10y', yieldSpreadPct: 2.35 },
  { symbol: 'VWOB', name: 'Vanguard Emerging Markets Gov Bond', group: 'EM & Global Bonds', durationLabel: '6.8Y', fallbackPrice: 64.5, yieldAnchor: '10y', yieldSpreadPct: 2.4 },
  { symbol: 'BNDX', name: 'Vanguard Total Intl Bond ETF (Hedged)', group: 'EM & Global Bonds', durationLabel: '7.4Y', fallbackPrice: 49.2, yieldAnchor: '10y', yieldSpreadPct: -0.9 },
  { symbol: 'BWX', name: 'SPDR Intl Treasury Bond ETF (Unhedged)', group: 'EM & Global Bonds', durationLabel: '7.8Y', fallbackPrice: 22.1, yieldAnchor: '10y', yieldSpreadPct: -1.1 },
  { symbol: 'IGOV', name: 'iShares Intl Treasury Bond ETF', group: 'EM & Global Bonds', durationLabel: '7.7Y', fallbackPrice: 41.0, yieldAnchor: '10y', yieldSpreadPct: -1.05 },
];

// 28 Global Sovereign 10Y Bonds (US is enriched live from ^TNX)
export const SOVEREIGN_YIELD_CATALOG: SovereignYieldDef[] = [
  { country: 'United States', code: 'US', flag: '🇺🇸', region: 'Americas', bondName: 'US Treasury 10Y (^TNX)', yield10yPct: 4.32, policyRatePct: 4.38, inflationPct: 2.7, outlook: 'Acuan bebas risiko global' },
  { country: 'Indonesia', code: 'ID', flag: '🇮🇩', region: 'Asia-Pacific', bondName: 'IndoGB / SBN 10Y', yield10yPct: 6.84, policyRatePct: 5.75, inflationPct: 2.1, outlook: 'Real yield tinggi menarik inflow SBN' },
  { country: 'Germany', code: 'DE', flag: '🇩🇪', region: 'Europe', bondName: 'Euro Bund 10Y', yield10yPct: 2.42, policyRatePct: 2.75, inflationPct: 2.3, outlook: 'Safe haven utama zona Euro' },
  { country: 'United Kingdom', code: 'GB', flag: '🇬🇧', region: 'Europe', bondName: 'UK Gilt 10Y', yield10yPct: 4.52, policyRatePct: 4.50, inflationPct: 2.6, outlook: 'Inflasi jasa menjaga yield Gilt tinggi' },
  { country: 'Japan', code: 'JP', flag: '🇯🇵', region: 'Asia-Pacific', bondName: 'JGB 10Y', yield10yPct: 1.24, policyRatePct: 0.50, inflationPct: 2.5, outlook: 'Normalisasi BoJ menekan Yen carry trade' },
  { country: 'Singapore', code: 'SG', flag: '🇸🇬', region: 'Asia-Pacific', bondName: 'SGS 10Y', yield10yPct: 2.86, policyRatePct: 2.95, inflationPct: 1.8, outlook: 'Safe haven AAA kawasan ASEAN' },
  { country: 'China', code: 'CN', flag: '🇨🇳', region: 'Asia-Pacific', bondName: 'CGB 10Y', yield10yPct: 1.72, policyRatePct: 3.10, inflationPct: 0.4, outlook: 'Stimulus PBoC menekan yield panjang' },
  { country: 'India', code: 'IN', flag: '🇮🇳', region: 'Asia-Pacific', bondName: 'India G-Sec 10Y', yield10yPct: 6.72, policyRatePct: 6.25, inflationPct: 4.3, outlook: 'Inklusi indeks JPMorgan EM mendorong inflow' },
  { country: 'South Korea', code: 'KR', flag: '🇰🇷', region: 'Asia-Pacific', bondName: 'KTB 10Y', yield10yPct: 2.82, policyRatePct: 2.75, inflationPct: 2.1, outlook: 'Stabilitas ekspor semikonduktor & WGBI' },
  { country: 'Australia', code: 'AU', flag: '🇦🇺', region: 'Asia-Pacific', bondName: 'ACGB 10Y', yield10yPct: 4.44, policyRatePct: 4.10, inflationPct: 2.8, outlook: 'Korelasi erat dengan US Treasury & komoditas' },
  { country: 'Canada', code: 'CA', flag: '🇨🇦', region: 'Americas', bondName: 'Canada GoC 10Y', yield10yPct: 3.18, policyRatePct: 3.00, inflationPct: 1.9, outlook: 'Siklus pemangkasan BoC menahan yield' },
  { country: 'France', code: 'FR', flag: '🇫🇷', region: 'Europe', bondName: 'French OAT 10Y', yield10yPct: 3.16, policyRatePct: 2.75, inflationPct: 1.8, outlook: 'Spread terhadap Bund dipantau karena defisit fiskal' },
  { country: 'Italy', code: 'IT', flag: '🇮🇹', region: 'Europe', bondName: 'Italian BTP 10Y', yield10yPct: 3.58, policyRatePct: 2.75, inflationPct: 1.7, outlook: 'Carry trade menarik di zona Euro' },
  { country: 'Spain', code: 'ES', flag: '🇪🇸', region: 'Europe', bondName: 'Spanish Bono 10Y', yield10yPct: 3.08, policyRatePct: 2.75, inflationPct: 2.4, outlook: 'Pertumbuhan pariwisata menjaga disiplin fiskal' },
  { country: 'Netherlands', code: 'NL', flag: '🇳🇱', region: 'Europe', bondName: 'Dutch DSL 10Y', yield10yPct: 2.68, policyRatePct: 2.75, inflationPct: 3.1, outlook: 'Peringkat kredit AAA dekat Bund Jerman' },
  { country: 'Switzerland', code: 'CH', flag: '🇨🇭', region: 'Europe', bondName: 'Swiss Confed 10Y', yield10yPct: 0.48, policyRatePct: 0.50, inflationPct: 0.6, outlook: 'Yield terendah Eropa sebagai safe haven' },
  { country: 'Sweden', code: 'SE', flag: '🇸🇪', region: 'Europe', bondName: 'Swedish SGB 10Y', yield10yPct: 2.34, policyRatePct: 2.25, inflationPct: 1.5, outlook: 'Riksbank melonggarkan kebijakan bertahap' },
  { country: 'Norway', code: 'NO', flag: '🇳🇴', region: 'Europe', bondName: 'Norwegian NGB 10Y', yield10yPct: 3.92, policyRatePct: 4.50, inflationPct: 2.6, outlook: 'Didukung dana abadi migas terbesar dunia' },
  { country: 'Poland', code: 'PL', flag: '🇵🇱', region: 'Europe', bondName: 'Polish POLGB 10Y', yield10yPct: 5.88, policyRatePct: 5.75, inflationPct: 4.7, outlook: 'Yield tertinggi Eropa Tengah dari ekspansi fiskal' },
  { country: 'Malaysia', code: 'MY', flag: '🇲🇾', region: 'Asia-Pacific', bondName: 'MGS 10Y', yield10yPct: 3.81, policyRatePct: 3.00, inflationPct: 1.9, outlook: 'Stabilitas OPR BNM menarik investor syariah & konvensional' },
  { country: 'Thailand', code: 'TH', flag: '🇹🇭', region: 'Asia-Pacific', bondName: 'ThaiGB 10Y', yield10yPct: 2.28, policyRatePct: 2.00, inflationPct: 1.1, outlook: 'Inflasi rendah menahan yield obligasi Thailand' },
  { country: 'Philippines', code: 'PH', flag: '🇵🇭', region: 'Asia-Pacific', bondName: 'PH BTR 10Y', yield10yPct: 6.12, policyRatePct: 5.75, inflationPct: 2.9, outlook: 'Premi pertumbuhan ASEAN yang kompetitif' },
  { country: 'Vietnam', code: 'VN', flag: '🇻🇳', region: 'Asia-Pacific', bondName: 'Vietnam Gov 10Y', yield10yPct: 2.96, policyRatePct: 4.50, inflationPct: 3.3, outlook: 'Likuiditas domestik kuat di tengah arus FDI' },
  { country: 'Brazil', code: 'BR', flag: '🇧🇷', region: 'Americas', bondName: 'Brazil NTN-F 10Y', yield10yPct: 14.35, policyRatePct: 13.25, inflationPct: 4.8, outlook: 'Real yield tertinggi di antara ekonomi G20' },
  { country: 'Mexico', code: 'MX', flag: '🇲🇽', region: 'Americas', bondName: 'Mexico MBono 10Y', yield10yPct: 9.82, policyRatePct: 9.50, inflationPct: 3.6, outlook: 'Carry trade populer Amerika Latin' },
  { country: 'South Africa', code: 'ZA', flag: '🇿🇦', region: 'Middle East & Africa', bondName: 'SAGB 10Y (R2035)', yield10yPct: 10.42, policyRatePct: 7.50, inflationPct: 3.2, outlook: 'Yield nominal tinggi dengan perbaikan struktural' },
  { country: 'Turkey', code: 'TR', flag: '🇹🇷', region: 'Middle East & Africa', bondName: 'Turkish Gov 10Y', yield10yPct: 27.60, policyRatePct: 42.50, inflationPct: 39.1, outlook: 'Disinflasi bertahap di bawah kebijakan ortodoks CBRT' },
  { country: 'Saudi Arabia', code: 'SA', flag: '🇸🇦', region: 'Middle East & Africa', bondName: 'Saudi Sukuk/Gov 10Y', yield10yPct: 5.18, policyRatePct: 5.00, inflationPct: 1.9, outlook: 'Spread tipis terhadap US Treasury seiring peg Riyal' },
];
