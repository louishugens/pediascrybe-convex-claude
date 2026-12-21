import { DailyRevenueChart } from './DailyRevenueChart'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'
import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'

export default async function DailyRevenueContainer() {
  return (
    <ViewTransition>
      <Suspense fallback={<DailyRevenueSkeleton />}>
        <DailyRevenueContent />
      </Suspense>
    </ViewTransition>
  )
}

async function DailyRevenueContent() {
  // Fetch all data (yearToDate: false) and let the client-side handle filtering.
  // The query resolves the doctor from the session: no extra round trip.
  const data = await fetchAuthQuery(api.appointments.getDailyRevenueData, {
    yearToDate: false
  })
  return <DailyRevenueChart data={data} />
}

function DailyRevenueSkeleton() {
  return (
    <Card className="glass card-hover">
      <CardHeader>
        <CardTitle className="text-sm font-bold"><DashboardText id="charts.revenueTitle" /></CardTitle>
        <CardDescription><DashboardText id="charts.revenueDescription" /></CardDescription>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[300px] w-full" />
      </CardContent>
    </Card>
  )
}
