import Link from "next/link";
import { getVerdict } from "@/lib/placeholder-data";
import { getRepoStats } from "@/lib/get-repo-stats";
import StatsView from "@/components/stats-view";

const sourceBadge = {
  live: { label: "live from GitHub", className: "border-teal-800 bg-teal-950/30 text-teal-300" },
  cache: { label: "cached (< 24h old)", className: "border-violet-800 bg-violet-950/30 text-violet-300" },
  placeholder: { label: "placeholder data", className: "border-amber-800 bg-amber-950/30 text-amber-300" },
} as const;

export default async function RepoStatsPage({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}) {
  const { owner, repo } = await params;
  const result = await getRepoStats(owner, repo);
  const verdict = getVerdict(result.stats);
  const badge = sourceBadge[result.source];

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="text-sm text-zinc-500 transition-colors hover:text-teal-400"
        >
          ← check another repo
        </Link>
        <span className={`rounded-full border px-2.5 py-1 font-mono text-xs ${badge.className}`}>
          {badge.label}
        </span>
      </div>
      {result.source === "placeholder" && (
        <div className="mb-6 rounded-lg border border-amber-800 bg-amber-950/30 px-4 py-2 text-xs text-amber-300">
          {result.reason}
        </div>
      )}
      <StatsView stats={result.stats} verdict={verdict} />
    </div>
  );
}
