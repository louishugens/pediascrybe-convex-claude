"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSubscriptionGuard } from "@/hooks/use-subscription-guard";

export function AddPatientButton() {
  const t = useTranslations("patients.list");
  const router = useRouter();
  const { requireSubscription } = useSubscriptionGuard();

  return (
    <button
      className="self-end px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm hover:bg-primary/80 transition-colors cursor-pointer"
      onClick={() => {
        if (requireSubscription("addPatients")) {
          router.push("/user/add-patient");
        }
      }}
      // Stays a button so the subscription check runs first; prefetch the
      // form's App Shell on intent so the click paints at once.
      onMouseEnter={() => router.prefetch("/user/add-patient")}
      onFocus={() => router.prefetch("/user/add-patient")}
    >
      {t("addPatient")}
    </button>
  );
}
