import React, { useState } from 'react';
import { decodeFP8, formatName } from '../fp8/formats';

// Spaces and underscores are accepted as separators, e.g. "0 1000 000".
const strip = (text, prefix) => text.replace(/[\s_]/g, '').replace(prefix, '');

const INPUTS = [
  {
    id: 'binary',
    label: 'Binary',
    parse: (text) => {
      const digits = strip(text, /^0b/i);
      return /^[01]{8}$/.test(digits) ? parseInt(digits, 2) : null;
    },
    format: (byte) => byte.toString(2).padStart(8, '0'),
    error: 'Enter 8 bits, e.g. 01000000',
  },
  {
    id: 'hex',
    label: 'Hex',
    parse: (text) => {
      const digits = strip(text, /^0x/i);
      return /^[0-9a-f]{1,2}$/i.test(digits) ? parseInt(digits, 16) : null;
    },
    format: (byte) => `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`,
    error: 'Enter 1-2 hex digits, e.g. 0x40',
  },
];

// Same colours as the statistics cards.
const TYPE_STYLES = {
  normal: 'bg-green-500/30',
  subnormal: 'bg-yellow-500/30',
  zero: 'bg-purple-500/30',
  infinity: 'bg-red-500/30',
  nan: 'bg-orange-500/30',
};
const TYPE_NAMES = { normal: 'Normal', subnormal: 'Subnormal', zero: 'Zero', infinity: 'Infinity', nan: 'NaN' };

const formatDecimal = (value) => (Object.is(value, -0) ? '-0' : String(value));

const formulaFor = ({ sign, exp, mantissa, type }, { mantissaBits, exponentBias }) => {
  const signFactor = sign ? '-1' : '+1';
  const fraction = `${mantissa}/${1 << mantissaBits}`;
  if (type === 'normal') return `${signFactor} × 2^(${exp} - ${exponentBias}) × (1 + ${fraction})`;
  if (type === 'subnormal') return `${signFactor} × 2^(1 - ${exponentBias}) × ${fraction}`;
  return null;
};

const DecodePanel = ({ config }) => {
  const [byte, setByte] = useState(0x40);
  // Text being typed, which may not be a valid encoding yet; null when no input is being edited.
  const [draft, setDraft] = useState(null);

  const editing = draft && INPUTS.find(({ id }) => id === draft.id);
  const error = editing && editing.parse(draft.text) === null ? editing.error : null;

  const handleType = (input, text) => {
    setDraft({ id: input.id, text });
    const parsed = input.parse(text);
    if (parsed !== null) setByte(parsed);
  };

  const { exponentBits, mantissaBits } = config;
  const decoded = decodeFP8(byte, config);
  const formula = formulaFor(decoded, config);
  const fields = [
    { name: 'Sign', bits: 1, value: decoded.sign, style: 'bg-red-500/30 hover:bg-red-500/50' },
    { name: 'Exponent', bits: exponentBits, value: decoded.exp, style: 'bg-blue-500/40 hover:bg-blue-500/60' },
    { name: 'Mantissa', bits: mantissaBits, value: decoded.mantissa, style: 'bg-green-500/30 hover:bg-green-500/50' },
  ];
  let nextBit = 7;

  return (
    <section aria-label="FP8 to decimal" className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
      <div className="flex flex-wrap items-baseline gap-x-3 mb-4">
        <h2 className="text-2xl font-bold">FP8 → Decimal</h2>
        <p className="text-sm text-blue-200">Decoded as {formatName(config)}</p>
      </div>

      <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
        <div className="space-y-2">
          {INPUTS.map((input) => (
            <label key={input.id} className="flex items-center gap-2 text-sm">
              <span className="w-12 text-blue-200">{input.label}</span>
              <input
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={draft?.id === input.id ? draft.text : input.format(byte)}
                onChange={(e) => handleType(input, e.target.value)}
                onBlur={() => setDraft(null)}
                aria-invalid={!!error && draft.id === input.id}
                className={`w-32 bg-white/10 px-2 py-1 rounded font-mono border focus:outline-none ${
                  error && draft.id === input.id ? 'border-red-400' : 'border-white/10 focus:border-blue-400'
                }`}
              />
            </label>
          ))}
        </div>

        <div className={`flex gap-3 ${error ? 'opacity-40' : ''}`}>
          {fields.map(({ name, bits, value, style }) => (
            <div key={name} className="text-center">
              <div className="flex justify-center gap-1">
                {Array.from({ length: bits }, () => {
                  const bit = nextBit--;
                  const on = (byte >> bit) & 1;
                  return (
                    <button
                      key={bit}
                      // Keep focus where it is: blurring a half-typed input would re-render the result
                      // and shift the layout between mousedown and mouseup, losing the click.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { setDraft(null); setByte(byte ^ (1 << bit)); }}
                      aria-label={`Bit ${bit}`}
                      aria-pressed={on === 1}
                      title="Click to flip"
                      className={`w-7 h-9 sm:w-8 rounded font-mono text-lg transition-colors ${style}`}
                    >
                      {on}
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-blue-200 mt-1">{name}</div>
              <div className="text-xs font-mono">{value}</div>
            </div>
          ))}
        </div>

        <div role="status" className="flex-1 min-w-[16rem] min-h-[4rem]">
          {error ? (
            <p className="text-sm text-red-300">{error}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-lg tracking-tight sm:text-3xl sm:tracking-normal font-bold font-mono text-cyan-300 break-all">{formatDecimal(decoded.value)}</span>
                <span className={`px-2 py-1 rounded text-xs ${TYPE_STYLES[decoded.type]}`}>{TYPE_NAMES[decoded.type]}</span>
              </div>
              {formula && <p className="text-sm text-blue-200 font-mono mt-2">= {formula}</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default DecodePanel;
