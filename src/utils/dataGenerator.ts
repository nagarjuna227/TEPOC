import { Candle, SymbolInfo, Timeframe } from '../types';

export const SUPPORTED_SYMBOLS: SymbolInfo[] = [
  // Indian Indices
  { symbol: 'NIFTY 50', name: 'NIFTY 50 Index', category: 'Indian Indices', basePrice: 25228, precision: 2, minMove: 0.05, yahooTicker: '^NSEI' },
  { symbol: 'BANK NIFTY', name: 'Nifty Bank Index', category: 'Indian Indices', basePrice: 53150, precision: 2, minMove: 0.05, yahooTicker: '^NSEBANK' },
  { symbol: 'SENSEX', name: 'BSE Sensex 30', category: 'Indian Indices', basePrice: 82500, precision: 2, minMove: 0.05, yahooTicker: '^BSESN' },

  // Indian Stocks (NSE)
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd', category: 'Indian Stocks', basePrice: 1363, precision: 2, minMove: 0.05, yahooTicker: 'RELIANCE.NS' },
  { symbol: 'TCS', name: 'Tata Consultancy Services', category: 'Indian Stocks', basePrice: 4230, precision: 2, minMove: 0.05, yahooTicker: 'TCS.NS' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', category: 'Indian Stocks', basePrice: 1780, precision: 2, minMove: 0.05, yahooTicker: 'HDFCBANK.NS' },
  { symbol: 'INFY', name: 'Infosys Ltd', category: 'Indian Stocks', basePrice: 1875, precision: 2, minMove: 0.05, yahooTicker: 'INFY.NS' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd', category: 'Indian Stocks', basePrice: 790, precision: 2, minMove: 0.05, yahooTicker: 'TATAMOTORS.NS' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', category: 'Indian Stocks', basePrice: 1260, precision: 2, minMove: 0.05, yahooTicker: 'ICICIBANK.NS' },
  { symbol: 'SBIN', name: 'State Bank of India', category: 'Indian Stocks', basePrice: 830, precision: 2, minMove: 0.05, yahooTicker: 'SBIN.NS' },
  { symbol: 'ITC', name: 'ITC Ltd', category: 'Indian Stocks', basePrice: 485, precision: 2, minMove: 0.05, yahooTicker: 'ITC.NS' },

  // Global & Crypto
  { symbol: 'BTC/USDT', name: 'Bitcoin', category: 'Crypto', basePrice: 91450, precision: 2, minMove: 0.1, yahooTicker: 'BTC-USD' },
  { symbol: 'ETH/USDT', name: 'Ethereum', category: 'Crypto', basePrice: 3120, precision: 2, minMove: 0.05, yahooTicker: 'ETH-USD' },
  { symbol: 'SOL/USDT', name: 'Solana', category: 'Crypto', basePrice: 215, precision: 2, minMove: 0.01, yahooTicker: 'SOL-USD' },
  { symbol: 'NVDA', name: 'NVIDIA Corp', category: 'Stocks', basePrice: 142.5, precision: 2, minMove: 0.01, yahooTicker: 'NVDA' },
  { symbol: 'AAPL', name: 'Apple Inc', category: 'Stocks', basePrice: 228.4, precision: 2, minMove: 0.01, yahooTicker: 'AAPL' },
  { symbol: 'TSLA', name: 'Tesla Inc', category: 'Stocks', basePrice: 320.8, precision: 2, minMove: 0.01, yahooTicker: 'TSLA' },
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', category: 'Forex', basePrice: 1.054, precision: 5, minMove: 0.00001, yahooTicker: 'EURUSD=X' },
];

export function getTimeframeSeconds(tf: Timeframe): number {
  switch (tf) {
    case '1m': return 60;
    case '5m': return 300;
    case '15m': return 900;
    case '1h': return 3600;
    case '4h': return 14400;
    case '1D': return 86400;
  }
}

/**
 * Fetch real live market candles from Yahoo Finance via the Vite proxy (/api/yahoo).
 * Seamlessly falls back to the high-fidelity simulator if network is unavailable or markets closed.
 */
export async function fetchLiveMarketData(
  symbolInfo: SymbolInfo,
  timeframe: Timeframe
): Promise<Candle[] | null> {
  if (!symbolInfo.yahooTicker) return null;

  try {
    let interval = '15m';
    let range = '5d';

    if (timeframe === '1m') {
      interval = '1m';
      range = '1d';
    } else if (timeframe === '5m') {
      interval = '5m';
      range = '2d';
    } else if (timeframe === '15m') {
      interval = '15m';
      range = '5d';
    } else if (timeframe === '1h' || timeframe === '4h') {
      interval = '60m';
      range = '1mo';
    } else if (timeframe === '1D') {
      interval = '1d';
      range = '1y';
    }

    const encodedTicker = encodeURIComponent(symbolInfo.yahooTicker);
    const url = `/api/yahoo/v8/finance/chart/${encodedTicker}?interval=${interval}&range=${range}`;

    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return null;

    const timestamps: number[] = result.timestamp || [];
    const quote = result.indicators?.quote?.[0];
    if (!quote || timestamps.length === 0) return null;

    const opens: number[] = quote.open || [];
    const highs: number[] = quote.high || [];
    const lows: number[] = quote.low || [];
    const closes: number[] = quote.close || [];
    const volumes: number[] = quote.volume || [];

    const candles: Candle[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (
        closes[i] !== null &&
        opens[i] !== null &&
        highs[i] !== null &&
        lows[i] !== null &&
        !isNaN(closes[i])
      ) {
        candles.push({
          time: timestamps[i],
          open: Number(opens[i].toFixed(symbolInfo.precision)),
          high: Number(highs[i].toFixed(symbolInfo.precision)),
          low: Number(lows[i].toFixed(symbolInfo.precision)),
          close: Number(closes[i].toFixed(symbolInfo.precision)),
          volume: volumes[i] || 100,
        });
      }
    }

    return candles.length > 10 ? candles : null;
  } catch (err) {
    console.warn('Live market data fetch encountered error, using simulator:', err);
    return null;
  }
}

export function generateCandleData(
  symbolInfo: SymbolInfo,
  timeframe: Timeframe,
  count: number = 250
): Candle[] {
  const tfSeconds = getTimeframeSeconds(timeframe);
  const now = Math.floor(Date.now() / 1000);
  const startTime = now - count * tfSeconds;

  const candles: Candle[] = [];
  let currentPrice = symbolInfo.basePrice;
  const isForex = symbolInfo.category === 'Forex';
  const isIndex = symbolInfo.category === 'Indian Indices';
  const volatility = isForex ? 0.0008 : isIndex ? 0.0025 : 0.004;

  let trendDirection = 1;
  let trendCount = 0;

  for (let i = 0; i < count; i++) {
    const time = startTime + i * tfSeconds;

    if (trendCount++ > 15 + Math.random() * 20) {
      trendDirection = Math.random() > 0.48 ? 1 : -1;
      trendCount = 0;
    }

    const open = currentPrice;
    const changePercent = (Math.random() - 0.49 + trendDirection * 0.08) * volatility;
    const close = Math.max(open * (1 + changePercent), 0.0001);

    const highExtra = Math.random() * volatility * 0.8 * open;
    const lowExtra = Math.random() * volatility * 0.8 * open;

    const high = Math.max(open, close) + highExtra;
    const low = Math.min(open, close) - lowExtra;

    const baseVol = symbolInfo.category === 'Indian Stocks' ? 25000 : symbolInfo.category === 'Crypto' ? 450 : 12000;
    const volume = Math.floor(baseVol * (0.6 + Math.random() * 1.5) * (Math.abs(close - open) / (open * volatility + 0.0001) + 0.5));

    candles.push({
      time,
      open: Number(open.toFixed(symbolInfo.precision)),
      high: Number(high.toFixed(symbolInfo.precision)),
      low: Number(low.toFixed(symbolInfo.precision)),
      close: Number(close.toFixed(symbolInfo.precision)),
      volume,
    });

    currentPrice = close;
  }

  return candles;
}

export function generateNextTick(
  lastCandle: Candle,
  timeframe: Timeframe,
  symbolInfo: SymbolInfo
): { candle: Candle; isNewCandle: boolean } {
  const tfSeconds = getTimeframeSeconds(timeframe);
  const now = Math.floor(Date.now() / 1000);
  const candleTime = Math.floor(now / tfSeconds) * tfSeconds;

  const isForex = symbolInfo.category === 'Forex';
  const isIndex = symbolInfo.category === 'Indian Indices';
  const tickVol = isForex ? 0.0002 : isIndex ? 0.0006 : 0.0012;
  const change = (Math.random() - 0.5) * tickVol * lastCandle.close;
  const newClose = Number((lastCandle.close + change).toFixed(symbolInfo.precision));

  if (candleTime > lastCandle.time) {
    return {
      candle: {
        time: candleTime,
        open: lastCandle.close,
        high: Math.max(lastCandle.close, newClose),
        low: Math.min(lastCandle.close, newClose),
        close: newClose,
        volume: Math.floor(10 + Math.random() * 30),
      },
      isNewCandle: true,
    };
  } else {
    return {
      candle: {
        ...lastCandle,
        high: Math.max(lastCandle.high, newClose),
        low: Math.min(lastCandle.low, newClose),
        close: newClose,
        volume: lastCandle.volume + Math.floor(1 + Math.random() * 5),
      },
      isNewCandle: false,
    };
  }
}
