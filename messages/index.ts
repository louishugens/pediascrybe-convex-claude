import type { Locale } from "@/lib/i18n/config";

type Messages = typeof import("./en").default;

type DeepPartial<T> = T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;

/**
 * Deep-merge English messages under the French messages so a key that is
 * not translated yet (missing or "") falls back to English at runtime.
 * DeepPartial makes every French key optional, so a missing key does not
 * fail type-checking either.
 * The parity check (scripts/check-i18n-parity.mjs) still reports it.
 */
function withEnglishFallback(en: Messages, locale: DeepPartial<Messages>): Messages {
  return deepMerge(
    en as unknown as Record<string, unknown>,
    locale as Record<string, unknown>
  ) as unknown as Messages;
}

function deepMerge(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = out[key];
    if (
      baseValue &&
      typeof baseValue === "object" &&
      !Array.isArray(baseValue) &&
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      out[key] = deepMerge(
        baseValue as Record<string, unknown>,
        value as Record<string, unknown>
      );
    } else if (value !== "") {
      out[key] = value;
    }
  }
  return out;
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  const en = (await import("./en")).default;
  switch (locale) {
    case "fr":
      return withEnglishFallback(en, (await import("./fr")).default);
    default:
      return en;
  }
}
