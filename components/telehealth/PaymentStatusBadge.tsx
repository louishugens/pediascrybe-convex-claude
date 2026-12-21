"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"

const PAYMENT_CONFIG = {
  pending: { className: "border-yellow-500 text-yellow-700 bg-yellow-50" },
  paid: { className: "border-green-500 text-green-700 bg-green-50" },
  waived: { className: "border-blue-500 text-blue-700 bg-blue-50" },
}

export function PaymentStatusBadge({ status }: { status: "pending" | "paid" | "waived" }) {
  const t = useTranslations("telehealth")
  const config = PAYMENT_CONFIG[status]
  return (
    <Badge variant="outline" className={config.className}>
      {t(`payment.${status}`)}
    </Badge>
  )
}
