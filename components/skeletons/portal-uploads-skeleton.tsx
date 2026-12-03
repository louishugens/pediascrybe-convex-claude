import { Skeleton } from "@/components/ui/skeleton"

function FileCard() {
  return (
    <div className="rounded-lg border border-border/50 bg-card/50 p-4 space-y-2">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Skeleton className="h-5 w-5 rounded-full shrink-0" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Skeleton className="h-8 w-8 rounded-4xl" />
          <Skeleton className="h-8 w-8 rounded-4xl" />
        </div>
      </div>
      <Skeleton className="h-5 w-20 rounded-4xl" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-36" />
    </div>
  )
}

// /portal/children/[patientId]/uploads
const PortalUploadsSkeleton = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>

      {/* Upload area: heading + dashed drop zone (file-upload-portal.tsx) */}
      <div className="rounded-xl border border-border/50 bg-card/50 p-5">
        <Skeleton className="h-5 w-36 mb-3" />
        <div className="flex flex-col items-center gap-3 p-6 rounded-xl border-2 border-dashed border-border">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>

      {/* Files grid */}
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <FileCard key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default PortalUploadsSkeleton
