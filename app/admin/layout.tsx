import { Suspense } from "react"
import AppShellSkeleton, { GenericPageSkeleton } from "@/components/skeletons/app-shell-skeleton"
import { AdminRoleGuard } from "@/components/admin/admin-role-guard"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { LocaleSwitcher } from "@/components/locale/locale-switcher"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { ClientAuthBoundary } from "@/lib/auth-client"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton rows={6} />}>
      <ClientAuthBoundary>
        <AdminRoleGuard>
          <SidebarProvider>
            <AdminSidebar />
            <SidebarInset>
              <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background px-4">
                <div className="flex items-center gap-2">
                  <SidebarTrigger className="-ml-1 shrink-0" />
                  <Separator orientation="vertical" className="mr-2 h-4 my-auto" />
                </div>
                <LocaleSwitcher />
              </header>
              {/* contain-inline-size: a wide table scrolls in its own wrapper
                  instead of stretching the page. */}
              <div className="mx-auto w-full max-w-6xl flex-1 p-4 contain-inline-size">
                <Suspense fallback={<GenericPageSkeleton />}>{children}</Suspense>
              </div>
            </SidebarInset>
          </SidebarProvider>
        </AdminRoleGuard>
      </ClientAuthBoundary>
    </Suspense>
  )
}
