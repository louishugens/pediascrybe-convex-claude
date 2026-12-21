import { getDashboardDemographics } from '@/lib/convex-data'
import { Card, CardContent, CardTitle, CardHeader, CardFooter } from '@/components/ui/card'
import { Users } from 'lucide-react'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'


export default async function TotalPatientStat() {
  return (
    <Card className="glass card-hover">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium"><DashboardText id="stats.totalPatients.title" /></CardTitle>
        <Users className="h-4 w-4 text-primary" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-primary">
          <ViewTransition>
            <Suspense fallback={<Skeleton className="h-8 w-8 rounded-full color-primary" />}>
              <PatientStatContent />
            </Suspense>
          </ViewTransition>
        </div>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="stats.totalPatients.description" /></p>
      </CardFooter>
    </Card>
  )
}

async function PatientStatContent() {
  // Same rows as patients.count; shared with the age and sex charts.
  const demographics = await getDashboardDemographics()
  return demographics.length
}