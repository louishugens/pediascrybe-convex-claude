// Locale configuration shared by the server (i18n/request.ts), the client
// (language switcher, inline <html lang> script) and the message loader.
// Pure module: no server-only or client-only imports.

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Cookie that stores the visitor's chosen UI language (one year). */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Time zone used by next-intl formatters (useFormatter / getFormatter) on
 * both the server and the client. A fixed value keeps server and client
 * output identical (no hydration mismatch). The practice works in Haiti.
 */
export const DEFAULT_TIME_ZONE = "America/Port-au-Prince";

/** Language names, each written in its own language (never translated). */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  fr: "Français",
};

export function isLocale(value: string | null | undefined): value is Locale {
  return !!value && (LOCALES as readonly string[]).includes(value);
}

/**
 * Picks a locale from an Accept-Language header (or navigator.languages
 * joined with commas). Rule: the first language tag that is fr* gives "fr",
 * the first en* gives "en"; anything else gives the default ("en").
 * Quality values are respected by sorting on q.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const tags = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params
        .map((p) => p.trim())
        .find((p) => p.startsWith("q="));
      const quality = q ? Number.parseFloat(q.slice(2)) : 1;
      return {
        tag: tag.toLowerCase(),
        quality: Number.isNaN(quality) ? 0 : quality,
        index,
      };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of tags) {
    if (tag === "fr" || tag.startsWith("fr-")) return "fr";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }
  return DEFAULT_LOCALE;
}

/**
 * Inline script for <head>: sets <html lang> before the first paint, from
 * the locale cookie or, when there is no cookie, from navigator.languages
 * (same rule as localeFromAcceptLanguage). Browsers with auto-translate
 * (Edge) read lang early; a correct value stops them from rewriting the
 * DOM under React (the removeChild NotFoundError crash).
 */
export const HTML_LANG_SCRIPT = `(function(){try{var d=document.documentElement,m=document.cookie.match(/(?:^|; )${LOCALE_COOKIE}=([^;]*)/),l=m&&decodeURIComponent(m[1]);if(l!=="en"&&l!=="fr"){l="en";var n=navigator.languages||[navigator.language||""];for(var i=0;i<n.length;i++){var t=String(n[i]).toLowerCase();if(t==="fr"||t.indexOf("fr-")===0){l="fr";break}if(t==="en"||t.indexOf("en-")===0){break}}}d.lang=l}catch(e){}})()`;
