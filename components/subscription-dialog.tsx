"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { confirmNavigation } from "@/lib/unsaved-changes";
import { useSubscriptionGuard, type SubscriptionAction } from "@/hooks/use-subscription-guard";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Sparkles, Users, FileText, Stethoscope, Pill, FlaskConical, ClipboardList, Video } from "lucide-react";

// Icon per stable action id; Sparkles for the others.
const ACTION_ICONS: Partial<Record<SubscriptionAction, ReactNode>> = {
  addPatients: <Users className="h-5 w-5" />,
  updatePatients: <Users className="h-5 w-5" />,
  addRecords: <FileText className="h-5 w-5" />,
  updateRecords: <FileText className="h-5 w-5" />,
  generateDiagnostics: <Stethoscope className="h-5 w-5" />,
  addPrescriptions: <Pill className="h-5 w-5" />,
  addLabExams: <FlaskConical className="h-5 w-5" />,
  createReports: <ClipboardList className="h-5 w-5" />,
  updateReports: <ClipboardList className="h-5 w-5" />,
  manageAvailability: <Video className="h-5 w-5" />,
  manageTelehealth: <Video className="h-5 w-5" />,
};

export function SubscriptionDialog() {
  const t = useTranslations("billing");
  const format = useFormatter();
  const router = useRouter();
  const { dialogOpen, blockedAction, requiredPlan, closeDialog } = useSubscriptionGuard();
  const tiers = useQuery(api.stripe.getSubscriptionTiers);

  const handleViewPlans = () => {
    closeDialog();
    confirmNavigation(() => router.push("/user/pricing"));
  };

  return (
    <AlertDialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            {(blockedAction && ACTION_ICONS[blockedAction]) ?? <Sparkles className="h-5 w-5" />}
          </div>
          <AlertDialogTitle className="text-center">
            {requiredPlan ? t("guard.upgradeTitle") : t("guard.title")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            {blockedAction ? (
              t.rich(requiredPlan ? "guard.needPlan" : "guard.needSubscription", {
                actionName: t(`guard.actions.${blockedAction}`),
                plan: requiredPlan ?? "",
                action: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
              })
            ) : (
              t("guard.generic")
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="my-4 space-y-3">
          <div className="rounded-lg border bg-muted/50 p-4">
            <h4 className="font-medium mb-2">{t("guard.trialIncludes")}</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t("guard.includesEmr")}
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                {t("guard.includesAi")}
              </li>
              <li className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                {t("guard.includesCharts")}
              </li>
            </ul>
          </div>

          {tiers && (
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {tiers.filter((tier) => !tier.isCustom).map((tier) => (
                <div
                  key={tier._id}
                  className={`rounded-lg border p-2 ${tier.isPopular ? 'border-primary bg-primary/5' : ''}`}
                >
                  <div className="font-semibold">{tier.displayName}</div>
                  <div className="text-muted-foreground">{t("pricing.amountPerMonth", {
                      amount: format.number(Math.round(tier.priceAmountCents / 100), { style: "currency", currency: "USD", maximumFractionDigits: 0 }),
                    })}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel onClick={closeDialog} className="w-full sm:w-auto">
            {t("guard.maybeLater")}
          </AlertDialogCancel>
          <AlertDialogAction onClick={handleViewPlans} className="w-full sm:w-auto">
            {t("guard.viewPlansTrial")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
