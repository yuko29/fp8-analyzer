import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ZoomOut } from 'lucide-react';
import { ENCODING_NAMES, formatLayout, formatName } from '../fp8/formats';

const ROW_HEIGHT = 50;
const CHART_CHROME = 100;
const Y_AXIS_WIDTH = 90;
const PLOT_LEFT_MARGIN = 10; // ScatterChart left margin
const PLOT_LEFT_OFFSET = Y_AXIS_WIDTH + PLOT_LEFT_MARGIN;
const PLOT_RIGHT_OFFSET = 30; // ScatterChart right margin
const ZOOM_FACTOR = 1.2;
const MIN_POINT_GAP_PX = 2;
const MIN_LABEL_GAP_PX = 8;

// Symmetric-log transform: linear near 0 (within threshold), log-scaled outside.
const symlog = (x, threshold) => {
  if (x === 0) return 0;
  return Math.sign(x) * Math.log10(1 + Math.abs(x) / threshold);
};

const symlogInverse = (xp, threshold) => {
  if (xp === 0) return 0;
  return Math.sign(xp) * threshold * (Math.pow(10, Math.abs(xp)) - 1);
};

const formatReal = (v) => {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a < 0.01 || a >= 10000) return v.toExponential(1);
  // toPrecision(3) gives 3 sig figs; Number(...) strips trailing zeros so "1.50" → "1.5".
  return Number(v.toPrecision(3)).toString();
};

// Pick ticks at multiples of 1/2/5 × 10ⁿ that fall inside [lo, hi].
// Keeps labels honest: the displayed number is exactly the tick position.
const niceLinearTicks = (lo, hi, targetCount = 10) => {
  if (!(hi > lo)) return [lo];
  const rawStep = (hi - lo) / targetCount;
  const exp = Math.floor(Math.log10(rawStep));
  const base = Math.pow(10, exp);
  const m = rawStep / base;
  const step = m < 1.5 ? base : m < 3 ? 2 * base : m < 7 ? 5 * base : 10 * base;
  const start = Math.ceil(lo / step) * step;
  const count = Math.floor((hi - start) / step) + 1;
  // Round each tick to step-aligned precision to avoid 0.94000001 artifacts.
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 2);
  const ticks = [];
  for (let i = 0; i < count; i++) ticks.push(parseFloat((start + i * step).toFixed(decimals)));
  return ticks;
};

// Approximate width of a tick label in the chart's 16px font.
const labelWidth = (text) =>
  [...text].reduce((width, char) => width + (char === '.' || char === '-' ? 6 : 9.5), 0);

const labelsFit = (labelA, labelB, distancePx) =>
  distancePx >= (labelWidth(labelA) + labelWidth(labelB)) / 2 + MIN_LABEL_GAP_PX;

// Pick linear ticks that all fit, using wider steps when labels would collide. Dropping single
// labels instead (recharts' default) leaves uneven, asymmetric gaps.
const fittingLinearTicks = (lo, hi, plotWidth) => {
  const pxPerUnit = plotWidth / (hi - lo);
  const fits = (ticks) => ticks.every((t, i) =>
    i === 0 || labelsFit(formatReal(ticks[i - 1]), formatReal(t), (t - ticks[i - 1]) * pxPerUnit));

  const candidates = Array.from({ length: 10 }, (_, i) => niceLinearTicks(lo, hi, 10 - i));
  const ticks = candidates.find(fits) ?? candidates[candidates.length - 1];
  if (ticks.length >= 3) return ticks;

  // On narrow charts the next round step can overshoot the range and leave a lone 0.
  // Label just the two ends (and 0) of a finer step instead.
  const ends = candidates
    .map((c) => [...new Set([c[0], ...c.filter((t) => t === 0), c[c.length - 1]])])
    .reverse()
    .find((c) => c.length > ticks.length && fits(c));
  return ends ?? ticks;
};

// Pick every nth decade (counting down from the largest) so that labels fit, leaving room for
// the 0 label in the middle. Mirrored to both sides, hence the '-' in the measured labels.
const fittingDecades = (decades, distanceFromZeroPx) => {
  const label = (v) => (v === 0 ? '0' : `-${formatReal(v)}`);
  const fits = (inner, outer) =>
    labelsFit(label(inner), label(outer), distanceFromZeroPx(outer) - distanceFromZeroPx(inner));
  for (let stride = 1; stride <= decades.length; stride++) {
    const kept = decades.filter((v, i) => (decades.length - 1 - i) % stride === 0 && fits(0, v));
    if (kept.every((v, i) => i === 0 || fits(kept[i - 1], v))) return kept;
  }
  return [];
};

