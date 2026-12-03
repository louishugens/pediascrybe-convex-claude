import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

// /portal/telehealth/book — header + "choose a child" card (the first step
// is all that shows before a child is picked)
const PortalTelehealthBookSkeleton = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-6 w-6 rounded-full shrink-0" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Skeleton className="h-14 w-full rounded-4xl" />
            <Skeleton className="h-14 w-full rounded-4xl" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default PortalTelehealthBookSkeleton
