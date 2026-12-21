import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import {
  DEFAULT_TIME_ZONE,
  LOCALE_COOKIE,
  isLocale,
  localeFromAcceptLanguage,
} from "@/lib/i18n/config";
import { loadMessages } from "@/messages";

// Locale resolution order:
// 1. an explicit locale passed by the caller (getTranslations({ locale }))
// 2. the NEXT_LOCALE cookie (set by the language switcher)
// 3. the Accept-Language header: fr* -> "fr", anything else -> "en"
//
// cookies() and headers() are request data. Under cacheComponents every
// caller must sit inside <Suspense>: the root layout wraps the whole app in
// one boundary (see app/layout.tsx, IntlShell).
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  let locale = isLocale(requested) ? requested : undefined;

  if (!locale) {
    const store = await cookies();
    const cookieLocale = store.get(LOCALE_COOKIE)?.value;
    if (isLocale(cookieLocale)) {
      locale = cookieLocale;
    } else {
      const headerStore = await headers();
      locale = localeFromAcceptLanguage(headerStore.get("accept-language"));
    }
  }

  return {
    locale,
    timeZone: DEFAULT_TIME_ZONE,
    messages: await loadMessages(locale),
  };
});
