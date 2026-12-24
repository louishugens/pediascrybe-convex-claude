import { Suspense } from "react"
import AppShellSkeleton from "@/components/skeletons/app-shell-skeleton"
import { AppSidebar } from "@/components/app-sidebar"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { LocaleSwitcher } from "@/components/locale/locale-switcher"
import { ClientAuthBoundary } from "@/lib/auth-client"
import { BreadcrumbNav } from "@/components/breadcrumb-nav"
import { SubscriptionGuardProvider } from "@/hooks/use-subscription-guard"
import { SubscriptionDialog } from "@/components/subscription-dialog"
import { SubscriptionBanner } from "@/components/subscription-banner"
import { SubscriptionSync } from "@/components/subscription-sync"
import { DoctorRoleGuard } from "@/components/doctor-role-guard"
import { SyncStatusProvider } from "@/lib/offline/context/SyncStatusProvider"
import { NetworkStatusBanner } from "@/components/offline/NetworkStatusBanner"
import { OfflineCacheInitializer } from "@/components/offline/OfflineCacheInitializer"
import { InstallPrompt } from "@/components/pwa/InstallPrompt"
import { OfflineContentGuard } from "@/components/offline/OfflineContentGuard"
import { DraftsSync } from "@/components/drafts/drafts-sync"
import { UnsavedChangesGuard } from "@/components/unsaved-changes-guard"
import { OfflineRouteProvider } from "@/lib/offline/context/OfflineRouteContext"

interface LayoutProps {
  children: React.ReactNode
}

const Layout = ({ children }: LayoutProps) => {
  // The outer boundary only matters on a first load of a dynamic route: the
  // sidebar and breadcrumb read usePathname, which is request data there, so
  // that load paints the full app-shell skeleton. On client navigations the
  // layout stays mounted and only the page slot re-renders, through
  // app/user/loading.tsx and each route's own loading.tsx / Suspense
  // fallbacks (the instant App Shell).
  return (
    <Suspense fallback={<AppShellSkeleton rows={9} />}>
      <ClientAuthBoundary>
        <DoctorRoleGuard>
        <SyncStatusProvider>
          <OfflineCacheInitializer />
          <DraftsSync />
        <SubscriptionGuardProvider>
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset>
            <OfflineRouteProvider>
            <UnsavedChangesGuard />
            <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden px-4">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <Separator orientation="vertical" className="mr-2 h-4 my-auto" />
                <BreadcrumbNav />
              </div>
              <div className="flex shrink-0 items-center gap-1 px-4">
                <LocaleSwitcher />
              </div>
            </header>
            <InstallPrompt />
            <SubscriptionBanner />
            <NetworkStatusBanner />
            <div className="flex-1 p-4 overflow-x-clip">
              <OfflineContentGuard>
                {children}
              </OfflineContentGuard>
            </div>
            </OfflineRouteProvider>
            </SidebarInset>
            <SubscriptionDialog />
            {/* Reads useSearchParams: only this leaf waits for the URL */}
            <Suspense fallback={null}>
              <SubscriptionSync />
            </Suspense>
          </SidebarProvider>
        </SubscriptionGuardProvider>
        </SyncStatusProvider>
        </DoctorRoleGuard>
      </ClientAuthBoundary>
    </Suspense>
  )
}

export default Layout
