import { Skeleton } from "@/components/ui/skeleton"

// Pricing page frame: back link, title, billing toggle, plan cards.
export default function Loading() {
  return (
    <div className="pb-16">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-4 w-28 mb-4" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-72" />
      </div>
      <div className="flex items-center justify-center mb-8">
        <Skeleton className="h-10 w-56 rounded-full" />
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-2xl border p-6 space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-10 w-28" />
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, j) => (
                <Skeleton key={j} className="h-4 w-full" />
              ))}
            </div>
            <Skeleton className="h-10 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}
