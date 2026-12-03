import { Skeleton } from "@/components/ui/skeleton"

function PatientSkeleton() {
  return (
    <div className="basis-1/3 h-auto rounded-lg p-4 border border-border">
      <Skeleton className="h-6 w-32 mb-2" />
      <Skeleton className="h-4 w-24 mb-4" />
      <div className="flex flex-row justify-between mt-6">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>
    </div>
  )
}

export default function PatientListSkeleton() {
  return (
    <div className="grid gap-4 grid-cols-3 mt-4 pb-4">
      {Array.from({ length: 15 }).map((_, index) => (
        <PatientSkeleton key={index} />
      ))}
    </div>
  )
}
