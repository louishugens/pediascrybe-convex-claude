'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { WifiOff, RefreshCw, AlertTriangle, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslations } from 'next-intl'

export default function Error({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  const [isOffline, setIsOffline] = useState(false)
  const router = useRouter()
  const t = useTranslations('shell.errors')
  const tCommon = useTranslations('common')

  useEffect(() => {
    setIsOffline(!navigator.onLine)

    const goOffline = () => setIsOffline(true)
    const goOnline = () => {
      setIsOffline(false)
      reset()
    }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [reset])

  useEffect(() => {
    if (error) {
      console.error(error.message || error)
    }
  }, [error])

  if (isOffline) {
    return (
      <div className="flex items-center justify-center w-full min-h-[60vh]">
        <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-8 max-w-sm w-full text-center space-y-4">
          <div className="flex items-center justify-center h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-950/30 mx-auto">
            <WifiOff className="h-6 w-6 text-amber-600" />
          </div>
          <div>
            <h2 className="font-semibold text-lg text-foreground">{t('offlineTitle')}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {t('offlineBody')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => reset()} className="rounded-full">
            <RefreshCw className="h-4 w-4 mr-2" />
            {tCommon('retry')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center w-full min-h-[60vh]">
      <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-8 max-w-md w-full text-center space-y-5">
        <div className="flex items-center justify-center h-12 w-12 rounded-full bg-destructive/10 mx-auto">
          <AlertTriangle className="h-6 w-6 text-destructive" />
        </div>
        <div>
          <h2 className="font-semibold text-lg text-foreground">{t('genericTitle')}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {t('genericBody')}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push('/user')} className="rounded-full">
            <ArrowLeft className="h-4 w-4 mr-2" />
            {tCommon('dashboard')}
          </Button>
          <Button size="sm" onClick={() => reset()} className="rounded-full">
            <RefreshCw className="h-4 w-4 mr-2" />
            {tCommon('tryAgain')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t.rich('support', {
            link: (chunks) => (
              <a className="text-primary hover:underline" href="mailto:admin@pediascrybe.com">{chunks}</a>
            ),
          })}
        </p>
      </div>
    </div>
  )
}
