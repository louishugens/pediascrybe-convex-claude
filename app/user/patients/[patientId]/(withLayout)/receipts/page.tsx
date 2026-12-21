import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import ReceiptList from "@/components/receiptList";
import ReceiptsSkeleton from "@/components/skeletons/receipts-skeleton";
import { Suspense, ViewTransition } from "react";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

type Params = Promise<{ patientId: string }>

const ReceiptsPage = async (props: { params: Params }) => {
  return (
    <ViewTransition>
      <Suspense fallback={<ReceiptsSkeleton />}>
        <ReceiptsContainer params={props.params} />
      </Suspense>
    </ViewTransition>
  );
}

export default ReceiptsPage;

async function ReceiptsContainer({ params }: { params: Params }) {
  const { patientId } = await params;

  const receipts = await fetchAuthQuery(api.receipts.listByPatient, { 
    patientId: patientId as Id<"patients"> 
  });
  const t = await getTranslations("billing.receipts");
  const lang = await getLocale();

  return (
    <div className='h-full mb-4'>
      <div className='flex flex-row w-full h-auto gap-4'>
        <Link href={`/user/patients/${patientId}`} className="text-sm text-primary bg-muted rounded-full px-4 py-2 self-start">{t("leave")}</Link>
      </div>
      <div className="flex flex-row w-full justify-between mt-4">
        <p className=' font-bold text-white'><span className=' text-primary'>{t("listTitle")}</span></p>
        <Link
          className='self-end px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm'
          href={`/user/patients/${patientId}/receipts/create-receipt`}>{t("create")}</Link>
      </div>
      <ReceiptList receipts={receipts} patientId={patientId} lang={lang} />
    </div>
  );
}

// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
