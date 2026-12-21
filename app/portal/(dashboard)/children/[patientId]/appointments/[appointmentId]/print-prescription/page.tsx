"use client"

import { useTranslations } from "next-intl"
import { useParams } from "next/navigation"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import Print from "@/components/print"

import PrintPrescriptionSkeleton from "@/components/skeletons/print-prescription-skeleton"
export default function PortalPrintPrescriptionPage() {
  const t = useTranslations("portal")
  const params = useParams()
  const patientId = params.patientId as Id<"patients">
  const appointmentId = params.appointmentId as Id<"appointments">

  const appointment = useQuery(api.portal.getAppointmentDetail, { patientId, appointmentId })
  const patient = useQuery(api.portal.getPatientDetails, { patientId })
  const doctor = useQuery(api.portal.getPatientDoctor, { patientId })

  if (appointment === undefined || patient === undefined || doctor === undefined) {
    return <PrintPrescriptionSkeleton />
  }

  if (!appointment || !patient || !doctor) {
    return <div className="text-center py-20 text-muted-foreground">{t("visits.dataNotFound")}</div>
  }

  return (
    <Print
      appointment={appointment}
      patient={patient}
      doctor={doctor}
      exams={false}
      backUrl={`/portal/children/${patientId}/appointments/${appointmentId}`}
    />
  )
}
