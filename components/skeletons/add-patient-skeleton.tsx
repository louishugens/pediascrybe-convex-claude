import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

/** /user/add-patient — card with sibling picker and the two-column form */
const AddPatientSkeleton = () => {
  return (
    <div className="py-4">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Sibling picker */}
            <div className="space-y-2 rounded-lg border p-4">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-9 w-full rounded-full" />
              <Skeleton className="h-3 w-64" />
            </div>

            {/* Form fields */}
            <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
              {[...Array(10)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-9 w-full rounded-full" />
                </div>
              ))}
              <div className="space-y-2 md:col-span-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-[120px] w-full rounded-lg" />
              </div>
              <Skeleton className="h-3 w-40 md:col-span-2" />
              <div className="flex justify-center pt-4 md:col-span-2">
                <Skeleton className="h-11 w-full max-w-md rounded-full" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default AddPatientSkeleton
