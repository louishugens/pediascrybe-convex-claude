"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TelehealthAppointmentCard } from "@/components/telehealth/TelehealthAppointmentCard"
import { RescheduleDialog } from "@/components/telehealth/RescheduleDialog"
import { Video, CalendarCheck, History, Clock } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"
import { Id } from "@/convex/_generated/dataModel"

import TelehealthAppointmentsSkeleton, { TelehealthAppointmentCardsSkeleton } from "@/components/skeletons/telehealth-appointments-skeleton"
export default function DoctorTelehealthAppointmentsPage() {
  const t = useTranslations("telehealth")
  const tCommon = useTranslations("common")
  const upcoming = useQuery(api.telehealth.getDoctorUpcoming)
  const history = useQuery(api.telehealth.getDoctorHistory)
  const confirmMutation = useMutation(api.telehealth.confirm)
  const cancelMutation = useMutation(api.telehealth.cancel)
  const markPaymentMutation = useMutation(api.telehealth.markPayment)
  const markNoShowMutation = useMutation(api.telehealth.markNoShow)

  const [rescheduleApt, setRescheduleApt] = useState<{ id: Id<"telehealthAppointments">; doctorId: Id<"doctors"> } | null>(null)

  if (upcoming === undefined) {
    return <TelehealthAppointmentsSkeleton />
  }

  const pending = upcoming?.filter((a) => a.status === "requested") || []
  const confirmed = upcoming?.filter((a) => ["confirmed", "rescheduled"].includes(a.status)) || []

  const handleConfirm = async (id: Id<"telehealthAppointments">) => {
    try {
      await confirmMutation({ id })
      toast.success(t("toast.confirmed"))
    } catch {
      toast.error(t("toast.actionFailed"))
    }
  }

  const handleCancel = async (id: Id<"telehealthAppointments">) => {
    try {
      await cancelMutation({ id })
      toast.success(t("toast.cancelled"))
    } catch {
      toast.error(t("toast.actionFailed"))
    }
  }

  const handleMarkPaid = async (id: Id<"telehealthAppointments">) => {
    try {
      await markPaymentMutation({ id, paymentStatus: "paid" })
      toast.success(t("toast.markedPaid"))
    } catch {
      toast.error(t("toast.actionFailed"))
    }
  }

  const handleWaive = async (id: Id<"telehealthAppointments">) => {
    try {
      await markPaymentMutation({ id, paymentStatus: "waived" })
      toast.success(t("toast.paymentWaived"))
    } catch {
      toast.error(t("toast.actionFailed"))
    }
  }

  const handleNoShow = async (id: Id<"telehealthAppointments">) => {
    try {
      await markNoShowMutation({ id })
      toast.success(t("toast.markedNoShow"))
    } catch {
      toast.error(t("toast.actionFailed"))
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Video className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{t("appointments.title")}</h1>
          <p className="text-muted-foreground">{t("appointments.description")}</p>
        </div>
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending" className="gap-1.5">
            <Clock className="h-4 w-4" />
            {t("appointments.tabPending", { count: pending.length })}
          </TabsTrigger>
          <TabsTrigger value="upcoming" className="gap-1.5">
            <CalendarCheck className="h-4 w-4" />
            {t("appointments.tabUpcoming", { count: confirmed.length })}
          </TabsTrigger>
          <TabsTrigger value="past" className="gap-1.5">
            <History className="h-4 w-4" />
            {t("appointments.tabPast")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4 mt-4">
          {pending.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">{t("appointments.emptyPending")}</p>
          ) : (
            pending.map((apt) => (
              <TelehealthAppointmentCard
                key={apt._id}
                appointment={apt}
                role="doctor"
                actions={
                  <>
                    <Button size="sm" onClick={() => handleConfirm(apt._id as Id<"telehealthAppointments">)}>
                      {tCommon("confirm")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRescheduleApt({ id: apt._id as Id<"telehealthAppointments">, doctorId: apt.doctorId as Id<"doctors"> })}
                    >
                      {t("appointments.reschedule")}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleCancel(apt._id as Id<"telehealthAppointments">)}>
                      {t("appointments.decline")}
                    </Button>
                  </>
                }
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="upcoming" className="space-y-4 mt-4">
          {confirmed.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">{t("appointments.emptyUpcoming")}</p>
          ) : (
            confirmed.map((apt) => (
              <TelehealthAppointmentCard
                key={apt._id}
                appointment={apt}
                role="doctor"
                actions={
                  <>
                    {apt.paymentStatus === "pending" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleMarkPaid(apt._id as Id<"telehealthAppointments">)}>
                          {t("appointments.markPaid")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleWaive(apt._id as Id<"telehealthAppointments">)}>
                          {t("appointments.waive")}
                        </Button>
                      </>
                    )}
                    {apt.status === "confirmed" && (apt.paymentStatus === "paid" || apt.paymentStatus === "waived") && (
                      <Button size="sm" asChild>
                        <Link href={`/user/telehealth/call/${apt._id}` as any}>
                          <Video className="h-4 w-4 mr-1" />
                          {t("appointments.joinCall")}
                        </Link>
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => handleNoShow(apt._id as Id<"telehealthAppointments">)}>
                      {t("appointments.noShow")}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleCancel(apt._id as Id<"telehealthAppointments">)}>
                      {t("appointments.cancelAppointment")}
                    </Button>
                  </>
                }
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="past" className="space-y-4 mt-4">
          {history === undefined ? (
            <TelehealthAppointmentCardsSkeleton count={2} />
          ) : history.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">{t("appointments.emptyPast")}</p>
          ) : (
            history.map((apt) => (
              <TelehealthAppointmentCard
                key={apt._id}
                appointment={apt}
                role="doctor"
              />
            ))
          )}
        </TabsContent>
      </Tabs>

      {rescheduleApt && (
        <RescheduleDialog
          open={!!rescheduleApt}
          onOpenChange={(open) => !open && setRescheduleApt(null)}
          appointmentId={rescheduleApt.id}
          doctorId={rescheduleApt.doctorId}
        />
      )}
    </div>
  )
}
