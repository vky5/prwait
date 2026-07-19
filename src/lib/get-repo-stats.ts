// Shared orchestration: cache check -> live GitHub fetch -> compute ->
// persist. Used by both the API route (for client-side refetching) and the
// repo page (server-rendered first load) so the logic only lives once.

import { fetchRecentPrs, fetchOpenPrCount, fetchContributorLocations, GithubNotConfiguredError } from "./github";
import { computeRepoStats } from "./metrics";
import { getCachedStats, setCachedStats, DbNotConfiguredError } from "./db";
import { getPlaceholderStats } from "./placeholder-data";
import type { RepoStats } from "./types";

const LOCATION_LOOKUP_CAP = 50;

export type RepoStatsResult =
  | { source: "cache" | "live"; stats: RepoStats }
  | { source: "placeholder"; stats: RepoStats; reason: string };

/** `token`, when passed, is used for every GitHub call instead of the
 * server's shared GITHUB_TOKEN — e.g. when called from the /prs flow,
 * where each visitor's own session token powers the lookup. */
export async function getRepoStats(owner: string, repo: string, token?: string): Promise<RepoStatsResult> {
  const repoKey = `${owner}/${repo}`;

  try {
    const cached = await getCachedStats(repoKey);
    if (cached) return { source: "cache", stats: cached };
  } catch (err) {
    if (!(err instanceof DbNotConfiguredError)) throw err;
    // No cache backend configured yet — fall through to a live fetch.
  }

  try {
    const [prs, openPrs] = await Promise.all([
      fetchRecentPrs(owner, repo, 300, token),
      fetchOpenPrCount(owner, repo, token),
    ]);

    const loginCounts = new Map<string, number>();
    for (const pr of prs) {
      // Bots aren't User accounts — GitHub's user() lookup can't resolve
      // them, and "location" isn't meaningful for automation anyway.
      if (!pr.authorLogin || pr.authorIsBot) continue;
      loginCounts.set(pr.authorLogin, (loginCounts.get(pr.authorLogin) ?? 0) + 1);
    }
    const topLogins = [...loginCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, LOCATION_LOOKUP_CAP)
      .map(([login]) => login);
    const locations = await fetchContributorLocations(topLogins, token);

    const stats = computeRepoStats(owner, repo, prs, openPrs, locations);

    try {
      await setCachedStats(repoKey, stats);
    } catch (err) {
      if (!(err instanceof DbNotConfiguredError)) throw err;
      // No cache backend yet — still serve the freshly computed result.
    }

    return { source: "live", stats };
  } catch (err) {
    const reason =
      err instanceof GithubNotConfiguredError
        ? "GITHUB_TOKEN is not set yet — showing placeholder data."
        : `Live fetch failed (${err instanceof Error ? err.message : "unknown error"}) — showing placeholder data.`;
    return { source: "placeholder", stats: getPlaceholderStats(owner, repo), reason };
  }
}
