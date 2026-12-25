import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { decodeFP8 } from './fp8/formats';
import { generateFP8Data } from './fp8/generate';

jest.mock('recharts', () => {
  const React = require('react');
  const passthrough = ({ children }) => <div>{children}</div>;

  return {
    LineChart: passthrough,
    Line: () => null,
    ScatterChart: passthrough,
    Scatter: () => null,
    XAxis: ({ label, ticks, tickFormatter, domain }) => (
      <div data-testid="x-axis" data-ticks={JSON.stringify(ticks)} data-domain={JSON.stringify(domain)}>
        {label?.value}
        {ticks?.[0] !== undefined && tickFormatter ? tickFormatter(ticks[0]) : null}
      </div>
    ),
    YAxis: ({ label, ticks, tick: renderTick }) => (
      <div>
        {label?.value}
        {ticks?.map((value) => <svg key={value}>{renderTick({ x: 0, y: 0, payload: { value } })}</svg>)}
      </div>
    ),
    CartesianGrid: () => null,
    Tooltip: () => null,
    ResponsiveContainer: passthrough,
    ReferenceArea: () => null,
  };
});

test('renders the FP8 analyzer without the hidden histogram', () => {
  render(<App />);
  expect(screen.getByText(/FP8 Values Analyzer/i)).toBeInTheDocument();
  expect(screen.queryByText(/Value Histogram/i)).not.toBeInTheDocument();
});

// Unskip together with SHOW_HISTOGRAM in App.js.
test.skip('renders power-of-two histogram labels', () => {
  render(<App />);
  expect(screen.getByText(/Value Range \(2\^n\)/i)).toBeInTheDocument();
  expect(screen.getByText(/2\^-/i)).toBeInTheDocument();
});

test('renders single-format value distribution as strip charts', () => {
  render(<App />);
  expect(screen.getByText('Value Distribution — Linear scale')).toBeInTheDocument();
  expect(screen.getByText('Value Distribution — Symmetric log scale')).toBeInTheDocument();
});

// Chart widths: not measured yet, phone, desktop.
test.each([0, 278, 1230])('strip chart ticks are symmetric, include 0 and stay in range at %ipx', (width) => {
  const rect = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width, left: 0 });
  render(<App />);
  const panel = within(screen.getByRole('region', { name: 'Format' }));
  for (const exponent of [2, 3, 4, 5]) {
    for (const bias of [0, 7, 15, 32]) {
      fireEvent.change(panel.getByLabelText(/^Exponent bits/), { target: { value: String(exponent) } });
      fireEvent.change(panel.getByLabelText(/^Bias/), { target: { value: String(bias) } });
      const axes = screen.getAllByTestId('x-axis');
      expect(axes).toHaveLength(2);
      axes.forEach(({ dataset }) => {
        const [lo, hi] = JSON.parse(dataset.domain);
        const ticks = JSON.parse(dataset.ticks);
        expect(ticks.length).toBeGreaterThan(2);
        expect(Math.min(...ticks)).toBeGreaterThanOrEqual(lo);
        expect(Math.max(...ticks)).toBeLessThanOrEqual(hi);
        expect(ticks).toContain(0);
        expect(ticks.map((t) => 0 - t).reverse()).toEqual(ticks);
      });
    }
  }
  rect.mockRestore();
});

test('linear strip chart Min/Max inputs show data bounds and set the visible range', () => {
  render(<App />);
  const minInput = screen.getByLabelText('Min:');
  const maxInput = screen.getByLabelText('Max:');
  expect(minInput).toHaveValue('-240');
  expect(maxInput).toHaveValue('240');

  userEvent.clear(minInput);
  userEvent.type(minInput, '1{enter}');
  expect(minInput).toHaveValue('1');
  expect(maxInput).toHaveValue('240');

  fireEvent.click(screen.getByText('Reset Zoom'));
  expect(minInput).toHaveValue('-240');
});

const renderComparePanel = () => {
  render(<App />);
  fireEvent.click(screen.getByText('Compare'));
  return within(screen.getByRole('region', { name: 'Formats' }));
};

// Y-axis names are drawn as two lines inside one <text>, one per chart.
const queryAxisNames = (layout, encodingName) =>
  screen.queryAllByText((_, el) => el.tagName === 'text' && el.textContent === `${layout}${encodingName}`);

test.each([
  ['IEEE', 2],
  ['FN', 2],
  ['FNUZ', 1],
])('%s counts add up to all 256 patterns, with %i zero(s)', (floatFormat, zeros) => {
  const { stats } = generateFP8Data({ exponentBits: 4, mantissaBits: 3, exponentBias: 7, floatFormat });
  expect(stats.zero).toBe(zeros);
  expect(stats.zero + stats.subnormal + stats.normal + stats.infinity + stats.nan).toBe(256);
});

