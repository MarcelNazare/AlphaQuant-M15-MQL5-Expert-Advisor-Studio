import React from 'react';
import { BookOpen, Sigma, TrendingUp, ShieldAlert, Cpu } from 'lucide-react';

export const MathDocs: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Title Header */}
      <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Sigma className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Quantitative Architecture & Mathematical Formulations
            </h2>
            <p className="text-xs text-slate-400">
              Rigorous mathematical models replacing basic retail indicators with statistical mechanics
            </p>
          </div>
        </div>
      </div>

      {/* Grid of Models */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Model 1: Volatility & Realized Log Returns */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">1. Realized Volatility & ATR Normalization</h3>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Rather than relying on arbitrary fixed pip parameters, market volatility is normalized using rolling continuous log returns:
          </p>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-200 space-y-1">
            <div className="text-emerald-400">r_t = ln( P_t / P_{'t-1'} )</div>
            <div className="text-slate-400">σ_r = sqrt( (1 / (N - 1)) * Σ (r_i - r̄)² )</div>
            <div className="text-cyan-400">σ_annualized = σ_r * sqrt(24,192) * 100%</div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Where <code className="text-slate-200">24,192</code> represents the number of 15-minute intervals in a 252-day trading year (<code className="text-slate-200">252 × 24 × 4</code>).
          </p>

          <div className="text-xs space-y-1 text-slate-300 pt-1">
            <div className="font-semibold text-slate-200">Regime Filtering:</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
              <li><strong className="text-amber-400">Low Volatility Squeeze (&lt; 8%):</strong> Trading halted due to liquidity stagnation and range compression.</li>
              <li><strong className="text-rose-400">High Volatility Shock (&gt; 35%):</strong> Trading locked out to eliminate tail-risk exposure during macroeconomic shocks.</li>
            </ul>
          </div>
        </div>

        {/* Model 2: Mean Reversion / Ornstein-Uhlenbeck */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <Sigma className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">2. Ornstein-Uhlenbeck Z-Score Process</h3>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Asset prices in range regimes are modeled as mean-reverting stochastic processes governed by the Ornstein-Uhlenbeck SDE:
          </p>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-200 space-y-1">
            <div className="text-cyan-400">dX_t = θ(μ - X_t)dt + σ dW_t</div>
            <div className="text-slate-400">μ_N = (1 / N) * Σ P_{'t-i'}</div>
            <div className="text-emerald-400">Z_t = (P_close - μ_N) / σ_N</div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            When <code className="text-slate-200">|Z_t| ≥ 2.0</code>, the price exhibits a 95.4% statistical divergence from its local equilibrium.
          </p>

          <div className="text-xs space-y-1 text-slate-300 pt-1">
            <div className="font-semibold text-slate-200">Execution Mechanics:</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
              <li><strong className="text-emerald-400">Buy Entry:</strong> <code className="text-slate-200">Z_t ≤ -2.0</code> targeting mean reversion toward <code className="text-slate-200">μ_N</code>.</li>
              <li><strong className="text-rose-400">Sell Entry:</strong> <code className="text-slate-200">Z_t ≥ +2.0</code> targeting mean reversion toward <code className="text-slate-200">μ_N</code>.</li>
              <li>Only active when the Linear Regression trend gate verifies no strong directional drift (<code className="text-slate-200">R² &lt; 0.60</code>).</li>
            </ul>
          </div>
        </div>

        {/* Model 3: Linear Regression & R² */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">3. Linear Regression & Coefficient of Determination (R²)</h3>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Quantifies trend strength and directional slope over a rolling lookback window using closed-form Ordinary Least Squares (OLS):
          </p>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-200 space-y-1">
            <div className="text-amber-400">β = (N*Σxy - Σx*Σy) / (N*Σx² - (Σx)²)</div>
            <div className="text-slate-400">r = (N*Σxy - Σx*Σy) / sqrt( [N*Σx² - (Σx)²][N*Σy² - (Σy)²] )</div>
            <div className="text-emerald-400">R² = r²  (0.00 to 1.00)</div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            <code className="text-slate-200">R²</code> represents the proportion of price variance explained by linear time progression.
          </p>

          <div className="text-xs space-y-1 text-slate-300 pt-1">
            <div className="font-semibold text-slate-200">Regime Gate Enforcement:</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
              <li><strong className="text-emerald-400">Bullish Trend (R² ≥ 0.60, β &gt; 0):</strong> Mean-reversion shorts strictly locked out. Pullback buys allowed.</li>
              <li><strong className="text-rose-400">Bearish Trend (R² ≥ 0.60, β &lt; 0):</strong> Mean-reversion longs strictly locked out. Rally sells allowed.</li>
            </ul>
          </div>
        </div>

        {/* Model 4: Risk Management & Circuit Breakers */}
        <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-white">4. Volatility-Adjusted Fractional Risk</h3>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Positions are sized strictly from capital equity and dynamic stop-loss distance:
          </p>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-200 space-y-1">
            <div className="text-rose-400">Risk$ = Equity * (RiskPercent / 100)</div>
            <div className="text-slate-400">SL_Points = (ATR * Multiplier) / Point</div>
            <div className="text-emerald-400">Lot = Floor( Risk$ / (SL_Points * PointValue) , Step )</div>
          </div>

          <div className="text-xs space-y-1 text-slate-300 pt-1">
            <div className="font-semibold text-slate-200">Hard Protection Guardrails:</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
              <li><strong className="text-slate-200">Max Spread Filter:</strong> Trade rejected if broker spread exceeds <code className="text-slate-300">InpMaxSpreadPoints</code>.</li>
              <li><strong className="text-rose-400">Daily Loss Circuit Breaker:</strong> If intraday equity drops by <code className="text-slate-300">InpMaxDailyLossPct</code> (e.g. 3%), EA immediately halts until midnight server reset.</li>
              <li><strong className="text-slate-200">Cooldown Bars:</strong> Forces <code className="text-slate-300">InpCooldownBars</code> (e.g. 3 bars = 45 mins) between entries to eliminate overtrading.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Composite Signal Decision Matrix Table */}
      <div className="p-5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white tracking-tight border-b border-slate-800 pb-2">
          Composite Signal Score & Regime Gate Matrix
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">Regime State</th>
                <th className="py-2.5 px-3">Volatility Condition</th>
                <th className="py-2.5 px-3">Linear Regression (R²)</th>
                <th className="py-2.5 px-3">Z-Score Trigger</th>
                <th className="py-2.5 px-3">Allowed Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              <tr>
                <td className="py-2 px-3 text-cyan-400 font-semibold">RANGE_MEAN_REV</td>
                <td className="py-2 px-3 text-slate-300">8% ≤ Vol ≤ 35%</td>
                <td className="py-2 px-3 text-slate-300">R² &lt; 0.60</td>
                <td className="py-2 px-3 text-emerald-400 font-bold">Z ≤ -2.0σ</td>
                <td className="py-2 px-3 text-emerald-400 font-bold">BUY (Mean Reversion)</td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-cyan-400 font-semibold">RANGE_MEAN_REV</td>
                <td className="py-2 px-3 text-slate-300">8% ≤ Vol ≤ 35%</td>
                <td className="py-2 px-3 text-slate-300">R² &lt; 0.60</td>
                <td className="py-2 px-3 text-rose-400 font-bold">Z ≥ +2.0σ</td>
                <td className="py-2 px-3 text-rose-400 font-bold">SELL (Mean Reversion)</td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-amber-400 font-semibold">TREND_BULL</td>
                <td className="py-2 px-3 text-slate-300">8% ≤ Vol ≤ 35%</td>
                <td className="py-2 px-3 text-emerald-400 font-bold">R² ≥ 0.60, β &gt; 0</td>
                <td className="py-2 px-3 text-emerald-400 font-bold">-1.2σ ≤ Z ≤ 0.0σ</td>
                <td className="py-2 px-3 text-emerald-400 font-bold">BUY (Trend Pullback)</td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-amber-400 font-semibold">TREND_BEAR</td>
                <td className="py-2 px-3 text-slate-300">8% ≤ Vol ≤ 35%</td>
                <td className="py-2 px-3 text-rose-400 font-bold">R² ≥ 0.60, β &lt; 0</td>
                <td className="py-2 px-3 text-rose-400 font-bold">0.0σ ≤ Z ≤ +1.2σ</td>
                <td className="py-2 px-3 text-rose-400 font-bold">SELL (Trend Rally)</td>
              </tr>
              <tr className="bg-slate-950/40">
                <td className="py-2 px-3 text-rose-400 font-semibold">VOL_SHOCK / SQUEEZE</td>
                <td className="py-2 px-3 text-rose-400 font-bold">Vol &lt; 8% or Vol &gt; 35%</td>
                <td className="py-2 px-3 text-slate-400">Any</td>
                <td className="py-2 px-3 text-slate-400">Any</td>
                <td className="py-2 px-3 text-slate-400 italic">GATE CLOSED (Flat)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
