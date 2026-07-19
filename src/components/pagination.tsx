import Link from "next/link";
import { PaginationLinkLabel } from "@/components/pagination-link-label";

/** Server-rendered numbered pagination — links set `paramName` while
 * preserving every other current query param (e.g. the other list's page,
 * or the scope filter). Each link shows a spinner while its own navigation
 * is pending (via useLinkStatus in PaginationLinkLabel), since searchParams-
 * only navigation doesn't trigger the route's loading.tsx boundary. */
export function Pagination({
  currentPage,
  totalPages,
  basePath,
  paramName,
  currentParams,
}: {
  currentPage: number;
  totalPages: number;
  basePath: string;
  paramName: string;
  currentParams: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  function hrefFor(page: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(currentParams)) {
      if (value !== undefined && key !== paramName) params.set(key, value);
    }
    if (page > 1) params.set(paramName, String(page));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  // Show first, last, current, and immediate neighbors; collapse the rest.
  const pages = new Set<number>([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

  const items: (number | "…")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) items.push("…");
    items.push(p);
    prev = p;
  }

  return (
    <div className="mt-3 flex items-center justify-center gap-1 text-xs">
      <Link
        href={hrefFor(Math.max(1, currentPage - 1))}
        scroll={false}
        prefetch={false}
        aria-disabled={currentPage === 1}
        className={`rounded-md px-2 py-1 ${
          currentPage === 1 ? "pointer-events-none text-zinc-700" : "text-zinc-400 hover:bg-zinc-900 hover:text-teal-400"
        }`}
      >
        <PaginationLinkLabel label="‹ prev" />
      </Link>
      {items.map((item, i) =>
        item === "…" ? (
          <span key={`ellipsis-${i}`} className="px-1.5 text-zinc-700">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            scroll={false}
            prefetch={false}
            className={`rounded-md px-2.5 py-1 font-mono tabular-nums ${
              item === currentPage ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300"
            }`}
          >
            <PaginationLinkLabel label={String(item)} />
          </Link>
        ),
      )}
      <Link
        href={hrefFor(Math.min(totalPages, currentPage + 1))}
        scroll={false}
        prefetch={false}
        aria-disabled={currentPage === totalPages}
        className={`rounded-md px-2 py-1 ${
          currentPage === totalPages ? "pointer-events-none text-zinc-700" : "text-zinc-400 hover:bg-zinc-900 hover:text-teal-400"
        }`}
      >
        <PaginationLinkLabel label="next ›" />
      </Link>
    </div>
  );
}
