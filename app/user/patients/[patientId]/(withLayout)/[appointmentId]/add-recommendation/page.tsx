import AddRecommendation from '@/components/addRecommendation';
import { Suspense, ViewTransition } from 'react';
import { getTranslations } from 'next-intl/server';
import GenericFormSkeleton from '@/components/skeletons/generic-form-skeleton';
import { fetchAuthQuery } from '@/lib/auth-server';
import { api } from '@/convex/_generated/api';
import { Id } from '@/convex/_generated/dataModel';

type Params = Promise<{ patientId: string, appointmentId: string }>

const AddRecommendationPage = async (props: { params: Params }) => {
  return (
    <ViewTransition>
      <Suspense fallback={<GenericFormSkeleton />}>
        <AddRecommendationContainer params={props.params} />
      </Suspense>
    </ViewTransition>
  );
}

export default AddRecommendationPage

async function AddRecommendationContainer({ params }: { params: Params }) {
  const { patientId, appointmentId } = await params;

  const appointment = await fetchAuthQuery(api.appointments.getAppointment, { 
    appointmentId: appointmentId as Id<"appointments"> 
  });
  const patient = await fetchAuthQuery(api.patients.getPatientWithAppointments, { 
    patientId: patientId as Id<"patients"> 
  });

  if (!appointment || !patient) {
    const t = await getTranslations('appointments.edit');
    return <div>{t('recordNotFound')}</div>
  }

  return (
    <AddRecommendation appointment={appointment} patient={patient} patientId={patientId} data-superjson />
  );
}
