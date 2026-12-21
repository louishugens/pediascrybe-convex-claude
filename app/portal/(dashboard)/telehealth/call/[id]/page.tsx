"use client"

import { useTranslations } from "next-intl"
import { use } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { VideoRoom } from "@/components/telehealth/VideoRoom"

import PortalTelehealthCallSkeleton from "@/components/skeletons/portal-telehealth-call-skeleton"
export default function PatientCallPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("portal")
  const { id } = use(params)
  const appointment = useQuery(api.telehealth.getById, {
    id: id as Id<"telehealthAppointments">,
  })

  if (appointment === undefined) {
    return <PortalTelehealthCallSkeleton />
  }

  if (!appointment) {
    return (
      <div className="text-center py-20">
        <h1 className="text-2xl font-bold mb-2">{t("telehealth.notFoundTitle")}</h1>
        <p className="text-muted-foreground">{t("telehealth.notFoundDescription")}</p>
      </div>
    )
  }

  return <VideoRoom appointment={appointment} />
}
