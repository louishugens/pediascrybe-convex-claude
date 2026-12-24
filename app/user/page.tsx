import AgeDistributionContainer from "@/components/dashboard/charts/AgeDistributionContainer";
import GenderDistributionContainer from "@/components/dashboard/charts/GenderDistributionContainer";
import ImmunizationStatusContainer from "@/components/dashboard/charts/ImmunizationStatusContainer";
import CommonConditionsContainer from "@/components/dashboard/charts/CommonConditionsContainer";
import DailyRevenueContainer from "@/components/dashboard/charts/DailyRevenueContainer";
import { DashboardChartGate } from "@/components/dashboard/dashboard-chart-gate";
import { DashboardText } from "@/components/dashboard/dashboard-text";
import Greeter from "@/components/greeter";
import TotalPatientStat from "@/components/dashboard/stats/totalPatientStat";
import TotalRecordStat from "@/components/dashboard/stats/totalRecordStat";
import RecentRecordStat from "@/components/dashboard/stats/recentRecordStat";
import TodayRevenueStat from "@/components/dashboard/stats/todayRevenueStat";
import MonthlyRevenueStat from "@/components/dashboard/stats/monthlyRevenueStat";
import TodayPatientsStat from "@/components/dashboard/stats/todayPatientsStat";
import LabAttentionStat from "@/components/dashboard/stats/labAttentionStat";
import { DraftsStat } from "@/components/drafts/drafts-stat";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Receipt } from "lucide-react";

export default async function Page() {

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <Greeter />
          <p className="text-sm text-muted-foreground mt-2"><DashboardText id="welcome" /></p>
        </div>
        <Link href="/user/transactions">
          <Button variant="default" className="gap-2 rounded-full">
            <Receipt className="h-4 w-4" />
            <DashboardText id="viewTransactions" />
          </Button>
        </Link>
      </div> 
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <TodayRevenueStat />
        <DashboardChartGate required="standard" title={<DashboardText id="gate.monthlyRevenue" />}>
          <MonthlyRevenueStat />
        </DashboardChartGate>
        <TodayPatientsStat />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
        <TotalPatientStat />
        <TotalRecordStat />
        <RecentRecordStat />
      </div>
      <div className="mt-4">
        <LabAttentionStat />
      </div>
      <DraftsStat />
      <div className="mt-4">
        <DailyRevenueContainer />
      </div>
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 mt-4">
        <AgeDistributionContainer />
        <DashboardChartGate required="standard" title={<DashboardText id="gate.genderDistribution" />}>
          <GenderDistributionContainer />
        </DashboardChartGate>
        <DashboardChartGate required="standard" title={<DashboardText id="gate.immunizationStatus" />}>
          <ImmunizationStatusContainer />
        </DashboardChartGate>
        <DashboardChartGate required="full" title={<DashboardText id="gate.commonConditions" />}>
          <CommonConditionsContainer />
        </DashboardChartGate>
      </div>
    </div>
  );
}

// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
