import { CommonConditionsChart } from '@/components/dashboard/charts/CommonConditionsChart'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'
import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'

export default async function CommonConditionsContainer() {
  return (
    <ViewTransition>
      <Suspense fallback={<CommonConditionsSkeleton />}>
        <CommonConditionsContent/>
      </Suspense>
    </ViewTransition>
  )
}

async function CommonConditionsContent() {
  // Same rows and order as getAppointments, only the fields the chart reads.
  const appointments = await fetchAuthQuery(api.appointments.listFindingsByDoctor, {})
  
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.conditionsTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.conditionsDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <CommonConditionsChart appointments={appointments} />
      </CardContent>
    </Card>
  )
}

function CommonConditionsSkeleton() {
  const conditions = [1, 2, 3, 4, 5]
  const barWidths = ["w-4/5", "w-3/5", "w-2/5", "w-1/3", "w-1/4"]
  
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.conditionsTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.conditionsDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full flex flex-col justify-center gap-4 p-4">
          {conditions.map((condition, index) => (
            <div key={condition} className="flex items-center gap-4">
              <span className="text-xs text-muted-foreground font-medium w-32 text-left truncate">
                <DashboardText id="charts.conditionPlaceholder" values={{ number: condition }} />
              </span>
              <Skeleton className={`h-8 ${barWidths[index]} rounded bg-primary/20`} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
