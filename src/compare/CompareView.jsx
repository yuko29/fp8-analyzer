import React, { useState, useMemo, useRef } from 'react';
import { generateFP8DistributionData } from '../fp8/generate';
import { ENCODING_NAMES, formatLayout, formatName } from '../fp8/formats';
import FormatList from './FormatList';
import StripChart from './StripChart';

const COLORS = ['#60a5fa', '#34d399', '#f472b6', '#fbbf24', '#a78bfa', '#fb7185', '#22d3ee', '#fb923c'];

const newId = () => `fmt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const DEFAULT_CONFIGS = [
  { id: newId(), exponentBits: 4, mantissaBits: 3, exponentBias: 7, floatFormat: 'IEEE' },
  { id: newId(), exponentBits: 5, mantissaBits: 2, exponentBias: 15, floatFormat: 'IEEE' },
];

const dataKeyFor = ({ exponentBits, mantissaBits, exponentBias, floatFormat }) =>
  `${exponentBits}:${mantissaBits}:${exponentBias}:${floatFormat}`;

const CompareView = () => {
  const [formatConfigs, setFormatConfigs] = useState(DEFAULT_CONFIGS);
  const dataCacheRef = useRef(new Map());

  const datasets = useMemo(() => {
    const cache = dataCacheRef.current;
    const activeKeys = new Set();

    const nextDatasets = formatConfigs.map((cfg) => {
      const key = dataKeyFor(cfg);
      activeKeys.add(key);

      if (!cache.has(key)) {
        cache.set(key, { distributionData: generateFP8DistributionData(cfg) });
      }

      const nameLines = [formatLayout(cfg), ENCODING_NAMES[cfg.floatFormat]];
      return { config: { ...cfg, name: formatName(cfg), nameLines }, data: cache.get(key) };
    });

    for (const key of cache.keys()) {
      if (!activeKeys.has(key)) cache.delete(key);
    }

    return nextDatasets;
  }, [formatConfigs]);

  const handleChange = (idx, newCfg) => {
    setFormatConfigs((prev) => prev.map((c, i) => (i === idx ? newCfg : c)));
  };

  const handleAdd = () => {
    setFormatConfigs((prev) => [
      ...prev,
      {
        id: newId(),
        exponentBits: 4,
        mantissaBits: 3,
        exponentBias: 7,
        floatFormat: 'IEEE',
      },
    ]);
  };

  const handleRemove = (idx) => {
    setFormatConfigs((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    // Block flow below lg: in a single-column grid the sticky panel would be confined to its own row.
    <div className="space-y-6 lg:space-y-0 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-6">
      <FormatList
        formatConfigs={formatConfigs}
        onChange={handleChange}
        onAdd={handleAdd}
        onRemove={handleRemove}
        colors={COLORS}
      />
      <div className="space-y-6 min-w-0">
        <StripChart datasets={datasets} scale="linear" colors={COLORS} title="Linear scale" />
        <StripChart datasets={datasets} scale="symlog" colors={COLORS} title="Symmetric log scale" />
      </div>
    </div>
  );
};

export default CompareView;
