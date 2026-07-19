"use client";

import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import type { MonthlyBreakdown } from "@/lib/get-user-prs";

const TEAL = "#2dd4bf";
const AMBER = "#fbbf24";
const ZINC_MUTED = "#71717a";
const ZINC_GRID = "#3f3f46";

const tooltipStyle = {
  background: "#09090b",
  border: "1px solid #27272a",
  borderRadius: 8,
  fontSize: 12,
  color: "#e4e4e7",
};

export function PrSummaryCharts({
  summary,
  monthlyBreakdown,
}: {
  summary: { merged: number; open: number; closed: number };
  monthlyBreakdown: MonthlyBreakdown[];
}) {
  const breakdown = [
    { name: "Merged", count: summary.merged, fill: TEAL },
    { name: "Open", count: summary.open, fill: AMBER },
    { name: "Closed", count: summary.closed, fill: ZINC_MUTED },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-5">
        <div className="mb-4 text-sm text-zinc-400">Raised vs merged vs open</div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={breakdown} layout="vertical" margin={{ left: 8 }}>
            <CartesianGrid stroke={ZINC_GRID} strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" stroke={ZINC_MUTED} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="name" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} width={56} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#18181b" }} />
            <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={24}>
              {breakdown.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-5">
        <div className="mb-4 text-sm text-zinc-400">By month raised — merged / open / closed</div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={monthlyBreakdown}>
            <CartesianGrid stroke={ZINC_GRID} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" stroke={ZINC_MUTED} fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke={ZINC_MUTED} fontSize={12} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#18181b" }} />
            <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} iconType="circle" iconSize={8} />
            <Bar dataKey="merged" name="merged" stackId="s" fill={TEAL} />
            <Bar dataKey="open" name="open" stackId="s" fill={AMBER} />
            <Bar dataKey="closed" name="closed" stackId="s" fill={ZINC_MUTED} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
