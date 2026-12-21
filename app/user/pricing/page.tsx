'use client'

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Check, X, Sparkles, Zap, Crown, ArrowRight, Loader2, ArrowLeft, Building2, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery, useAction } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useLocaleFormat } from '@/hooks/use-locale-format';

// Features listed on the plan cards (labels: billing.features.<key>). Other
// feature keys of a tier stay hidden here.
const CARD_FEATURES = [
  'emr',
  'all_growth_charts',
  'vaccination_management',
  'scrybegpt',
  'ai_diagnostic',
  'ai_prescription',
  'ai_lab_exam',
  'ai_report',
  'patient_specific_ai',
  'whatsapp_scrybegpt',
  'billing_receipts',
  'multi_currency',
  'basic_templates',
  'full_templates',
  'basic_analytics',
  'advanced_analytics',
  'analytics_export',
  'pdf_export',
  'pdf_csv_export',
  'full_export',
  'email_support',
  'email_chat_support',
  'priority_support',
  'staff_accounts',
] as const;

// Rows of the comparison table, aligned with the pricing doc
// (labels: billing.pricing.compare.<key>)
const COMPARISON_FEATURES = [
  // Quotas
  'patients',
  'records',
  'ai_credits',
  'whatsapp',
  'storage',
  'services',
  // Core Features
  'emr',
  'all_growth_charts',
  'vaccination_management',
  'billing_receipts',
  'multi_currency',
  // AI & Portal
  'ai_diagnostic',
  'ai_report',
  'patient_portal',
  'telehealth',
  // Analytics & Support
  'analytics',
  'support',
  'pdf_export',
] as const;

type TierKey = 'essentials' | 'professional' | 'complete' | 'institution';

