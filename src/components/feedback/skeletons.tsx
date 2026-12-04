import { cn } from "@/lib/utils";

export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-shimmer rounded-md", className)} />;
}

export function HeaderSkeleton({ actions = 2 }: { actions?: number }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="grid gap-2">
        <Bone className="h-7 w-64" />
        <Bone className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }).map((_, i) => (
          <Bone key={i} className="h-9 w-28" />
        ))}
      </div>
    </div>
  );
}

export function KpiSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="min-h-[6.5rem] rounded-lg border bg-card shadow-panel px-4 py-3.5">
          <Bone className="h-3.5 w-28" />
          <Bone className="mt-4 h-7 w-16" />
          <Bone className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div className="rounded-lg border bg-card shadow-panel">
      <div className="border-b border-hairline px-4 py-3">
        <Bone className="h-4 w-40" />
      </div>
      <div className="flex items-end gap-3 p-4" style={{ height }}>
        {[55, 80, 40, 65, 30, 72].map((h, i) => (
          <div key={i} className="flex-1" style={{ height: `${h}%` }}>
            <Bone className="size-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 8, columns = 6, withToolbar = true }: { rows?: number; columns?: number; withToolbar?: boolean }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-panel" role="status" aria-busy="true" aria-label="Loading table">
      {withToolbar && (
        <div className="flex gap-2 border-b border-hairline p-3">
          <Bone className="h-9 w-72" />
          <Bone className="h-9 w-32" />
          <Bone className="h-9 w-32" />
        </div>
      )}
      <div className="grid gap-0">
        <div className="flex gap-4 border-b border-hairline bg-surface-sunken px-4 py-3">
          {Array.from({ length: columns }).map((_, i) => (
            <Bone key={i} className="h-3 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex h-11 items-center gap-4 border-b border-hairline px-4 last:border-0">
            {Array.from({ length: columns }).map((_, c) => (
              <Bone key={c} className={cn("h-3.5 flex-1", c === 0 && "max-w-28")} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FeedSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="grid gap-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid grid-cols-[4.5rem_0.625rem_1fr] items-start gap-3">
          <Bone className="h-3 w-16" />
          <Bone className="mt-0.5 size-2.5 rounded-full" />
          <div className="grid gap-1.5">
            <Bone className="h-3.5 w-3/4" />
            <Bone className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <HeaderSkeleton actions={3} />
      <KpiSkeleton />
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TableSkeleton rows={6} columns={5} withToolbar={false} />
        </div>
        <ChartSkeleton height={252} />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <ChartSkeleton height={220} />
        <div className="rounded-lg border bg-card shadow-panel p-4 xl:col-span-2">
          <FeedSkeleton />
        </div>
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading record">
      <HeaderSkeleton />
      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <div className="grid gap-5">
          <div className="rounded-lg border bg-card shadow-panel p-4">
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="grid gap-1.5">
                  <Bone className="h-3 w-20" />
                  <Bone className="h-4 w-36" />
                </div>
              ))}
            </div>
          </div>
          <TableSkeleton rows={4} columns={6} withToolbar={false} />
        </div>
        <div className="rounded-lg border bg-card shadow-panel p-4">
          <Bone className="h-64 w-full" />
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton({ variant = "table" }: { variant?: "table" | "dashboard" | "detail" }) {
  if (variant === "dashboard") return <DashboardSkeleton />;
  if (variant === "detail") return <DetailSkeleton />;
  return (
    <div aria-busy="true">
      <HeaderSkeleton />
      <TableSkeleton />
    </div>
  );
}
