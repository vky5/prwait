"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { getVerdict } from "@/lib/placeholder-data";
import type { RepoStats, RecentPr } from "@/lib/types";
import { WorldMap } from "./world-map";

const TEAL = "#2dd4bf";
const AMBER = "#fbbf24";
const VIOLET = "#a78bfa";
const ZINC = "#3f3f46";

const toneStyles = {
  good: "border-teal-800 bg-teal-950/40 text-teal-300",
  mixed: "border-amber-800 bg-amber-950/30 text-amber-300",
  bad: "border-rose-800 bg-rose-950/30 text-rose-300",
} as const;

const associationStyles: Record<RecentPr["association"], string> = {
  MEMBER: "bg-zinc-800 text-zinc-300",
  CONTRIBUTOR: "bg-amber-950/50 text-amber-300",
  FIRST_TIME_CONTRIBUTOR: "bg-teal-950/50 text-teal-300",
};

const associationLabel: Record<RecentPr["association"], string> = {
  MEMBER: "member",
  CONTRIBUTOR: "contributor",
  FIRST_TIME_CONTRIBUTOR: "first-time",
};

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="mt-1 font-mono text-2xl text-zinc-50 tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-zinc-600">{sub}</div>}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-5">
      <div className="mb-4 text-sm text-zinc-400">{title}</div>
      {children}
    </div>
  );
}