const clampDomain = ([lo, hi], [minLo, maxHi]) => {
  const range = hi - lo;
  if (range >= maxHi - minLo) return null; // fully zoomed out → no zoom
  let nLo = lo, nHi = hi;
  if (nLo < minLo) { nHi += (minLo - nLo); nLo = minLo; }
  if (nHi > maxHi) { nLo -= (nHi - maxHi); nHi = maxHi; }
  return [nLo, nHi];
};

// Shows formatReal(value) until focused; Enter commits the parsed draft, Escape/blur discards it.
const ValueInput = ({ label, value, onCommit, placeholder }) => {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const seededRef = useRef('');

  const commit = () => {
    // Skip untouched drafts so Enter doesn't snap the view to the rounded display value.
    if (draft === seededRef.current) return;
    const v = parseFloat(draft);
    if (!isNaN(v) && isFinite(v)) onCommit(v);
  };

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-blue-200">{label}</span>
      <input
        type="text"
        value={focused ? draft : formatReal(value)}
        onFocus={() => { seededRef.current = formatReal(value); setFocused(true); setDraft(seededRef.current); }}
        onBlur={() => setFocused(false)}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { commit(); e.currentTarget.blur(); }
          else if (e.key === 'Escape') e.currentTarget.blur();
        }}
        placeholder={placeholder}
        className="bg-white/10 px-2 py-1 rounded text-sm font-mono w-28 border border-white/10 focus:outline-none focus:border-blue-400"
      />
    </label>
  );
};

// Two-line Y-axis label: bit layout on top, encoding smaller and dimmer below,
// vertically centred on the row.
const FormatTick = ({ x, y, cfg }) => (
  <text x={x} y={y} textAnchor="end">
    <tspan x={x} dy={-4} fontSize={14} fontWeight={600} fill="#fff">{formatLayout(cfg)}</tspan>
    <tspan x={x} dy={18} fontSize={12} fill="#bfdbfe">{ENCODING_NAMES[cfg.floatFormat]}</tspan>
  </text>
);

