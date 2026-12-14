import React from 'react';
import { Terminal, CheckCircle2, AlertTriangle, Layers, PlaySquare, Settings } from 'lucide-react';

export const InstallGuide: React.FC = () => {
  const steps = [
    {
      number: "01",
      title: "Place Source File in MT5 Experts Directory",
      desc: "Open your MetaTrader 5 terminal, click File → Open Data Folder. Navigate into MQL5 → Experts, and paste AlphaQuant_M15.mq5 into this folder.",
      tip: "You can create a subfolder like MQL5/Experts/Quantitative/ if you prefer organized libraries."
    },
    {
      number: "02",
      title: "Compile in MetaEditor 5 (F7)",
      desc: "Press F4 in MetaTrader 5 to launch MetaEditor. In the Navigator panel on the left, locate AlphaQuant_M15.mq5, open it, and press F7 (or click Compile).",
      tip: "Verify the Toolbox output at the bottom shows: '0 errors, 0 warnings, AlphaQuant_M15.ex5 generated'."
    },
    {
      number: "03",
      title: "Enable Algorithmic Trading Permissions",
      desc: "In MetaTrader 5, navigate to Tools → Options (Ctrl+O) → Expert Advisors tab. Check 'Allow Algo Trading' and 'Allow WebRequest' if external telemetry is required.",
      tip: "Ensure the top main toolbar 'Algo Trading' button is activated (green play icon)."
    },
    {
      number: "04",
      title: "Attach to PERIOD_M15 Chart",
      desc: "Open the target currency pair chart (e.g., EURUSD, GBPUSD, XAUUSD) and switch the timeframe strictly to M15 (15 Minutes). Drag AlphaQuant_M15 from the Navigator onto the chart.",
      tip: "In the Inputs tab, you can click 'Load' to import your custom exported .set preset file."
    },
    {
      number: "05",
      title: "Run Historical Backtest in Strategy Tester (Ctrl+R)",
      desc: "Press Ctrl+R to open the MT5 Strategy Tester. Select AlphaQuant_M15.ex5, Timeframe: M15, Model: 'Every tick based on real ticks' or 'Open prices only'.",
      tip: "Because AlphaQuant executes strictly on new bar opens, 'Open prices only' models 100% of signal logic with 20x faster test speeds!"
    }
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title Card */}
      <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              MetaTrader 5 Installation & Verification Protocol
            </h2>
            <p className="text-xs text-slate-400">
              Foolproof deployment steps for Windows, VPS, and macOS/Linux Wine environments
            </p>
          </div>
        </div>
      </div>

      {/* Step by Step Timeline */}
      <div className="space-y-4">
        {steps.map((s, idx) => (
          <div
            key={idx}
            className="p-4 bg-slate-900/80 rounded-xl border border-slate-800 flex gap-4 items-start"
          >
            <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center font-mono font-bold text-emerald-400 shrink-0 text-sm">
              {s.number}
            </div>
            <div className="space-y-1.5 flex-1">
              <h3 className="text-sm font-bold text-white">{s.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{s.desc}</p>
              <div className="p-2 rounded bg-slate-950/80 border border-slate-800/80 text-[11px] text-emerald-300/90 font-mono">
                💡 {s.tip}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Code Architecture Compliance Checklist */}
      <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white tracking-tight border-b border-slate-800 pb-2 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>MQL5 Architecture Compliance Audit</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 space-y-1">
            <div className="text-slate-200 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Zero MQL4-isms</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              No deprecated <code className="text-slate-300">OrdersTotal()</code>, <code className="text-slate-300">OrderSelect()</code>, or <code className="text-slate-300">RefreshRates()</code>. Built natively with MT5 Standard Library <code className="text-emerald-300">CTrade</code>, <code className="text-emerald-300">CPositionInfo</code>, and <code className="text-emerald-300">CSymbolInfo</code>.
            </p>
          </div>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 space-y-1">
            <div className="text-slate-200 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Netting & Hedging Compatibility</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Uses <code className="text-slate-300">PositionSelectByTicket()</code> with Magic Number and Symbol validation. Operates seamlessly on both netting exchange brokers and MT5 hedging brokers.
            </p>
          </div>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 space-y-1">
            <div className="text-slate-200 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Indicator Memory Leak Prevention</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              All ATR and HTF EMA handles allocated in <code className="text-slate-300">OnInit()</code> are explicitly freed via <code className="text-slate-300">IndicatorRelease()</code> in <code className="text-slate-300">OnDeinit()</code>.
            </p>
          </div>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80 space-y-1">
            <div className="text-slate-200 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Strict New-Bar Execution</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Monitors bar open timestamps via <code className="text-slate-300">iTime(_Symbol, PERIOD_M15, 0)</code>. Evaluates entries exclusively on newly closed bars to completely prevent intrabar repainting and tick spam.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
