// Pure computation: raw GitHub PR data in, RepoStats out. No network, no
// DB — kept separate from github.ts/db.ts specifically so it's testable
// with synthetic fixtures.

import type { RawAssociation, RawPr } from "./github";
import { locationToCountry } from "./geo";
import type {
  Association,
  Contributor,
  ContributorMonth,
  CountryCount,
  OpenPr,
  RecentPr,
  RegionCount,
  RepoStats,
  TopMerger,
  WeeklyMerge,
} from "./types";

const DAY_MS = 1000 * 60 * 60 * 24;

function mapAssociation(raw: RawAssociation): Association {
  if (raw === "MEMBER" || raw === "OWNER" || raw === "COLLABORATOR") return "MEMBER";
  if (raw === "FIRST_TIME_CONTRIBUTOR" || raw === "FIRST_TIMER") return "FIRST_TIME_CONTRIBUTOR";
  // CONTRIBUTOR and NONE (no repo relationship at all) both bucket as
  // regular external contributors — NONE is rare and usually a deleted
  // account or an outside bot, not worth its own category here.
  return "CONTRIBUTOR";
}

function isStaff(raw: RawAssociation): boolean {
  return raw === "MEMBER" || raw === "OWNER" || raw === "COLLABORATOR";
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(value * 10) / 10;
}

function daysBetween(a: string, b: string): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / DAY_MS;
}

