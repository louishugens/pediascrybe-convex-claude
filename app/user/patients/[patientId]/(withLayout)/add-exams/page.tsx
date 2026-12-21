import AddExams from "@/components/addExams";
import { Suspense, ViewTransition } from 'react';
import GenericFormSkeleton from '@/components/skeletons/generic-form-skeleton';
import { fetchAuthQuery } from '@/lib/auth-server';
import { api } from '@/convex/_generated/api';
import { Id } from '@/convex/_generated/dataModel';
import { getTranslations } from 'next-intl/server';

type Params = Promise<{ patientId: string }>

const StandaloneAddExamsPage = async (props: { params: Params }) => {
  return (
    <ViewTransition>
      <Suspense fallback={<GenericFormSkeleton />}>
        <Container params={props.params} />
      </Suspense>
    </ViewTransition>
  )
}

export default StandaloneAddExamsPage

async function Container({ params }: { params: Params }) {
  const { patientId } = await params;

  const patient = await fetchAuthQuery(api.patients.getPatient, {
    patientId: patientId as Id<"patients">,
  });

  if (!patient) {
    const t = await getTranslations('labs');
    return <div>{t('patientNotFound')}</div>
  }

  return (
    <AddExams patient={patient} patientId={patientId} data-superjson />
  );
}
