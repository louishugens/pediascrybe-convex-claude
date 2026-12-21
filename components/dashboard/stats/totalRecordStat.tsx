import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'
import { Card, CardContent, CardTitle, CardHeader, CardFooter } from '@/components/ui/card'
import { Stethoscope } from 'lucide-react'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'


export default async function TotalRecordStat() {
  return (
    <Card className="glass card-hover">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium"><DashboardText id="stats.totalRecords.title" /></CardTitle>
        <Stethoscope className="h-4 w-4 text-primary" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-primary">
          <ViewTransition>
            <Suspense fallback={<Skeleton className="h-8 w-8 rounded-full color-primary" />}>
              <TotalRecordStatContent />
            </Suspense>
          </ViewTransition>
        </div>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="stats.totalRecords.description" /></p>
      </CardFooter>
    </Card>
  )
}

async function TotalRecordStatContent() {
  // Count only: the query no longer sends every appointment to the server.
  return await fetchAuthQuery(api.appointments.countByDoctor, {})
}
