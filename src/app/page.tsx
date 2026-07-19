import { auth, signIn, signOut } from "@/lib/auth";
import { getUserPrsWithContext } from "@/lib/get-user-prs";
import { RepoSearchForm } from "@/components/repo-search-form";
import { PrDashboard } from "@/components/pr-dashboard";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; openPage?: string; mergedPage?: string; months?: string }>;
}) {
  const session = await auth();
  const { scope: scopeParam, openPage, mergedPage, months } = await searchParams;
  const scope = scopeParam === "all" ? "all" : "external";
  const monthsWindow = months === "12" ? 12 : 6;

  if (!session?.accessToken || !session.login) {
    return (
      <div className="relative flex flex-1 flex-col items-center justify-center px-6">
        <main className="flex w-full max-w-xl flex-col items-center gap-8 text-center">
          <div className="flex flex-col items-center gap-3">
            <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1 font-mono text-xs text-teal-400">
              prwait
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
              All your PRs, <span className="text-teal-400">one view</span>
            </h1>
            <p className="max-w-md text-balance text-sm text-zinc-400 sm:text-base">
              Raised, merged, still open — across every repo, sorted by age, with each repo&apos;s own
              typical wait time for context.
            </p>
          </div>

          <div className="flex flex-col items-center gap-4">
            <p className="text-xs text-zinc-600">
              Sign-in is required here — every request runs on your own GitHub rate limit, not a shared
              server token.
            </p>
            <form
              action={async () => {
                "use server";
                await signIn("github");
              }}
            >
              <button
                type="submit"
                className="rounded-lg bg-teal-500 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-teal-400"
              >
                Sign in with GitHub
              </button>
            </form>
          </div>

          <div className="mt-2 flex w-full items-center gap-3 text-xs text-zinc-600">
            <div className="h-px flex-1 bg-zinc-800" />
            or jump straight to a repo&apos;s stats
            <div className="h-px flex-1 bg-zinc-800" />
          </div>
          <RepoSearchForm />
        </main>
      </div>
    );
  }

  const result = await getUserPrsWithContext(session.login, session.accessToken, {
    excludeOwnRepos: scope === "external",
    monthsWindow,
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-end gap-3">
        <span className="rounded-full border border-teal-800 bg-teal-950/30 px-2.5 py-1 font-mono text-xs text-teal-300">
          using your rate limit
        </span>
        <form
          action={async () => {
            "use server";
            await signOut();
          }}
        >
          <button type="submit" className="text-xs text-zinc-500 transition-colors hover:text-zinc-300">
            sign out
          </button>
        </form>
      </div>

      <PrDashboard
        username={session.login}
        scope={scope}
        monthsWindow={monthsWindow}
        openPage={Number(openPage) || 1}
        mergedPage={Number(mergedPage) || 1}
        basePath="/"
        result={result}
      />
    </div>
  );
}
