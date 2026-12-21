"use client"

import { useTranslations } from "next-intl"
import { useParams } from "next/navigation"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import Print from "@/components/print"

import PrintExamSkeleton from "@/components/skeletons/print-exam-skeleton"
export default function PortalPrintExamsPage() {
  const t = useTranslations("portal")
  const params = useParams()
  const patientId = params.patientId as Id<"patients">
  const appointmentId = params.appointmentId as Id<"appointments">

  const appointment = useQuery(api.portal.getAppointmentDetail, { patientId, appointmentId })
  const patient = useQuery(api.portal.getPatientDetails, { patientId })
  const doctor = useQuery(api.portal.getPatientDoctor, { patientId })

  if (appointment === undefined || patient === undefined || doctor === undefined) {
    return <PrintExamSkeleton />
  }

  if (!appointment || !patient || !doctor) {
    return <div className="text-center py-20 text-muted-foreground">{t("visits.dataNotFound")}</div>
  }

  return (
    <Print
      appointment={appointment}
      patient={patient}
      doctor={doctor}
      exams={true}
      backUrl={`/portal/children/${patientId}/appointments/${appointmentId}`}
    />
  )
}
