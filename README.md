# TradeEngine — TradingView-style Charting & REA Agent Platform

A modern, high-performance financial charting and quantitative analysis platform built with **TradingView Lightweight Charts**, **React**, **TypeScript**, and **Tailwind CSS**, featuring the **REA Agent (Reasoning, Execution, Analysis)**.

---

## 🌟 Key Features

### 1. 📈 Professional TradingView Charting
- **Official TradingView Engine**: Built on TradingView's canvas-accelerated `lightweight-charts`.
- **Chart Styles**: Toggle between Candlestick, Line, and Area charts.
- **Multiple Timeframes**: `1m`, `5m`, `15m`, `1h`, `4h`, `1D`.
- **Supported Assets**:
  - Crypto: `BTC/USDT`, `ETH/USDT`, `SOL/USDT`
  - Equities: `NVDA`, `AAPL`, `TSLA`
  - Forex: `EUR/USD`
- **Real-Time Market Tick Feeds**: Dynamic candle creation, sub-second tick oscillations, and volume histograms.
- **Drawing Tools**: Crosshair pointer, Trendlines, Horizontal S/R levels, Fibonacci retracement, Long/Short risk calculators, magnet mode, and ruler.

---

### 2. 🧮 Custom Indicator Engine & Script Studio
- **Pre-built Technical Indicators**:
  - **Trend**: EMA (20, 50, 200), SMA (20), Supertrend (10, 3), VWAP (Volume Weighted Average Price)
  - **Volatility**: Bollinger Bands (20, 2), Average True Range (ATR 14)
  - **Momentum & Oscillators**: RSI (14) with overbought/oversold bands, MACD (12, 26, 9) with histogram & signal line
- **Custom Script Studio (Pine/JS Language)**:
  - Write custom trading algorithms in JavaScript directly in the browser.
  - Access to real-time arrays: `closes`, `highs`, `lows`, `opens`, `volumes`, `times`.
  - Built-in functions: `sma(period)`, `ema(period)`, `rsi(period)`, `highest(arr, len)`, `lowest(arr, len)`, `crossover(a, b)`, `crossunder(a, b)`.
  - Compile, validate, and plot custom indicators onto the **Main Chart (Overlay)** or a **Separate Sub-Pane** with customizable colors.

---

### 3. 🤖 The REA Agent (Reasoning • Execution • Analysis)
An autonomous quantitative agent built into the platform:

#### 🧠 R — Reasoning Engine
- **Market Structure Evaluation**: Analyzes trend direction, EMA ribbon alignment, and market regime (Bullish / Bearish / Sideways).
- **Pattern Recognition**: Automatically scans and highlights candlestick formations (Bullish/Bearish Engulfing, Hammers, Shooting Stars, Dojis).
- **Multi-Indicator Consensus**: Calculates a consensus score from `-100` (Extreme Bearish) to `+100` (Extreme Bullish) across moving averages, oscillators, volatility bands, and volume.
- **Support & Resistance Clusters**: Detects dynamic pivot highs and lows.
- **Reasoning Narrative**: Explains step-by-step why the agent made a specific technical recommendation.

#### 🎯 E — Execution Engine
- **Trade Setup Generation**: Formulates structured `LONG` or `SHORT` trade plans with precise **Entry Price**, **Stop Loss (SL)**, and dual **Take Profit targets (TP1 & TP2)**.
- **Dynamic Risk Management**: Calculates risk-to-reward ratios (1:1.8 to 1:3.0) and recommended position sizing based on portfolio risk % (1% - 5%).
- **1-Click Execution**: Instantly launches paper trades into the simulated execution ledger.
- **Active Trade Tracking**: Real-time unrealized PnL ($ and %) tracking with automated SL/TP hit detection.

#### 📊 A — Analysis Engine
- **Performance Analytics**: Win rate (%), Net Realized P&L ($), Profit Factor, Max Drawdown (%), Sharpe Ratio, Expectancy, and Average Win/Loss.
- **Algorithmic Post-Mortem**: Continuous retrospective analysis on executed trades.
- **Trade Ledger & CSV Export**: Export complete trade history for offline analysis or journal tracking.
- **REA Copilot Chat**: Interactive conversational assistant to query market structure, risk levels, and indicator behavior.

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ or v20+)
- npm or pnpm

### Installation & Run

1. Clone or navigate to the project directory:
   ```bash
   cd c:\Users\Nagarjuna\OneDrive\Desktop\Tradeengine
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Launch development server:
   ```bash
   npm run dev
   ```

4. Open your browser:
   ```
   http://localhost:3000
   ```

5. Build for production:
   ```bash
   npm run build
   ```
