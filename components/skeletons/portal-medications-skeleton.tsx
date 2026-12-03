import { Skeleton } from "@/components/ui/skeleton"

// One record card as used by the medications and labs lists: title, optional
// badge row, a detail line, a meta line, and the "visit" link on the right.
export function PortalRecordCardSkeleton({ withBadges = false }: { withBadges?: boolean }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/50 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-44" />
          {withBadges && (
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-5 w-16 rounded-4xl" />
              <Skeleton className="h-5 w-14 rounded-4xl" />
            </div>
          )}
          <Skeleton className="h-4 w-64 max-w-full" />
          <div className="flex gap-3 pt-1">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="h-3 w-10 shrink-0" />
      </div>
    </div>
  )
}

// Icon + title + subtitle header shared by medications and labs
export function PortalIconHeaderSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="h-5 w-5 rounded-full shrink-0" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
    </div>
  )
}

// /portal/children/[patientId]/medications
const PortalMedicationsSkeleton = () => {
  return (
    <div className="space-y-6 max-w-3xl">
      <PortalIconHeaderSkeleton />
      <ul className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <li key={i}>
            <PortalRecordCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default PortalMedicationsSkeleton
