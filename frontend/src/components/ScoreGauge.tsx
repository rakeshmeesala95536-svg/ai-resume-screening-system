import React from "react";

export function getScoreColor(score: number): string {
  if (score >= 75) return "#059669";
  if (score >= 45) return "#4f46e5";
  if (score >= 25) return "#d97706";
  return "#dc2626";
}

interface ScoreGaugeProps {
  score: number;
  size?: number;
  label?: string;
}

export const ScoreGauge: React.FC<ScoreGaugeProps> = ({
  score,
  size = 76,
  label = "Match",
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = getScoreColor(clamped);

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.35s ease" }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ fontSize: "0.95rem", fontWeight: 700, color }}>
          {clamped.toFixed(0)}%
        </span>
        <span style={{ fontSize: "0.62rem", color: "#64748b", fontWeight: 600 }}>
          {label}
        </span>
      </div>
    </div>
  );
};

interface ScoreBarProps {
  label: string;
  score: number | null;
  weight?: number;
  subtitle?: string;
}

export const ScoreBar: React.FC<ScoreBarProps> = ({
  label,
  score,
  weight,
  subtitle,
}) => {
  const color = score === null ? "#94a3b8" : getScoreColor(score);
  const widthPct = score === null ? 0 : Math.max(0, Math.min(100, score));

  return (
    <div style={{ display: "grid", gap: 5 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontSize: "0.84rem",
        }}
      >
        <span style={{ fontWeight: 600, color: "#0f172a" }}>
          {label}
          {weight !== undefined && weight > 0 ? (
            <span style={{ color: "#64748b", fontWeight: 500 }}>
              {" "}
              ({Math.round(weight * 100)}% weight)
            </span>
          ) : null}
        </span>
        <span style={{ fontWeight: 700, color }}>
          {score === null ? "N/A" : `${score.toFixed(1)}%`}
        </span>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${widthPct}%`, backgroundColor: color }}
        />
      </div>
      {subtitle ? <span className="hint">{subtitle}</span> : null}
    </div>
  );
};
