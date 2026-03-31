'use client';

type DataPoint = { label: string; users: number; teams: number };

interface GrowthChartProps {
    data: DataPoint[];
}

export default function GrowthChart({ data }: GrowthChartProps) {
    if (!data || data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
                No data available yet
            </div>
        );
    }

    const maxVal = Math.max(...data.flatMap((d) => [d.users, d.teams]), 1);
    const width = 600;
    const height = 200;
    const padX = 40;
    const padY = 20;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;

    const xStep = data.length > 1 ? chartW / (data.length - 1) : 0;

    const toY = (val: number) => padY + chartH - (val / maxVal) * chartH;

    const pointsUsers = data.map((d, i) => [padX + i * xStep, toY(d.users)] as [number, number]);
    const pointsTeams = data.map((d, i) => [padX + i * xStep, toY(d.teams)] as [number, number]);

    const polyline = (pts: [number, number][]) => pts.map((p) => `${p[0]},${p[1]}`).join(' ');

    const areaPath = (pts: [number, number][]) => {
        if (pts.length === 0) return '';
        const bottom = padY + chartH;
        return (
            `M ${pts[0][0]},${bottom} ` +
            pts.map((p) => `L ${p[0]},${p[1]}`).join(' ') +
            ` L ${pts[pts.length - 1][0]},${bottom} Z`
        );
    };

    // Y-axis labels
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
        y: toY(f * maxVal),
        label: Math.round(f * maxVal).toString(),
    }));

    return (
        <div className="w-full overflow-x-auto">
            <svg
                viewBox={`0 0 ${width} ${height + 40}`}
                className="w-full"
                style={{ maxHeight: 280 }}
            >
                <defs>
                    <linearGradient id="gradUsers" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="gradTeams" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                    </linearGradient>
                </defs>

                {/* Grid lines */}
                {yTicks.map((t, i) => (
                    <g key={i}>
                        <line
                            x1={padX} y1={t.y}
                            x2={width - padX} y2={t.y}
                            stroke="rgba(148,163,184,0.12)"
                            strokeDasharray="4 4"
                        />
                        <text
                            x={padX - 6}
                            y={t.y + 4}
                            fontSize="9"
                            fill="#64748b"
                            textAnchor="end"
                        >
                            {t.label}
                        </text>
                    </g>
                ))}

                {/* Area fills */}
                <path d={areaPath(pointsUsers)} fill="url(#gradUsers)" />
                <path d={areaPath(pointsTeams)} fill="url(#gradTeams)" />

                {/* Lines */}
                <polyline
                    points={polyline(pointsUsers)}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
                <polyline
                    points={polyline(pointsTeams)}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />

                {/* Dots */}
                {pointsUsers.map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r="3" fill="#6366f1" />
                ))}
                {pointsTeams.map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r="3" fill="#22d3ee" />
                ))}

                {/* X-axis labels */}
                {data.map((d, i) => (
                    <text
                        key={i}
                        x={padX + i * xStep}
                        y={height + 14}
                        fontSize="9"
                        fill="#64748b"
                        textAnchor="middle"
                    >
                        {d.label}
                    </text>
                ))}

                {/* Legend */}
                <g transform={`translate(${width - 120}, 4)`}>
                    <rect x="0" y="0" width="10" height="10" rx="2" fill="#6366f1" />
                    <text x="14" y="9" fontSize="9" fill="#94a3b8">Users</text>
                    <rect x="50" y="0" width="10" height="10" rx="2" fill="#22d3ee" />
                    <text x="64" y="9" fontSize="9" fill="#94a3b8">Teams</text>
                </g>
            </svg>
        </div>
    );
}
