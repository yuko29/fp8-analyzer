import React, { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { ENCODING_NAMES, formatLayout } from '../fp8/formats';

const FormatList = ({ formatConfigs, onChange, onAdd, onRemove, colors }) => {
  const updateField = (idx, updates) => {
    onChange(idx, { ...formatConfigs[idx], ...updates });
  };

  // A new card is appended at the end of the row, which may be scrolled out of view.
  const rowRef = useRef(null);
  const prevCountRef = useRef(formatConfigs.length);
  useEffect(() => {
    if (formatConfigs.length > prevCountRef.current && rowRef.current) {
      rowRef.current.scrollLeft = rowRef.current.scrollWidth;
    }
    prevCountRef.current = formatConfigs.length;
  }, [formatConfigs.length]);

  return (
    <section
      aria-label="Formats"
      className="sticky top-0 z-20 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 bg-white/10 backdrop-blur-2xl rounded-xl p-3 border border-white/20"
    >
      <h2 className="font-bold">Formats</h2>
      {/* Beside the title on phones; a tile at the end of the card row from sm up. */}
      <button
        onClick={onAdd}
        className="px-3 py-1 rounded-lg text-sm font-medium text-blue-200 bg-white/5 hover:bg-white/10 border border-dashed border-white/30 sm:col-start-2 sm:row-start-2 sm:self-stretch sm:w-20"
      >
        + Add Format
      </button>

      <div ref={rowRef} className="col-span-2 sm:col-span-1 sm:row-start-2 flex gap-3 overflow-x-auto scroll-smooth">
        {formatConfigs.map((cfg, idx) => (
          <div key={cfg.id} className="flex-1 min-w-[17rem] bg-white/5 rounded-lg p-3 border border-white/10">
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
