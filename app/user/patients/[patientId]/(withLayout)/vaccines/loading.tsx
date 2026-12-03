import VaccinesSkeleton from "@/components/skeletons/vaccines-skeleton"

export default function Loading() {
  return (
    <div className='h-full mb-8 mt-4 space-y-6'>
      <VaccinesSkeleton />
    </div>
  )
}