export function computeRepoStats(
  owner: string,
  repo: string,
  prs: RawPr[],
  openPrs: number,
  locations: Record<string, string> = {},
): RepoStats {
  const merged = prs.filter((p) => p.state === "MERGED" && p.mergedAt);
  const closedUnmerged = prs.filter((p) => p.state === "CLOSED");

  // Automated PRs (dependabot, renovate, etc.) usually merge near-instantly
  // regardless of author association, which drags the "external" median
  // toward the "internal" one and makes review lanes that are actually very
  // different look identical. The human-vs-human comparison below excludes
  // them; overall throughput stats (mergeRatio, merged30d, weeklyMerges)
  // still include them since that activity is real merge volume.
  const humanMerged = merged.filter((p) => !p.authorIsBot);
  const mergedExternal = humanMerged.filter((p) => !isStaff(p.authorAssociation));
  const mergedInternal = humanMerged.filter((p) => isStaff(p.authorAssociation));

  const resolved = merged.length + closedUnmerged.length;
  const mergeRatio = resolved > 0 ? merged.length / resolved : 0;

  const now = Date.now();
  const merged30d = merged.filter((p) => now - new Date(p.mergedAt!).getTime() <= 30 * DAY_MS).length;

  const extMedianWaitDays = median(mergedExternal.map((p) => daysBetween(p.createdAt, p.mergedAt!)));
  const internalMedianWaitDays = median(mergedInternal.map((p) => daysBetween(p.createdAt, p.mergedAt!)));
  const extShare = humanMerged.length > 0 ? mergedExternal.length / humanMerged.length : 0;

  // Merger breakdown, bot-aware.
  const mergerCounts = new Map<string, number>();
  let botMergedCount = 0;
  for (const p of merged) {
    if (p.mergedByIsBot || !p.mergedByLogin) {
      botMergedCount += 1;
      continue;
    }
    mergerCounts.set(p.mergedByLogin!, (mergerCounts.get(p.mergedByLogin!) ?? 0) + 1);
  }
  const likelyBotMerged = merged.length > 0 && botMergedCount / merged.length > 0.5;
  const humanMergers = mergerCounts.size;

  const topMergers: TopMerger[] = likelyBotMerged
    ? [{ handle: "bot (prow-style automerge)", share: botMergedCount / Math.max(merged.length, 1) }]
    : [...mergerCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([handle, count]) => ({ handle: `@${handle}`, share: count / merged.length }));

  // Last 8 weeks of merge volume, oldest first.
  const weeklyMerges: WeeklyMerge[] = Array.from({ length: 8 }, (_, i) => {
    const weeksAgo = 7 - i;
    const start = now - (weeksAgo + 1) * 7 * DAY_MS;
    const end = now - weeksAgo * 7 * DAY_MS;
    const count = merged.filter((p) => {
      const t = new Date(p.mergedAt!).getTime();
      return t >= start && t < end;
    }).length;
    return { week: `W${i + 1}`, merged: count };
  });

  // Recently merged, newest first — human-authored only, so an
  // "association" badge here always means an actual person.
  const recentPrs: RecentPr[] = [...humanMerged]
    .sort((a, b) => new Date(b.mergedAt!).getTime() - new Date(a.mergedAt!).getTime())
    .slice(0, 6)
    .map((p) => ({
      title: p.title,
      association: mapAssociation(p.authorAssociation),
      daysToMerge: Math.max(0, Math.round(daysBetween(p.createdAt, p.mergedAt!) * 10) / 10),
    }));

  // Oldest still-open PRs, oldest first — the thing a merged-PR median
  // structurally can't show, since a PR that never merges never enters
  // that calculation at all. This is often the more honest signal.
  const oldestOpenPrs: OpenPr[] = prs
    .filter((p) => p.state === "OPEN" && p.authorLogin && !p.authorIsBot)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(0, 8)
    .map((p) => ({
      title: p.title,
      author: `@${p.authorLogin}`,
      association: mapAssociation(p.authorAssociation),
      ageDays: Math.max(0, Math.round((now - new Date(p.createdAt).getTime()) / DAY_MS)),
    }));

  // Contributor growth, bucketed across whatever span the 300-PR sample
  // actually covers — not a fixed 6 calendar months. A fixed window
  // silently lies for high-volume repos: if 300 PRs only reach back 5
  // weeks, the "months" before that aren't low-growth, they're just not in
  // the sample, and rendering them as flat zeros reads as "nothing
  // happened" rather than "no data reached this far back."
  const sampleStartCandidates = prs.map((p) => new Date(p.createdAt).getTime());
  const sampleStart = sampleStartCandidates.length > 0 ? Math.min(...sampleStartCandidates) : now - 42 * DAY_MS;
  const spanMs = Math.max(now - sampleStart, 7 * DAY_MS);
  const bucketWidthMs = spanMs / 6;

  const monthBuckets: { label: string; start: number; end: number }[] = Array.from({ length: 6 }, (_, i) => {
    const start = sampleStart + i * bucketWidthMs;
    const end = start + bucketWidthMs;
    const label = new Date(start).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { label, start, end };
  });

  // "New" here means first appearance *within this sample*, not GitHub's
  // FIRST_TIME_CONTRIBUTOR tag (first PR to the repo ever). On a busy,
  // mature repo that tag is close to always empty in any recent slice —
  // active external contributors have almost always already made their
  // actual first PR further back than the sample reaches, so relying on it
  // renders every bucket as zero regardless of real turnover. Bucketing by
  // each login's earliest appearance in what we can actually observe gives
  // a real (if window-relative) growth signal instead.
  const firstSeenByLogin = new Map<string, number>();
  for (const p of prs) {
    if (!p.authorLogin || p.authorIsBot) continue;
    const t = new Date(p.createdAt).getTime();
    const existing = firstSeenByLogin.get(p.authorLogin);
    if (existing === undefined || t < existing) firstSeenByLogin.set(p.authorLogin, t);
  }

  const seenLogins = new Set<string>();
  const contributorGrowth: ContributorMonth[] = monthBuckets.map((bucket) => {
    const newLogins = new Set<string>();
    for (const [login, firstSeen] of firstSeenByLogin) {
      if (firstSeen >= bucket.start && firstSeen < bucket.end && !seenLogins.has(login)) {
        newLogins.add(login);
      }
    }
    newLogins.forEach((l) => seenLogins.add(l));
    return { month: bucket.label, newContributors: newLogins.size, totalContributors: seenLogins.size };
  });

  // Per-contributor aggregation across the sample.
  const byLogin = new Map<
    string,
    { prCount: number; association: Association; earliest: string }
  >();
  const associationRank: Record<Association, number> = { MEMBER: 2, CONTRIBUTOR: 1, FIRST_TIME_CONTRIBUTOR: 0 };
  for (const p of prs) {
    if (!p.authorLogin || p.authorIsBot) continue;
    const assoc = mapAssociation(p.authorAssociation);
    const existing = byLogin.get(p.authorLogin);
    if (!existing) {
      byLogin.set(p.authorLogin, { prCount: 1, association: assoc, earliest: p.createdAt });
      continue;
    }
    existing.prCount += 1;
    if (associationRank[assoc] > associationRank[existing.association]) existing.association = assoc;
    if (new Date(p.createdAt).getTime() < new Date(existing.earliest).getTime()) existing.earliest = p.createdAt;
  }

  const contributors: Contributor[] = [...byLogin.entries()]
    .sort((a, b) => b[1].prCount - a[1].prCount)
    .slice(0, 10)
    .map(([login, info]) => ({
      handle: `@${login}`,
      prCount: info.prCount,
      association: info.association,
      location: locations[login] ?? "Not specified",
      daysSinceFirstPr: Math.max(0, Math.round((now - new Date(info.earliest).getTime()) / DAY_MS)),
    }));

  const regionCounts = new Map<string, number>();
  for (const [login] of byLogin) {
    const region = locations[login] ?? "Not specified";
    regionCounts.set(region, (regionCounts.get(region) ?? 0) + 1);
  }
  const contributorsByRegion: RegionCount[] = [...regionCounts.entries()]
    .map(([region, count]) => ({ region, count }))
    .sort((a, b) => b.count - a.count);

  const countryCounts = new Map<string, number>();
  for (const [login] of byLogin) {
    const country = locationToCountry(locations[login]);
    if (!country) continue;
    countryCounts.set(country, (countryCounts.get(country) ?? 0) + 1);
  }
  const contributorsByCountry: CountryCount[] = [...countryCounts.entries()]
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);

  return {
    owner,
    repo,
    merged30d,
    mergeRatio,
    openPrs,
    extShare,
    extMedianWaitDays,
    internalMedianWaitDays,
    humanMergers,
    likelyBotMerged,
    topMergers,
    recentPrs,
    oldestOpenPrs,
    lastRefreshed: new Date().toISOString(),
    weeklyMerges,
    totalContributors: byLogin.size,
    contributorGrowth,
    contributorGrowthSpanDays: Math.round(spanMs / DAY_MS),
    contributorsByRegion,
    contributorsByCountry,
    contributors,
  };
}
