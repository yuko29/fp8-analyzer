import React, { useEffect, useRef } from 'react';
import FormatCard from './FormatCard';
import FormatPanel from './FormatPanel';

const FormatList = ({ formatConfigs, onChange, onAdd, onRemove, colors }) => {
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
    <FormatPanel title="Formats" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
      {/* Beside the title on phones; a tile at the end of the card row from sm up. */}
      <button
        onClick={onAdd}
        className="px-3 py-1 rounded-lg text-sm font-medium text-blue-200 bg-white/5 hover:bg-white/10 border border-dashed border-white/30 sm:col-start-2 sm:row-start-2 sm:self-stretch sm:w-20"
      >
        + Add Format
      </button>

      <div ref={rowRef} className="col-span-2 sm:col-span-1 sm:row-start-2 flex gap-3 overflow-x-auto scroll-smooth">
        {formatConfigs.map((cfg, idx) => (
          <FormatCard
            key={cfg.id}
            cfg={cfg}
            color={colors[idx % colors.length]}
            onChange={(next) => onChange(idx, next)}
            className="flex-1 min-w-[17rem]"
          >
            <button
              onClick={() => onRemove(idx)}
              disabled={formatConfigs.length <= 1}
              className="ml-auto px-3 py-1 bg-red-500/30 hover:bg-red-500/50 rounded text-sm disabled:opacity-30 disabled:cursor-not-allowed"
              title={formatConfigs.length <= 1 ? 'At least one format required' : 'Remove'}
            >
              ✕
            </button>
          </FormatCard>
        ))}
      </div>
    </FormatPanel>
  );
};

export default FormatList;
