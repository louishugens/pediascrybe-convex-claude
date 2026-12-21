"use client";

import { useTranslations } from "next-intl"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Pill, Calendar } from "lucide-react";
import Link from "next/link";

import PortalMedicationsSkeleton from "@/components/skeletons/portal-medications-skeleton"
export default function PortalMedicationsPage() {
  const t = useTranslations("portal")
  const { formatDate } = useLocaleFormat()
  const params = useParams();
  const patientId = params.patientId as Id<"patients">;

  const medications = useQuery(api.portal.getActiveMedications, { patientId });

  if (medications === undefined) {
    return <PortalMedicationsSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Pill className="h-5 w-5 text-primary" />
        <div>
          <h2 className="text-xl font-bold">{t("medications.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("medications.description")}
          </p>
        </div>
      </div>

      {medications.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed">
          <Pill className="h-10 w-10 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">{t("medications.empty")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {medications.map((rx) => (
            <li key={rx._id} className="rounded-xl border border-border/50 bg-card/50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {rx.drug}
                    {rx.count ? `, ${rx.count} ${rx.unit ?? ""}` : ""}
                  </p>
                  {rx.dose && (
                    <p className="text-sm text-muted-foreground">{t("medications.dose", { dose: rx.dose })}</p>
                  )}
                  {rx.posology && (
                    <p className="text-sm text-muted-foreground mt-1">{rx.posology}</p>
                  )}
                  <div className="flex flex-wrap gap-3 mt-3 text-xs text-muted-foreground">
                    <span>{t("medications.prescribedBy", { doctor: rx.doctorName })}</span>
                    <span>·</span>
                    <span>{formatDate(rx.createdAt, "PP")}</span>
                    {rx.endDate && (
                      <>
                        <span>·</span>
                        <span>{t("medications.ends", { date: formatDate(rx.endDate, "PP") })}</span>
                      </>
                    )}
                  </div>
                </div>
                {rx.appointmentId && (
                  <Link
                    href={`/portal/children/${patientId}/appointments/${rx.appointmentId}` as any}
                    className="inline-flex items-center gap-1 text-xs text-primary shrink-0"
                  >
                    <Calendar className="h-3 w-3" />
                    {t("viewVisit")}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
