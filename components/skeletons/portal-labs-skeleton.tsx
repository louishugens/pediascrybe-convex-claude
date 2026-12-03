import { Skeleton } from "@/components/ui/skeleton"
import {
  PortalIconHeaderSkeleton,
  PortalRecordCardSkeleton,
} from "@/components/skeletons/portal-medications-skeleton"

function LabSection({ rows }: { rows: number }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-4 w-32" />
      </div>
      <ul className="space-y-3">
        {[...Array(rows)].map((_, i) => (
          <li key={i}>
            <PortalRecordCardSkeleton withBadges />
          </li>
        ))}
      </ul>
    </section>
  )
}

// /portal/children/[patientId]/labs — pending section, then results section
const PortalLabsSkeleton = () => {
  return (
    <div className="space-y-8 max-w-3xl">
      <PortalIconHeaderSkeleton />
      <LabSection rows={1} />
      <LabSection rows={2} />
    </div>
  )
}

export default PortalLabsSkeleton
