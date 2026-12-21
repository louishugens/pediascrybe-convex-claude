"use client"

// Client component: the labels come from the messages already in the browser,
// so this fallback needs no request data and stays in the App Shell.
import { useTranslations } from "next-intl"
import { Skeleton } from "@/components/ui/skeleton"

const AppointmentPageSkeleton = () => {
  const t = useTranslations("appointments.detail")
  return (
    <div className='py-4'>
      <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 text-sm text-slate-900">
        <div className="flex flex-row justify-between">
          <div className="flex flex-col">
            <div className='flex items-center gap-2'>
              <span className='text-primary'>{t("recordOf")}</span>
              <Skeleton className="h-5 w-40" />
            </div>
          </div>
          <div className="flex flex-row justify-start gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-4" />
          </div>
        </div>

        <div className="grid gap-x-8 gap-y-4 grid-cols-3 mt-4 mb-4">
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("serviceType")}</span>
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("cost")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("height")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("weight")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("head")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("arm")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("thorax")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("sao2")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("temperature")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("pulse")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("respiratory")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("systolic")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold">{t("diastolic")}</span>
            <Skeleton className="h-4 w-16" />
          </div>
        </div>

        <div className="grid gap-x-8 gap-y-4 grid-cols-2 mt-8">
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("motif")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
          </div>
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("findings")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
          </div>
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("otherRemarks")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
          </div>
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("prescription")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
            <div className="mt-1 flex flex-row justify-between">
              <Skeleton className="h-8 w-24 rounded-full self-end mt-2" />
              <Skeleton className="h-8 w-20 rounded-full self-end mt-2" />
            </div>
          </div>
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("labExams")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
            <div className="mt-1 flex flex-row justify-between">
              <Skeleton className="h-8 w-24 rounded-full self-end mt-2" />
              <Skeleton className="h-8 w-20 rounded-full self-end mt-2" />
            </div>
          </div>
          <div className="flex flex-col">
            <p className="font-semibold mb-2">{t("recommendations")}</p>
            <Skeleton className="w-full h-40 rounded-md" />
            <div className="mt-1 flex flex-row justify-between">
              <Skeleton className="h-8 w-24 rounded-full self-end mt-2" />
            </div>
          </div>
        </div>

        <div className="mt-8">
          <div className="flex flex-row items-center justify-between">
            <p className="font-semibold">{t("uploadedFiles")}</p>
            <Skeleton className="h-8 w-28 rounded-full" />
          </div>
          <div className="flex flex-row w-full h-auto items-end gap-4 mt-2">
            <Skeleton className="h-24 w-24 rounded-md" />
            <Skeleton className="h-24 w-24 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default AppointmentPageSkeleton
