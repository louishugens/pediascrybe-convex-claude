import ReportList from "@/components/reportList";
import ReportsSkeleton from "@/components/skeletons/reports-skeleton";
import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { getTranslations } from "next-intl/server";

type Params = Promise<{ patientId: string }>

const ReportsPage = async (props: { params: Params }) => {
  return (
    <ViewTransition>
      <Suspense fallback={<ReportsSkeleton />}>
        <ReportsContainer params={props.params} />
      </Suspense>
    </ViewTransition>
  );
}

export default ReportsPage;

async function ReportsContainer({ params }: { params: Params }) {
  const { patientId } = await params;
  const t = await getTranslations("reports.list");

  const reports = await fetchAuthQuery(api.reports.listByPatient, { 
    patientId: patientId as Id<"patients"> 
  });
  
  return (
    <div className='h-full mb-4'>
      <div className='flex flex-row w-full h-auto gap-4'>
        <Link href={`/user/patients/${patientId}`} className="text-sm text-primary bg-muted rounded-full px-4 py-2 self-start">{t("leave")}</Link>
      </div>
      <div className="flex flex-row w-full justify-between items-center mt-4">
        <p className=' font-bold text-white'><span className=' text-primary'>{t("title")}</span></p>
        <Link
          className='self-end px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm'
          href={`/user/patients/${patientId}/reports/create-report`}>{t("create")}</Link>
      </div>
      <ReportList reports={reports} patientId={patientId} />
    </div>
  )
}

// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
