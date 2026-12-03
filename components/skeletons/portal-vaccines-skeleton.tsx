import { Skeleton } from "@/components/ui/skeleton"

// One collapsed vaccine card of components/patient/vaccine-card.tsx
function VaccineCardRow() {
  return (
    <div className="rounded-xl border border-border/50 bg-card/80 backdrop-blur-sm shadow-sm overflow-hidden border-l-4 border-l-border">
      <div className="flex items-center gap-3 p-4">
        <div className="flex-1 min-w-0 space-y-2">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-1.5 w-[120px] rounded-full" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
        <Skeleton className="h-4 w-4 rounded-full" />
      </div>
    </div>
  )
}

// One administered-record card of the portal vaccines page
function RecordCard() {
  return (
    <div className="rounded-lg border border-border/50 bg-card/50 p-4">
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="h-5 w-16 rounded-4xl" />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="mt-3">
        <Skeleton className="h-8 w-44 rounded-4xl" />
      </div>
    </div>
  )
}

// /portal/children/[patientId]/vaccines
const PortalVaccinesSkeleton = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>

      {/* Tracking dashboard (components/patient/vaccine-tracking-dashboard.tsx) */}
      <div className="space-y-4">
        <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-5 shadow-sm">
          <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-56" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Skeleton className="flex-1 h-2.5 rounded-full" />
              <Skeleton className="h-4 w-10" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-1">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-lg shrink-0" />
          ))}
        </div>

        {/* Vaccine cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <VaccineCardRow key={i} />
          ))}
        </div>
      </div>

      {/* Administered records */}
      <div className="space-y-3">
        <Skeleton className="h-4 w-44" />
        <div className="space-y-2">
          {[...Array(2)].map((_, i) => (
            <RecordCard key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default PortalVaccinesSkeleton
