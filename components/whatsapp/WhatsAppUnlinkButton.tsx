'use client'

import { useTranslations } from "next-intl"
import { Unlink, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

interface WhatsAppUnlinkButtonProps {
  onUnlink: () => void
  isLoading?: boolean
}

export function WhatsAppUnlinkButton({
  onUnlink,
  isLoading = false,
}: WhatsAppUnlinkButtonProps) {
  const t = useTranslations("settings")
  const tCommon = useTranslations("common")
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={isLoading} className="gap-2">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Unlink className="w-4 h-4" />
          )}
          {t('whatsapp.unlink.action')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-red-100 text-red-600">
            <Unlink className="w-6 h-6" />
          </AlertDialogMedia>
          <AlertDialogTitle>{t("whatsapp.unlink.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("whatsapp.unlink.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onUnlink}>
            {t("whatsapp.unlink.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
