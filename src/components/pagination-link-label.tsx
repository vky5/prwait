"use client";

import { useLinkStatus } from "next/link";

/** Must be a child of <Link> — useLinkStatus reads the pending state of the
 * nearest ancestor Link's navigation. Swaps the label for a spinner while
 * that specific page's data is being fetched. */
export function PaginationLinkLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-zinc-700 border-t-teal-400 align-middle" />
    );
  }
  return <>{label}</>;
}
