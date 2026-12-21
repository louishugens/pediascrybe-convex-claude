// Locale-aware date helpers that work on the server and the client.
//
// Two ways to format a date with the active locale:
// 1. Intl presets through next-intl (preferred for new code):
//      client: const format = useFormatter(); format.dateTime(d, DATE_MEDIUM)
//      server: const format = await getFormatter(); format.dateTime(d, DATE_MEDIUM)
//    These use the time zone from i18n/request.ts on both sides, so server
//    and client output match.
// 2. date-fns patterns (existing code uses `format(date, "PPP")` etc.):
//      client: const { formatDate } = useLocaleFormat(); formatDate(d, "PPP")
//      server: formatDateFns(d, "PPP", await getLocale())
//    Prefer the localized tokens (P, PP, PPP, p) over fixed English patterns
//    such as "MMM d, yyyy": the tokens follow the locale's own order.

import { format as dateFnsFormat } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import type { Locale as DateFnsLocale } from "date-fns";
import type { Locale } from "@/lib/i18n/config";

export const DATE_FNS_LOCALES: Record<Locale, DateFnsLocale> = {
  en: enUS,
  fr,
};

/** "Dec 21, 2026" / "21 déc. 2026" */
export const DATE_MEDIUM = {
  year: "numeric",
  month: "short",
  day: "numeric",
} as const satisfies Intl.DateTimeFormatOptions;

/** "December 21, 2026" / "21 décembre 2026" */
export const DATE_LONG = {
  year: "numeric",
  month: "long",
  day: "numeric",
} as const satisfies Intl.DateTimeFormatOptions;

/** "Dec 21, 2026, 3:05 PM" / "21 déc. 2026, 15:05" */
export const DATE_TIME_MEDIUM = {
  ...DATE_MEDIUM,
  hour: "numeric",
  minute: "2-digit",
} as const satisfies Intl.DateTimeFormatOptions;

export function formatDateFns(
  date: Date | number | string,
  pattern: string,
  locale: Locale
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return dateFnsFormat(value, pattern, { locale: DATE_FNS_LOCALES[locale] });
}
