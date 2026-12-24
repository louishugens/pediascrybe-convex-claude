import { Suspense } from 'react'
import { ViewTransition } from 'react'
import RecordListSkeleton from '@/components/skeletons/record-list-skeleton'
import ChartCarouselWrapper from '@/components/patient/chart-carousel-wrapper'
import RecordListWrapper from '@/components/patient/record-list-wrapper'
import ChartCarouselSkeleton from '@/components/patient/chart-carousel-skeleton'
import { PatientDraftsBanner } from '@/components/drafts/patient-drafts-banner'

type Params = Promise<{ patientId: string }>

// The params promise is awaited only inside each boundary, so the page frame
// and both skeletons are part of the prerendered App Shell: a click on a
// patient paints this frame at once while the data streams in.
async function ChartCarouselFor({ params }: { params: Params }) {
  const { patientId } = await params
  return <ChartCarouselWrapper patientId={patientId} />
}

async function RecordListFor({ params }: { params: Params }) {
  const { patientId } = await params
  return <RecordListWrapper patientId={patientId} />
}

async function DraftsBannerFor({ params }: { params: Params }) {
  const { patientId } = await params
  return <PatientDraftsBanner patientId={patientId} />
}

export const instant = true

export default function Patient({ params }: { params: Params }) {
  return (
    <ViewTransition>
      <div className="flex flex-col gap-6">
        {/* Unfinished work for this patient: nothing on screen when there is none */}
        <Suspense fallback={null}>
          <DraftsBannerFor params={params} />
        </Suspense>

        {/* Chart Carousel */}
        <Suspense fallback={<ChartCarouselSkeleton />}>
          <ChartCarouselFor params={params} />
        </Suspense>

        {/* Record List */}
        <Suspense fallback={<RecordListSkeleton />}>
          <RecordListFor params={params} />
        </Suspense>
      </div>
    </ViewTransition>
  )
}
