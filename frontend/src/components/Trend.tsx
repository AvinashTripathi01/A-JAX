/** Scaled by elapsed days; exact values remain available in the adjacent table. */
export function Trend({
  points,
  label,
}: {
  points: { day: string; value: number }[];
  label: string;
}) {
  if (points.length < 2)
    return (
      <p className="note">Add at least two dated entries to see a trend.</p>
    );
  const min = Math.min(...points.map((p) => p.value)),
    max = Math.max(...points.map((p) => p.value));
  const dates = points.map((p) => Date.parse(p.day));
  const lo = Math.min(...dates),
    hi = Math.max(...dates);
  const line = points
    .map(
      (p, i) =>
        `${40 + ((dates[i] - lo) / (hi - lo || 1)) * 680},${175 - ((p.value - min) / (max - min || 1)) * 140}`,
    )
    .join(" ");
  return (
    <figure className="trend">
      <svg
        viewBox="0 0 760 220"
        role="img"
        aria-label={`${label} trend from ${points[0].day} to ${points.at(-1)?.day}; values ${min} to ${max}`}
      >
        <path d="M40 20 V185 H720" fill="none" stroke="#53685a" />
        <polyline points={line} fill="none" stroke="#b9dc99" strokeWidth="3" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={40 + ((dates[i] - lo) / (hi - lo || 1)) * 680}
            cy={175 - ((p.value - min) / (max - min || 1)) * 140}
            r="4"
            fill="#b9dc99"
          />
        ))}
        <text x="40" y="210">
          {points[0].day}
        </text>
        <text x="720" y="210" textAnchor="end">
          {points.at(-1)?.day}
        </text>
        <text x="40" y="16">
          {max}
        </text>
      </svg>
      <figcaption>
        {label} · {min}–{max} · full values in history below
      </figcaption>
    </figure>
  );
}
