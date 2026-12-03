import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

// Mirrors components/telehealth/TelehealthAppointmentCard.tsx
export function PortalTelehealthCardSkeleton({ withActions = false }: { withActions?: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-full" />
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-5 w-16 rounded-4xl" />
            <Skeleton className="h-5 w-20 rounded-4xl" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-4 w-64 max-w-full" />
        {withActions && (
          <div className="flex items-center gap-2 pt-2">
            <Skeleton className="h-8 w-28 rounded-4xl" />
            <Skeleton className="h-8 w-20 rounded-4xl" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// /portal/telehealth/appointments — header + book button, upcoming, past
const PortalTelehealthAppointmentsSkeleton = () => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-6 rounded-full shrink-0" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <Skeleton className="h-9 w-full sm:w-36 rounded-4xl" />
      </div>

      <div className="space-y-4">
        <Skeleton className="h-6 w-28" />
        <PortalTelehealthCardSkeleton withActions />
        <PortalTelehealthCardSkeleton withActions />
      </div>

      <div className="space-y-4">
        <Skeleton className="h-6 w-16" />
        <PortalTelehealthCardSkeleton />
      </div>
    </div>
  )
}

export default PortalTelehealthAppointmentsSkeleton
