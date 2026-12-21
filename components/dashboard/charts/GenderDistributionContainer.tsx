import { GenderDistributionChart } from '@/components/GenderDistributionChart'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'
import { getDashboardDemographics } from '@/lib/convex-data'

export default async function GenderDistributionContainer() {
  return (
    <ViewTransition>
      <Suspense fallback={<GenderDistributionSkeleton />}>
        <GenderDistributionContent/>
      </Suspense>
    </ViewTransition>
  )
}

async function GenderDistributionContent() {
  // Only birthdate and sex, shared with the other dashboard widgets.
  const patients = await getDashboardDemographics()
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.sexTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.sexDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <GenderDistributionChart patients={patients} />
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="charts.sexFooter" /></p>
      </CardFooter>
    </Card>
  )
}

function GenderDistributionSkeleton() {
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.sexTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.sexDescription" /></CardDescription>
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
        <p className="text-xs text-muted-foreground italic"><DashboardText id="charts.sexFooter" /></p>
      </CardFooter>
    </Card>
  )
}
