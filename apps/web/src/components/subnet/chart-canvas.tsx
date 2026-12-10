"use client";

/**
 * The two Recharts plots on the subnet page. This file is the only place that
 * imports Recharts, and it is loaded on demand (see history-charts.tsx), so
 * the library never weighs on the explorer.
 *
 * Marks follow one spec: a 2px line, bars capped at 24px with a 4px rounded
 * data end, hairline grid, mono axis text in the dimmest text colour. Every
 * colour is a design token; a single series is drawn in ink, so it needs no
 * legend and no palette.
 */

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import { axisScale } from "@/lib/chart-scale";
import { formatDate, formatDay } from "@/lib/format";

export interface ChartPoint {
  /** UTC date, `YYYY-MM-DD`. */
  date: string;
  value: number | null;
}

interface CanvasProps {
  data: readonly ChartPoint[];
  /** The value in full, for the tooltip. */
  formatValue: (value: number) => string;
  /** The value, short, for the axis. */
  formatTick: (value: number) => string;
}

const AXIS_TEXT = { fill: "var(--dim)", fontSize: 11, fontFamily: "var(--mono)" } as const;
/** Room on the right for the last date label, which is centred on the last point. */
const MARGIN = { top: 8, right: 20, bottom: 0, left: 0 } as const;

function useReducedMotion(): boolean {
  // This module only ever runs in the browser (it is loaded with ssr: false).
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return reduced;
}

/** Value first and strong, date second: the reader has the series and wants the number. */
function ChartTip({
  active,
  payload,
  label,
  formatValue,
}: Partial<TooltipContentProps> & { formatValue: (value: number) => string }) {
  const value = payload?.[0]?.value;
  if (!active || typeof value !== "number") return null;
  return (
    <div className="chart-tip">
      <b>{formatValue(value)}</b>
      {formatDate(String(label))}
    </div>
  );
}

export function LineCanvas({ data, formatValue, formatTick }: CanvasProps) {
  const reduced = useReducedMotion();
  const scale = axisScale(data.map((point) => point.value).filter((value): value is number => value !== null));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={[...data]} margin={MARGIN} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDay}
          tick={AXIS_TEXT}
          tickLine={false}
          axisLine={{ stroke: "var(--line)" }}
          minTickGap={36}
          tickMargin={8}
        />
        <YAxis
          domain={scale.domain}
          ticks={scale.ticks}
          tickFormatter={formatTick}
          tick={AXIS_TEXT}
          tickLine={false}
          axisLine={false}
          width={58}
        />
        <Tooltip
          content={(props) => <ChartTip {...props} formatValue={formatValue} />}
          cursor={{ stroke: "var(--line-2)", strokeWidth: 1 }}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--text)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          dot={false}
          activeDot={{ r: 4, fill: "var(--text)", stroke: "var(--bg-1)", strokeWidth: 2 }}
          connectNulls
          isAnimationActive={!reduced}
          animationDuration={900}
          animationEasing="ease-out"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Daily flows as bars from a zero line. Direction is read from which side of
 * the line a bar is on, so both directions share one colour.
 */
export function BarCanvas({ data, formatValue, formatTick }: CanvasProps) {
  const reduced = useReducedMotion();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={[...data]} margin={MARGIN} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDay}
          tick={AXIS_TEXT}
          tickLine={false}
          axisLine={false}
          minTickGap={36}
          tickMargin={8}
        />
        <YAxis tickFormatter={formatTick} tick={AXIS_TEXT} tickLine={false} axisLine={false} tickCount={4} width={58} />
        <ReferenceLine y={0} stroke="var(--line-2)" />
        <Tooltip
          content={(props) => <ChartTip {...props} formatValue={formatValue} />}
          cursor={{ fill: "var(--bg-2)" }}
          isAnimationActive={false}
        />
        <Bar
          dataKey="value"
          fill="var(--text)"
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={!reduced}
          animationDuration={700}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
