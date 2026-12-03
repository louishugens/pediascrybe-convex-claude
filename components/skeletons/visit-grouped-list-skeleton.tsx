import { Skeleton } from "@/components/ui/skeleton"

/**
 * Patient labs and prescriptions pages share one shape: back button + icon +
 * title / patient name, action pills on the right, then a visit-grouped list
 * where the first visit is open.
 */
const VisitGroupedListSkeleton = () => {
  return (
    <div className="space-y-6 p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-6 w-6 rounded-md" />
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-8 w-32 rounded-full" />
        </div>
      </div>

      {/* Visit groups */}
      <div className="rounded-xl border bg-card overflow-hidden divide-y">
        {/* Open visit */}
        <div className="bg-muted/20">
          <header className="flex items-center justify-between px-2 py-2 bg-muted/40 flex-wrap gap-2">
            <div className="flex items-center gap-2 px-2 py-1">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-6 rounded-full" />
            </div>
            <div className="flex items-center gap-1 px-2">
              <Skeleton className="h-7 w-24 rounded-full" />
              <Skeleton className="h-7 w-20 rounded-full" />
            </div>
          </header>
          <ul className="divide-y">
            {[...Array(3)].map((_, i) => (
              <li key={i} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <Skeleton className="h-3 w-56" />
                  </div>
                  <Skeleton className="h-7 w-20 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        </div>
        {/* Collapsed visits */}
        {[...Array(3)].map((_, i) => (
          <header
            key={i}
            className="flex items-center justify-between px-2 py-2 bg-muted/40 flex-wrap gap-2"
          >
            <div className="flex items-center gap-2 px-2 py-1">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-6 rounded-full" />
            </div>
            <Skeleton className="h-4 w-20 mr-2" />
          </header>
        ))}
      </div>
    </div>
  )
}

export default VisitGroupedListSkeleton
