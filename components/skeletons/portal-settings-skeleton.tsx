import { Skeleton } from "@/components/ui/skeleton"

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/50 p-6 space-y-4">
      {children}
    </div>
  )
}

function SectionHeading({ width }: { width: string }) {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="h-4 w-4 rounded-full" />
      <Skeleton className={`h-5 ${width}`} />
    </div>
  )
}

function MutedRow() {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 p-3">
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-56 max-w-full" />
      </div>
      <Skeleton className="h-5 w-9 rounded-4xl shrink-0" />
    </div>
  )
}

// /portal/settings — profile, Scrybe Assist, email notifications, security
// link, account
const PortalSettingsSkeleton = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>

      <SectionCard>
        <SectionHeading width="w-20" />
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
      </SectionCard>

      <SectionCard>
        <SectionHeading width="w-32" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <MutedRow />
        <Skeleton className="h-9 w-full rounded-4xl" />
      </SectionCard>

      <SectionCard>
        <SectionHeading width="w-40" />
        <div className="space-y-3">
          <MutedRow />
          <MutedRow />
        </div>
        <Skeleton className="h-3 w-64 max-w-full" />
      </SectionCard>

      <SectionCard>
        <SectionHeading width="w-24" />
        <MutedRow />
      </SectionCard>

      <SectionCard>
        <SectionHeading width="w-24" />
        <Skeleton className="h-9 w-full rounded-4xl" />
      </SectionCard>
    </div>
  )
}

export default PortalSettingsSkeleton
