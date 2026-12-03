import { Skeleton } from "@/components/ui/skeleton"
import { PortalChildCardsGridSkeleton } from "@/components/skeletons/portal-children-skeleton"

// /portal — welcome header, "my children" heading with count badge, card grid
const PortalHomeSkeleton = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-4">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-5 w-6 rounded-4xl" />
        </div>
        <PortalChildCardsGridSkeleton />
      </div>
    </div>
  )
}

export default PortalHomeSkeleton
