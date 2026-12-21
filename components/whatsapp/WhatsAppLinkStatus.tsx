'use client'

import { useTranslations } from "next-intl"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { Smartphone, Clock, WifiOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface WhatsAppLinkStatusProps {
  status: 'unlinked' | 'pending' | 'active'
  phoneNumber?: string
  linkedAt?: number
}

export function WhatsAppLinkStatus({
  status,
  phoneNumber,
  linkedAt,
}: WhatsAppLinkStatusProps) {
  const t = useTranslations("settings")
  const { formatDate } = useLocaleFormat()
  if (status === 'active') {
    return (
      <div className="flex flex-col gap-1">
        <Badge className="bg-green-100 text-green-700 hover:bg-green-100 w-fit gap-1.5 px-3 py-1.5 text-sm font-medium">
          <Smartphone className="w-3.5 h-3.5" />
          {phoneNumber ?? t('whatsapp.status.linked')}
        </Badge>
        {linkedAt && (
          <p className="text-xs text-muted-foreground pl-1">
            {t('whatsapp.status.linkedOn', { date: formatDate(linkedAt, 'PP') })}
          </p>
        )}
      </div>
    )
  }

  if (status === 'pending') {
    return (
      <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 w-fit gap-1.5 px-3 py-1.5 text-sm font-medium">
        <Clock className="w-3.5 h-3.5" />
        {t("whatsapp.status.pending")}
      </Badge>
    )
  }

  return (
    <Badge
      variant="secondary"
      className="w-fit gap-1.5 px-3 py-1.5 text-sm font-medium text-muted-foreground"
    >
      <WifiOff className="w-3.5 h-3.5" />
      {t("whatsapp.status.unlinked")}
    </Badge>
  )
}
