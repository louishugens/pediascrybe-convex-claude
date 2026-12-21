"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";

/**
 * Keeps <html lang> equal to the active locale after hydration and after a
 * language switch (router.refresh() does not re-render <html>).
 * The first value comes from HTML_LANG_SCRIPT in the root layout.
 */
export function LangSync() {
  const locale = useLocale();
  useEffect(() => {
    if (document.documentElement.lang !== locale) {
      document.documentElement.lang = locale;
    }
  }, [locale]);
  return null;
}
