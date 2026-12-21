"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function SubscriptionSync() {
  const t = useTranslations("billing.sync");
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, isPending: isAuthPending } = authClient.useSession();
  const syncMySubscription = useAction(api.stripe.syncMySubscription);
  const subscription = useQuery(api.subscriptions.getCurrentSubscriptionDetails);
  const hasSynced = useRef(false);
  const hasShownSuccess = useRef(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const subscriptionStatus = searchParams.get("subscription");
  const isAuthenticated = !isAuthPending && !!session?.user;

  // Remove query param on mount if success
  useEffect(() => {
    if (subscriptionStatus === "success") {
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete("subscription");
      router.replace((newUrl.pathname + newUrl.search) as any, { scroll: false });
    }
  }, [subscriptionStatus, router]);

  // Sync subscription when authenticated and success param was present
  useEffect(() => {
    if (subscriptionStatus === "success" && isAuthenticated && !hasSynced.current) {
      hasSynced.current = true;
      
      const sync = async () => {
        try {
          const result = await syncMySubscription();
          if (result.success) {
            toast.success(t("activated"), {
              description: t("nowOnPlan", { plan: result.message?.replace("Synced as ", "") ?? "" }),
            });
            hasShownSuccess.current = true;
            setSyncFailed(false);
          } else {
            // Webhook might have already synced - let the subscription query handle it
            setSyncFailed(true);
          }
        } catch (error) {
          console.error("Failed to sync subscription:", error);
          // Webhook might have already synced - let the subscription query handle it
          setSyncFailed(true);
        }
      };
      
      sync();
    }
  }, [subscriptionStatus, isAuthenticated, syncMySubscription, t]);

  // If subscription loaded and is active, hide any error and show success
  useEffect(() => {
    if (subscription && subscription.status !== "none" && !hasShownSuccess.current) {
      if (syncFailed) {
        setSyncFailed(false);
      }
      // Only show toast if we were trying to sync (subscription=success was in URL)
      if (subscriptionStatus === "success" || hasSynced.current) {
        hasShownSuccess.current = true;
        toast.success(t("activated"), {
          description: t("nowOnPlan", { plan: subscription.tierDisplayName }),
        });
      }
    }
  }, [subscription, syncFailed, subscriptionStatus, t]);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      const result = await syncMySubscription();
      if (result.success) {
        toast.success(t("synced"), {
          description: t("nowOnPlan", { plan: result.message?.replace("Synced as ", "") ?? "" }),
        });
        setSyncFailed(false);
      } else {
        toast.error(t("failed"));
      }
    } catch (error) {
      console.error("Retry sync failed:", error);
      toast.error(t("failed"));
    } finally {
      setIsRetrying(false);
    }
  };

  if (!syncFailed) return null;

  return (
    <div className="px-4 pt-4">
      <Alert className="border-amber-500/50 bg-amber-500/10">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertTitle>{t("title")}</AlertTitle>
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>
            {t("body")}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRetry}
            disabled={isRetrying}
            className="shrink-0"
          >
            {isRetrying ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-1" />
            )}
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}
