function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-zinc-900 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row">
        <Block className="h-12 max-w-xl flex-1" />
        <Block className="h-12 max-w-xs flex-1" />
      </div>

      <div className="mb-6 flex items-baseline justify-between">
        <div className="flex flex-col gap-2">
          <Block className="h-7 w-32" />
          <Block className="h-4 w-24" />
        </div>
        <Block className="h-9 w-48" />
      </div>

      <div className="mb-8 grid grid-cols-3 gap-3">
        <Block className="h-20" />
        <Block className="h-20" />
        <Block className="h-20" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Block className="h-52" />
        <Block className="h-52" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Block className="h-4 w-40" />
          <Block className="h-20" />
          <Block className="h-20" />
          <Block className="h-20" />
        </div>
        <div className="flex flex-col gap-3">
          <Block className="h-4 w-40" />
          <Block className="h-20" />
          <Block className="h-20" />
          <Block className="h-20" />
        </div>
      </div>
    </div>
  );
}
