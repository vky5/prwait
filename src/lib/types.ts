export type Association = "MEMBER" | "CONTRIBUTOR" | "FIRST_TIME_CONTRIBUTOR";

export type WeeklyMerge = { week: string; merged: number };
export type TopMerger = { handle: string; share: number };
export type RecentPr = {
  title: string;
  association: Association;
  daysToMerge: number;
};
export type OpenPr = {
  title: string;
  author: string;
  association: Association;
  ageDays: number;
};
export type ContributorMonth = {
  month: string;
  newContributors: number;
  totalContributors: number;
};
export type RegionCount = { region: string; count: number };
/** Country name matches world-atlas's Natural Earth naming, for choropleth lookup. */
export type CountryCount = { country: string; count: number };
export type Contributor = {
  handle: string;
  prCount: number;
  association: Association;
  location: string;
  daysSinceFirstPr: number;
};

export type RepoStats = {
  owner: string;
  repo: string;
  merged30d: number;
  mergeRatio: number;
  openPrs: number;
  extShare: number;
  extMedianWaitDays: number;
  internalMedianWaitDays: number;
  humanMergers: number;
  likelyBotMerged: boolean;
  topMergers: TopMerger[];
  recentPrs: RecentPr[];
  oldestOpenPrs: OpenPr[];
  lastRefreshed: string;
  weeklyMerges: WeeklyMerge[];
  totalContributors: number;
  contributorGrowth: ContributorMonth[];
  contributorGrowthSpanDays: number;
  contributorsByRegion: RegionCount[];
  contributorsByCountry: CountryCount[];
  contributors: Contributor[];
};
