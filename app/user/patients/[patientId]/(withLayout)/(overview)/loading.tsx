import ChartCarouselSkeleton from "@/components/patient/chart-carousel-skeleton"
import RecordListSkeleton from "@/components/skeletons/record-list-skeleton"

// Patient page frame (the sidebar comes from the layout and stays visible).
export default function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <ChartCarouselSkeleton />
      <RecordListSkeleton />
    </div>
  )
}
