import React, { useState } from 'react';
import { EAConfig, defaultEAConfig, generateMQL5Source, generateSetFile } from './data/mql5Code';
import { TopBar } from './components/TopBar';
import { CodeExplorer } from './components/CodeExplorer';
import { QuantLab } from './components/QuantLab';
import { RiskCalculator } from './components/RiskCalculator';
import { MathDocs } from './components/MathDocs';
import { InstallGuide } from './components/InstallGuide';
import { Download, Code2, LineChart, ShieldCheck, Check } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'code' | 'lab' | 'risk' | 'docs' | 'guide'>('code');
  const [config, setConfig] = useState<EAConfig>(defaultEAConfig);
  const [copied, setCopied] = useState(false);

  // 1-Click .mq5 download function
  const handleDownloadMQ5 = () => {
    const sourceCode = generateMQL5Source(config);
    const blob = new Blob([sourceCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AlphaQuant_M15.mq5';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 1-Click native MT5 .set preset download function
  const handleDownloadSet = () => {
    const setContent = generateSetFile(config);
    const blob = new Blob([setContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AlphaQuant_M15.set';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = () => {
    const sourceCode = generateMQL5Source(config);
    navigator.clipboard.writeText(sourceCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col font-sans selection:bg-emerald-500/20 selection:text-emerald-300">
      {/* Universal 3-Zone Top Bar Contract */}
      <TopBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onDownloadMQ5={handleDownloadMQ5}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Hero Section */}
        <div className="p-6 bg-slate-900/40 rounded-2xl border border-slate-800/80 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                AlphaQuant M15: Quantitative Expert Advisor
              </h1>
              {/* Clean unboxed metadata with typographic separators */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>MetaTrader 5 Native</span>
                <span aria-hidden="true">·</span>
                <span>PERIOD_M15 Execution</span>
                <span aria-hidden="true">·</span>
                <span>Ornstein-Uhlenbeck Z-Score</span>
                <span aria-hidden="true">·</span>
                <span>Rolling Linear Regression (R²)</span>
                <span aria-hidden="true">·</span>
                <span>Volatility-Adjusted Risk</span>
              </div>
            </div>

            {/* Quick Actions in Hero */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Code2 className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>

              <button
                onClick={handleDownloadSet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>MT5 Preset (.set)</span>
              </button>

              <button
                onClick={handleDownloadMQ5}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 transition-colors shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .mq5</span>
              </button>
            </div>
          </div>

          {/* Interactive Navigation Segmented Control */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-950/80 rounded-xl border border-slate-800 overflow-x-auto">
            <button
              onClick={() => setActiveTab('code')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'code'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              MQL5 Source Code & Parameters
            </button>
            <button
              onClick={() => setActiveTab('lab')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'lab'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Interactive Quantitative Lab
            </button>
            <button
              onClick={() => setActiveTab('risk')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'risk'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fractional Risk Sizing Calculator
            </button>
            <button
              onClick={() => setActiveTab('docs')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'docs'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Mathematical Models Specification
            </button>
            <button
              onClick={() => setActiveTab('guide')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'guide'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              MT5 Compilation & Strategy Tester Guide
            </button>
          </div>
        </div>

        {/* Tab Content Display */}
        {activeTab === 'code' && (
          <CodeExplorer
            config={config}
            setConfig={setConfig}
            onDownloadMQ5={handleDownloadMQ5}
            onDownloadSet={handleDownloadSet}
          />
        )}

        {activeTab === 'lab' && <QuantLab config={config} />}

        {activeTab === 'risk' && <RiskCalculator />}

        {activeTab === 'docs' && <MathDocs />}

        {activeTab === 'guide' && <InstallGuide />}
      </main>

      {/* Quiet, Clean Footer adhering to Anti-Slop constitution */}
      <footer className="border-t border-slate-900 bg-[#070a10] py-6 px-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-400">AlphaQuant M15</span>
            <span>·</span>
            <span>MetaTrader 5 MQL5 Quantitative Expert Advisor</span>
          </div>
          <div className="flex items-center gap-4 text-slate-500">
            <span>PERIOD_M15</span>
            <span>·</span>
            <span>CTrade Standard Library</span>
            <span>·</span>
            <span>Compile Clean</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
