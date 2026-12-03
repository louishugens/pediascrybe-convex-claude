import { Skeleton } from "@/components/ui/skeleton"

// Mirrors components/portal/child-card.tsx: avatar + name block, next-visit
// row, vaccine compliance row with its progress bar.
export function PortalChildCardSkeleton() {
  return (
    <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-5 shadow-sm">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-5 w-16 rounded-4xl" />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-8" />
        </div>
        <Skeleton className="h-2 w-full rounded-4xl" />
      </div>
    </div>
  )
}

export function PortalChildCardsGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {[...Array(count)].map((_, i) => (
        <PortalChildCardSkeleton key={i} />
      ))}
    </div>
  )
}

// /portal/children
const PortalChildrenSkeleton = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <PortalChildCardsGridSkeleton />
    </div>
  )
}

export default PortalChildrenSkeleton
