import Link from "next/link";
import type { UserPrsResult } from "@/lib/get-user-prs";
import { RepoSearchForm } from "@/components/repo-search-form";
import { UsernameForm } from "@/components/username-form";
import { PrSummaryCharts } from "@/components/pr-summary-charts";
import { Pagination } from "@/components/pagination";

const toneStyles = {
  good: "border-teal-800 bg-teal-950/30 text-teal-300",
  mixed: "border-amber-800 bg-amber-950/20 text-amber-300",
  bad: "border-rose-800 bg-rose-950/20 text-rose-300",
} as const;

const PAGE_SIZE = 10;

export function PrDashboard({
  username,
  scope,
  monthsWindow,
  openPage,
  mergedPage,
  basePath,
  result,
}: {
  username: string;
  scope: "all" | "external";
  monthsWindow: 6 | 12;
  openPage: number;
  mergedPage: number;
  /** Where the scope-toggle links point — "/" for the home dashboard,
   * "/prs/[username]" when looking up someone else. */
  basePath: string;
  result: UserPrsResult;
}) {
  const { openPrs, mergedPrs, summary, monthlyBreakdown, error } = result;

  const openTotalPages = Math.max(1, Math.ceil(openPrs.length / PAGE_SIZE));
  const mergedTotalPages = Math.max(1, Math.ceil(mergedPrs.length / PAGE_SIZE));
  const openPageSafe = Math.min(Math.max(1, openPage), openTotalPages);
  const mergedPageSafe = Math.min(Math.max(1, mergedPage), mergedTotalPages);
  const openPrsPage = openPrs.slice((openPageSafe - 1) * PAGE_SIZE, openPageSafe * PAGE_SIZE);
  const mergedPrsPage = mergedPrs.slice((mergedPageSafe - 1) * PAGE_SIZE, mergedPageSafe * PAGE_SIZE);
  // Same row count on both sides so the two columns line up — the shorter
  // list gets invisible filler slots rather than looking randomly shorter.
  const rowsOnPage = Math.max(openPrsPage.length, mergedPrsPage.length);
  const openFillerCount = Math.max(0, rowsOnPage - openPrsPage.length);
  const mergedFillerCount = Math.max(0, rowsOnPage - mergedPrsPage.length);

  const scopeParam = scope === "all" ? "all" : undefined;
  const currentParams = {
    scope: scopeParam,
    openPage: openPageSafe > 1 ? String(openPageSafe) : undefined,
    mergedPage: mergedPageSafe > 1 ? String(mergedPageSafe) : undefined,
    months: monthsWindow === 12 ? "12" : undefined,
  };

  function hrefWithMonths(months: 6 | 12): string {
    const params = new URLSearchParams();
    if (scopeParam) params.set("scope", scopeParam);
    if (months === 12) params.set("months", "12");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="max-w-xl flex-1">
          <RepoSearchForm />
        </div>
        <div className="max-w-xs flex-1">
          <UsernameForm defaultUsername="" />
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl text-zinc-50">@{username}</h1>
          <p className="text-sm text-zinc-500">{summary.total} PRs raised</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-zinc-800 p-1 text-xs">
          <Link
            href={basePath}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              scope === "external" ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Open source only
          </Link>
          <Link
            href={`${basePath}?scope=all`}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              scope === "all" ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            All repos
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-800 bg-rose-950/20 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {!error && (
        <>
          <div className="mb-8 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
              <div className="text-xs text-zinc-500">Merged</div>
              <div className="mt-1 font-mono text-2xl tabular-nums text-teal-400">{summary.merged}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
              <div className="text-xs text-zinc-500">Still open</div>
              <div className="mt-1 font-mono text-2xl tabular-nums text-amber-400">{summary.open}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
              <div className="text-xs text-zinc-500">Closed, unmerged</div>
              <div className="mt-1 font-mono text-2xl tabular-nums text-zinc-400">{summary.closed}</div>
            </div>
          </div>

          <div className="mb-3 flex justify-end">
            <div className="flex gap-1 rounded-lg border border-zinc-800 p-1 text-xs">
              <Link
                href={hrefWithMonths(6)}
                scroll={false}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  monthsWindow === 6 ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                6 months
              </Link>
              <Link
                href={hrefWithMonths(12)}
                scroll={false}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  monthsWindow === 12 ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Full year
              </Link>
            </div>
          </div>

          <PrSummaryCharts summary={summary} monthlyBreakdown={monthlyBreakdown} />

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-zinc-500">
                Open PRs, most recent first
              </h2>
              {openPrs.length === 0 && (
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-4 py-8 text-center text-sm text-zinc-500">
                  No open PRs right now.
                </div>
              )}
              <div className="flex flex-col gap-3">
                {openPrsPage.map((pr) => (
                  <div key={`${pr.owner}/${pr.repo}#${pr.number}`} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/repo/${pr.owner}/${pr.repo}`}
                          className="font-mono text-xs text-zinc-500 transition-colors hover:text-teal-400"
                        >
                          {pr.owner}/{pr.repo}
                        </Link>
                        <div className="mt-1 truncate text-sm text-zinc-200">{pr.title}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className={`font-mono text-sm tabular-nums ${pr.isStale ? "text-rose-400" : "text-zinc-400"}`}>
                          {pr.ageDays}d old
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-xs ${toneStyles[pr.repoVerdict]}`}>
                          median: {pr.repoExtMedianWaitDays}d
                        </span>
                      </div>
                    </div>
                    {pr.isStale && (
                      <p className="mt-2 text-xs text-rose-400">past this repo&apos;s typical wait — likely stuck</p>
                    )}
                  </div>
                ))}
                {Array.from({ length: openFillerCount }).map((_, i) => (
                  <div key={`filler-${i}`} aria-hidden className="h-[68px] rounded-lg border border-transparent" />
                ))}
              </div>
              <Pagination
                currentPage={openPageSafe}
                totalPages={openTotalPages}
                basePath={basePath}
                paramName="openPage"
                currentParams={currentParams}
              />
            </div>

            <div>
              <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-zinc-500">
                Merged PRs, most recent first
              </h2>
              {mergedPrs.length === 0 && (
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-4 py-8 text-center text-sm text-zinc-500">
                  No merged PRs yet.
                </div>
              )}
              <div className="flex flex-col gap-3">
                {mergedPrsPage.map((pr) => (
                  <div key={`${pr.owner}/${pr.repo}#${pr.number}`} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/repo/${pr.owner}/${pr.repo}`}
                          className="font-mono text-xs text-zinc-500 transition-colors hover:text-teal-400"
                        >
                          {pr.owner}/{pr.repo}
                        </Link>
                        <div className="mt-1 truncate text-sm text-zinc-200">{pr.title}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="font-mono text-sm tabular-nums text-teal-400">{pr.mergedAgoDays}d ago</span>
                        <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-xs text-zinc-500">
                          took {pr.daysToMerge}d
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                {Array.from({ length: mergedFillerCount }).map((_, i) => (
                  <div key={`filler-${i}`} aria-hidden className="h-[68px] rounded-lg border border-transparent" />
                ))}
              </div>
              <Pagination
                currentPage={mergedPageSafe}
                totalPages={mergedTotalPages}
                basePath={basePath}
                paramName="mergedPage"
                currentParams={currentParams}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}
