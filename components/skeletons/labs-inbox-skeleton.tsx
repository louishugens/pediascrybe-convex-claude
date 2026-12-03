import { Skeleton } from "@/components/ui/skeleton"

/** /user/labs — inbox of patients with open lab orders */
const LabsInboxSkeleton = () => {
  return (
    <div className="space-y-6 p-6 max-w-4xl mx-auto">
      {/* Header: icon + title / subtitle */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-6 w-6 rounded-md" />
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>

      {/* Filters: search, segmented filter, sort select */}
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-9 flex-1 min-w-[220px] max-w-md rounded-full" />
        <div className="flex gap-1 rounded-lg border p-1 bg-card">
          <Skeleton className="h-8 w-14 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
        </div>
        <Skeleton className="h-9 w-[180px] rounded-full" />
      </div>

      {/* Patient rows */}
      <div className="rounded-xl border bg-card divide-y overflow-hidden">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-12" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-4 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default LabsInboxSkeleton
