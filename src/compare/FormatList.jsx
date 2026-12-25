import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ENCODING_NAMES, formatLayout } from '../fp8/formats';

const FormatList = ({ formatConfigs, onChange, onAdd, onRemove, colors }) => {
  const updateField = (idx, updates) => {
    onChange(idx, { ...formatConfigs[idx], ...updates });
  };

  return (
    <section
      aria-label="Formats"
      className="sticky top-0 z-20 max-h-[45vh] flex flex-col bg-slate-900/95 backdrop-blur-lg rounded-xl p-4 border border-white/20 lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:bg-white/10"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-bold">Formats</h2>
        <button
          onClick={onAdd}
          className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium"
        >
          + Add Format
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
        {formatConfigs.map((cfg, idx) => (
          <div key={cfg.id} className="bg-white/5 rounded-lg p-3 border border-white/10">
            {/* The layout text and the encoding menu together read as the full format name. */}
            <div className="flex items-center gap-2 mb-2">
              <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: colors[idx % colors.length] }} />
              <span className="text-sm font-medium">{formatLayout(cfg)}</span>
              <div className="relative">
                <select
                  aria-label="Encoding"
                  value={cfg.floatFormat}
                  onChange={(e) => updateField(idx, { floatFormat: e.target.value })}
                  className="appearance-none bg-white/10 pl-2.5 pr-8 py-1 rounded text-sm font-medium border border-white/10 focus:outline-none focus:border-blue-400"
                >
                  {Object.entries(ENCODING_NAMES).map(([id, label]) => (
                    <option key={id} value={id} className="bg-slate-800 text-white">{label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-blue-200 pointer-events-none" />
              </div>
              <button
                onClick={() => onRemove(idx)}
                disabled={formatConfigs.length <= 1}
                className="ml-auto px-3 py-1 bg-red-500/30 hover:bg-red-500/50 rounded text-sm disabled:opacity-30 disabled:cursor-not-allowed"
                title={formatConfigs.length <= 1 ? 'At least one format required' : 'Remove'}
              >
                ✕
              </button>
            </div>

            {/* Bias has 64 steps and exponent only 4, so bias gets the wider slider. */}
            <div className="grid grid-cols-[2fr_3fr] gap-4">
              <label className="block text-xs">
                Exponent bits: {cfg.exponentBits}
                <input
                  type="range" min="2" max="5"
                  value={cfg.exponentBits}
                  onChange={(e) => {
                    const v = parseInt(e.target.value);
                    updateField(idx, { exponentBits: v, mantissaBits: 7 - v });
                  }}
                  className="block w-full mt-1"
                />
              </label>
              <label className="block text-xs">
                Bias: {cfg.exponentBias}
                <input
                  type="range" min="0" max="63"
                  value={cfg.exponentBias}
                  onChange={(e) => updateField(idx, { exponentBias: parseInt(e.target.value) })}
                  className="block w-full mt-1"
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default FormatList;
