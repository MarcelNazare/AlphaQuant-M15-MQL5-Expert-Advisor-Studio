import React, { useState, useMemo, useRef } from 'react';
import { EAConfig, defaultEAConfig, generateMQL5Source } from '../data/mql5Code';
import { Copy, Check, Download, Search, Sliders, RefreshCw, FileText } from 'lucide-react';

interface CodeExplorerProps {
  config: EAConfig;
  setConfig: React.Dispatch<React.SetStateAction<EAConfig>>;
  onDownloadMQ5: () => void;
  onDownloadSet: () => void;
}

export const CodeExplorer: React.FC<CodeExplorerProps> = ({
  config,
  setConfig,
  onDownloadMQ5,
  onDownloadSet,
}) => {
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('all');
  const codeContainerRef = useRef<HTMLDivElement | null>(null);

  const sourceCode = useMemo(() => generateMQL5Source(config), [config]);

  const handleCopy = () => {
    navigator.clipboard.writeText(sourceCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleResetDefaults = () => {
    setConfig({ ...defaultEAConfig });
  };

  // Split code into lines for syntax highlighting & line numbers
  const lines = useMemo(() => sourceCode.split('\n'), [sourceCode]);

  // Section markers in MQL5 code
  const sections = [
    { id: 'all', label: 'Full File', match: '' },
    { id: 'inputs', label: 'Inputs & Enums', match: 'Input Parameters' },
    { id: 'handlers', label: 'OnInit / OnTick', match: 'Expert Initialization Handler' },
    { id: 'vol', label: 'Volatility Model', match: 'Math Model 1:' },
    { id: 'zscore', label: 'Z-Score Model', match: 'Math Model 2:' },
    { id: 'linreg', label: 'LinReg & Kalman', match: 'Math Model 3:' },
    { id: 'risk', label: 'Margin & Sizing', match: 'Volatility-Adjusted Fractional Lot' },
    { id: 'exits', label: 'Exits & Trail', match: 'Bar-Closed Exit Management' },
    { id: 'telemetry', label: 'Telemetry HUD', match: 'On-Chart HUD Telemetry Display' },
  ];

  const handleJumpSection = (sectionId: string, match: string) => {
    setActiveSection(sectionId);
    if (!codeContainerRef.current) return;
    if (!match) {
      codeContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const targetIdx = lines.findIndex((l) => l.includes(match));
    if (targetIdx >= 0) {
      const rowEl = codeContainerRef.current.querySelector(`[data-line="${targetIdx + 1}"]`);
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  // Simple token highlight helper
  const renderHighlightedLine = (line: string) => {
    // Comments
    if (line.trim().startsWith('//')) {
      return <span className="text-slate-500 italic">{line}</span>;
    }
    if (line.trim().startsWith('#')) {
      return <span className="text-purple-400 font-semibold">{line}</span>;
    }

    // Split words while preserving punctuation
    const tokens = line.split(/(\b(?:input|group|bool|int|double|string|ulong|datetime|void|enum|const|return|if|else|switch|case|break|for|while|true|false|new|INVALID_HANDLE|PERIOD_M15|PERIOD_H1|PERIOD_H4|INIT_SUCCEEDED|INIT_FAILED|CTrade|CPositionInfo|CAccountInfo|CSymbolInfo)\b|"(?:[^"\\]|\\.)*"|\/\/.*$)/g);

    return (
      <>
        {tokens.map((token, idx) => {
          if (!token) return null;
          if (token.startsWith('//')) {
            return <span key={idx} className="text-slate-500 italic">{token}</span>;
          }
          if (token.startsWith('"')) {
            return <span key={idx} className="text-amber-300">{token}</span>;
          }
          if (['input', 'group', 'enum', 'const', 'return', 'if', 'else', 'switch', 'case', 'break', 'for', 'while'].includes(token)) {
            return <span key={idx} className="text-rose-400 font-semibold">{token}</span>;
          }
          if (['bool', 'int', 'double', 'string', 'ulong', 'datetime', 'void', 'CTrade', 'CPositionInfo', 'CAccountInfo', 'CSymbolInfo'].includes(token)) {
            return <span key={idx} className="text-cyan-400 font-medium">{token}</span>;
          }
          if (['true', 'false', 'INVALID_HANDLE', 'PERIOD_M15', 'PERIOD_H1', 'PERIOD_H4', 'INIT_SUCCEEDED', 'INIT_FAILED'].includes(token)) {
            return <span key={idx} className="text-emerald-400 font-mono">{token}</span>;
          }
          if (/^\d+(\.\d+)?$/.test(token)) {
            return <span key={idx} className="text-amber-400">{token}</span>;
          }
          return <span key={idx} className="text-slate-200">{token}</span>;
        })}
      </>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar for Code Explorer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-900/60 rounded-xl border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">AlphaQuant_M15.mq5</h2>
              <span className="text-xs text-slate-400 font-mono">({lines.length} lines)</span>
            </div>
            <p className="text-xs text-slate-400">
              MQL5 Standard Library · Netting & Hedging Safe · CTrade Architecture
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setShowConfigPanel(!showConfigPanel)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              showConfigPanel
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Customize Inputs</span>
          </button>

          <button
            onClick={onDownloadSet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-750 hover:text-white transition-colors"
            title="Download native MetaTrader 5 .set preset"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .set</span>
          </button>

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-750 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Code'}</span>
          </button>

          <button
            onClick={onDownloadMQ5}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-400 text-slate-950 hover:bg-emerald-300 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .mq5</span>
          </button>
        </div>
      </div>

      {/* Parameter Customization Panel (Drawer) */}
      {showConfigPanel && (
        <div className="p-4 bg-slate-900/90 rounded-xl border border-slate-800 space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Live Parameter Customizer</h3>
              <span className="text-xs text-slate-400">
                (Edits update MQL5 input variables and .set preset in real-time)
              </span>
            </div>
            <button
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Reset Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* Column 1: Risk & Execution */}
            <div className="space-y-3 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <h4 className="font-semibold text-slate-300 text-xs flex items-center justify-between">
                <span>Risk & Sizing</span>
                <span className="text-emerald-400 font-mono">{config.riskPercent}%</span>
              </h4>
              <div>
                <label className="text-slate-400 block mb-1">Risk Per Trade (%)</label>
                <input
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.1"
                  value={config.riskPercent}
                  onChange={(e) => setConfig({ ...config, riskPercent: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-400"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Max Daily Loss Breaker (%)</label>
                <input
                  type="number"
                  min="1.0"
                  max="10.0"
                  step="0.5"
                  value={config.maxDailyLossPct}
                  onChange={(e) => setConfig({ ...config, maxDailyLossPct: parseFloat(e.target.value) || 3.0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Magic Number</label>
                <input
                  type="number"
                  value={config.magicNumber}
                  onChange={(e) => setConfig({ ...config, magicNumber: parseInt(e.target.value) || 151599 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
            </div>

            {/* Column 2: Z-Score Model */}
            <div className="space-y-3 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <h4 className="font-semibold text-slate-300 text-xs flex items-center justify-between">
                <span>Z-Score Mean Reversion</span>
                <span className="text-cyan-400 font-mono">±{config.zScoreEntry.toFixed(2)}σ</span>
              </h4>
              <div>
                <label className="text-slate-400 block mb-1">Z-Score Window (Bars)</label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={config.zLookback}
                  onChange={(e) => setConfig({ ...config, zLookback: parseInt(e.target.value) || 20 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Entry Threshold (|Z| ≥)</label>
                <input
                  type="number"
                  min="1.5"
                  max="3.5"
                  step="0.1"
                  value={config.zScoreEntry}
                  onChange={(e) => setConfig({ ...config, zScoreEntry: parseFloat(e.target.value) || 2.0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Cooldown Bars</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={config.cooldownBars}
                  onChange={(e) => setConfig({ ...config, cooldownBars: parseInt(e.target.value) || 3 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
            </div>

            {/* Column 3: Linear Regression & Momentum */}
            <div className="space-y-3 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <h4 className="font-semibold text-slate-300 text-xs flex items-center justify-between">
                <span>Linear Regression & R²</span>
                <span className="text-amber-400 font-mono">R² ≥ {config.r2TrendThreshold}</span>
              </h4>
              <div>
                <label className="text-slate-400 block mb-1">LinReg Lookback (Bars)</label>
                <input
                  type="number"
                  min="12"
                  max="60"
                  value={config.linRegLookback}
                  onChange={(e) => setConfig({ ...config, linRegLookback: parseInt(e.target.value) || 24 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">R² Trend Threshold</label>
                <input
                  type="number"
                  min="0.4"
                  max="0.9"
                  step="0.05"
                  value={config.r2TrendThreshold}
                  onChange={(e) => setConfig({ ...config, r2TrendThreshold: parseFloat(e.target.value) || 0.60 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Min Slope (Points/Bar)</label>
                <input
                  type="number"
                  min="1.0"
                  max="10.0"
                  step="0.5"
                  value={config.minSlopePoints}
                  onChange={(e) => setConfig({ ...config, minSlopePoints: parseFloat(e.target.value) || 2.5 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                />
              </div>
            </div>

            {/* Column 4: Volatility & ATR Trailing */}
            <div className="space-y-3 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <h4 className="font-semibold text-slate-300 text-xs flex items-center justify-between">
                <span>ATR & Trailing Stops</span>
                <span className="text-purple-400 font-mono">{config.atrMultiplierSL}x SL / {config.atrMultiplierTP}x TP</span>
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">SL Mul (xATR)</label>
                  <input
                    type="number"
                    min="1.0"
                    max="5.0"
                    step="0.2"
                    value={config.atrMultiplierSL}
                    onChange={(e) => setConfig({ ...config, atrMultiplierSL: parseFloat(e.target.value) || 2.0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">TP Mul (xATR)</label>
                  <input
                    type="number"
                    min="1.5"
                    max="8.0"
                    step="0.5"
                    value={config.atrMultiplierTP}
                    onChange={(e) => setConfig({ ...config, atrMultiplierTP: parseFloat(e.target.value) || 3.0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-400">ATR Trailing & Break-Even</span>
                <input
                  type="checkbox"
                  checked={config.useTrailingStop}
                  onChange={(e) => setConfig({ ...config, useTrailingStop: e.target.checked, useBreakEven: e.target.checked })}
                  className="accent-emerald-400 rounded cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Candle Rejection Filter</span>
                <input
                  type="checkbox"
                  checked={config.requireCandleConfirm}
                  onChange={(e) => setConfig({ ...config, requireCandleConfirm: e.target.checked })}
                  className="accent-emerald-400 rounded cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Min Quality Score</span>
                  <span className="text-emerald-400 font-mono">{config.minSignalQuality}/100</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="90"
                  step="5"
                  value={config.minSignalQuality}
                  onChange={(e) => setConfig({ ...config, minSignalQuality: parseInt(e.target.value) })}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Code Filter & Section Jump Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3 py-2 bg-slate-900/40 rounded-lg border border-slate-800/80 text-xs">
        {/* Section Jump */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          <span className="text-slate-400 whitespace-nowrap mr-1 font-medium">Jump to:</span>
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => handleJumpSection(s.id, s.match)}
              className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap shrink-0 ${
                activeSection === s.id
                  ? 'bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Search within code */}
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search code symbols..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-md pl-8 pr-3 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      {/* Code Viewer */}
      <div className="relative rounded-xl border border-slate-800 bg-[#06090f] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/70 border-b border-slate-800 text-xs text-slate-400 font-mono">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/70 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/70 inline-block" />
            <span className="ml-2 text-slate-300 font-sans font-medium">AlphaQuant_M15.mq5 (v2.0)</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-sans">
            <span>Encoding: UTF-8</span>
            <span>Platform: MT5 build 3800+</span>
          </div>
        </div>

        <div
          ref={codeContainerRef}
          className="p-4 font-mono text-xs leading-relaxed overflow-x-auto max-h-[680px] overflow-y-auto"
        >
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => {
                const lineNum = idx + 1;
                const matchesSearch = searchTerm
                  ? line.toLowerCase().includes(searchTerm.toLowerCase())
                  : true;

                if (!matchesSearch) return null;

                return (
                  <tr
                    key={idx}
                    data-line={lineNum}
                    className={`hover:bg-slate-800/40 transition-colors ${
                      searchTerm && matchesSearch ? 'bg-emerald-950/30' : ''
                    }`}
                  >
                    <td className="w-12 text-right pr-4 text-slate-400 select-none font-mono text-[11px] align-top py-0.5">
                      {lineNum}
                    </td>
                    <td className="text-slate-200 whitespace-pre font-mono py-0.5">
                      {renderHighlightedLine(line)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
