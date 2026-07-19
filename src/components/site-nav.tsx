import Link from "next/link";

export function SiteNav() {
  return (
    <header className="flex items-center px-6 py-4 text-sm">
      <Link href="/" className="font-mono text-zinc-400 transition-colors hover:text-teal-400">
        prwait
      </Link>
    </header>
  );
}
