"use client"

import { useTranslations } from "next-intl"
import { useParams } from "next/navigation"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { AppointmentTimeline } from "@/components/portal/appointment-timeline"

import PortalAppointmentsSkeleton from "@/components/skeletons/portal-appointments-skeleton"
export default function AppointmentsPage() {
  const t = useTranslations("portal")
  const params = useParams()
  const patientId = params.patientId as Id<"patients">

  const appointments = useQuery(api.portal.getPatientAppointments, { patientId })

  if (appointments === undefined) {
    return <PortalAppointmentsSkeleton />
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{t("visits.title")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("visits.count", { count: appointments.length })}
        </p>
      </div>

      <AppointmentTimeline appointments={appointments} patientId={patientId} />
    </div>
  )
}
