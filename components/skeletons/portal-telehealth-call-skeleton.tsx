import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent } from "@/components/ui/card"

// /portal/telehealth/call/[id] — the waiting room of PortalVideoRoom:
// icon disc, title, status line, appointment card, join button
const PortalTelehealthCallSkeleton = () => {
  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="flex flex-col items-center space-y-2">
        <Skeleton className="w-16 h-16 rounded-full" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-5 w-40" />
            </div>
            <Skeleton className="h-5 w-20 rounded-4xl" />
          </div>
          <div className="flex items-center gap-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
          <Skeleton className="h-4 w-56 max-w-full" />
          <Skeleton className="h-5 w-16 rounded-4xl" />
        </CardContent>
      </Card>

      <Skeleton className="h-10 w-full rounded-4xl" />
    </div>
  )
}

export default PortalTelehealthCallSkeleton
