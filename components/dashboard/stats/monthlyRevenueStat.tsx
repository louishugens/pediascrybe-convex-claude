import { fetchAuthQuery } from '@/lib/auth-server'
import { api } from '@/convex/_generated/api'
import { Card, CardContent, CardTitle, CardHeader, CardFooter } from '@/components/ui/card'
import { TrendingUp } from 'lucide-react'
import { DashboardText } from '@/components/dashboard/dashboard-text'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ViewTransition } from 'react'
import { formatCurrency } from '@/utils/currency'

export default async function MonthlyRevenueStat() {
  return (
    <Card className="glass card-hover">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium"><DashboardText id="stats.monthlyRevenue.title" /></CardTitle>
        <TrendingUp className="h-4 w-4 text-primary" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-primary">
          <ViewTransition>
            <Suspense fallback={<Skeleton className="h-8 w-8 rounded-full color-primary" />}>
              <MonthlyRevenueStatContent />
            </Suspense>
          </ViewTransition>
        </div>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground italic"><DashboardText id="stats.monthlyRevenue.description" /></p>
      </CardFooter>
    </Card>
  )
}

async function MonthlyRevenueStatContent() {
  // The query resolves the doctor from the session: no extra round trip.
  const { revenue, currency } = await fetchAuthQuery(api.appointments.getMonthlyRevenue, {})
  return formatCurrency(revenue, currency)
}

