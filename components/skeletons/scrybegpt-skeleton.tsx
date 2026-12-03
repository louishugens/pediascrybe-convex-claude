import { Skeleton } from "@/components/ui/skeleton"

/** /user/scrybegpt — header bar, welcome block with suggestions, composer */
const ScrybeGPTSkeleton = () => {
  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b">
        <Skeleton className="w-8 h-8 rounded-full" />
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-56" />
        </div>
      </div>

      {/* Welcome block */}
      <div className="flex-1 px-4">
        <div className="max-w-3xl mx-auto py-4">
          <div className="flex flex-col items-center justify-center py-16 space-y-6">
            <Skeleton className="w-16 h-16 rounded-full" />
            <div className="flex flex-col items-center space-y-2">
              <Skeleton className="h-6 w-64" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
            <div className="grid grid-cols-2 gap-2 max-w-md w-full">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Composer */}
      <div className="border-t p-4">
        <div className="flex gap-2 max-w-3xl mx-auto">
          <Skeleton className="h-9 flex-1 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  )
}

export default ScrybeGPTSkeleton
