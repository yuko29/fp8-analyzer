import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ENCODING_NAMES, formatLayout } from '../fp8/formats';

// Controls for one format. `children` go at the end of the name row.
const FormatCard = ({ cfg, color, onChange, biasNote, className = '', children }) => {
  const update = (updates) => onChange({ ...cfg, ...updates });

  return (
    <div className={`bg-white/5 rounded-lg p-3 border border-white/10 ${className}`}>
      {/* The layout text and the encoding menu together read as the full format name. */}
      <div className="flex items-center gap-2 mb-2">
        <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
        <span className="text-sm font-medium">{formatLayout(cfg)}</span>
        <div className="relative">
          <select
            aria-label="Encoding"
            value={cfg.floatFormat}
            onChange={(e) => update({ floatFormat: e.target.value })}
            className="appearance-none bg-white/10 pl-2.5 pr-8 py-1 rounded text-sm font-medium border border-white/10 focus:outline-none focus:border-blue-400"
          >
            {Object.entries(ENCODING_NAMES).map(([id, label]) => (
              <option key={id} value={id} className="bg-slate-800 text-white">{label}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-blue-200 pointer-events-none" />
        </div>
        {children}
      </div>

      {/* Bias has 33 steps and exponent only 4, so bias gets the wider slider. */}
      <div className="grid grid-cols-[2fr_3fr] gap-4">
        <label className="block text-xs">
          Exponent bits: {cfg.exponentBits}
          <input
            type="range" min="2" max="5"
            value={cfg.exponentBits}
            onChange={(e) => {
              const v = parseInt(e.target.value);
              update({ exponentBits: v, mantissaBits: 7 - v });
            }}
            className="block w-full mt-1"
          />
        </label>
        <label className="block text-xs">
          Bias: {cfg.exponentBias}
          {biasNote && <span className="text-blue-200"> {biasNote}</span>}
          <input
            type="range" min="0" max="32"
            value={cfg.exponentBias}
            onChange={(e) => update({ exponentBias: parseInt(e.target.value) })}
            className="block w-full mt-1"
          />
        </label>
      </div>
    </div>
  );
};

export default FormatCard;
