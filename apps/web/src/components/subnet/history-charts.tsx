"use client";

import dynamic from "next/dynamic";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import type { DailyPoint } from "@/lib/data/explorer";
import {
  formatAmount,
  formatDate,
  formatExact,
  formatPercent,
  formatPercentTick,
  formatSignedAmount,
  formatSignedPercent,
} from "@/lib/format";
import { trend } from "@/lib/metrics";

import type { ChartPoint } from "./chart-canvas";

function ChartSkeleton() {
  return <span className="skeleton h-full w-full" aria-hidden="true" />;
}

// Recharts is fetched only when a chart is about to be shown, and never rendered on the server.
const LineCanvas = dynamic(() => import("./chart-canvas").then((module) => module.LineCanvas), {
  ssr: false,
  loading: ChartSkeleton,
});
const BarCanvas = dynamic(() => import("./chart-canvas").then((module) => module.BarCanvas), {
  ssr: false,
  loading: ChartSkeleton,
});

type TrendMetric = "emissionShare" | "alphaPriceTao" | "taoInPool";

interface MetricSpec {
  key: TrendMetric;
  tab: string;
  unit: string | null;
  /** The value as the headline and the table show it. */
  format: (value: number | null) => string;
  /** The value in full, for the tooltip. */
  exact: (value: number) => string;
  tick: (value: number) => string;
}

const METRICS: readonly MetricSpec[] = [
  {
    key: "emissionShare",
    tab: "Emission share",
    unit: null,
    format: (value) => formatPercent(value),
    exact: (value) => formatPercent(value, 3),
    tick: formatPercentTick,
  },
  {
    key: "alphaPriceTao",
    tab: "Alpha price",
    unit: "TAO",
    format: formatAmount,
    exact: (value) => `${formatExact(value, 6)} TAO`,
    tick: formatAmount,
  },
  {
    key: "taoInPool",
    tab: "TAO in pool",
    unit: "TAO",
    format: formatAmount,
    exact: (value) => `${formatExact(value, 2)} TAO`,
    tick: formatAmount,
  },
];

function series(daily: readonly DailyPoint[], metric: keyof Omit<DailyPoint, "date">): ChartPoint[] {
  return daily.map((point) => ({ date: point.date, value: point[metric] }));
}

/** "Up 3.2% over 30 days", from the first and last readings in the window. */
function trendSentence(points: readonly ChartPoint[]): string {
  const result = trend(points.map((point) => point.value));
  if (!result) return "Not enough days to show a direction.";
  const span = `over ${points.length} days`;
  if (result.direction === "flat") return `Flat ${span} (${formatSignedPercent(result.change)}).`;
  const word = result.direction === "up" ? "Up" : "Down";
  if (result.change === null) return `${word} ${span}.`;
  // The word carries the direction, so the figure drops its sign.
  return `${word} ${formatSignedPercent(result.change).replace(/^[+−]/, "")} ${span}.`;
}

/** The same series as a table: every value a chart shows is reachable without hovering, and without JavaScript. */
function SeriesTable({ points, format, valueHeader }: { points: readonly ChartPoint[]; format: (value: number | null) => string; valueHeader: string }) {
  return (
    <details className="series">
      <summary>View as table</summary>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Date (UTC)</th>
              <th scope="col" className="num">
                {valueHeader}
              </th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((point) => (
              <tr key={point.date}>
                <td>{formatDate(point.date)}</td>
                <td className="num">{format(point.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * Emission share, alpha price and pool depth over the last 30 days, one at a
 * time. The tabs follow the usual keyboard pattern: arrow keys move between
 * them, Home and End jump to the ends.
 */
export function TrendChartCard({ daily }: { daily: readonly DailyPoint[] }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  const metric = METRICS[selected];
  const points = series(daily, metric.key);
  const readings = points.filter((point) => point.value !== null);
  const latest = readings[readings.length - 1]?.value ?? null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: (selected + 1) % METRICS.length,
      ArrowLeft: (selected - 1 + METRICS.length) % METRICS.length,
      Home: 0,
      End: METRICS.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="card chart-card">
      <div className="chart-head">
        <div>
          <p className="label m-0">{metric.tab} · 30 days</p>
          <h3>
            {metric.format(latest)}
            {metric.unit && latest !== null && <small>{metric.unit}</small>}
          </h3>
        </div>
        <div role="tablist" aria-label="Metric to chart" onKeyDown={onKeyDown}>
          {METRICS.map((item, index) => (
            <button
              key={item.key}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${item.key}`}
              aria-selected={index === selected}
              aria-controls={`${id}-panel`}
              tabIndex={index === selected ? 0 : -1}
              onClick={() => setSelected(index)}
            >
              {item.tab}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${metric.key}`} key={metric.key}>
        {readings.length < 2 ? (
          <div className="chart-frame empty-chart">
            <p className="m-0">
              {readings.length === 0 ? "No readings yet." : "One reading so far."} A line needs at least two days.
            </p>
          </div>
        ) : (
          <div className="chart-frame">
            <LineCanvas data={points} formatValue={metric.exact} formatTick={metric.tick} />
          </div>
        )}
        <p className="cta-note mt-3 mb-0">{trendSentence(readings)}</p>
        <SeriesTable points={points} format={metric.format} valueHeader={metric.unit ? `${metric.tab} (${metric.unit})` : metric.tab} />
      </div>
    </div>
  );
}

/**
 * Net TAO flow through the pool, per day. Taostats serves no daily history
 * for this figure, so it exists only for days the ingest ran; the card says
 * when the readings start and never fills the gap with an estimate.
 */
export function NetFlowChartCard({ daily }: { daily: readonly DailyPoint[] }) {
  const points = series(daily, "netFlowTao24h");
  const readings = points.filter((point) => point.value !== null);
  const latest = readings[readings.length - 1]?.value ?? null;
  const first = readings[0]?.date;
  // Plot from the first day that has a reading: the days before it were never measured.
  const plotted = first ? points.filter((point) => point.date >= first) : [];

  return (
    <div className="card chart-card">
      <div className="chart-head">
        <div>
          <p className="label m-0">Net flow · per day</p>
          <h3>
            {formatSignedAmount(latest)}
            {latest !== null && <small>TAO</small>}
          </h3>
        </div>
      </div>

      {readings.length < 2 ? (
        <div className="chart-frame empty-chart">
          <p className="m-0">
            {readings.length === 0
              ? "No daily reading yet."
              : `One daily reading so far, from ${formatDate(first)}.`}{" "}
            A bar is added for each day the figure is recorded.
          </p>
        </div>
      ) : (
        <div className="chart-frame">
          <BarCanvas
            data={plotted}
            formatValue={(value) => `${value > 0 ? "+" : ""}${formatExact(value, 2)} TAO`}
            formatTick={formatAmount}
          />
        </div>
      )}
      <p className="cta-note mt-3 mb-0">
        TAO bought minus TAO sold through the pool in 24 hours.
        {first ? ` Recorded daily since ${formatDate(first)}; Taostats has no earlier history for it.` : ""}
      </p>
      <SeriesTable points={plotted.length > 0 ? plotted : points.slice(-1)} format={formatSignedAmount} valueHeader="Net flow (TAO)" />
    </div>
  );
}
