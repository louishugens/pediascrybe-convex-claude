import { Skeleton } from "@/components/ui/skeleton"

/** Rows of /user/drafts */
export function DraftRowsSkeleton() {
  return (
    <div className="space-y-2">
      {[...Array(3)].map((_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-lg border border-border/50 bg-card/30 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-4xl" />
            <Skeleton className="h-8 w-20 rounded-4xl" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** /user/drafts: header, then the rows */
const DraftsSkeleton = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-6 rounded-md" />
          <Skeleton className="h-8 w-44" />
        </div>
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <DraftRowsSkeleton />
    </div>
  )
}

export default DraftsSkeleton
