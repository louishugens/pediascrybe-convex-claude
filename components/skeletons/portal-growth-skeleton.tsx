import { Skeleton } from "@/components/ui/skeleton"

// The chart body inside the growth card — also used in-page while the
// reference curves for the selected chart are loading.
export function PortalGrowthChartAreaSkeleton() {
  return <Skeleton className="h-[350px] w-full rounded-lg" />
}

// /portal/children/[patientId]/growth
const PortalGrowthSkeleton = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-3 w-32" />
      </div>

      {/* Chart card: prev / title / next, dot indicators, chart */}
      <div className="rounded-xl border border-border/50 bg-card/50 p-4">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="size-9 rounded-4xl" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-9 rounded-4xl" />
        </div>
        <div className="flex justify-center gap-2 mb-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="w-2 h-2 rounded-full" />
          ))}
        </div>
        <PortalGrowthChartAreaSkeleton />
      </div>

      {/* Measurements table */}
      <div>
        <Skeleton className="h-4 w-28 mb-3" />
        <div className="rounded-xl border border-border/50 overflow-x-auto contain-inline-size">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="bg-muted/50">
                {[...Array(6)].map((_, i) => (
                  <th key={i} className="px-4 py-3">
                    <Skeleton className={`h-4 w-14 ${i >= 2 ? "ml-auto" : ""}`} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...Array(4)].map((_, r) => (
                <tr key={r} className="border-t border-border/50">
                  {[...Array(6)].map((_, c) => (
                    <td key={c} className="px-4 py-3">
                      <Skeleton className={`h-4 ${c === 0 ? "w-24" : c === 1 ? "w-12" : "w-10 ml-auto"}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default PortalGrowthSkeleton
