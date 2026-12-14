import React, { useState, useMemo } from 'react';
import { EAConfig } from '../data/mql5Code';
import {
  ASSET_PRESETS,
  AssetPreset,
  generateSyntheticM15Candles,
  runQuantitativePipeline,
  simulateBacktest,
  QuantitativeFrame,
} from '../data/quantMath';
import { Play, RotateCcw, ChevronRight, BarChart2, ShieldCheck, TrendingUp, Info } from 'lucide-react';

interface QuantLabProps {
  config: EAConfig;
}

export const QuantLab: React.FC<QuantLabProps> = ({ config }) => {
  const [selectedAsset, setSelectedAsset] = useState<AssetPreset>(ASSET_PRESETS[0]);
  const [seed, setSeed] = useState(42);
  const [barCount, setBarCount] = useState(90);
  const [selectedBarIndex, setSelectedBarIndex] = useState<number | null>(null);
  const [accountBalance, setAccountBalance] = useState(10000);

  // Generate synthetic candles and run pipeline
  const candles = useMemo(() => {
    return generateSyntheticM15Candles(selectedAsset, barCount, seed);
  }, [selectedAsset, barCount, seed]);

  const frames = useMemo(() => {
    return runQuantitativePipeline(candles, selectedAsset, config);
  }, [candles, selectedAsset, config]);

  const backtest = useMemo(() => {
    return simulateBacktest(frames, selectedAsset, config, accountBalance);
  }, [frames, selectedAsset, config, accountBalance]);

  // Selected or latest bar for telemetry
  const activeIndex = selectedBarIndex !== null ? selectedBarIndex : frames.length - 1;
  const activeFrame: QuantitativeFrame | undefined = frames[activeIndex];

  // SVG Chart Dimensions & Scale calculations
  const chartHeight = 340;
  const chartWidth = 920;
  const padding = { top: 20, right: 70, bottom: 30, left: 20 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;

  // Price range (min and max)
  const { minPrice, maxPrice } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    candles.forEach((c, idx) => {
      const f = frames[idx];
      min = Math.min(min, c.low);
      max = Math.max(max, c.high);
      if (f) {
        if (f.ouMean - f.ouStdev * 2.2 > 0) min = Math.min(min, f.ouMean - f.ouStdev * 2.2);
        max = Math.max(max, f.ouMean + f.ouStdev * 2.2);
      }
    });
    const spread = max - min || 1;
    return { minPrice: min - spread * 0.05, maxPrice: max + spread * 0.05 };
  }, [candles, frames]);

  const priceToY = (price: number) => {
    return padding.top + plotHeight - ((price - minPrice) / (maxPrice - minPrice)) * plotHeight;
  };

  const barStep = plotWidth / (candles.length || 1);
  const barToX = (index: number) => padding.left + index * barStep + barStep / 2;

  // Find trades associated with bars for execution markers
  const tradesByBar = useMemo(() => {
    const map = new Map<number, (typeof backtest.trades)[0]>();
    backtest.trades.forEach((t) => map.set(t.barIndex, t));
    return map;
  }, [backtest]);

  return (
    <div className="space-y-6">
      {/* Simulation Controls & Asset Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 bg-slate-900/60 rounded-xl border border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-300">Instrument:</span>
          <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800">
            {ASSET_PRESETS.map((asset) => (
              <button
                key={asset.symbol}
                onClick={() => {
                  setSelectedAsset(asset);
                  setSelectedBarIndex(null);
                }}
                className={`px-3 py-1 text-xs font-mono font-medium rounded transition-colors ${
                  selectedAsset.symbol === asset.symbol
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {asset.symbol}
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 pl-2 border-l border-slate-800">
            <span>Digits: <strong className="text-slate-200 font-mono">{selectedAsset.digits}</strong></span>
            <span>·</span>
            <span>Point: <strong className="text-slate-200 font-mono">{selectedAsset.point}</strong></span>
            <span>·</span>
            <span>Spread: <strong className="text-slate-200 font-mono">{selectedAsset.typicalSpreadPts} pts</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Capital:</span>
            <input
              type="number"
              value={accountBalance}
              onChange={(e) => setAccountBalance(Number(e.target.value) || 10000)}
              className="w-24 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white font-mono text-xs"
            />
          </div>

          <button
            onClick={() => {
              setSeed(Date.now() % 100000);
              setSelectedBarIndex(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Generate Regime Shift</span>
          </button>
        </div>
      </div>

      {/* Main Candlestick Chart Viewport */}
      <div className="p-4 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded bg-emerald-500/10 text-emerald-400">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                <span>{selectedAsset.name} ({selectedAsset.symbol})</span>
                <span className="text-xs font-mono font-normal text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                  PERIOD_M15
                </span>
              </h3>
            </div>
          </div>

          {/* Legend */}
          <div className="hidden md:flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-cyan-400 rounded" />
              <span className="text-slate-300">OU Mean (μ)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 border-t border-dashed border-cyan-400/70" />
              <span className="text-slate-400">±{config.zScoreEntry}σ Bands</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-amber-400" />
              <span className="text-slate-300">LinReg Trend (R²≥{config.r2TrendThreshold})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-slate-300">Buy Entry</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <span className="text-slate-300">Sell Entry</span>
            </div>
          </div>
        </div>

        {/* SVG Interactive Canvas */}
        <div className="relative overflow-x-auto bg-[#070b12] rounded-lg border border-slate-800/80 p-1">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-auto select-none font-mono"
            style={{ minWidth: '700px' }}
          >
            {/* Background Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
              const y = padding.top + plotHeight * frac;
              const priceVal = maxPrice - (maxPrice - minPrice) * frac;
              return (
                <g key={idx}>
                  <line
                    x1={padding.left}
                    y1={y}
                    x2={chartWidth - padding.right}
                    y2={y}
                    stroke="#1e293b"
                    strokeDasharray="2,3"
                    strokeWidth="1"
                  />
                  <text
                    x={chartWidth - padding.right + 8}
                    y={y + 3}
                    fill="#64748b"
                    fontSize="10"
                    textAnchor="start"
                  >
                    {priceVal.toFixed(selectedAsset.digits)}
                  </text>
                </g>
              );
            })}

            {/* Ornstein-Uhlenbeck Volatility Envelope Ribbon (±2σ) */}
            {frames.length > 2 && (
              <>
                {/* Upper Band Path */}
                <path
                  d={frames
                    .map((f, i) => {
                      const x = barToX(i);
                      const y = priceToY(f.ouMean + f.ouStdev * config.zScoreEntry);
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                  opacity="0.6"
                />
                {/* Lower Band Path */}
                <path
                  d={frames
                    .map((f, i) => {
                      const x = barToX(i);
                      const y = priceToY(f.ouMean - f.ouStdev * config.zScoreEntry);
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                  opacity="0.6"
                />
                {/* Mean Path */}
                <path
                  d={frames
                    .map((f, i) => {
                      const x = barToX(i);
                      const y = priceToY(f.ouMean);
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="1.2"
                  opacity="0.75"
                />
              </>
            )}

            {/* Linear Regression Trend Line (when R2 >= Threshold) */}
            {frames.length > 2 && (
              <path
                d={frames
                  .map((f, i) => {
                    if (f.linRegR2 < config.r2TrendThreshold) return null;
                    const x = barToX(i);
                    const y = priceToY(f.candle.close);
                    return `${x},${y}`;
                  })
                  .filter(Boolean)
                  .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt}`)
                  .join(' ')}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.5"
                opacity="0.8"
              />
            )}

            {/* Candlesticks & Execution Markers */}
            {candles.map((candle, idx) => {
              const x = barToX(idx);
              const candleWidth = Math.max(2, barStep * 0.65);
              const isBullish = candle.close >= candle.open;
              const yOpen = priceToY(candle.open);
              const yClose = priceToY(candle.close);
              const yHigh = priceToY(candle.high);
              const yLow = priceToY(candle.low);
              const bodyTop = Math.min(yOpen, yClose);
              const bodyHeight = Math.max(1.5, Math.abs(yClose - yOpen));

              const isSelected = activeIndex === idx;
              const trade = tradesByBar.get(idx);

              return (
                <g
                  key={idx}
                  className="cursor-pointer group"
                  onClick={() => setSelectedBarIndex(idx)}
                >
                  {/* Selection Column Highlight */}
                  {isSelected && (
                    <rect
                      x={x - barStep / 2}
                      y={padding.top}
                      width={barStep}
                      height={plotHeight}
                      fill="#38bdf8"
                      fillOpacity="0.1"
                    />
                  )}

                  {/* Wick */}
                  <line
                    x1={x}
                    y1={yHigh}
                    x2={x}
                    y2={yLow}
                    stroke={isBullish ? '#10b981' : '#f43f5e'}
                    strokeWidth="1.2"
                  />

                  {/* Body */}
                  <rect
                    x={x - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={bodyHeight}
                    fill={isBullish ? '#10b981' : '#f43f5e'}
                    stroke={isBullish ? '#059669' : '#e11d48'}
                    strokeWidth="0.8"
                    rx="0.5"
                  />

                  {/* Trade Execution Arrow Marker */}
                  {trade && (
                    <g transform={`translate(${x}, ${trade.type === 'BUY' ? yLow + 16 : yHigh - 16})`}>
                      <circle
                        r="6"
                        fill={trade.type === 'BUY' ? '#10b981' : '#f43f5e'}
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                      <polygon
                        points={trade.type === 'BUY' ? '0,-3 3,2 -3,2' : '0,3 3,-2 -3,-2'}
                        fill="#ffffff"
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Bar Information Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Inspecting Bar #{activeIndex}:</span>
            <span className="text-white font-mono">{activeFrame?.candle.timeStr}</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span>O: <strong className="text-slate-200">{activeFrame?.candle.open}</strong></span>
            <span>H: <strong className="text-emerald-400">{activeFrame?.candle.high}</strong></span>
            <span>L: <strong className="text-rose-400">{activeFrame?.candle.low}</strong></span>
            <span>C: <strong className="text-slate-200">{activeFrame?.candle.close}</strong></span>
            <span>ATR(14): <strong className="text-amber-300">{activeFrame?.atr}</strong></span>
          </div>
        </div>
      </div>

      {/* Live MQL5 On-Chart Telemetry HUD Preview (Exact replica of Comment output) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: MQL5 HUD Replica */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3 font-mono">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs">
            <span className="text-emerald-400 font-bold tracking-tight">MT5 On-Chart Telemetry (Comment)</span>
            <span className="text-slate-400 font-sans text-[11px]">Live Preview</span>
          </div>

          <div className="text-xs space-y-1.5 text-slate-300 leading-relaxed font-mono">
            <div className="text-slate-400 pb-1 border-b border-slate-900">
              ALPHAQUANT M15 v2.0 // QUANT ENGINE
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Symbol / TF:</span>
              <span className="text-white">{selectedAsset.symbol} | M15</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Spread:</span>
              <span className="text-emerald-400">{selectedAsset.typicalSpreadPts} pts (Max: {config.maxSpreadPoints})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Realized Vol:</span>
              <span className="text-cyan-300">{activeFrame?.realizedVolAnnual}% ann</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">OU Z-Score:</span>
              <span className={`font-bold ${
                (activeFrame?.zScore || 0) <= -config.zScoreEntry ? 'text-emerald-400' :
                (activeFrame?.zScore || 0) >= config.zScoreEntry ? 'text-rose-400' : 'text-slate-200'
              }`}>
                {activeFrame?.zScore}σ (Prev: {activeFrame?.zScorePrev}σ)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">LinReg / ER:</span>
              <span className="text-amber-300">R²={activeFrame?.linRegR2} | ER={activeFrame?.efficiencyRatio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Kalman Fair Px:</span>
              <span className="text-cyan-200">{activeFrame?.kalmanPrice} ({(activeFrame?.kalmanVelocityPts ?? 0) >= 0 ? '+' : ''}{activeFrame?.kalmanVelocityPts} pts)</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-900">
              <span className="text-slate-400">Regime Gate:</span>
              <span className="text-white font-semibold">{activeFrame?.regime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Signal / Quality:</span>
              <span className={`font-bold ${
                activeFrame?.signal.includes('BUY') ? 'text-emerald-400' :
                activeFrame?.signal.includes('SELL') ? 'text-rose-400' : 'text-slate-400'
              }`}>
                {activeFrame?.signal} (Q:{activeFrame?.signalQuality})
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-sans pt-1">
              {activeFrame?.signalReason}
            </div>
          </div>
        </div>

        {/* Middle & Right: Walk-Forward Backtest Statistics */}
        <div className="lg:col-span-2 p-4 bg-slate-900/60 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white tracking-tight">
                Simulated Strategy Performance (M15 Walk-Forward)
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              {backtest.trades.length} Closed Trades
            </span>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-slate-950/70 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Win Rate</span>
              <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                {backtest.summary.winRate}%
              </div>
              <span className="text-[10px] text-slate-400">
                {backtest.trades.filter((t) => t.outcome === 'WIN').length}W /{' '}
                {backtest.trades.filter((t) => t.outcome === 'LOSS').length}L
              </span>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Profit Factor</span>
              <div className="text-lg font-bold text-cyan-400 font-mono mt-0.5">
                {backtest.summary.profitFactor}
              </div>
              <span className="text-[10px] text-slate-400">Gross P/L Ratio</span>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Net Realized PnL</span>
              <div
                className={`text-lg font-bold font-mono mt-0.5 ${
                  backtest.summary.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                ${backtest.summary.totalPnl.toFixed(2)}
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {((backtest.summary.totalPnl / accountBalance) * 100).toFixed(2)}% ROI
              </span>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Max Drawdown</span>
              <div className="text-lg font-bold text-amber-400 font-mono mt-0.5">
                {backtest.summary.maxDrawdownPct}%
              </div>
              <span className="text-[10px] text-slate-400">
                Limit: {config.maxDailyLossPct}%/day
              </span>
            </div>
          </div>

          {/* Model Breakdown */}
          <div className="flex items-center justify-between p-2.5 bg-slate-950 rounded-lg border border-slate-800 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Modular Distribution:</span>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-cyan-300">
                Mean Reversion: <strong>{backtest.summary.meanReversionTrades} trades</strong>
              </span>
              <span>·</span>
              <span className="text-amber-300">
                Trend Pullback: <strong>{backtest.summary.trendTrades} trades</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Trade Execution Ledger Table */}
      <div className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h4 className="text-xs font-bold text-slate-200 tracking-tight">
            Simulated Trade Execution Ledger
          </h4>
          <span className="text-xs text-slate-400 font-mono">
            Evaluated on closed M15 bars
          </span>
        </div>

        {backtest.trades.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No trades triggered with current threshold settings on this price sequence.
            Try clicking "Generate Regime Shift" or lowering the Z-score threshold in inputs.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-56">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Model</th>
                  <th className="py-2 px-3">Entry</th>
                  <th className="py-2 px-3">Exit</th>
                  <th className="py-2 px-3">Lot</th>
                  <th className="py-2 px-3">Pts</th>
                  <th className="py-2 px-3">Profit ($)</th>
                  <th className="py-2 px-3">Exit Trigger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {backtest.trades.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2 px-3 text-slate-400">{t.id}</td>
                    <td className="py-2 px-3 text-slate-300">{t.timeStr}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          t.type === 'BUY'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300">{t.strategy}</td>
                    <td className="py-2 px-3 text-slate-200">{t.entryPrice}</td>
                    <td className="py-2 px-3 text-slate-200">{t.exitPrice}</td>
                    <td className="py-2 px-3 text-slate-300">{t.lotSize.toFixed(2)}</td>
                    <td className="py-2 px-3 text-slate-300">
                      {t.pnlPoints >= 0 ? `+${t.pnlPoints}` : t.pnlPoints}
                    </td>
                    <td
                      className={`py-2 px-3 font-bold ${
                        t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.pnl >= 0 ? `+$${t.pnl.toFixed(2)}` : `-$${Math.abs(t.pnl).toFixed(2)}`}
                    </td>
                    <td className="py-2 px-3 text-slate-400 text-[11px]">{t.exitReason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