/** OSS-Insight-style section: an eyebrow label over a hairline rule, then
 * whatever cards belong to that category. Groups related cards instead of
 * every card floating in one undifferentiated stack. `id` anchors the left
 * sidebar nav's jump links. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="shrink-0 font-mono text-xs uppercase tracking-wider text-zinc-500">
          {title}
        </h2>
        <div className="h-px flex-1 bg-zinc-800" />
      </div>
      {children}
    </section>
  );
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "merge-activity", label: "Merge activity" },
  { id: "people", label: "People" },
  { id: "recent-activity", label: "Recent activity" },
];

function SectionNav() {
  return (
    <nav className="sticky top-10 hidden shrink-0 self-start flex-col gap-1 lg:flex" style={{ width: 160 }}>
      {SECTIONS.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className="rounded-md px-3 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-teal-400"
        >
          {s.label}
        </a>
      ))}
    </nav>
  );
}

const tooltipStyle = {
  background: "#09090b",
  border: "1px solid #27272a",
  borderRadius: 8,
  fontSize: 12,
  color: "#e4e4e7",
};

export default function StatsView({
  stats,
  verdict,
}: {
  stats: RepoStats;
  verdict: ReturnType<typeof getVerdict>;
}) {
  const waitData = [
    { name: "Internal", days: stats.internalMedianWaitDays, fill: TEAL },
    { name: "External", days: stats.extMedianWaitDays, fill: AMBER },
  ];
  const maxRegionCount = Math.max(1, ...stats.contributorsByRegion.map((r) => r.count));
  const countryData = Object.fromEntries(stats.contributorsByCountry.map((c) => [c.country, c.count]));
  const growthSpanLabel =
    stats.contributorGrowthSpanDays >= 60
      ? `${Math.round(stats.contributorGrowthSpanDays / 30)} months`
      : `${stats.contributorGrowthSpanDays} days`;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-mono text-2xl text-zinc-50">
          {stats.owner}/{stats.repo}
        </h1>
        <span className="text-xs text-zinc-600">{stats.lastRefreshed}</span>
      </div>

      <div className="flex gap-8">
        <SectionNav />
        <div className="flex min-w-0 flex-1 flex-col gap-10">

      <Section id="overview" title="Overview">
        <div className={`rounded-lg border px-4 py-3 text-sm ${toneStyles[verdict.tone]}`}>
          {verdict.label}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <StatCard label="Merged / 30d" value={`${stats.merged30d}`} />
          <StatCard label="Merge ratio" value={`${Math.round(stats.mergeRatio * 100)}%`} />
          <StatCard label="Open PRs" value={`${stats.openPrs}`} />
          <StatCard label="Contributors" value={`${stats.totalContributors}`} />
          <StatCard
            label="Human mergers"
            value={stats.likelyBotMerged ? "bot" : `${stats.humanMergers}`}
            sub={stats.likelyBotMerged ? "Prow-style automerge" : "last 50 merged PRs"}
          />
        </div>
      </Section>

      <Section id="merge-activity" title="Merge activity">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card title="Merged PRs, last 8 weeks">
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={stats.weeklyMerges}>
                <defs>
                  <linearGradient id="mergedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={TEAL} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={TEAL} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={ZINC} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} width={28} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: ZINC }} />
                <Area type="monotone" dataKey="merged" stroke={TEAL} strokeWidth={2} fill="url(#mergedFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card title="Median wait to merge, internal vs external">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={waitData} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid stroke={ZINC} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} unit="d" />
                <YAxis type="category" dataKey="name" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#18181b" }} formatter={(v) => [`${v}d`, "median wait"]} />
                <Bar dataKey="days" radius={[0, 6, 6, 0]} barSize={28}>
                  {waitData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-zinc-700">excludes bot-authored PRs from both sides</p>
          </Card>
        </div>

        <Card title="Who merges here">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-teal-400" style={{ width: `${Math.round(stats.extShare * 100)}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-zinc-500">
            <span>
              <span className="text-teal-400">{Math.round(stats.extShare * 100)}%</span> external contributors
            </span>
            <span>{Math.round((1 - stats.extShare) * 100)}% core / regulars</span>
          </div>
        </Card>

        <Card title={stats.likelyBotMerged ? "Merge activity (bot-merged — approver identities hidden)" : "Top mergers, last 50 PRs"}>
          <div className="flex flex-col gap-3">
            {stats.topMergers.map((merger) => (
              <div key={merger.handle} className="flex items-center gap-3">
                <span className="w-36 shrink-0 truncate font-mono text-xs text-zinc-400">{merger.handle}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                  <div className="h-full bg-teal-500" style={{ width: `${Math.round(merger.share * 100)}%` }} />
                </div>
                <span className="w-10 shrink-0 text-right font-mono text-xs text-zinc-500">
                  {Math.round(merger.share * 100)}%
                </span>
              </div>
            ))}
          </div>
        </Card>
      </Section>

      <Section id="people" title="People">
        <Card title={`Contributor growth, last ${growthSpanLabel} (most recent 300 PRs)`}>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={stats.contributorGrowth}>
              <CartesianGrid stroke={ZINC} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} width={32} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#18181b" }} />
              <Bar dataKey="newContributors" name="new" fill={TEAL} radius={[4, 4, 0, 0]} barSize={24} />
              <Line type="monotone" dataKey="totalContributors" name="total" stroke={VIOLET} strokeWidth={2} dot={{ r: 3, fill: VIOLET, strokeWidth: 0 }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div className="mt-2 flex gap-4 text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: TEAL }} /> new contributors
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: VIOLET }} /> cumulative total
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-700">
            window sized to what the 300-PR sample actually covers, and &quot;new&quot; means first appearance
            within that window, not a contributor&apos;s literal first-ever PR (which the sample often can&apos;t see) —
            a fixed calendar range or GitHub&apos;s own first-timer tag would render most busy repos as flat zero
          </p>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Card title="Contributors by country">
            <WorldMap data={countryData} />
            <p className="mt-3 text-xs text-zinc-700">
              approximate — normalized from self-reported GitHub profile location text, which not every
              contributor sets
            </p>
          </Card>

          <Card title="Top locations">
            <div className="flex flex-col gap-2.5">
              {stats.contributorsByRegion.slice(0, 8).map((r) => (
                <div key={r.region} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 truncate text-xs text-zinc-400">{r.region}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div className="h-full bg-violet-400" style={{ width: `${Math.round((r.count / maxRegionCount) * 100)}%` }} />
                  </div>
                  <span className="w-8 shrink-0 text-right font-mono text-xs text-zinc-500">{r.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card title="Contributors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-zinc-600">
                  <th className="pb-2 font-normal">handle</th>
                  <th className="pb-2 font-normal">role</th>
                  <th className="pb-2 font-normal">location</th>
                  <th className="pb-2 text-right font-normal">PRs</th>
                  <th className="pb-2 text-right font-normal">first PR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {stats.contributors.map((c) => (
                  <tr key={c.handle}>
                    <td className="py-2 font-mono text-xs text-zinc-300">{c.handle}</td>
                    <td className="py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${associationStyles[c.association]}`}>
                        {associationLabel[c.association]}
                      </span>
                    </td>
                    <td className="py-2 text-xs text-zinc-500">{c.location}</td>
                    <td className="py-2 text-right font-mono text-xs tabular-nums text-zinc-400">{c.prCount}</td>
                    <td className="py-2 text-right font-mono text-xs tabular-nums text-zinc-600">
                      {c.daysSinceFirstPr}d ago
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </Section>

      <Section id="recent-activity" title="Recent activity">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card title="Recently merged PRs">
            <div className="flex flex-col divide-y divide-zinc-900">
              {stats.recentPrs.map((pr, i) => (
                <div key={i} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="truncate text-sm text-zinc-300">{pr.title}</span>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${associationStyles[pr.association]}`}>
                      {associationLabel[pr.association]}
                    </span>
                    <span className="w-12 text-right font-mono text-xs tabular-nums text-zinc-500">
                      {pr.daysToMerge}d
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Oldest open PRs">
            <div className="flex flex-col divide-y divide-zinc-900">
              {stats.oldestOpenPrs.map((pr, i) => (
                <div key={i} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-zinc-300">{pr.title}</div>
                    <div className="font-mono text-xs text-zinc-600">{pr.author}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${associationStyles[pr.association]}`}>
                      {associationLabel[pr.association]}
                    </span>
                    <span
                      className={`w-14 text-right font-mono text-xs tabular-nums ${
                        pr.ageDays >= 30 ? "text-rose-400" : pr.ageDays >= 14 ? "text-amber-400" : "text-zinc-500"
                      }`}
                    >
                      {pr.ageDays}d old
                    </span>
                  </div>
                </div>
              ))}
              {stats.oldestOpenPrs.length === 0 && (
                <p className="py-2 text-sm text-zinc-600">No open PRs in the sample.</p>
              )}
            </div>
            <p className="mt-3 text-xs text-zinc-700">
              a merged-PR median can&apos;t see these — this is what it&apos;s missing
            </p>
          </Card>
        </div>
      </Section>

        </div>
      </div>

      <p className="text-center text-xs text-zinc-700">
        {stats.lastRefreshed === "placeholder — not live" ? "placeholder data — not fetched from GitHub yet" : "data from GitHub, computed from the most recent 300 PRs"}
      </p>
    </div>
  );
}
