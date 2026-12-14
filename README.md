# AlphaQuant M15

Quantitative MetaTrader 5 (`MQL5`) Expert Advisor and interactive browser-based simulation studio engineered specifically for the 15-minute (`PERIOD_M15`) timeframe.

Instead of relying on lagging retail indicator crossovers, **AlphaQuant M15 v2.0** combines statistical mean-reversion, ordinary least squares trend regression, adaptive Kalman filtering, realized volatility regime gating, and strict fractional risk sizing in a compile-clean MQL5 engine.

---

## Key Capabilities

### 1. MQL5 Quantitative Decision Engine (`AlphaQuant_M15.mq5`)
- **Strict New-Bar Execution (`PERIOD_M15`):** Evaluates entry signals exclusively on newly closed M15 bars (`iTime(_Symbol, PERIOD_M15, 0)`) to prevent intrabar repainting and tick noise.
- **Realized Log-Return Volatility & ATR Normalization:** Computes rolling continuous log returns $r_t = \ln(P_t / P_{t-1})$ annualized across M15 intervals ($24{,}192\text{ bars/yr}$) to filter out low-liquidity squeezes and high-volatility shocks.
- **Ornstein-Uhlenbeck Rolling Z-Score:** Identifies statistical price extremes ($|Z_t| \ge \text{Threshold}$) in range-bound regimes with active equilibrium take-profit exits (`InpZScoreExit`) and half-life stagnation time-stops (`InpMaxBarsMeanRev`).
- **Rolling OLS Linear Regression ($R^2$) & Kaufman Efficiency Ratio ($\text{ER}$):** Measures trend linearity and directional efficiency to block counter-trend mean-reversion entries and capture confirmed trend pullbacks.
- **1D Kalman Adaptive State Filter & Candle Confirmation:** Tracks latent price velocity and enforces candle rejection / pullback resumption confirmation to avoid catching falling knives.
- **Confluence Quality Gate (0–100):** Scores setups across regime clarity, Z-score extremity, higher-timeframe EMA alignment (`PERIOD_H1` / `PERIOD_H4`), and spread-to-ATR efficiency.

### 2. Execution Safety & Risk Management
- **Volatility-Adjusted Fractional Sizing:** Calculates lot volume from capital equity, `InpRiskPercent`, and ATR-derived stop-loss distance, dynamically rounded to `SYMBOL_VOLUME_STEP` and clamped to broker min/max/limit bounds.
- **Broker Compliance Checks:** Normalizes prices to `SYMBOL_TRADE_TICK_SIZE`, verifies `SYMBOL_TRADE_STOPS_LEVEL` and `SYMBOL_TRADE_FREEZE_LEVEL`, checks free margin via `OrderCalcMargin()`, and inspects `ResultRetcode()`.
- **Hard Guardrails:** Maximum spread points & spread-to-ATR cost filter, daily drawdown circuit breaker (`InpMaxDailyLossPct`), daily profit lock (`InpMaxDailyProfitPct`), cooldown bars, server trading-hour window (including overnight wrap-around), and Friday late-entry cutoff.
- **Netting & Hedging Safe:** Uses `CTrade`, `CPositionInfo`, `CSymbolInfo`, and `PositionSelectByTicket` with clean `IndicatorRelease()` cleanup in `OnDeinit()`.

### 3. Interactive Web Studio
- **MQL5 Source Explorer & Customizer:** Inspect syntax-highlighted `AlphaQuant_M15.mq5` code, jump directly to modules, customize inputs live, copy source, or export `.mq5` and native MT5 `.set` preset files.
- **Quantitative Simulation Lab:** Test synthetic M15 regime shifts across `EURUSD`, `GBPUSD`, `USDJPY`, and `XAUUSD` with interactive candlestick charts, $\pm\sigma$ bands, live on-chart telemetry HUD previews, and trade execution ledgers.
- **Fractional Risk Sizing Calculator:** Interactive derivation of lot sizing, stop distances, and daily circuit-breaker thresholds.
- **Math Specification & MT5 Deployment Guide:** Complete mathematical reference and step-by-step MetaEditor compilation & Strategy Tester instructions.

---

## Getting Started (Web Studio)

### Prerequisites
- Node.js 20+ (or Bun)

### Local Development
```bash
# Install dependencies
npm install

# Start the development server on port 3000
npm run dev

# Type-check and build for production
npm run lint
npm run build
```

---

## Deploying to MetaTrader 5

1. Open the **MQL5 Source** tab in the web studio and click **Download .mq5** (and optionally **Export .set**).
2. In MetaTrader 5, go to **File → Open Data Folder → `MQL5/Experts/`** and paste `AlphaQuant_M15.mq5`.
3. Press **F4** to open **MetaEditor**, open `AlphaQuant_M15.mq5`, and press **F7** to compile (`0 errors, 0 warnings`).
4. Enable **Algo Trading** in MetaTrader 5, attach `AlphaQuant_M15` to a **`PERIOD_M15`** chart, and load your `.set` preset if desired.
5. For backtesting, open Strategy Tester (**Ctrl+R**), select `PERIOD_M15`, and run **"Every tick based on real ticks"** or **"Open prices only"**.

---

## Project Structure

```text
├── index.html                  # App entry HTML & font configuration
├── package.json                # Dependencies & build scripts
├── src/
│   ├── App.tsx                 # Main application shell & navigation
│   ├── data/
│   │   ├── mql5Code.ts         # Complete MQL5 EA generator & .set preset builder
│   │   └── quantMath.ts        # TypeScript mirror of Z-score, OLS, Kalman, ER & backtester
│   └── components/
│       ├── TopBar.tsx          # Header navigation & quick .mq5 export
│       ├── CodeExplorer.tsx    # Syntax-highlighted MQL5 viewer & live parameter customizer
│       ├── QuantLab.tsx        # Interactive M15 chart, HUD preview & trade ledger
│       ├── RiskCalculator.tsx  # Fractional lot sizing & risk guardrail lab
│       ├── MathDocs.tsx        # Mathematical formulations & regime matrix
│       └── InstallGuide.tsx    # Step-by-step MT5 compilation & compliance guide
└── LICENSE
```

---

## Disclaimer

This software and Expert Advisor code are provided for educational, research, and quantitative strategy development purposes only. Algorithmic trading in financial markets carries substantial risk of loss. Always validate thoroughly on historical tick data and demo accounts before deploying to live capital.

## License

Licensed under the [MIT License](LICENSE).
