"use client"

import { useTranslations } from "next-intl"
import { Spinner } from "@/components/ui/spinner"
import { WeeklyScheduleEditor } from "@/components/telehealth/WeeklyScheduleEditor"
import { ExceptionsManager } from "@/components/telehealth/ExceptionsManager"
import { Video } from "lucide-react"

export default function TelehealthAvailabilityPage() {
  const t = useTranslations("telehealth")
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="flex items-center gap-3">
        <Video className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{t("availability.title")}</h1>
          <p className="text-muted-foreground">{t("availability.description")}</p>
        </div>
      </div>

      <WeeklyScheduleEditor />
      <ExceptionsManager />
    </div>
  )
}