export default function UserPricingPage() {
  const t = useTranslations('billing.pricing');
  const tFeatures = useTranslations('billing.features');
  const tTiers = useTranslations('billing.tiers');
  const { number } = useLocaleFormat();
  // Plan prices are in US dollars, stored in cents
  const formatPrice = (cents: number) =>
    number(cents / 100, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const formatStorage = (megabytes: number) =>
    megabytes >= 1024
      ? t('gigabytes', { amount: number(Math.round(megabytes / 1024)) })
      : t('megabytes', { amount: number(megabytes) });

  const searchParams = useSearchParams();
  const [loadingTier, setLoadingTier] = useState<string | null>(null);
  const [interval, setInterval] = useState<'month' | 'year'>('month');

  const tiers = useQuery(api.stripe.getSubscriptionTiers);
  const currentSubscription = useQuery(api.subscriptions.getCurrentSubscriptionDetails);
  const stripeCustomerId = useQuery(api.stripe.getStripeCustomerId);

  // Check for subscription canceled message
  const subscriptionCanceled = searchParams.get('subscription') === 'canceled';

  const handleSelectPlan = async (tierName: string) => {
    setLoadingTier(tierName);
    
    try {
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierName,
          billingInterval: interval,
          customerId: stripeCustomerId,
          successUrl: `${window.location.origin}/user?subscription=success`,
          cancelUrl: `${window.location.origin}/user/pricing?subscription=canceled`,
        }),
      });

      const data = await response.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(t('checkoutSessionFailed'));
      }
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error(t('checkoutFailed'));
    } finally {
      setLoadingTier(null);
    }
  };

  const getTierIcon = (tierName: string) => {
    switch (tierName) {
      case 'essentials':
        return <Zap className="w-6 h-6" />;
      case 'professional':
        return <Sparkles className="w-6 h-6" />;
      case 'complete':
        return <Crown className="w-6 h-6" />;
      case 'institution':
        return <Crown className="w-6 h-6" />;
      default:
        return <Zap className="w-6 h-6" />;
    }
  };

  const getFeatureValue = (tier: typeof tiers extends (infer T)[] | undefined ? T : never, featureKey: string): string | boolean => {
    if (!tier) return false;
    const limits = tier.limits as any;

    switch (featureKey) {
      case 'patients':
        return number(limits.patientCount);
      case 'records':
        return number(limits.recordCount);
      case 'ai_credits':
        return t('amountPerMonth', { amount: limits.aiCredits });
      case 'whatsapp':
        if (tier.name === 'essentials') return t('trialPerMonth', { amount: limits.whatsappTrial });
        return t('amountPerMonth', { amount: limits.whatsappMessages });
      case 'storage':
        return formatStorage(limits.fileStorageMB);
      case 'services':
        return `${limits.services}`;
      case 'patient_portal':
        return !!limits.patientPortal;
      case 'telehealth':
        if (!limits.telehealth) return false;
        return t('minutesPerMonth', { amount: limits.telehealthMinutes });
      case 'ai_diagnostic':
        return tier.features.includes('ai_diagnostic');
      case 'ai_report':
        return tier.features.includes('ai_report');
      case 'analytics':
        if (limits.dashboardTier === 'full') return t('levels.full');
        if (limits.dashboardTier === 'standard') return t('levels.standard');
        return t('levels.basic');
      case 'support':
        if (tier.features.includes('priority_support')) return t('levels.supportPhone');
        if (tier.features.includes('email_chat_support')) return t('levels.supportChat');
        return t('levels.supportEmail');
      default:
        return tier.features.includes(featureKey);
    }
  };

  const hasActiveSubscription = currentSubscription && currentSubscription.status !== 'none';
  const currentTier = currentSubscription?.tier;

  if (!tiers) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Hide institution tier for now (isCustom)
  const activeTiers = tiers.filter((tier) => !tier.isCustom);

  return (
    <div className="pb-16">
      {/* Header */}
      <div className="mb-8">
        <Link 
          href="/user/profile" 
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          {t('back')}
        </Link>
        <h1 className="text-2xl font-bold text-foreground">
          {hasActiveSubscription ? t('changeTitle') : t('chooseTitle')}
        </h1>
        <p className="text-muted-foreground">
          {hasActiveSubscription 
            ? t('currentPlanIs', { plan: currentSubscription.tierDisplayName })
            : t('trialAnyPlan')
          }
        </p>
      </div>

      {subscriptionCanceled && (
        <div className="mb-8 p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-sm text-amber-800">
            {t('checkoutCanceled')}
          </p>
        </div>
      )}

      {/* Billing interval toggle */}
      <div className="flex items-center justify-center mb-8">
        <div className="inline-flex items-center rounded-full border bg-white p-1 shadow-sm">
          <button
            onClick={() => setInterval('month')}
            className={cn(
              'px-4 py-1.5 text-sm font-medium rounded-full transition-all',
              interval === 'month'
                ? 'bg-primary text-white shadow'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('monthly')}
          </button>
          <button
            onClick={() => setInterval('year')}
            className={cn(
              'px-4 py-1.5 text-sm font-medium rounded-full transition-all',
              interval === 'year'
                ? 'bg-primary text-white shadow'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('annual')}
            <span className={cn(
              "ml-1.5 text-[10px] font-semibold uppercase tracking-wide",
              interval === 'year' ? 'text-amber-300' : 'text-amber-600'
            )}>
              {t('save')}
            </span>
          </button>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
        {activeTiers.map((tier) => {
          const isCurrentPlan = currentTier === tier.name;
          const isLoading = loadingTier === tier.name;
          
          return (
            <div
              key={tier._id}
              className={cn(
                "relative bg-white rounded-2xl border shadow-sm overflow-hidden transition-all hover:shadow-lg",
                tier.isPopular && "border-primary shadow-md ring-2 ring-primary/20",
                isCurrentPlan && "ring-2 ring-green-500/50 border-green-500"
              )}
            >
              {tier.isPopular && !isCurrentPlan && (
                <div className="absolute top-0 right-0 bg-primary text-white text-xs font-semibold px-3 py-1 rounded-bl-lg">
                  {t('mostPopular')}
                </div>
              )}
              {isCurrentPlan && (
                <div className="absolute top-0 right-0 bg-green-500 text-white text-xs font-semibold px-3 py-1 rounded-bl-lg">
                  {t('currentPlan')}
                </div>
              )}

              <div className="p-6">
                {/* Tier Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    tier.name === 'essentials' && "bg-blue-100 text-blue-600",
                    tier.name === 'professional' && "bg-primary/10 text-primary",
                    tier.name === 'complete' && "bg-amber-100 text-amber-600",
                    tier.name === 'institution' && "bg-purple-100 text-purple-600"
                  )}>
                    {getTierIcon(tier.name)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-foreground">{tier.displayName}</h3>
                    <p className="text-sm text-muted-foreground">{tTiers.has(tier.name as TierKey) ? tTiers(tier.name as TierKey) : tier.description}</p>
                  </div>
                </div>

                {/* Price */}
                <div className="mb-6">
                  {(tier as any).isCustom ? (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-bold text-foreground">{t('custom')}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{t('contactSales')}</p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-bold text-foreground">
                          {interval === 'year' && (tier as any).annualPriceAmountCents
                            ? formatPrice((tier as any).annualPriceAmountCents / 12)
                            : formatPrice(tier.priceAmountCents)}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {interval === 'year' && (tier as any).annualPriceAmountCents
                            ? t('billedAnnually', { price: formatPrice((tier as any).annualPriceAmountCents) })
                            : t('perMonth')}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {t('trialIncluded')}
                      </p>
                    </>
                  )}
                </div>

                {/* Limits Summary */}
                <div className="space-y-2 mb-6 pb-6 border-b">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t('patients')}</span>
                    <span className="font-medium">
                      {number(tier.limits.patientCount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t('monthlyRecords')}</span>
                    <span className="font-medium">
                      {number(tier.limits.recordCount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t('aiCredits')}</span>
                    <span className="font-medium">
                      {t('amountPerMonth', { amount: (tier.limits as any).aiCredits })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t('fileStorage')}</span>
                    <span className="font-medium">
                      {formatStorage((tier.limits as any).fileStorageMB)}
                    </span>
                  </div>
                </div>

                {/* CTA Button */}
                {(tier as any).isCustom ? (
                  <Button className="w-full" variant="outline" size="lg" asChild>
                    <Link href="/contact">
                      {t('contactSales')}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Link>
                  </Button>
                ) : isCurrentPlan ? (
                  <Button disabled className="w-full" variant="outline" size="lg">
                    {t('currentPlan')}
                  </Button>
                ) : (
                  <Button
                    onClick={() => handleSelectPlan(tier.name)}
                    disabled={isLoading}
                    className="w-full"
                    variant={tier.isPopular ? "default" : "outline"}
                    size="lg"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {t('processing')}
                      </>
                    ) : hasActiveSubscription ? (
                      <>
                        {t('switchTo', { plan: tier.displayName })}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    ) : (
                      <>
                        {t('startTrial')}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>
                )}

                {/* Key Features */}
                <div className="mt-6 space-y-3">
                  {tier.features.slice(0, 8).map((feature) => {
                    const featureKey = CARD_FEATURES.find((key) => key === feature);
                    if (!featureKey) return null;
                    return (
                      <div key={feature} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                        <span className="text-sm text-muted-foreground">{tFeatures(featureKey)}</span>
                      </div>
                    );
                  })}
                  {tier.features.length > 8 && (
                    <p className="text-sm text-primary font-medium">
                      {t('moreFeatures', { count: tier.features.length - 8 })}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-12">
        <Package className="w-4 h-4" />
        <span>
          {t.rich('needCredits', {
            link: (chunks) => (
              <Link href="/user/settings/subscription" className="text-primary hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </span>
      </div>

      {/* Feature Comparison Table */}
      <div className="bg-white rounded-2xl border p-6">
        <h2 className="text-xl font-bold text-foreground mb-6">
          {t('compareTitle')}
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-4 px-4 font-medium text-muted-foreground">{t('feature')}</th>
                {activeTiers.map((tier) => (
                  <th key={tier._id} className="text-center py-4 px-4">
                    <span className="font-bold text-foreground">{tier.displayName}</span>
                    <p className="text-sm font-normal text-muted-foreground">
                      {t('amountPerMonth', { amount: formatPrice(tier.priceAmountCents) })}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_FEATURES.map((feature) => (
                <tr key={feature} className="border-b last:border-b-0">
                  <td className="py-4 px-4 text-sm text-foreground">{t(`compare.${feature}`)}</td>
                  {activeTiers.map((tier) => {
                    const value = getFeatureValue(tier, feature);
                    return (
                      <td key={tier._id} className="text-center py-4 px-4">
                        {typeof value === 'boolean' ? (
                          value ? (
                            <Check className="w-5 h-5 text-primary mx-auto" />
                          ) : (
                            <X className="w-5 h-5 text-muted-foreground/40 mx-auto" />
                          )
                        ) : (
                          <span className="text-sm font-medium text-foreground">{value}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="mt-12">
        <h2 className="text-xl font-bold text-foreground mb-6">
          {t('faq.title')}
        </h2>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl p-4 border">
            <h3 className="font-semibold text-foreground mb-2">{t('faq.changeQ')}</h3>
            <p className="text-muted-foreground text-sm">
              {t('faq.changeA')}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 border">
            <h3 className="font-semibold text-foreground mb-2">{t('faq.dataQ')}</h3>
            <p className="text-muted-foreground text-sm">
              {t('faq.dataA')}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 border">
            <h3 className="font-semibold text-foreground mb-2">{t('faq.cancelQ')}</h3>
            <p className="text-muted-foreground text-sm">
              {t('faq.cancelA')}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 border">
            <h3 className="font-semibold text-foreground mb-2">{t('faq.contractQ')}</h3>
            <p className="text-muted-foreground text-sm">
              {t('faq.contractA')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
