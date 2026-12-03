import { Skeleton } from "@/components/ui/skeleton"

// Mirrors one row of components/portal/appointment-timeline.tsx
function TimelineRow() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border/50 bg-card/50 p-4">
      <div className="shrink-0 w-12 flex flex-col items-center gap-1.5">
        <Skeleton className="h-6 w-6" />
        <Skeleton className="h-3 w-8" />
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-64 max-w-full" />
        <div className="flex gap-2 pt-0.5">
          <Skeleton className="h-5 w-24 rounded-4xl" />
          <Skeleton className="h-5 w-20 rounded-4xl" />
        </div>
      </div>
    </div>
  )
}

// /portal/children/[patientId]/appointments
const PortalAppointmentsSkeleton = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-24" />
      </div>

      <div className="space-y-6">
        {[3, 2].map((rows, group) => (
          <div key={group}>
            <Skeleton className="h-4 w-28 mb-3" />
            <div className="space-y-2">
              {[...Array(rows)].map((_, i) => (
                <TimelineRow key={i} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default PortalAppointmentsSkeleton
