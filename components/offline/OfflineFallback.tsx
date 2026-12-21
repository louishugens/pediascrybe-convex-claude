'use client'

import { useTranslations } from "next-intl"
import { WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface OfflineFallbackProps {
  onNavigate: (route: string) => void
}

export function OfflineFallback({ onNavigate }: OfflineFallbackProps) {
  const t = useTranslations("offline")
  const tCommon = useTranslations("common")
  return (
    <div className="flex flex-col items-center justify-center w-full h-full gap-4 py-12">
      <div className="flex items-center justify-center h-12 w-12 rounded-full bg-amber-100">
        <WifiOff className="h-6 w-6 text-amber-600" />
      </div>
      <h2 className="font-semibold text-lg">{t("fallback.title")}</h2>
      <p className="text-sm text-muted-foreground text-center max-w-md">
        {t("fallback.description")}
      </p>
      <div className="flex gap-3">
        <Button variant="default" size="sm" onClick={() => onNavigate('/user')}>
          {tCommon("dashboard")}
        </Button>
        <Button variant="outline" size="sm" onClick={() => onNavigate('/user/patients')}>
          {t("fallback.patients")}
        </Button>
        <Button variant="outline" size="sm" onClick={() => onNavigate('/user/profile')}>
          {t("fallback.profile")}
        </Button>
      </div>
    </div>
  )
}
