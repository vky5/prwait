"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RepoSearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim().replace(/^\/+|\/+$/g, "");
    const parts = trimmed.split("/");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setError("Use the owner/repo format, e.g. hashicorp/nomad");
      return;
    }
    router.push(`/repo/${parts[0]}/${parts[1]}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2">
      <div className="flex w-full gap-2">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (error) setError(null);
          }}
          placeholder="owner/repo, e.g. hashicorp/nomad"
          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 font-mono text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-teal-500"
        />
        <button
          type="submit"
          className="rounded-lg bg-teal-500 px-5 py-3 text-sm font-medium text-zinc-950 transition-colors hover:bg-teal-400"
        >
          Analyze
        </button>
      </div>
      {error && <p className="text-left text-xs text-rose-400">{error}</p>}
    </form>
  );
}
