import { Suspense } from "react"
import { PortalSidebar } from "@/components/portal/portal-sidebar"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { LocaleSwitcher } from "@/components/locale/locale-switcher"
import { ClientAuthBoundary } from "@/lib/auth-client"
import { PortalBreadcrumbNav } from "@/components/portal/portal-breadcrumb-nav"
import { PortalRoleGuard } from "@/components/portal/portal-role-guard"
import { DraftDeviceClaim } from "@/components/drafts/drafts-sync"
import AppShellSkeleton, { GenericPageSkeleton } from "@/components/skeletons/app-shell-skeleton"

interface LayoutProps {
  children: React.ReactNode
}

const PortalLayout = ({ children }: LayoutProps) => {
  // Outer boundary: first load of a dynamic route only (usePathname in the
  // chrome). Client navigations keep the chrome mounted; only the page slot
  // suspends.
  return (
    <Suspense fallback={<AppShellSkeleton rows={4} />}>
      <ClientAuthBoundary>
        {/* A parent on the doctor's computer: wipe the unfinished work left there */}
        <DraftDeviceClaim />
        <PortalRoleGuard>
          <SidebarProvider>
            <PortalSidebar />
            <SidebarInset>
              <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden px-4">
                  <SidebarTrigger className="-ml-1 shrink-0" />
                  <Separator orientation="vertical" className="mr-2 h-4 my-auto" />
                  <PortalBreadcrumbNav />
                </div>
                <div className="flex shrink-0 items-center gap-1 px-4">
                  <LocaleSwitcher />
                </div>
              </header>
              <div className="flex-1 p-4 overflow-x-clip">
                <Suspense fallback={<GenericPageSkeleton />}>
                  {children}
                </Suspense>
              </div>
            </SidebarInset>
          </SidebarProvider>
        </PortalRoleGuard>
      </ClientAuthBoundary>
    </Suspense>
  )
}

export default PortalLayout
