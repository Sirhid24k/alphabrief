interface SparklineProps {
  /** Oldest first. */
  values: readonly number[];
  width?: number;
  height?: number;
}

/**
 * A small line of a metric's recent days, with the newest day marked. It is
 * decoration beside a number that already states the change, so it is hidden
 * from assistive technology.
 *
 * Each line is scaled to at least 10% of its own average. Without that floor a
 * series that moved 0.2% would fill the same height as one that halved, and
 * the shapes could not be compared down a column.
 */
export function Sparkline({ values, width = 64, height = 22 }: SparklineProps) {
  if (values.length < 2) return null;

  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const span = Math.max(max - min, Math.abs(mean) * 0.1) || 1;
  const middle = (min + max) / 2;

  const points = values.map((value, index) => {
    const x = pad + (index / (values.length - 1)) * (width - pad * 2);
    const y = height / 2 - ((value - middle) / span) * (height - pad * 2);
    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });
  const [lastX, lastY] = points[points.length - 1];

  return (
    <svg className="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline
        points={points.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.25" />
    </svg>
  );
}
