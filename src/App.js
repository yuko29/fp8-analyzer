import React, { useState, useMemo } from 'react';
import {LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer} from 'recharts';
import { Settings } from 'lucide-react';
import { generateFP8Data } from './fp8/generate';
import CompareView from './compare/CompareView';
import StripChart from './compare/StripChart';

const formatPowerOfTwo = (exponent) => {
  const rounded = Math.round(exponent);
  const value = Math.abs(exponent - rounded) < 0.01 ? rounded : Number(exponent).toFixed(1);
  return `2^${value}`;
};

const SINGLE_COLORS = ['#60a5fa'];

const FP8Analyzer = () => {

  const [mode, setMode] = useState('single');
  const [exponentBits, setExponentBits] = useState(4);
  const [mantissaBits, setMantissaBits] = useState(3);
  const [exponentBias, setExponentBias] = useState(7);
  const [floatFormat, setFloatFormat] = useState('IEEE');

  const fp8Data = useMemo(
    () => generateFP8Data({ exponentBits, mantissaBits, exponentBias, floatFormat }),
    [exponentBits, mantissaBits, exponentBias, floatFormat]
  );
  const distributionDatasets = useMemo(
    () => (fp8Data ? [{
      config: { name: `E${exponentBits}M${mantissaBits} ${floatFormat}` },
      data: { distributionData: fp8Data.distributionData },
    }] : []),
    [fp8Data, exponentBits, mantissaBits, floatFormat]
  );
  const { stats, distributionData, histogramData } = fp8Data ?? { stats: null, distributionData: [], histogramData: [] };
  const histogramTicks = useMemo(() => {
    if (histogramData.length === 0) return [];

    const minBin = Math.min(...histogramData.map(({ bin }) => bin));
    const maxBin = Math.max(...histogramData.map(({ bin }) => bin));
    const minTick = Math.ceil(minBin);
    const maxTick = Math.floor(maxBin);

    if (minTick > maxTick) return [Math.round((minBin + maxBin) / 2)];

    return Array.from({ length: maxTick - minTick + 1 }, (_, idx) => minTick + idx);
  }, [histogramData]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
            <Settings className="w-10 h-10" />
            FP8 Values Analyzer
          </h1>
          <p className="text-blue-200">Interactive 8-bit Floating Point Format Explorer</p>
        </div>

        {/* Mode toggle */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setMode('single')}
            className={`px-5 py-2 rounded-lg font-medium transition-colors ${
              mode === 'single' ? 'bg-blue-500 text-white' : 'bg-white/10 hover:bg-white/20 text-gray-300'
            }`}
          >
            Single Format
          </button>
          <button
            onClick={() => setMode('compare')}
            className={`px-5 py-2 rounded-lg font-medium transition-colors ${
              mode === 'compare' ? 'bg-blue-500 text-white' : 'bg-white/10 hover:bg-white/20 text-gray-300'
            }`}
          >
            Compare
          </button>
        </div>

        {mode === 'compare' ? (
          <CompareView />
        ) : !stats ? (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-6 text-center">
            <p className="text-xl">Bits must sum to 8 (1 sign + exp + mantissa)</p>
          </div>
        ) : (
          <>
        {/* Controls */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 mb-6 border border-white/20">
          <div className="mb-6">
            <label className="block text-sm font-medium mb-3">Floating-Point Format</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                onClick={() => setFloatFormat('IEEE')}
                className={`px-4 py-3 rounded-lg font-medium transition-all ${
                  floatFormat === 'IEEE' 
                    ? 'bg-blue-500 text-white shadow-lg' 
                    : 'bg-white/5 hover:bg-white/10 text-gray-300'
                }`}
              >
                <div className="font-bold">IEEE 754</div>
                <div className="text-xs mt-1">±Inf, ±0, NaN, Subnormals</div>
              </button>
              <button
                onClick={() => setFloatFormat('FN')}
                className={`px-4 py-3 rounded-lg font-medium transition-all ${
                  floatFormat === 'FN' 
                    ? 'bg-blue-500 text-white shadow-lg' 
                    : 'bg-white/5 hover:bg-white/10 text-gray-300'
                }`}
              >
                <div className="font-bold">FN (Finite, No Inf)</div>
                <div className="text-xs mt-1">NaN, ±0, No Inf, Has Subnormals</div>
              </button>
              <button
                onClick={() => setFloatFormat('FNUZ')}
                className={`px-4 py-3 rounded-lg font-medium transition-all ${
                  floatFormat === 'FNUZ' 
                    ? 'bg-blue-500 text-white shadow-lg' 
                    : 'bg-white/5 hover:bg-white/10 text-gray-300'
                }`}
              >
                <div className="font-bold">FNUZ</div>
                <div className="text-xs mt-1">-0→NaN, +0 only, No Inf, Has Subnormals</div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2">
                Exponent Bits: {exponentBits}
              </label>
              <input
                type="range"
                min="2"
                max="5"
                value={exponentBits}
                onChange={(e) => {
                  const newExp = parseInt(e.target.value);
                  setExponentBits(newExp);
                  setMantissaBits(7 - newExp);
                }}
                className="w-full"
              />
              <p className="text-xs text-blue-200 mt-1">Range: 2-5 bits</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Mantissa Bits: {mantissaBits}
              </label>
              <input
                type="range"
                min="2"
                max="5"
                value={mantissaBits}
                onChange={(e) => {
                  const newMant = parseInt(e.target.value);
                  setMantissaBits(newMant);
                  setExponentBits(7 - newMant);
                }}
                className="w-full"
              />
              <p className="text-xs text-blue-200 mt-1">Range: 2-5 bits</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Exponent Bias: {exponentBias}
              </label>
              <input
                type="range"
                min="0"
                max="63"
                value={exponentBias}
                onChange={(e) => setExponentBias(parseInt(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-blue-200 mt-1">
                Standard: {Math.pow(2, exponentBits - 1) - 1}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 text-sm">
            <div className="px-3 py-1 bg-blue-500/30 rounded">
              Format: 1 sign + {exponentBits} exp + {mantissaBits} mantissa = {1 + exponentBits + mantissaBits} bits
            </div>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-blue-300">{stats.total}</div>
            <div className="text-sm text-gray-300">Total Values</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-green-300">{stats.normal}</div>
            <div className="text-sm text-gray-300">Normal</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-yellow-300">{stats.subnormal}</div>
            <div className="text-sm text-gray-300">Subnormal</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-purple-300">{stats.zeros}</div>
            <div className="text-sm text-gray-300">Zeros</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-red-300">{stats.infinity}</div>
            <div className="text-sm text-gray-300">Infinity</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-2xl font-bold text-orange-300">{stats.nan}</div>
            <div className="text-sm text-gray-300">NaN</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-lg font-bold text-cyan-300">{stats.minPositive.toExponential(3)}</div>
            <div className="text-sm text-gray-300">Min Positive</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-lg font-bold text-cyan-300">{stats.maxPositive.toExponential(3)}</div>
            <div className="text-sm text-gray-300">Max Positive</div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-lg p-4 border border-white/20">
            <div className="text-lg font-bold text-cyan-300">{stats.dynamicRange.toExponential(3)}</div>
            <div className="text-sm text-gray-300">Dynamic Range</div>
          </div>
        </div>

        {/* Value Distribution */}
        <div className="space-y-6 mb-6">
          <StripChart datasets={distributionDatasets} scale="linear" colors={SINGLE_COLORS} title="Value Distribution — Linear scale" />
          <StripChart datasets={distributionDatasets} scale="symlog" colors={SINGLE_COLORS} title="Value Distribution — Symmetric log scale" />
        </div>

        {/* Histogram */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 mb-6 border border-white/20">
          <h2 className="text-2xl font-bold mb-4">Value Histogram (Log Scale Bins)</h2>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart
              data={histogramData}
              margin={{ top: 5, right: 30, left: 30, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff30" />
              <XAxis 
                dataKey="bin" 
                stroke="#fff"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={formatPowerOfTwo}
                ticks={histogramTicks}
                interval={0}
                tickLine={{ stroke: '#fff' }}
                axisLine={{ stroke: '#fff' }}
                label={{ 
                  value: 'Value Range (2^n)', 
                  position: 'insideBottom', 
                  offset: -50, 
                  fill: '#fff' 
                }}
                angle={-45}
                textAnchor="end"   
              />
              <YAxis 
                stroke="#fff"
                label={{ 
                  value: 'Count', 
                  angle: -90, 
                  position: 'insideLeft', 
                  fill: '#fff', 
                  offset: 0,
                  style: { textAnchor: 'middle' }
                }}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                labelFormatter={(val) => `Range: ${formatPowerOfTwo(val)}`}
              />
              <Line type="monotone" dataKey="count" stroke="#34d399" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Value Table Sample */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
          <h2 className="text-2xl font-bold mb-4">Sample Values (First 20 Finite)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/20">
                  <th className="px-4 py-2 text-left">Binary</th>
                  <th className="px-4 py-2 text-left">Type</th>
                  <th className="px-4 py-2 text-right">Decimal Value</th>
                  <th className="px-4 py-2 text-right">Scientific</th>
                </tr>
              </thead>
              <tbody>
                {distributionData.slice(0, 20).map((v, idx) => (
                  <tr key={idx} className="border-b border-white/10 hover:bg-white/5">
                    <td className="px-4 py-2 font-mono">{v.binary}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        v.type === 'normal' ? 'bg-green-500/30' : 'bg-yellow-500/30'
                      }`}>
                        {v.type}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono">{v.value.toFixed(6)}</td>
                    <td className="px-4 py-2 text-right font-mono">{v.value.toExponential(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
};

export default FP8Analyzer;
