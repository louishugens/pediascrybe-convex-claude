import { ImmunizationStatusChart } from '@/components/dashboard/charts/ImmunizationStatusChart'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'
import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'

export default async function ImmunizationStatusContainer() {
  return (
    <ViewTransition>
      <Suspense fallback={<ImmunizationStatusSkeleton />}>
        <ImmunizationStatusContent/>
      </Suspense>
    </ViewTransition>
  )
}

async function ImmunizationStatusContent() {
  // Three counts computed on the server instead of every patient with every record.
  const counts = await fetchAuthQuery(api.patients.getImmunizationStatusCounts, {})

  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.immunizationTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.immunizationDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <ImmunizationStatusChart counts={counts} />
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="charts.immunizationFooter" /></p>
      </CardFooter>
    </Card>
  )
}

function ImmunizationStatusSkeleton() {
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.immunizationTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.immunizationDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex-1 flex items-center justify-center py-8">
          <div className="relative aspect-square max-h-[200px] w-full max-w-[200px]">
            <Skeleton className="h-full w-full rounded-full bg-primary/20" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Skeleton className="h-36 w-36 rounded-full bg-background" />
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="charts.immunizationFooter" /></p>
      </CardFooter>
    </Card>
  )
}
