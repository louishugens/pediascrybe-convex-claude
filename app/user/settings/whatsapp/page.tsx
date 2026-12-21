'use client'

import { useTranslations } from "next-intl"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { useState } from 'react'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import {
  Smartphone,
  QrCode,
  Link2,
  Loader2,
  CheckCircle,
  MessageSquare,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { WhatsAppQRCode } from '@/components/whatsapp/WhatsAppQRCode'
import { WhatsAppLinkStatus } from '@/components/whatsapp/WhatsAppLinkStatus'
import { WhatsAppUnlinkButton } from '@/components/whatsapp/WhatsAppUnlinkButton'
import { Progress } from '@/components/ui/progress'
import Link from 'next/link'

import WhatsAppSettingsSkeleton from "@/components/skeletons/whatsapp-settings-skeleton"
export default function WhatsAppSettingsPage() {
  const t = useTranslations("settings")
  const { formatDate } = useLocaleFormat()
  const [isLinking, setIsLinking] = useState(false)
  const [isUnlinking, setIsUnlinking] = useState(false)

  const linkStatus = useQuery(api.whatsappLinks.getLinkStatus)
  const usageWithLimits = useQuery(api.usage.getUsageWithLimits, {})
  const subscriptionDetails = useQuery(api.subscriptions.getCurrentSubscriptionDetails)
  const generateLinkToken = useMutation(api.whatsappLinks.generateLinkToken)
  const unlinkWhatsApp = useMutation(api.whatsappLinks.unlinkWhatsApp)

  const handleLink = async () => {
    setIsLinking(true)
    try {
      await generateLinkToken()
      toast.success(t('whatsapp.toast.qrGenerated'))
    } catch (error) {
      console.error('Failed to generate link token:', error)
      toast.error(t('whatsapp.toast.qrFailed'))
    } finally {
      setIsLinking(false)
    }
  }

  const handleUnlink = async () => {
    setIsUnlinking(true)
    try {
      await unlinkWhatsApp()
      toast.success(t('whatsapp.toast.unlinked'))
    } catch (error) {
      console.error('Failed to unlink WhatsApp:', error)
      toast.error(t('whatsapp.toast.unlinkFailed'))
    } finally {
      setIsUnlinking(false)
    }
  }

  if (linkStatus === undefined) {
    return <WhatsAppSettingsSkeleton />
  }

  const status = linkStatus?.status ?? 'unlinked'
  const isActive = status === 'active'
  const isPending = status === 'pending'
  const isUnlinked = status === 'unlinked'

  const tier = subscriptionDetails?.tier
  const isEssentials = tier === 'essentials'
  const trialUsed = usageWithLimits?.usage.whatsappTrialUsed ?? 0
  const trialLimit = (usageWithLimits?.limits as any)?.whatsappTrial ?? 10
  const trialRemaining = Math.max(0, trialLimit - trialUsed)
  const trialPct = trialLimit > 0 ? Math.min(100, Math.round((trialUsed / trialLimit) * 100)) : 0

  const msgUsed = usageWithLimits?.usage.whatsappMessagesUsed ?? 0
  const msgLimit = (usageWithLimits?.limits as any)?.whatsappMessages ?? 0
  const msgPct = msgLimit > 0 ? Math.min(100, Math.round((msgUsed / msgLimit) * 100)) : 0

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('whatsapp.title')}</h1>
        <p className="text-muted-foreground">
          {t("whatsapp.description")}
        </p>
      </div>

      {/* Usage / Trial Banner */}
      {usageWithLimits && tier && (
        isEssentials ? (
          <Card className={cn(trialRemaining === 0 && 'border-amber-300 bg-amber-50')}>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                {t("whatsapp.trial.title")}
              </CardTitle>
              <CardDescription>
                {t('whatsapp.trial.description', {
                  trialLimit,
                  messageLimit: ((subscriptionDetails as any)?.limits?.whatsappMessages) || 300,
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{t("whatsapp.trial.used")}</span>
                <span className="text-muted-foreground">{trialUsed} / {trialLimit}</span>
              </div>
              <Progress value={trialPct} className="h-2" />
              {trialRemaining === 0 && (
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-amber-700">
                    {t("whatsapp.trial.exhausted")}
                  </p>
                  <Button asChild size="sm">
                    <Link href="/user/pricing">{t('whatsapp.trial.upgrade')}</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                {t("whatsapp.usage.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{t("whatsapp.usage.sent")}</span>
                <span className="text-muted-foreground">{msgUsed} / {msgLimit}</span>
              </div>
              <Progress value={msgPct} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {t("whatsapp.usage.creditNote")}
              </p>
            </CardContent>
          </Card>
        )
      )}

      {/* Status Card */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
                  isActive
                    ? 'bg-green-100 text-green-600'
                    : isPending
                    ? 'bg-amber-100 text-amber-600'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <CardTitle>{t("whatsapp.connection.title")}</CardTitle>
                <CardDescription>
                  {isActive
                    ? t('whatsapp.connection.active')
                    : isPending
                    ? t('whatsapp.connection.pending')
                    : t('whatsapp.connection.unlinked')}
                </CardDescription>
              </div>
            </div>

            <div className="shrink-0">
              <WhatsAppLinkStatus
                status={status}
                phoneNumber={isActive && linkStatus ? (linkStatus as any).phoneNumber : undefined}
                linkedAt={isActive && linkStatus ? (linkStatus as any).linkedAt : undefined}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Active state */}
          {isActive && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-green-50 border border-green-100 flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-800">
                    {t("whatsapp.linked.title")}
                  </p>
                  <p className="text-sm text-green-700 mt-0.5">
                    {t("whatsapp.linked.description")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">{t("whatsapp.linked.number")}</p>
                  <p className="font-medium text-foreground mt-0.5">
                    {(linkStatus as { status: 'active'; phoneNumber: string }).phoneNumber}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">{t("whatsapp.linked.date")}</p>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatDate((linkStatus as { status: 'active'; linkedAt: number }).linkedAt, 'PPP')}
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <WhatsAppUnlinkButton
                  onUnlink={handleUnlink}
                  isLoading={isUnlinking}
                />
              </div>
            </div>
          )}

          {/* Pending state */}
          {isPending && (
            <div className="space-y-4">
              <WhatsAppQRCode
                token={(linkStatus as { status: 'pending'; linkToken: string; expiresAt: number }).linkToken}
                expiresAt={(linkStatus as { status: 'pending'; expiresAt: number }).expiresAt}
                onExpired={() => toast.info(t('whatsapp.toast.qrExpired'))}
                onRefresh={handleLink}
              />

              <div className="p-4 rounded-xl bg-muted/50 border space-y-2">
                <p className="text-sm font-medium text-foreground">{t("whatsapp.howTo.title")}</p>
                <ol className="text-sm text-muted-foreground space-y-1.5 list-decimal list-inside">
                  <li>{t.rich('whatsapp.howTo.step1', { strong: (chunks) => <strong>{chunks}</strong> })}</li>
                  <li>{t("whatsapp.howTo.step2")}</li>
                  <li>{t("whatsapp.howTo.step3")}</li>
                  <li>{t.rich('whatsapp.howTo.step4', { strong: (chunks) => <strong>{chunks}</strong> })}</li>
                </ol>
                <p className="text-xs text-muted-foreground/70 mt-2">
                  {t("whatsapp.howTo.note")}
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  onClick={handleLink}
                  disabled={isLinking}
                  className="text-muted-foreground gap-2"
                >
                  {isLinking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <QrCode className="w-4 h-4" />
                  )}
                  {t("whatsapp.regenerate")}
                </Button>
              </div>
            </div>
          )}

          {/* Unlinked state */}
          {isUnlinked && (
            <div className="flex flex-col items-center gap-6 py-4">
              <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center">
                <QrCode className="w-10 h-10 text-muted-foreground/50" />
              </div>
              <div className="text-center space-y-1">
                <p className="font-medium text-foreground">{t("whatsapp.unlinked.title")}</p>
                <p className="text-sm text-muted-foreground max-w-sm">
                  {t("whatsapp.unlinked.description")}
                </p>
              </div>
              <Button
                onClick={handleLink}
                disabled={isLinking}
                className="gap-2"
              >
                {isLinking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                {t('whatsapp.unlinked.action')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-primary" />
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold text-foreground">{t("whatsapp.about.title")}</h3>
              <p className="text-sm text-muted-foreground">
                {t("whatsapp.about.description")}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {(['patientLookup', 'drugReferences', 'clinicalGuidelines', 'appointmentInfo'] as const).map(
                  (tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="text-xs font-normal"
                    >
                      {t(`whatsapp.about.tags.${tag}`)}
                    </Badge>
                  )
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
