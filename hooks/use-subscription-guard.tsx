"use client";

import { useState, useCallback, createContext, useContext, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type enBilling from "@/messages/en/billing.json";

// Mirror of FEATURE_ACCESS from convex/subscriptions.ts (client-side check)
const ALL_PAID = ["essentials", "professional", "complete", "institution"];
const PROF_UP = ["professional", "complete", "institution"];
const COMPLETE_UP = ["complete", "institution"];

const FEATURE_ACCESS: Record<string, string[]> = {
  emr: ALL_PAID,
  all_growth_charts: ALL_PAID,
  billing_receipts: ALL_PAID,
  multi_currency: ALL_PAID,
  scrybegpt: ALL_PAID,
  patient_specific_ai: ALL_PAID,
  ai_diagnostic: ALL_PAID,
  ai_prescription: ALL_PAID,
  ai_lab_exam: ALL_PAID,
  vaccination_management: ALL_PAID,
  basic_analytics: ALL_PAID,
  pdf_export: ALL_PAID,
  email_support: ALL_PAID,
  whatsapp_scrybegpt: ALL_PAID, // essentials has trial limit
  ai_report: PROF_UP,
  advanced_analytics: PROF_UP,
  email_chat_support: PROF_UP,
  patient_portal: PROF_UP,
  telehealth: PROF_UP,
  priority_support: COMPLETE_UP,
  staff_accounts: COMPLETE_UP,
};

/**
 * Stable id of a guarded action. The dialog picks its icon and its translated
 * text (billing.guard.actions.<id>) from this id, never from displayed text.
 */
export type SubscriptionAction = keyof typeof enBilling["guard"]["actions"];

// English names still passed by callers that were written before the ids.
// New code passes a SubscriptionAction.
const LEGACY_ACTION_NAMES: Record<string, SubscriptionAction> = {
  "use ScrybeGPT": "useScrybeGpt",
  "add prescriptions": "addPrescriptions",
  "add lab exams": "addLabExams",
  "create reports": "createReports",
  "update reports": "updateReports",
  // Sidebar items (components/app-sidebar.tsx)
  "Add Patient": "addPatients",
  WhatsApp: "useWhatsapp",
  Availability: "manageAvailability",
  Appointments: "manageTelehealth",
};

const ACTION_IDS: Record<SubscriptionAction, true> = {
  addPatients: true,
  updatePatients: true,
  addRecords: true,
  updateRecords: true,
  addRecommendations: true,
  generateDiagnostics: true,
  addPrescriptions: true,
  addLabExams: true,
  createReports: true,
  updateReports: true,
  updateReceipts: true,
  useScrybeGpt: true,
  useWhatsapp: true,
  manageAvailability: true,
  manageTelehealth: true,
};

/** Unknown names give null: the dialog then shows its generic text. */
function resolveAction(action: string): SubscriptionAction | null {
  if (Object.hasOwn(ACTION_IDS, action)) return action as SubscriptionAction;
  return Object.hasOwn(LEGACY_ACTION_NAMES, action) ? LEGACY_ACTION_NAMES[action] : null;
}

// The union keeps editor completion while still accepting legacy names.
type ActionArg = SubscriptionAction | (string & {});

type FeatureLabelKey = keyof typeof enBilling["features"];

/** Translated name of a plan feature key; unknown keys show with spaces. */
export function useFeatureLabel() {
  const t = useTranslations("billing.features");
  return useCallback(
    (feature: string) =>
      t.has(feature as FeatureLabelKey)
        ? t(feature as FeatureLabelKey)
        : feature.replace(/_/g, " "),
    [t]
  );
}

interface SubscriptionGuardContextType {
  hasActiveSubscription: boolean;
  isLoading: boolean;
  requireSubscription: (action: ActionArg) => boolean;
  requireFeature: (feature: string, action: ActionArg) => boolean;
  tierName: string | null;
  dialogOpen: boolean;
  blockedAction: SubscriptionAction | null;
  /** Set when the user has a plan, but it is too low for the feature */
  requiredPlan: string | null;
  closeDialog: () => void;
}

const SubscriptionGuardContext = createContext<SubscriptionGuardContextType | null>(null);

export function SubscriptionGuardProvider({ children }: { children: ReactNode }) {
  const subscription = useQuery(api.subscriptions.getCurrentSubscriptionDetails);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [blockedAction, setBlockedAction] = useState<SubscriptionAction | null>(null);
  const [requiredPlan, setRequiredPlan] = useState<string | null>(null);

  const isLoading = subscription === undefined;

  const hasActiveSubscription =
    subscription?.status === "active" ||
    subscription?.status === "trialing";

  console.log("subscription", subscription);

  const tierName = hasActiveSubscription ? (subscription?.tier || null) : null;

  const requireSubscription = useCallback((action: ActionArg): boolean => {
    if (isLoading) {
      return false;
    }

    if (hasActiveSubscription) {
      return true;
    }

    setBlockedAction(resolveAction(action));
    setDialogOpen(true);
    return false;
  }, [hasActiveSubscription, isLoading]);

  const requireFeature = useCallback((feature: string, action: ActionArg): boolean => {
    if (isLoading) {
      return false;
    }

    if (!hasActiveSubscription) {
      setBlockedAction(resolveAction(action));
      setDialogOpen(true);
      return false;
    }

    // Check if the current tier has access to this feature
    const allowedTiers = FEATURE_ACCESS[feature];
    if (!allowedTiers || !tierName || !allowedTiers.includes(tierName)) {
      const minTier = allowedTiers?.[0] || "Professional";
      setBlockedAction(resolveAction(action));
      setRequiredPlan(minTier.charAt(0).toUpperCase() + minTier.slice(1));
      setDialogOpen(true);
      return false;
    }

    return true;
  }, [hasActiveSubscription, isLoading, tierName]);

  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    setBlockedAction(null);
    setRequiredPlan(null);
  }, []);

  return (
    <SubscriptionGuardContext.Provider
      value={{
        hasActiveSubscription,
        isLoading,
        requireSubscription,
        requireFeature,
        tierName,
        dialogOpen,
        blockedAction,
        requiredPlan,
        closeDialog,
      }}
    >
      {children}
    </SubscriptionGuardContext.Provider>
  );
}

export function useSubscriptionGuard() {
  const context = useContext(SubscriptionGuardContext);

  if (!context) {
    throw new Error("useSubscriptionGuard must be used within a SubscriptionGuardProvider");
  }

  return context;
}
