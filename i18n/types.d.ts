import type enMessages from "@/messages/en";
import type { LOCALES } from "@/lib/i18n/config";

// Typed messages: every t("key") call is checked against messages/en.
// A missing or misspelled key fails `npx tsc --noEmit`.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof LOCALES)[number];
    Messages: typeof enMessages;
  }
}
