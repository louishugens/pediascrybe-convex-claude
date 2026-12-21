"use client";

import { useCallback } from "react";
import { useFormatter, useLocale } from "next-intl";
import { formatDateFns } from "@/lib/i18n/format";

/**
 * Client hook for locale-aware formatting.
 *
 *   const { formatDate, dateTime, number } = useLocaleFormat();
 *   formatDate(appointment.startDate, "PPP")        // date-fns pattern
 *   dateTime(new Date(ts), DATE_MEDIUM)             // Intl preset
 *   number(price, { style: "currency", currency })  // Intl number
 *
 * Server components: use getFormatter() from "next-intl/server", or
 * formatDateFns(date, pattern, await getLocale()).
 */
export function useLocaleFormat() {
  const locale = useLocale();
  const format = useFormatter();

  const formatDate = useCallback(
    (date: Date | number | string, pattern: string) =>
      formatDateFns(date, pattern, locale),
    [locale]
  );

  return {
    locale,
    formatDate,
    dateTime: format.dateTime,
    number: format.number,
    relativeTime: format.relativeTime,
  };
}
