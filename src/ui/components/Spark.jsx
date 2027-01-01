import { C } from "../../foundation/constants.js";

export function Spark({ dots, label }) {
  if (dots.length < 2) return <span style={{ width: 90 }} />;
  const x = (i) => 5 + (i * 80) / (dots.length - 1);
  const y = (d) => 27 - (d.pct * 24) / 100;
  const end = dots[dots.length - 1];
  return (
    <svg width="90" height="30" role="img" aria-label={`${label}：${dots.map((d) => `${d.pct}%`).join("、")}`}>
      <polyline fill="none" stroke={C.ink} strokeWidth="2" strokeLinejoin="round" points={dots.map((d, i) => `${x(i)},${y(d)}`).join(" ")} />
      <circle cx={x(dots.length - 1)} cy={y(end)} r="3.5" fill={C.ink} />
    </svg>
  );
}