test('single format panel drives the name, hint and both charts', () => {
  render(<App />);
  const panel = within(screen.getByRole('region', { name: 'Format' }));
  expect(panel.getByText('±Inf, ±0, NaN, Subnormals')).toBeInTheDocument();
  expect(panel.getByText('(standard: 7)')).toBeInTheDocument();
  expect(queryAxisNames('E4M3B7', 'IEEE 754')).toHaveLength(2);

  userEvent.selectOptions(panel.getByLabelText('Encoding'), 'FNUZ');
  fireEvent.change(panel.getByLabelText(/^Exponent bits/), { target: { value: '5' } });
  fireEvent.change(panel.getByLabelText(/^Bias/), { target: { value: '16' } });

  expect(panel.getByText('E5M2B16')).toBeInTheDocument();
  expect(panel.getByText('-0→NaN, +0 only, Subnormals, No Inf')).toBeInTheDocument();
  expect(panel.getByText('(standard: 15)')).toBeInTheDocument();
  expect(queryAxisNames('E5M2B16', 'FNUZ')).toHaveLength(2);
});

test('compare page shows derived, non-editable format names', () => {
  const panel = renderComparePanel();
  expect(panel.getByText('E4M3B7')).toBeInTheDocument();
  expect(panel.getByText('E5M2B15')).toBeInTheDocument();
  panel.getAllByLabelText('Encoding').forEach((menu) => expect(menu).toHaveDisplayValue('IEEE 754'));
  expect(panel.queryByRole('textbox')).not.toBeInTheDocument();
  expect(queryAxisNames('E4M3B7', 'IEEE 754')).toHaveLength(2);
  expect(queryAxisNames('E5M2B15', 'IEEE 754')).toHaveLength(2);
});

test('compare format name follows encoding, exponent and bias in the panel and both charts', () => {
  const panel = renderComparePanel();
  const [encoding] = panel.getAllByLabelText('Encoding');
  const [exponent] = panel.getAllByLabelText(/^Exponent bits/);
  const [bias] = panel.getAllByLabelText(/^Bias/);
  const expectName = (layout, encodingName) => {
    expect(panel.getByText(layout)).toBeInTheDocument();
    expect(encoding).toHaveDisplayValue(encodingName);
    expect(queryAxisNames(layout, encodingName)).toHaveLength(2);
  };

  userEvent.selectOptions(encoding, 'FNUZ');
  expectName('E4M3B7', 'FNUZ');

  fireEvent.change(exponent, { target: { value: '3' } });
  expectName('E3M4B7', 'FNUZ');

  fireEvent.change(bias, { target: { value: '10' } });
  expectName('E3M4B10', 'FNUZ');

  expect(queryAxisNames('E4M3B7', 'IEEE 754')).toHaveLength(0);
});

test('decodeFP8 agrees with the generated values for every format', () => {
  for (const floatFormat of ['IEEE', 'FN', 'FNUZ']) {
    for (let exponentBits = 2; exponentBits <= 5; exponentBits++) {
      const config = { exponentBits, mantissaBits: 7 - exponentBits, exponentBias: 7, floatFormat };
      const { distributionData } = generateFP8Data(config);
      const decoded = distributionData.map(({ binary }) => decodeFP8(parseInt(binary, 2), config));
      expect(decoded.map(({ value, type }) => ({ value, type })))
        .toEqual(distributionData.map(({ value, type }) => ({ value, type })));
    }
  }
});

test('decode panel converts an encoding under the current format', () => {
  render(<App />);
  const panel = within(screen.getByRole('region', { name: 'FP8 to decimal' }));
  const binary = panel.getByLabelText('Binary');
  const hex = panel.getByLabelText('Hex');
  const result = panel.getByRole('status');
  const enter = (input, text) => {
    userEvent.clear(input);
    userEvent.type(input, text);
  };
  expect(result).toHaveTextContent('2Normal= +1 × 2^(8 - 7) × (1 + 0/8)');

  enter(binary, '0 0000 001');
  expect(hex).toHaveValue('0x01');
  expect(result).toHaveTextContent('0.001953125Subnormal= +1 × 2^(1 - 7) × 1/8');

  enter(hex, '80');
  expect(binary).toHaveValue('10000000');
  expect(result).toHaveTextContent('-0Zero');

  // Same bits, different encoding.
  const format = within(screen.getByRole('region', { name: 'Format' }));
  userEvent.selectOptions(format.getByLabelText('Encoding'), 'FNUZ');
  expect(result).toHaveTextContent('NaN');

  fireEvent.click(panel.getByLabelText('Bit 6'));
  expect(hex).toHaveValue('0xC0');
  expect(result).toHaveTextContent('-2Normal');

  // An incomplete encoding shows an error instead of the previous result.
  enter(binary, '0101');
  expect(result).toHaveTextContent('Enter 8 bits, e.g. 01000000');
  fireEvent.blur(binary);
  expect(binary).toHaveValue('11000000');
  expect(result).toHaveTextContent('-2Normal');

  // Flipping a bit while an input is half-typed discards the draft.
  enter(binary, '0101');
  fireEvent.click(panel.getByLabelText('Bit 7'));
  expect(binary).toHaveValue('01000000');
  expect(result).toHaveTextContent('2Normal');
});
