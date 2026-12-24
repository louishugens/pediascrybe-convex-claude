import posthog from "posthog-js"
import { initBotId } from 'botid/client/core';
import { installTranslateDomGuard } from "@/lib/translate-dom-guard"
import { installHistoryGuard } from "@/lib/unsaved-changes-history"

// Must run before React hydrates: page translation (Edge, Chrome) otherwise
// crashes the page with a removeChild error.
installTranslateDomGuard()

// Must run before Next.js adds its own Back/Forward listener.
installHistoryGuard()

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  api_host: "/ingest",
  ui_host: "https://us.posthog.com",
  capture_pageview: "history_change",
  capture_pageleave: true,
  debug: process.env.NODE_ENV === "development",
  person_profiles: "identified_only",
})

// BotID protection for public and sensitive endpoints
initBotId({
  protect: [
    // Public contact form - high priority (no auth required)
    {
      path: '/api/contact',
      method: 'POST',
    },
    // Authentication endpoints
    {
      path: '/api/auth/*',
      method: 'POST',
    },
    // Stripe checkout
    {
      path: '/api/stripe/checkout',
      method: 'POST',
    },
    // AI endpoints (cost exposure)
    {
      path: '/api/ai/*',
      method: 'POST',
    },
    // Patient data endpoints
    {
      path: '/api/patients/*',
      method: 'POST',
    },
  ],
});

