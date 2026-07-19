// Fabricated data used only until the real GitHub-backed pipeline (see
// src/lib/github.ts + src/lib/metrics.ts) has credentials to run against.

import type {
  WeeklyMerge,
  TopMerger,
  RecentPr,
  OpenPr,
  ContributorMonth,
  RegionCount,
  CountryCount,
  Contributor,
  RepoStats,
} from "./types";

export type { RepoStats } from "./types";

function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    return value / 0x7fffffff;
  };
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) & 0x7fffffff;
  }
  return hash || 1;
}

const PR_TITLE_POOL = [
  "fix: nil pointer when config path is empty",
  "docs: clarify retry semantics for scheduler",
  "feat: add flag to disable telemetry",
  "chore: bump go toolchain to 1.23",
  "fix: race condition in leader election",
  "refactor: extract shared validation helper",
  "test: cover edge case in batch dispatcher",
  "fix: memory leak in long-running watch loop",
];

const REGION_POOL = [
  "United States",
  "India",
  "Germany",
  "China",
  "Brazil",
  "United Kingdom",
  "France",
  "Not specified",
];

// Subset of REGION_POOL that are real countries, named to match
// world-atlas's Natural Earth naming (used by the choropleth).
const COUNTRY_POOL = [
  "United States of America",
  "India",
  "Germany",
  "China",
  "Brazil",
  "United Kingdom",
  "France",
];

