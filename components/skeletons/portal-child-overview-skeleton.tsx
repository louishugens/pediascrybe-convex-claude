import { Skeleton } from "@/components/ui/skeleton"
import { PortalVitalsGridSkeleton } from "@/components/skeletons/portal-appointment-detail-skeleton"

// The text lines inside an overview info card (patient info / doctor). Also
// used in-page while the doctor query is still resolving.
export function PortalOverviewCardLinesSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {[...Array(lines)].map((_, i) => (
        <div key={i} className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded-full shrink-0" />
          <Skeleton className={`h-4 ${i === 0 ? "w-40" : i === 1 ? "w-28" : "w-36"}`} />
        </div>
      ))}
    </div>
  )
}

function InfoCard({ lines }: { lines: number }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/50 p-5 space-y-3">
      <Skeleton className="h-4 w-28" />
      <PortalOverviewCardLinesSkeleton lines={lines} />
    </div>
  )
}

// /portal/children/[patientId]
const PortalChildOverviewSkeleton = () => {
  return (
    <div className="space-y-6">
      {/* Patient info + doctor */}
      <div className="grid gap-4 sm:grid-cols-2">
        <InfoCard lines={4} />
        <InfoCard lines={4} />
      </div>

      {/* Latest vitals */}
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <PortalVitalsGridSkeleton />
      </div>

      {/* Vaccine compliance */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="rounded-xl border border-border/50 bg-card/50 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-4 w-10" />
          </div>
          <Skeleton className="h-2.5 w-full rounded-4xl" />
        </div>
      </div>
    </div>
  )
}

export default PortalChildOverviewSkeleton