const StripChart = ({ datasets, scale, colors, title }) => {
  const isZoomable = scale === 'linear';
  const [zoomDomain, setZoomDomain] = useState(null);
  const [isPanning, setIsPanning] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const wrapperRef = useRef(null);
  const panAnchorRef = useRef(null);

  const { allPoints, threshold, defaultDomain, decades, dataMin, dataMax } = useMemo(() => {
    let maxAbs = 0;
    let minPositive = Infinity;
    let dataMin = Infinity;
    let dataMax = -Infinity;

    datasets.forEach((ds) => {
      if (!ds.data?.distributionData) return;
      ds.data.distributionData.forEach((p) => {
        const a = Math.abs(p.value);
        if (a > maxAbs) maxAbs = a;
        if (a > 0 && a < minPositive) minPositive = a;
        if (p.value < dataMin) dataMin = p.value;
        if (p.value > dataMax) dataMax = p.value;
      });
    });

    const threshold = minPositive === Infinity ? 1 : minPositive;
    if (dataMin > dataMax) { dataMin = 0; dataMax = 0; } // no points

    // Flatten all formats' points into a single array so the chart uses ONE <Scatter>.
    // With multiple <Scatter>s, the Tooltip's payload[0] is always from the first series
    // when multiple formats have dots near the same cursor X — that desynced the tooltip
    // from the dot the user was actually hovering. Per-point color is set via shape below.
    // Y is inverted (format 0 → highest y) so the first FormatList entry renders at the top.
    const allPoints = datasets.flatMap((ds, rowIdx) => {
      if (!ds.data?.distributionData) return [];
      const color = colors[rowIdx % colors.length];
      const y = (datasets.length - 1) - rowIdx;
      return ds.data.distributionData.map((p) => ({
        x: scale === 'symlog' ? symlog(p.value, threshold) : p.value,
        y,
        value: p.value,
        binary: p.binary,
        formatName: formatName(ds.config),
        color,
      }));
    });

    let defaultDomain;
    const decades = [];
    if (scale === 'symlog') {
      const maxT = symlog(maxAbs, threshold);
      defaultDomain = [-maxT * 1.05, maxT * 1.05];
      const minLog = Math.floor(Math.log10(threshold));
      const maxLog = Math.ceil(Math.log10(maxAbs));
      for (let e = minLog; e <= maxLog; e++) {
        const decade = Math.pow(10, e);
        // The decade above maxAbs usually lies past the axis end, and recharts would still draw it there.
        if (symlog(decade, threshold) <= defaultDomain[1]) decades.push(decade);
      }
    } else {
      defaultDomain = [-maxAbs * 1.05, maxAbs * 1.05];
    }

    return { allPoints, threshold, defaultDomain, decades, dataMin, dataMax };
  }, [datasets, scale, colors]);

  const xDomain = isZoomable && zoomDomain ? zoomDomain : defaultDomain;

  const xTicks = useMemo(() => {
    const [lo, hi] = xDomain;
    const plotWidth = chartWidth - PLOT_LEFT_OFFSET - PLOT_RIGHT_OFFSET;
    const measured = plotWidth > 0; // the width is unknown until the first layout

    if (scale === 'symlog') {
      const kept = measured
        ? fittingDecades(decades, (v) => (symlog(v, threshold) / hi) * (plotWidth / 2))
        : decades;
      const positions = kept.map((v) => symlog(v, threshold));
      return [...positions.map((x) => -x).reverse(), 0, ...positions];
    }
    return measured ? fittingLinearTicks(lo, hi, plotWidth) : niceLinearTicks(lo, hi);
  }, [scale, decades, threshold, xDomain, chartWidth]);

  // Rounding undoes the transform's float error, which would show 0.01 as "1.0e-2".
  const xTickFormatter = (xp) =>
    formatReal(scale === 'symlog' ? Number(symlogInverse(xp, threshold).toPrecision(12)) : xp);
  const renderFormatTick = ({ x, y, payload }) => {
    const cfg = datasets[(datasets.length - 1) - payload.value]?.config;
    return cfg ? <FormatTick x={x} y={y} cfg={cfg} /> : null;
  };

  const visiblePoints = useMemo(() => {
    if (scale !== 'linear') return allPoints;

    const [lo, hi] = xDomain;
    const range = hi - lo;
    if (!(range > 0)) return [];

    const plotWidth = chartWidth - PLOT_LEFT_OFFSET - PLOT_RIGHT_OFFSET;
    if (plotWidth <= 0) {
      return allPoints.filter((p) => p.x >= lo && p.x <= hi);
    }

    const seen = new Set();
    const points = [];
    for (const p of allPoints) {
      if (p.x < lo || p.x > hi) continue;

      const pixelBucket = Math.round(((p.x - lo) / range) * plotWidth / MIN_POINT_GAP_PX);
      const key = `${p.y}:${pixelBucket}`;
      if (seen.has(key)) continue;

      seen.add(key);
      points.push(p);
    }

    return points;
  }, [allPoints, chartWidth, scale, xDomain]);

  const getPlotMetrics = useCallback(() => {
    if (!wrapperRef.current) return null;
    const rect = wrapperRef.current.getBoundingClientRect();
    const width = rect.width - PLOT_LEFT_OFFSET - PLOT_RIGHT_OFFSET;
    if (width <= 0) return null;
    return { width, left: rect.left + PLOT_LEFT_OFFSET };
  }, []);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateWidth = () => setChartWidth(el.getBoundingClientRect().width);
    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Wheel zoom — anchored at cursor value. Uses a native non-passive listener
  // so preventDefault actually suppresses page scroll.
  const handleWheelRef = useRef(null);
  handleWheelRef.current = (e) => {
    if (!isZoomable) return;
    const metrics = getPlotMetrics();
    if (!metrics) return;
    const cursorXInPlot = e.clientX - metrics.left;
    if (cursorXInPlot < 0 || cursorXInPlot > metrics.width) return;
    e.preventDefault();

    const t = cursorXInPlot / metrics.width;
    const [lo, hi] = xDomain;
    const range = hi - lo;
    const cursorValue = lo + t * range;
    const defaultRange = defaultDomain[1] - defaultDomain[0];
    const zoomLevel = Math.max(1, defaultRange / range);
    const stepFactor = 1 + (ZOOM_FACTOR - 1) / Math.sqrt(zoomLevel);
    const factor = e.deltaY > 0 ? stepFactor : 1 / stepFactor;
    const newRange = range * factor;
    const candidate = [cursorValue - t * newRange, cursorValue + (1 - t) * newRange];
    setZoomDomain(clampDomain(candidate, defaultDomain));
  };

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const fn = (e) => handleWheelRef.current && handleWheelRef.current(e);
    el.addEventListener('wheel', fn, { passive: false });
    return () => el.removeEventListener('wheel', fn);
  }, []);

  // Pan-on-drag — track pixel deltas, convert to value deltas via plot width.
  const handleMouseDown = (e) => {
    if (!isZoomable) return;
    const metrics = getPlotMetrics();
    if (!metrics) return;
    const cursorXInPlot = e.clientX - metrics.left;
    if (cursorXInPlot < 0 || cursorXInPlot > metrics.width) return;
    panAnchorRef.current = { startClientX: e.clientX, startDomain: xDomain, plotWidth: metrics.width };
    setIsPanning(true);
  };

  useEffect(() => {
    if (!isPanning) return;
    const onMove = (ev) => {
      const a = panAnchorRef.current;
      if (!a) return;
      const [sLo, sHi] = a.startDomain;
      const range = sHi - sLo;
      const dValue = -((ev.clientX - a.startClientX) / a.plotWidth) * range;
      setZoomDomain(clampDomain([sLo + dValue, sHi + dValue], defaultDomain));
    };
    const onUp = () => {
      setIsPanning(false);
      panAnchorRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning, defaultDomain]);

  const resetZoom = () => setZoomDomain(null);

  const applyCenter = (center) => {
    const [minLo, maxHi] = defaultDomain;
    const totalRange = maxHi - minLo;
    const currentRange = xDomain[1] - xDomain[0];
    // If not zoomed, auto-zoom to 20% of the total range centered on the value.
    const visRange = zoomDomain ? currentRange : totalRange * 0.2;
    const next = clampDomain([center - visRange / 2, center + visRange / 2], defaultDomain);
    setZoomDomain(next);
  };

  // Min/Max inputs: un-zoomed they show the data bounds (not the padded defaultDomain).
  const viewLo = zoomDomain ? zoomDomain[0] : dataMin;
  const viewHi = zoomDomain ? zoomDomain[1] : dataMax;

  const applyRange = (lo, hi) => {
    if (!isFinite(lo) || !isFinite(hi) || !(hi > lo)) return;
    // Clamp to data bounds; covering all data means un-zoomed.
    const nLo = Math.max(lo, dataMin);
    const nHi = Math.min(hi, dataMax);
    if (nLo <= dataMin && nHi >= dataMax) setZoomDomain(null);
    else if (nHi > nLo) setZoomDomain([nLo, nHi]);
  };

  const currentCenter = (xDomain[0] + xDomain[1]) / 2;

  const CompareTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload;
      return (
        <div style={{ padding: '10px', backgroundColor: '#1e293b', border: '1px solid #475569', whiteSpace: 'nowrap', color: '#fff' }}>
          <p style={{ margin: 0, fontWeight: 'bold' }}>{p.formatName}</p>
          <p style={{ margin: 0 }}>Value: {p.value}</p>
          <p style={{ margin: 0 }}>Binary: {p.binary}</p>
        </div>
      );
    }
    return null;
  };

  const chartHeight = Math.max(150, datasets.length * ROW_HEIGHT + CHART_CHROME);

  return (
    <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
      <div className="flex justify-between items-center mb-4 gap-3 flex-wrap">
        {title && <h2 className="text-xl font-bold">{title}</h2>}
        {isZoomable && (
          <div className="flex items-center gap-3 flex-wrap">
            <ValueInput label="Min:" value={viewLo} onCommit={(v) => applyRange(v, viewHi)} placeholder="e.g. -1.5" />
            <ValueInput label="Max:" value={viewHi} onCommit={(v) => applyRange(viewLo, v)} placeholder="e.g. 1.5" />
            <ValueInput label="Center:" value={currentCenter} onCommit={applyCenter} placeholder="e.g. 1.5e-3" />
            <button
              onClick={resetZoom}
              disabled={!zoomDomain}
              className="flex items-center gap-2 px-3 py-1 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ZoomOut className="w-4 h-4" />
              Reset Zoom
            </button>
          </div>
        )}
      </div>
      {isZoomable && (
        <p className="text-xs text-blue-200 mb-2">
          Scroll to zoom · Drag to pan · Use the scrollbar below to navigate · Type Min/Max to set range
        </p>
      )}
      <div
        ref={wrapperRef}
        onMouseDown={handleMouseDown}
        style={{ cursor: isZoomable ? (isPanning ? 'grabbing' : 'grab') : 'default', userSelect: 'none' }}
      >
        <ResponsiveContainer width="100%" height={chartHeight}>
          <ScatterChart margin={{ top: 10, right: PLOT_RIGHT_OFFSET, left: PLOT_LEFT_MARGIN, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff20" />
            <XAxis
              type="number"
              dataKey="x"
              stroke="#fff"
              domain={xDomain}
              ticks={xTicks}
              tickFormatter={xTickFormatter}
              interval={0}
              allowDataOverflow
              label={{ value: 'Value', position: 'insideBottom', offset: -10, fill: '#fff' }}
            />
            <YAxis
              type="number"
              dataKey="y"
              stroke="#fff"
              domain={[-0.5, Math.max(0.5, datasets.length - 0.5)]}
              ticks={datasets.map((_, i) => (datasets.length - 1) - i)}
              tick={renderFormatTick}
              width={Y_AXIS_WIDTH}
              interval={0}
            />
            <Tooltip content={<CompareTooltip />} cursor={{ strokeDasharray: '3 3' }} isAnimationActive={false} />
            <Scatter
              data={visiblePoints}
              shape={({ cx, cy, payload }) => (
                <circle cx={cx} cy={cy} r={3} fill={payload.color} />
              )}
              isAnimationActive={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      {isZoomable && (
        <Scrollbar
          defaultDomain={defaultDomain}
          zoomDomain={zoomDomain}
          onChange={setZoomDomain}
        />
      )}
    </div>
  );
};

const Scrollbar = ({ defaultDomain, zoomDomain, onChange }) => {
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const [minLo, maxHi] = defaultDomain;
  const totalRange = maxHi - minLo;
  const [lo, hi] = zoomDomain || defaultDomain;
  const visRange = hi - lo;
  const thumbLeftPct = totalRange > 0 ? ((lo - minLo) / totalRange) * 100 : 0;
  const thumbWidthPct = totalRange > 0 ? (visRange / totalRange) * 100 : 100;
  const isActive = !!zoomDomain;

  const startDrag = (e) => {
    if (!isActive) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = { startClientX: e.clientX, startLo: lo };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (ev) => {
      if (!trackRef.current || !dragRef.current) return;
      const trackW = trackRef.current.getBoundingClientRect().width;
      if (trackW <= 0) return;
      const dValue = ((ev.clientX - dragRef.current.startClientX) / trackW) * totalRange;
      let newLo = dragRef.current.startLo + dValue;
      let newHi = newLo + visRange;
      if (newLo < minLo) { newLo = minLo; newHi = minLo + visRange; }
      if (newHi > maxHi) { newHi = maxHi; newLo = maxHi - visRange; }
      onChange([newLo, newHi]);
    };
    const onUp = () => {
      setDragging(false);
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging, totalRange, visRange, minLo, maxHi, onChange]);

  const handleTrackClick = (e) => {
    if (!isActive || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const t = (e.clientX - rect.left) / rect.width;
    const newCenter = minLo + t * totalRange;
    let newLo = newCenter - visRange / 2;
    let newHi = newLo + visRange;
    if (newLo < minLo) { newLo = minLo; newHi = minLo + visRange; }
    if (newHi > maxHi) { newHi = maxHi; newLo = maxHi - visRange; }
    onChange([newLo, newHi]);
  };

  return (
    <div
      ref={trackRef}
      onMouseDown={handleTrackClick}
      className="relative h-3 bg-white/10 rounded mt-3 cursor-pointer"
      style={{ marginLeft: PLOT_LEFT_OFFSET, marginRight: PLOT_RIGHT_OFFSET }}
    >
      <div
        onMouseDown={startDrag}
        className={`absolute top-0 h-full rounded transition-colors ${
          isActive ? 'bg-blue-400/70 hover:bg-blue-400 cursor-grab' : 'bg-white/20 cursor-default'
        } ${dragging ? 'cursor-grabbing bg-blue-400' : ''}`}
        style={{ left: `${thumbLeftPct}%`, width: `${Math.max(2, thumbWidthPct)}%` }}
      />
    </div>
  );
};

export default StripChart;
