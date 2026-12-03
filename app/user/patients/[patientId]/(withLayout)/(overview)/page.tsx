import { Suspense } from 'react'
import { ViewTransition } from 'react'
import RecordListSkeleton from '@/components/skeletons/record-list-skeleton'
import ChartCarouselWrapper from '@/components/patient/chart-carousel-wrapper'
import RecordListWrapper from '@/components/patient/record-list-wrapper'
import ChartCarouselSkeleton from '@/components/patient/chart-carousel-skeleton'

type Params = Promise<{ patientId: string }>

async function Patient({ params }: { params: Params }) {
  const { patientId } = await params;

  return (
    <ViewTransition>
      <div className="flex flex-col gap-6">
        {/* Chart Carousel */}
        <Suspense fallback={<ChartCarouselSkeleton />}>
          <ChartCarouselWrapper patientId={patientId} />
        </Suspense>

        {/* Record List */}
        <Suspense fallback={<RecordListSkeleton />}>
          <RecordListWrapper patientId={patientId} />
        </Suspense>
      </div>
    </ViewTransition>
  )
}

export default Patient
