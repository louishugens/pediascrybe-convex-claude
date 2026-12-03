import { Skeleton } from "@/components/ui/skeleton"

// Mirrors components/portal/vitals-summary.tsx: small rounded-lg tiles with an
// icon + label row and a value line.
export function PortalVitalsGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="rounded-lg border border-border/50 bg-card/50 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-3.5 w-3.5 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  )
}

function SectionLabel({ className = "w-32" }: { className?: string }) {
  return <Skeleton className={`h-4 ${className}`} />
}

function TextCard({ lines }: { lines: number }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/50 p-4 space-y-2">
      {[...Array(lines)].map((_, i) => (
        <Skeleton key={i} className={`h-4 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  )
}

// /portal/children/[patientId]/appointments/[appointmentId]
const PortalAppointmentDetailSkeleton = () => {
  return (
    <div className="space-y-8 max-w-3xl">
      {/* Header: calendar icon + date + motif */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-5 w-5 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>

      {/* Vitals */}
      <div className="space-y-3">
        <SectionLabel className="w-16" />
        <PortalVitalsGridSkeleton />
      </div>

      {/* Findings */}
      <div className="space-y-3">
        <SectionLabel className="w-20" />
        <TextCard lines={3} />
      </div>

      {/* Recommendations */}
      <div className="space-y-3">
        <SectionLabel className="w-36" />
        <TextCard lines={2} />
      </div>

      {/* Prescription: label + print pill, then medication rows */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SectionLabel className="w-28" />
          <Skeleton className="h-8 w-20 rounded-4xl" />
        </div>
        <div className="rounded-xl border border-border/50 bg-card/50 p-4 space-y-3">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="flex items-start gap-3">
              <Skeleton className="h-4 w-4 rounded-full mt-0.5 shrink-0" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-64" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default PortalAppointmentDetailSkeleton