export function getPlaceholderStats(owner: string, repo: string): RepoStats {
  const rand = seededRandom(hashString(`${owner}/${repo}`));

  const merged30d = Math.round(20 + rand() * 380);
  const mergeRatio = 0.45 + rand() * 0.5;
  const openPrs = Math.round(10 + rand() * 900);
  const extShare = 0.25 + rand() * 0.6;
  const internalMedianWaitDays = Math.round((0.1 + rand() * 1.5) * 10) / 10;
  const extMedianWaitDays =
    Math.round((internalMedianWaitDays + rand() * 8) * 10) / 10;
  const likelyBotMerged = rand() < 0.3;
  const humanMergers = likelyBotMerged
    ? Math.max(1, Math.round(rand() * 2))
    : Math.max(1, Math.round(2 + rand() * 10));

  // Top merger concentration: first merger takes a disproportionate share,
  // the rest split what's left — mirrors what the real audit found (a small
  // approver pool usually has one clearly dominant merger).
  const topShare = 0.3 + rand() * 0.35;
  const topMergers: TopMerger[] = [
    { handle: likelyBotMerged ? "bot (prow-style automerge)" : "@core-maintainer-1", share: topShare },
  ];
  let remaining = 1 - topShare;
  const extraMergers = Math.min(3, Math.max(0, humanMergers - 1));
  for (let i = 0; i < extraMergers; i++) {
    const isLast = i === extraMergers - 1;
    const share = isLast ? remaining : remaining * (0.3 + rand() * 0.4);
    remaining -= share;
    topMergers.push({ handle: `@contributor-${i + 2}`, share: Math.max(share, 0) });
  }

  const weeklyMerges: WeeklyMerge[] = Array.from({ length: 8 }, (_, i) => ({
    week: `W${i + 1}`,
    merged: Math.round((merged30d / 4) * (0.6 + rand() * 0.8)),
  }));

  const recentPrs: RecentPr[] = Array.from({ length: 6 }, (_, i) => {
    const isExternal = rand() < extShare;
    const association: RecentPr["association"] = isExternal
      ? rand() < 0.4
        ? "FIRST_TIME_CONTRIBUTOR"
        : "CONTRIBUTOR"
      : "MEMBER";
    const base = isExternal ? extMedianWaitDays : internalMedianWaitDays;
    const daysToMerge = Math.max(0, Math.round((base + (rand() - 0.5) * base) * 10) / 10);
    return { title: PR_TITLE_POOL[i % PR_TITLE_POOL.length], association, daysToMerge };
  });

  const oldestOpenPrs: OpenPr[] = Array.from({ length: 5 }, (_, i) => {
    const isExternal = rand() < extShare;
    const association: OpenPr["association"] = isExternal
      ? rand() < 0.4
        ? "FIRST_TIME_CONTRIBUTOR"
        : "CONTRIBUTOR"
      : "MEMBER";
    const ageDays = Math.round(20 + rand() * 70 - i * 5);
    return {
      title: PR_TITLE_POOL[(i + 3) % PR_TITLE_POOL.length],
      author: `@dev-${i + 1}`,
      association,
      ageDays: Math.max(1, ageDays),
    };
  }).sort((a, b) => b.ageDays - a.ageDays);

  const totalContributors = Math.round(15 + rand() * 300);

  const contributorGrowthSpanDays = Math.round(21 + rand() * 70);
  const spanMsPlaceholder = contributorGrowthSpanDays * 24 * 60 * 60 * 1000;
  const bucketStartPlaceholder = Date.now() - spanMsPlaceholder;

  let running = 0;
  const contributorGrowth: ContributorMonth[] = Array.from({ length: 6 }, (_, i) => {
    const isLast = i === 5;
    const target = Math.round((totalContributors / 6) * (i + 1));
    const newContributors = isLast ? totalContributors - running : Math.max(0, target - running + Math.round((rand() - 0.5) * 4));
    running += newContributors;
    const bucketDate = new Date(bucketStartPlaceholder + (spanMsPlaceholder / 6) * i);
    return {
      month: bucketDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      newContributors: Math.max(0, newContributors),
      totalContributors: running,
    };
  });

  const regionWeights = REGION_POOL.map(() => rand());
  const weightSum = regionWeights.reduce((a, b) => a + b, 0);
  let regionRunning = 0;
  const contributorsByRegion: RegionCount[] = REGION_POOL.map((region, i) => {
    const isLast = i === REGION_POOL.length - 1;
    const count = isLast
      ? totalContributors - regionRunning
      : Math.round((regionWeights[i] / weightSum) * totalContributors);
    regionRunning += count;
    return { region, count: Math.max(0, count) };
  }).sort((a, b) => b.count - a.count);

  const countryWeights = COUNTRY_POOL.map(() => rand());
  const countryWeightSum = countryWeights.reduce((a, b) => a + b, 0);
  const countryTotal = Math.round(totalContributors * 0.85); // roughly matches "Not specified" being excluded
  let countryRunning = 0;
  const contributorsByCountry: CountryCount[] = COUNTRY_POOL.map((country, i) => {
    const isLast = i === COUNTRY_POOL.length - 1;
    const count = isLast
      ? countryTotal - countryRunning
      : Math.round((countryWeights[i] / countryWeightSum) * countryTotal);
    countryRunning += count;
    return { country, count: Math.max(0, count) };
  }).sort((a, b) => b.count - a.count);

  const contributors: Contributor[] = Array.from({ length: 10 }, (_, i) => {
    const roll = rand();
    const association: Contributor["association"] =
      i === 0 ? "MEMBER" : roll < 0.3 ? "FIRST_TIME_CONTRIBUTOR" : roll < 0.65 ? "CONTRIBUTOR" : "MEMBER";
    const prCount = association === "MEMBER" ? Math.round(20 + rand() * 200) : Math.round(1 + rand() * 15);
    return {
      handle: `@dev-${i + 1}`,
      prCount,
      association,
      location: REGION_POOL[Math.floor(rand() * REGION_POOL.length)],
      daysSinceFirstPr: Math.round(rand() * 900),
    };
  }).sort((a, b) => b.prCount - a.prCount);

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
    lastRefreshed: "placeholder — not live",
    weeklyMerges,
    totalContributors,
    contributorGrowth,
    contributorGrowthSpanDays,
    contributorsByRegion,
    contributorsByCountry,
    contributors,
  };
}

export function getVerdict(stats: RepoStats): {
  label: string;
  tone: "good" | "mixed" | "bad";
} {
  const gap = stats.extMedianWaitDays - stats.internalMedianWaitDays;
  if (stats.mergeRatio > 0.75 && gap < 1) {
    return { label: "Healthy — external PRs move about as fast as internal ones", tone: "good" };
  }
  if (gap >= 3) {
    return { label: "Two-lane review — externals wait meaningfully longer", tone: "bad" };
  }
  return { label: "Mixed signal — worth checking recent PRs yourself", tone: "mixed" };
}
