import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { getUserPrsWithContext } from "@/lib/get-user-prs";
import { PrDashboard } from "@/components/pr-dashboard";

export default async function UserPrsPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ scope?: string; openPage?: string; mergedPage?: string; months?: string }>;
}) {
  const { username } = await params;
  const { scope: scopeParam, openPage, mergedPage, months } = await searchParams;
  const scope = scopeParam === "all" ? "all" : "external";
  const monthsWindow = months === "12" ? 12 : 6;
  const session = await auth();

  if (!session?.accessToken) {
    redirect("/");
  }

  const result = await getUserPrsWithContext(username, session.accessToken, {
    excludeOwnRepos: scope === "external",
    monthsWindow,
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm text-zinc-500 transition-colors hover:text-teal-400">
          ← look up another username
        </Link>
        <div className="flex items-center gap-3">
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
      </div>

      <PrDashboard
        username={username}
        scope={scope}
        monthsWindow={monthsWindow}
        openPage={Number(openPage) || 1}
        mergedPage={Number(mergedPage) || 1}
        basePath={`/prs/${username}`}
        result={result}
      />
    </div>
  );
}
