import React, { Suspense, ViewTransition } from 'react'
import { getTranslations } from 'next-intl/server'
import AppointmentPageComponent from '@/components/appointmentPageComponent'
import AppointmentPageSkeleton from '@/components/appointment-page-skeleton'
import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'

type Params = Promise<{ patientId: string, appointmentId: string }>

const AppointmentPage = async (props: { params: Params }) => {
  return (
    <ViewTransition>
      <Suspense fallback={<AppointmentPageSkeleton />}>
        <AppointmentPageContainer params={props.params} />
      </Suspense>
    </ViewTransition>
  )
}

export default AppointmentPage

async function AppointmentPageContainer({ params }: { params: Params }) {
  const { patientId, appointmentId } = await params;

  const appointment = await fetchAuthQuery(api.appointments.getAppointmentWithFiles, {
    appointmentId: appointmentId as Id<"appointments">
  })

  if (!appointment) {
    const t = await getTranslations('appointments.detail')
    return <div>{t('notFound')}</div>
  }

  return (
    <AppointmentPageComponent appointment={appointment} patientId={patientId as Id<"patients">} />
  )
}

// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
