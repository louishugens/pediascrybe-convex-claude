"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { DoseStatusType } from "@/lib/vaccination-compliance";

const DOSE_TYPES = ["regular", "annual", "booster", "unique"] as const;
type DoseType = (typeof DOSE_TYPES)[number];

const isDoseType = (value: string): value is DoseType =>
  (DOSE_TYPES as readonly string[]).includes(value);

/**
 * Translated labels for vaccine doses. Dose types stay English in the
 * database; only the displayed label is translated.
 */
export function useDoseLabels() {
  const t = useTranslations("vaccines.dose");

  return useMemo(() => {
    const typeLabel = (type: string) => (isDoseType(type) ? t(`type.${type}`) : type);
    const typeInline = (type: string) => (isDoseType(type) ? t(`typeInline.${type}`) : type);
    const ordinal = (count: number) => t("ordinal", { count });

    return {
      typeLabel,
      typeInline,
      ordinal,
      /** "2nd dose (booster)" */
      doseLabel: (dose: { doseType: string; doseCount?: number | null }) => {
        const base = dose.doseCount ? t("nth", { count: dose.doseCount }) : t("generic");
        return dose.doseType === "regular"
          ? base
          : t("withType", { dose: base, type: typeInline(dose.doseType) });
      },
      /** "At birth", "6 mo", "1 yr 3 mo" */
      ageLabel: (maxAge?: number | null) => {
        if (maxAge === undefined || maxAge === null) return "";
        if (maxAge === 0) return t("atBirth");
        const years = Math.floor(maxAge / 12);
        const months = maxAge % 12;
        if (years === 0) return t("ageMonths", { months });
        return months === 0 ? t("ageYears", { years }) : t("ageYearsMonths", { years, months });
      },
      /** "2 mo overdue", "Due in 10 days" */
      deltaLabel: (status: DoseStatusType, monthsDelta: number) => {
        const months = Math.abs(monthsDelta);
        const inDays = months < 1;
        const count = Math.round(inDays ? months * 30 : months);
        if (status === "overdue") return t(inDays ? "overdueDays" : "overdueMonths", { count });
        if (status === "due") return t(inDays ? "dueInDays" : "dueInMonths", { count });
        if (status === "upcoming") return t(inDays ? "inDays" : "inMonths", { count });
        return "";
      },
    };
  }, [t]);
}
