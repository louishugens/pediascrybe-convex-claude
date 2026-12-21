import { Montserrat, Inter, Figtree } from 'next/font/google'
import  '@/css/globals.css'
import { AnalyticsWrapper } from '@/components/analytics';
// import GA from '@/components/googleAnalytics';
import type { Metadata } from 'next'
import { SpeedInsights } from "@vercel/speed-insights/next"
import { ConvexClientProvider } from '@/components/ConvexClientProvider';
import { Toaster } from 'sonner';
import { cn } from "@/lib/utils";
import { Suspense } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { LangSync } from '@/components/locale/lang-sync';
import { HTML_LANG_SCRIPT } from '@/lib/i18n/config';

const figtree = Figtree({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: 'Pediatric Care, Elevated by AI Integration | Pediascrybe',
  description: 'Tailored for dedicated pediatricians, Pediascrybe streamlines patient data management like never before. Harness the power of advanced AI integration to elevate your practice. Experience efficiency and precision like never before.',
  metadataBase: new URL('https://www.pediascrybe.com'),
  manifest: '/manifest.json',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Pediatric Care, Elevated by AI Integration | Pediascrybe',
    description: 'Tailored for dedicated pediatricians, Pediascrybe streamlines patient data management like never before. Harness the power of advanced AI integration to elevate your practice. Experience efficiency and precision like never before.',
  },
  other: {
    'theme-color': '#6C3BF4',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Pediascrybe',
  },
  icons: {
    apple: '/icons/icon-192.png',
  },
}


const montserrat = Montserrat({
  subsets: ['latin']
})


// Reads the locale (cookie, then Accept-Language) through the next-intl
// request config. Request data must sit inside <Suspense> under
// cacheComponents, so the provider lives here and not on <html>.
async function IntlShell({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()])
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <LangSync />
      <ConvexClientProvider>
        {children}
      </ConvexClientProvider>
    </NextIntlClientProvider>
  )
}

export default function RootLayout({children}) {
  // <html lang> stays "en" in the prerendered shell (the root layout cannot
  // read cookies outside <Suspense>). HTML_LANG_SCRIPT corrects it before
  // the first paint, from the locale cookie or the browser languages, and
  // LangSync keeps it right after a language switch. suppressHydrationWarning
  // tells React to accept the corrected attribute.
  return (
    <html lang="en" suppressHydrationWarning className={cn(montserrat.className, figtree.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HTML_LANG_SCRIPT }} />
      </head>
      <body className='min-h-screen bg-background font-sans antialiased' >
        <Suspense fallback={null}>
          <IntlShell>
            <div className='flex-1'>{children}</div>
          </IntlShell>
        </Suspense>
        <Toaster richColors position="top-center" />
        <AnalyticsWrapper />
        <SpeedInsights />
      </body>
    </html>
  )
}
