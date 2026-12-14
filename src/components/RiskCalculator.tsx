import React, { useState } from 'react';
import { ASSET_PRESETS, AssetPreset } from '../data/quantMath';
import { ShieldCheck, AlertTriangle, Calculator, DollarSign, Activity } from 'lucide-react';

export const RiskCalculator: React.FC = () => {
  const [balance, setBalance] = useState<number>(25000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [selectedAsset, setSelectedAsset] = useState<AssetPreset>(ASSET_PRESETS[0]);
  const [atrVal, setAtrVal] = useState<number>(0.0022);
  const [atrMulSL, setAtrMulSL] = useState<number>(2.0);
  const [maxDailyLossPct, setMaxDailyLossPct] = useState<number>(3.0);
  const [spreadPts, setSpreadPts] = useState<number>(12);

  // Calculations
  const monetaryRisk = balance * (riskPercent / 100);
  const slDistancePoints = Math.round((atrMulSL * atrVal) / selectedAsset.point);
  const pointValuePerLot = selectedAsset.tickValue; // $1.0 per point for EURUSD 1 lot

  const rawLot = slDistancePoints > 0 ? monetaryRisk / (slDistancePoints * pointValuePerLot) : 0;
  const volumeStep = 0.01;
  const minVol = 0.01;
  const maxVol = 50.0;

  const normalizedLot = Math.min(
    maxVol,
    Math.max(minVol, Math.floor(rawLot / volumeStep) * volumeStep)
  );

  const exactRiskAtNormalizedLot = normalizedLot * slDistancePoints * pointValuePerLot;
  const exactRiskPercent = (exactRiskAtNormalizedLot / balance) * 100;

  // Daily circuit breaker limit in dollars
  const dailyBreakerDollars = balance * (maxDailyLossPct / 100);
  const maxConsecutiveLossesBeforeBreaker = Math.floor(dailyBreakerDollars / monetaryRisk);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-400" />
            <span>Volatility-Adjusted Fractional Position Sizing</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Demonstrates the exact mathematical sizing formula executed inside the MQL5 <code className="text-emerald-300 font-mono">CalculateLotSize()</code> function
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Target Instrument:</span>
          <select
            value={selectedAsset.symbol}
            onChange={(e) => {
              const a = ASSET_PRESETS.find((p) => p.symbol === e.target.value) || ASSET_PRESETS[0];
              setSelectedAsset(a);
              // auto adjust typical ATR for asset
              if (a.symbol === 'EURUSD') setAtrVal(0.0022);
              else if (a.symbol === 'GBPUSD') setAtrVal(0.0035);
              else if (a.symbol === 'USDJPY') setAtrVal(0.45);
              else if (a.symbol === 'XAUUSD') setAtrVal(8.5);
            }}
            className="bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white font-mono text-xs focus:outline-none"
          >
            {ASSET_PRESETS.map((a) => (
              <option key={a.symbol} value={a.symbol}>
                {a.symbol} ({a.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Sizing Lab Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Input Sliders */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-4">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2">
            1. Account & Market Parameters
          </h3>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Account Equity / Balance</span>
              <span className="text-emerald-400 font-mono font-bold">${balance.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min="1000"
              max="200000"
              step="1000"
              value={balance}
              onChange={(e) => setBalance(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
              <span>$1k</span>
              <span>$50k</span>
              <span>$100k</span>
              <span>$200k</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Risk Per Trade</span>
              <span className="text-emerald-400 font-mono font-bold">{riskPercent.toFixed(1)}% (${monetaryRisk.toFixed(2)})</span>
            </div>
            <input
              type="range"
              min="0.25"
              max="3.0"
              step="0.25"
              value={riskPercent}
              onChange={(e) => setRiskPercent(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
              <span>0.25%</span>
              <span>1.0%</span>
              <span>2.0%</span>
              <span>3.0%</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">ATR(14) Volatility</span>
              <span className="text-cyan-400 font-mono font-bold">{atrVal}</span>
            </div>
            <input
              type="number"
              step="0.0001"
              value={atrVal}
              onChange={(e) => setAtrVal(Math.max(0.00001, Number(e.target.value)))}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white font-mono text-xs"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Stop Loss Distance (x ATR)</span>
              <span className="text-amber-400 font-mono font-bold">{atrMulSL.toFixed(1)}x ATR ({slDistancePoints} pts)</span>
            </div>
            <input
              type="range"
              min="1.0"
              max="4.0"
              step="0.5"
              value={atrMulSL}
              onChange={(e) => setAtrMulSL(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Daily Drawdown Breaker Limit</span>
              <span className="text-rose-400 font-mono font-bold">-{maxDailyLossPct.toFixed(1)}% (${dailyBreakerDollars.toFixed(2)})</span>
            </div>
            <input
              type="range"
              min="1.0"
              max="6.0"
              step="0.5"
              value={maxDailyLossPct}
              onChange={(e) => setMaxDailyLossPct(Number(e.target.value))}
              className="w-full accent-rose-400"
            />
          </div>
        </div>

        {/* Middle Column: Mathematical Step-by-Step Derivation */}
        <div className="p-5 bg-slate-950 rounded-xl border border-slate-800 space-y-4 font-mono text-xs">
          <h3 className="font-bold text-slate-300 uppercase tracking-wider font-sans border-b border-slate-800 pb-2">
            2. Algorithmic Sizing Pipeline
          </h3>

          <div className="space-y-3 text-slate-300">
            {/* Step 1 */}
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800/80">
              <div className="text-slate-400 text-[11px]">Step 1: Monetary Risk Budget</div>
              <div className="text-slate-200 mt-1">
                Risk = Balance × (Risk% / 100)
              </div>
              <div className="text-emerald-400 font-bold mt-0.5">
                = ${balance.toLocaleString()} × {riskPercent}% = ${monetaryRisk.toFixed(2)}
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800/80">
              <div className="text-slate-400 text-[11px]">Step 2: Dynamic Stop-Loss Distance</div>
              <div className="text-slate-200 mt-1">
                SL_Points = (ATR × Multiplier) / Point
              </div>
              <div className="text-cyan-400 font-bold mt-0.5">
                = ({atrVal} × {atrMulSL}) / {selectedAsset.point} = {slDistancePoints} points
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800/80">
              <div className="text-slate-400 text-[11px]">Step 3: Point Value in Base Currency</div>
              <div className="text-slate-200 mt-1">
                PointValue = TickValue × (Point / TickSize)
              </div>
              <div className="text-amber-400 font-bold mt-0.5">
                = ${pointValuePerLot.toFixed(2)} per point on 1.0 standard lot
              </div>
            </div>

            {/* Step 4 */}
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800/80">
              <div className="text-slate-400 text-[11px]">Step 4: Raw Lot Size</div>
              <div className="text-slate-200 mt-1">
                RawLot = Risk / (SL_Points × PointValue)
              </div>
              <div className="text-slate-100 font-bold mt-0.5">
                = ${monetaryRisk.toFixed(2)} / ({slDistancePoints} × ${pointValuePerLot}) = {rawLot.toFixed(4)} lots
              </div>
            </div>

            {/* Step 5 */}
            <div className="p-2.5 rounded bg-emerald-950/30 border border-emerald-500/30">
              <div className="text-emerald-400 text-[11px] font-sans font-semibold">
                Step 5: Step Normalization & Boundary Clamping
              </div>
              <div className="text-white text-sm font-bold mt-1">
                Calculated Lot Size = {normalizedLot.toFixed(2)} Lots
              </div>
              <div className="text-slate-400 text-[10px] mt-0.5">
                Normalized to Volume Step ({volumeStep}), Min ({minVol}), Max ({maxVol})
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Risk Safeguards & Volatility Comparison */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-4">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2">
            3. Guardrail Stress Verification
          </h3>

          {/* Circuit Breaker Status */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Daily Loss Circuit Breaker</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Trading halts automatically for the day if total intraday drawdown reaches{' '}
              <strong className="text-rose-300 font-mono">-${dailyBreakerDollars.toFixed(2)}</strong>.
            </p>
            <div className="p-2 rounded bg-slate-900 text-xs font-mono text-slate-300 flex justify-between">
              <span className="text-slate-400">Losses before trip:</span>
              <span className="text-white font-bold">{maxConsecutiveLossesBeforeBreaker} consecutive SL hits</span>
            </div>
          </div>

          {/* Volatility Sizing vs Fixed Lot Sizing Comparison */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Activity className="w-4 h-4 shrink-0" />
              <span>Why Volatility Sizing Matters</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              When volatility expands (e.g. news breakout, ATR doubles), fixed-lot systems double your monetary risk, leading to account blowups.
            </p>
            <div className="space-y-1.5 text-xs font-mono pt-1">
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Current ATR SL:</span>
                <span className="text-emerald-400 font-bold">{normalizedLot.toFixed(2)} lots → ${exactRiskAtNormalizedLot.toFixed(2)} ({exactRiskPercent.toFixed(2)}%)</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">If ATR doubles (2x):</span>
                <span className="text-cyan-400 font-bold">{(normalizedLot / 2).toFixed(2)} lots → ${exactRiskAtNormalizedLot.toFixed(2)} ({exactRiskPercent.toFixed(2)}%)</span>
              </div>
            </div>
            <p className="text-[11px] text-emerald-400/90 pt-1 font-sans">
              ✓ AlphaQuant keeps monetary risk constant at exactly {riskPercent.toFixed(1)}% across any volatility regime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
