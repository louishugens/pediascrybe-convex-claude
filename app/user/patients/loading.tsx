import PatientListSkeleton from "@/components/skeletons/patient-list-skeleton"

// Same frame as the patient list page while its data streams in.
export default function Loading() {
  return (
    <div className='h-full mb-8 pb-4'>
      <div className="flex flex-row w-full justify-between">
        <p className='font-bold text-foreground'><span className='text-primary'>Patient list</span></p>
      </div>
      <PatientListSkeleton />
    </div>
  )
}
