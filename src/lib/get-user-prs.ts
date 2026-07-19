import { fetchUserPrs } from "./github";
import { getRepoStats } from "./get-repo-stats";
import { getVerdict } from "./placeholder-data";

export type OpenPrWithContext = {
  title: string;
  number: number;
  owner: string;
  repo: string;
  ageDays: number;
  repoExtMedianWaitDays: number;
  repoVerdict: "good" | "mixed" | "bad";
  isStale: boolean;
};

export type MergedPr = {
  title: string;
  number: number;
  owner: string;
  repo: string;
  mergedAgoDays: number;
  daysToMerge: number;
};

export type MonthlyBreakdown = { month: string; merged: number; open: number; closed: number };

export type UserPrsResult = {
  openPrs: OpenPrWithContext[];
  mergedPrs: MergedPr[];
  summary: { total: number; merged: number; open: number; closed: number };
  monthlyBreakdown: MonthlyBreakdown[];
  error?: string;
};

const DAY_MS = 1000 * 60 * 60 * 24;

/** `token` must be the visitor's own GitHub session token — this feature
 * requires sign-in specifically so it never depends on the server's shared
 * GITHUB_TOKEN. `excludeOwnRepos` drops PRs on repos owned by `username`
 * itself (self-merges on your own projects), leaving only PRs on repos
 * someone else owns — genuine external/open-source contributions. */
export async function getUserPrsWithContext(
  username: string,
  token: string,
  options: { excludeOwnRepos?: boolean; monthsWindow?: number } = {},
): Promise<UserPrsResult> {
  const monthsWindow = options.monthsWindow === 12 ? 12 : 6;
  const empty: UserPrsResult = {
    openPrs: [],
    mergedPrs: [],
    summary: { total: 0, merged: 0, open: 0, closed: 0 },
    monthlyBreakdown: [],
  };

  let allPrs;
  try {
    allPrs = await fetchUserPrs(username, token);
  } catch (err) {
    return { ...empty, error: err instanceof Error ? err.message : "Failed to fetch PRs" };
  }

  if (options.excludeOwnRepos) {
    allPrs = allPrs.filter((p) => p.owner.toLowerCase() !== username.toLowerCase());
  }

  const summary = {
    total: allPrs.length,
    merged: allPrs.filter((p) => p.state === "MERGED").length,
    open: allPrs.filter((p) => p.state === "OPEN").length,
    closed: allPrs.filter((p) => p.state === "CLOSED").length,
  };

  const now = Date.now();

  // Real calendar months, last 6 or 12 — each PR bucketed by the month it
  // was raised in, broken down by its current status (a cohort view: "of
  // what I opened in March, how much of it is merged/open/closed now").
  const monthKeys = Array.from({ length: monthsWindow }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (monthsWindow - 1 - i));
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-US", { month: "short" }) };
  });
  const monthlyBreakdown: MonthlyBreakdown[] = monthKeys.map(({ key, label }) => {
    const inMonth = allPrs.filter((p) => {
      const d = new Date(p.createdAt);
      return `${d.getFullYear()}-${d.getMonth()}` === key;
    });
    return {
      month: label,
      merged: inMonth.filter((p) => p.state === "MERGED").length,
      open: inMonth.filter((p) => p.state === "OPEN").length,
      closed: inMonth.filter((p) => p.state === "CLOSED").length,
    };
  });

  // Repo context is only needed for open PRs (staleness judged against that
  // repo's own norm) — merged PRs don't need it, they already happened.
  const openRaw = allPrs.filter((p) => p.state === "OPEN");
  const distinctRepos = [...new Set(openRaw.map((p) => `${p.owner}/${p.repo}`))];
  const repoStatsByKey = new Map<string, Awaited<ReturnType<typeof getRepoStats>>>();
  await Promise.all(
    distinctRepos.map(async (key) => {
      const [owner, repo] = key.split("/");
      repoStatsByKey.set(key, await getRepoStats(owner, repo, token));
    }),
  );

  const openPrs: OpenPrWithContext[] = openRaw
    .map((p) => {
      const key = `${p.owner}/${p.repo}`;
      const result = repoStatsByKey.get(key);
      const ageDays = Math.round((now - new Date(p.createdAt).getTime()) / DAY_MS);
      const repoExtMedianWaitDays = result?.stats.extMedianWaitDays ?? 0;
      const isStale = ageDays > Math.max(repoExtMedianWaitDays * 3, 14);

      return {
        title: p.title,
        number: p.number,
        owner: p.owner,
        repo: p.repo,
        ageDays,
        repoExtMedianWaitDays,
        repoVerdict: result ? getVerdict(result.stats).tone : ("mixed" as const),
        isStale,
      };
    })
    // Most recent first — staleness is still visible per-row via isStale.
    .sort((a, b) => a.ageDays - b.ageDays);

  const mergedPrs: MergedPr[] = allPrs
    .filter((p): p is typeof p & { mergedAt: string } => p.state === "MERGED" && Boolean(p.mergedAt))
    .map((p) => ({
      title: p.title,
      number: p.number,
      owner: p.owner,
      repo: p.repo,
      mergedAgoDays: Math.round((now - new Date(p.mergedAt).getTime()) / DAY_MS),
      daysToMerge: Math.max(0, Math.round(((new Date(p.mergedAt).getTime() - new Date(p.createdAt).getTime()) / DAY_MS) * 10) / 10),
    }))
    .sort((a, b) => a.mergedAgoDays - b.mergedAgoDays);

  return { openPrs, mergedPrs, summary, monthlyBreakdown };
}
