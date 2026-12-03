import { Skeleton } from "@/components/ui/skeleton"

// Sidebar column of the doctor shell (logo block, nav rows, user block).
// Fixed 16rem like SidebarProvider's default — the CSS variable the real
// sidebar uses does not exist outside the provider.
export function SidebarColumnSkeleton({ rows = 9 }: { rows?: number }) {
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r bg-sidebar">
      <div className="flex h-16 items-center gap-2 px-4">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <div className="flex-1 space-y-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <div className="flex-1 space-y-2 p-4">
        <Skeleton className="h-3 w-20 mb-3" />
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full rounded-md" />
        ))}
      </div>
      <div className="p-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <div className="flex-1 space-y-1">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      </div>
    </aside>
  )
}

// Top bar: sidebar trigger, separator, breadcrumb trail; bell + locale pill.
export function HeaderBarSkeleton() {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background px-4">
      <div className="flex items-center gap-2">
        <Skeleton className="h-7 w-7 rounded-md" />
        <Skeleton className="h-4 w-px" />
        <Skeleton className="h-4 w-36" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
    </header>
  )
}

// Neutral page body for when the route's own skeleton is not known yet.
export function GenericPageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}

// Whole doctor shell: sidebar + header + a page body. Used as the layout's
// fallback so a first load never paints the sidebar rows across the page.
export default function AppShellSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full">
      <SidebarColumnSkeleton />
      <div className="flex min-w-0 flex-1 flex-col">
        <HeaderBarSkeleton />
        <div className="flex-1 p-4">{children ?? <GenericPageSkeleton />}</div>
      </div>
    </div>
  )
}
