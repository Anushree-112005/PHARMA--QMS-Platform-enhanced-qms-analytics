import React from "react";
export function CauseDiagram({ values }: { values: Record<string, any> }) {
  const categories = [
    ["man", "People"],
    ["machine", "Machine"],
    ["method", "Method"],
    ["material", "Material"],
    ["measurement", "Measurement"],
    ["milieu", "Environment"],
  ];
  return (
    <section className="detail-section">
      <h2>6M Fishbone analysis</h2>
      <p className="muted">
        Recorded candidate causes organize the analysis. Review the supporting
        and contradicting evidence before confirming a cause.
      </p>
      <div className="table-scroll">
        <svg
          viewBox="0 0 800 320"
          role="img"
          aria-label="Fishbone diagram of the recorded causes grouped under people, machine, method, material, measurement, and environment"
          style={{ minWidth: 620, width: "100%", marginTop: 18 }}
        >
          <path d="M30 160 H680" fill="none" stroke="#64748b" strokeWidth="2" />
          <rect
            x="680"
            y="132"
            width="115"
            height="56"
            rx="5"
            fill="#eef2ff"
            stroke="#c7d2fe"
          />
          <text
            x="737"
            y="156"
            textAnchor="middle"
            fontSize="12"
            fill="#3730a3"
          >
            Quality problem
          </text>
          <text
            x="737"
            y="174"
            textAnchor="middle"
            fontSize="10"
            fill="#536176"
          >
            See problem statement
          </text>
          {categories.map(([key, label], index) => {
            const top = index < 3;
            const x = 115 + (index % 3) * 205;
            return (
              <g key={key}>
                <path
                  d={`M${x + 105} 160 L${x} ${top ? 50 : 270}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                <text
                  x={x - 10}
                  y={top ? 30 : 299}
                  fontSize="12"
                  fill="#3730a3"
                  fontWeight="600"
                >
                  {label}
                </text>
                <text
                  x={x - 45}
                  y={top ? 67 : 226}
                  fontSize="10"
                  fill="#475569"
                >
                  {(values["fishbone_" + key] || "Not recorded").slice(0, 28)}
                </text>
                <title>
                  {label}: {values["fishbone_" + key] || "Not recorded"}
                </title>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
