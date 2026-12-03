import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

/** One appointment card per TelehealthAppointmentCard */
export const TelehealthAppointmentCardsSkeleton = ({ count = 3 }: { count?: number }) => {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <Skeleton className="h-5 w-44" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-4 w-3/4" />
            <div className="flex items-center gap-2 pt-2">
              <Skeleton className="h-8 w-20 rounded-full" />
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </>
  )
}

/** /user/telehealth/appointments — header, tabs, appointment cards */
const TelehealthAppointmentsSkeleton = () => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header: icon + title / subtitle */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-6 w-6 rounded-md" />
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>

      {/* Tabs: pending / upcoming / past */}
      <div className="inline-flex h-9 w-fit items-center rounded-full bg-muted p-[3px] gap-1">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>

      <div className="space-y-4">
        <TelehealthAppointmentCardsSkeleton />
      </div>
    </div>
  )
}

export default TelehealthAppointmentsSkeleton
