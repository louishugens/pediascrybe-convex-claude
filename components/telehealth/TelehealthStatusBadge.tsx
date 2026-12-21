"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"

const STATUS_CONFIG = {
  requested: { variant: "outline" as const, className: "border-yellow-500 text-yellow-700 bg-yellow-50" },
  confirmed: { variant: "outline" as const, className: "border-green-500 text-green-700 bg-green-50" },
  rescheduled: { variant: "outline" as const, className: "border-blue-500 text-blue-700 bg-blue-50" },
  completed: { variant: "outline" as const, className: "border-gray-500 text-gray-700 bg-gray-50" },
  cancelled: { variant: "outline" as const, className: "border-red-500 text-red-700 bg-red-50" },
  no_show: { variant: "outline" as const, className: "border-orange-500 text-orange-700 bg-orange-50" },
}

export function TelehealthStatusBadge({ status }: { status: keyof typeof STATUS_CONFIG }) {
  const t = useTranslations("telehealth")
  const config = STATUS_CONFIG[status]
  return (
    <Badge variant={config.variant} className={config.className}>
      {t(`status.${status}`)}
    </Badge>
  )
}
