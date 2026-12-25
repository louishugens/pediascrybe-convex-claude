import { Skeleton } from "@/components/ui/skeleton"

/** Header row, then `rows` rows: the table of every admin list. */
export function AdminTableBodySkeleton({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="w-full">
      {Array.from({ length: rows + 1 }).map((_, row) => (
        <div key={row} className="flex gap-6 border-b px-2 py-4">
          {Array.from({ length: columns }).map((_, column) => (
            <Skeleton key={column} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Title, subtitle, then the table. */
export function AdminTableSkeleton({ rows, columns }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <AdminTableBodySkeleton rows={rows} columns={columns} />
    </div>
  )
}

/** The figures and the chart of /admin, below its title. */
export function AdminStatsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-36 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  )
}

export function AdminDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <AdminStatsSkeleton />
    </div>
  )
}
