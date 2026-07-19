// Real GitHub data access. Needs GITHUB_TOKEN (public read scope) in the
// environment — see .env.local.example. Everything here throws
// GithubNotConfiguredError until that's set, which the API route catches
// to fall back to placeholder data.

export class GithubNotConfiguredError extends Error {
  constructor() {
    super("GITHUB_TOKEN is not set");
    this.name = "GithubNotConfiguredError";
  }
}

export type RawAssociation =
  | "MEMBER"
  | "OWNER"
  | "COLLABORATOR"
  | "CONTRIBUTOR"
  | "FIRST_TIME_CONTRIBUTOR"
  | "FIRST_TIMER"
  | "NONE";

export type RawPr = {
  number: number;
  title: string;
  state: "OPEN" | "MERGED" | "CLOSED";
  authorAssociation: RawAssociation;
  authorLogin: string | null;
  authorIsBot: boolean;
  mergedByLogin: string | null;
  mergedByIsBot: boolean;
  createdAt: string;
  mergedAt: string | null;
};

function requireToken(): string {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GithubNotConfiguredError();
  return token;
}

// __typename on author/mergedBy is the reliable bot signal — GitHub's
// GraphQL schema types automation accounts as `Bot` distinctly from `User`,
// which doesn't depend on a naming convention like a `[bot]` login suffix
// (some automation accounts, e.g. backport bots, don't follow it).
const PR_PAGE_QUERY = `
query RecentPrs($owner: String!, $repo: String!, $cursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, after: $cursor, orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        state
        authorAssociation
        author { login __typename }
        mergedBy { login __typename }
        createdAt
        mergedAt
      }
    }
  }
}`;

async function graphql<T>(query: string, variables: Record<string, unknown>, token?: string): Promise<T> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token ?? requireToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL request failed: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  // GraphQL allows partial success: a field-level error (e.g. looking up a
  // bot login via `user()`, which only resolves real User accounts) can sit
  // alongside otherwise-valid data. Only treat it as fatal if there's no
  // data to fall back on.
  if (json.errors && !json.data) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e: { message: string }) => e.message).join("; ")}`);
  }
  return json.data as T;
}

/** Last `limit` PRs (any state), newest first. Bounded by count, not a
 * calendar window, so it fits inside one request's time budget regardless
 * of repo traffic. */
type PrPage = {
  repository: {
    pullRequests: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: {
        number: number;
        title: string;
        state: "OPEN" | "MERGED" | "CLOSED";
        authorAssociation: RawAssociation;
        author: { login: string; __typename: string } | null;
        mergedBy: { login: string; __typename: string } | null;
        createdAt: string;
        mergedAt: string | null;
      }[];
    };
  };
};

export async function fetchRecentPrs(owner: string, repo: string, limit = 300, token?: string): Promise<RawPr[]> {
  const prs: RawPr[] = [];
  let cursor: string | null = null;

  while (prs.length < limit) {
    const data: PrPage = await graphql<PrPage>(PR_PAGE_QUERY, { owner, repo, cursor }, token);
    const page = data.repository.pullRequests;

    for (const node of page.nodes) {
      prs.push({
        number: node.number,
        title: node.title,
        state: node.state,
        authorAssociation: node.authorAssociation,
        authorLogin: node.author?.login ?? null,
        authorIsBot: node.author?.__typename === "Bot",
        mergedByLogin: node.mergedBy?.login ?? null,
        mergedByIsBot: node.mergedBy?.__typename === "Bot",
        createdAt: node.createdAt,
        mergedAt: node.mergedAt,
      });
    }

    if (!page.pageInfo.hasNextPage) break;
    cursor = page.pageInfo.endCursor;
  }

  return prs.slice(0, limit);
}

/** Exact open-PR count via search, rather than relying on the bounded
 * sample above (which may not cover every currently-open PR). */
export async function fetchOpenPrCount(owner: string, repo: string, token?: string): Promise<number> {
  const res = await fetch(
    `https://api.github.com/search/issues?q=${encodeURIComponent(`repo:${owner}/${repo} is:pr is:open`)}&per_page=1`,
    { headers: { Authorization: `Bearer ${token ?? requireToken()}`, Accept: "application/vnd.github+json" } },
  );
  if (!res.ok) throw new Error(`GitHub search request failed: ${res.status} ${res.statusText}`);
  const json = await res.json();
  return json.total_count as number;
}

export type UserPr = {
  title: string;
  number: number;
  state: "OPEN" | "MERGED" | "CLOSED";
  owner: string;
  repo: string;
  createdAt: string;
  mergedAt: string | null;
};

const USER_PRS_QUERY = `
query UserPrs($query: String!, $cursor: String) {
  search(query: $query, type: ISSUE, first: 50, after: $cursor) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number
        title
        state
        createdAt
        mergedAt
        repository { name owner { login } }
      }
    }
  }
}`;

/** Every PR authored by `username` (any state), across every repo, newest
 * first. Not artificially capped — the default limit is GitHub Search's own
 * hard ceiling (results beyond the first 1000 aren't retrievable at all, by
 * GitHub's design, regardless of how this is paginated). If `token` is the
 * visitor's own GitHub session token, this runs against their rate limit
 * instead of the server's shared one. */
export async function fetchUserPrs(username: string, token?: string, limit = 1000): Promise<UserPr[]> {
  type SearchPage = {
    search: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: (
        | {
            number: number;
            title: string;
            state: "OPEN" | "MERGED" | "CLOSED";
            createdAt: string;
            mergedAt: string | null;
            repository: { name: string; owner: { login: string } };
          }
        | Record<string, never>
      )[];
    };
  };

  const prs: UserPr[] = [];
  let cursor: string | null = null;
  const searchQuery = `is:pr author:${username} sort:created-desc`;

  while (prs.length < limit) {
    const data: SearchPage = await graphql<SearchPage>(USER_PRS_QUERY, { query: searchQuery, cursor }, token);
    for (const node of data.search.nodes) {
      if (!("number" in node)) continue;
      prs.push({
        title: node.title,
        number: node.number,
        state: node.state,
        owner: node.repository.owner.login,
        repo: node.repository.name,
        createdAt: node.createdAt,
        mergedAt: node.mergedAt,
      });
    }
    if (!data.search.pageInfo.hasNextPage) break;
    cursor = data.search.pageInfo.endCursor;
  }

  return prs.slice(0, limit);
}

/** Self-reported profile location for a bounded set of logins, batched into
 * a single aliased GraphQL query (one request, not one-per-user). Capped by
 * the caller — GitHub will reject a query with too many aliases. */
export async function fetchContributorLocations(logins: string[], token?: string): Promise<Record<string, string>> {
  if (logins.length === 0) return {};

  const fields = logins
    .map((login, i) => `u${i}: user(login: ${JSON.stringify(login)}) { location }`)
    .join("\n");
  const query = `query { ${fields} }`;

  const data = await graphql<Record<string, { location: string | null } | null>>(query, {}, token);
  const result: Record<string, string> = {};
  logins.forEach((login, i) => {
    result[login] = data[`u${i}`]?.location?.trim() || "Not specified";
  });
  return result;
}
