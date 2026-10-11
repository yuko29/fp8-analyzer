import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

jest.mock('recharts', () => {
  const React = require('react');
  const passthrough = ({ children }) => <div>{children}</div>;

  return {
    LineChart: passthrough,
    Line: () => null,
    ScatterChart: passthrough,
    Scatter: () => null,
    XAxis: ({ label, ticks, tickFormatter }) => (
      <div>
        {label?.value}
        {ticks?.[0] !== undefined && tickFormatter ? tickFormatter(ticks[0]) : null}
      </div>
    ),
    YAxis: ({ label }) => <div>{label?.value}</div>,
    CartesianGrid: () => null,
    Tooltip: () => null,
    ResponsiveContainer: passthrough,
    ReferenceArea: () => null,
  };
});

test('renders the FP8 analyzer with power-of-two histogram labels', () => {
  render(<App />);
  expect(screen.getByText(/FP8 Values Analyzer/i)).toBeInTheDocument();
  expect(screen.getByText(/Value Range \(2\^n\)/i)).toBeInTheDocument();
  expect(screen.getByText(/2\^-/i)).toBeInTheDocument();
});

test('renders single-format value distribution as strip charts', () => {
  render(<App />);
  expect(screen.getByText('Value Distribution — Linear scale')).toBeInTheDocument();
  expect(screen.getByText('Value Distribution — Symmetric log scale')).toBeInTheDocument();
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
