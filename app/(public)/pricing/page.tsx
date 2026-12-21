'use client'

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, X, Sparkles, Zap, Crown, ArrowRight, Building2, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { useLocaleFormat } from '@/hooks/use-locale-format';

// Known feature codes. Labels live in marketing.pricing.features.<code>.
const FEATURE_CODES = [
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

type FeatureCode = (typeof FEATURE_CODES)[number];

const isKnownFeature = (feature: string): feature is FeatureCode =>
  (FEATURE_CODES as readonly string[]).includes(feature);

// Features to highlight in the comparison table (aligned with pricing doc)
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
  // AI
  'ai_diagnostic',
  'ai_report',
  // Portal / Telehealth
  'patient_portal',
  'telehealth',
  // Analytics & Support
  'analytics',
  'support',
  'pdf_export',
] as const;

// Tier descriptions are stored in English in the database. The known texts are
// translated; any other text is shown as stored.
const TIER_DESCRIPTION_KEYS: Record<
  string,
  'essentials' | 'professional' | 'complete' | 'institution'
> = {
  'For pediatricians starting their digital practice': 'essentials',
  'For established solo practitioners': 'professional',
  'For high-volume practices and clinics': 'complete',
  'For hospitals, NGOs, and health systems': 'institution',
};

const FAQ_KEYS = [
  'changePlan',
  'usageLimits',
  'security',
  'annualDiscount',
  'paymentMethods',
] as const;

export default function PricingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [interval, setInterval] = useState<'month' | 'year'>('month');

  const t = useTranslations('marketing.pricing');
  const { number } = useLocaleFormat();
  const formatPrice = (cents: number) =>
    number(cents / 100, {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  const formatStorage = (megabytes: number) =>
    t('values.gigabytes', {
      value: number(megabytes / 1024, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    });
  const tierDescription = (description: string) => {
    const key = TIER_DESCRIPTION_KEYS[description];
    return key ? t(`tierDescriptions.${key}`) : description;
  };

  const tiers = useQuery(api.stripe.getSubscriptionTiers);

  // Check for subscription canceled message
  const subscriptionCanceled = searchParams.get('subscription') === 'canceled';

  const handleSelectPlan = (tierName: string) => {
    router.push(`/signup?plan=${tierName}&interval=${interval}`);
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
        return <Building2 className="w-6 h-6" />;
      default:
        return <Zap className="w-6 h-6" />;
    }
  };

  // Resolve displayed price based on selected billing interval
  const getDisplayPrice = (tier: NonNullable<typeof tiers>[number]) => {
    if ((tier as any).isCustom) return { label: t('values.custom'), sub: t('contactSalesShort') };
    if (interval === 'year') {
      const annual = (tier as any).annualPriceAmountCents ?? 0;
      return {
        label: formatPrice(annual / 12),
        sub: t('perMonthBilledAnnually', { price: formatPrice(annual) }),
      };
    }
    return {
      label: formatPrice(tier.priceAmountCents),
      sub: t('perMonth'),
    };
  };

  const getFeatureValue = (
    tier: NonNullable<typeof tiers>[number],
    featureKey: string
  ): string | boolean => {
    if (!tier) return false;

    switch (featureKey) {
      case 'patients':
        return number(tier.limits.patientCount);
      case 'records':
        return t('values.perMonth', { value: number(tier.limits.recordCount) });
      case 'ai_credits':
        return t('values.perMonth', { value: number(tier.limits.aiCredits) });
      case 'whatsapp': {
        if (tier.limits.whatsappTrial > 0) return t('values.trialPerMonth', { value: number(tier.limits.whatsappTrial) });
        if (tier.limits.whatsappMessages > 0) return t('values.perMonth', { value: number(tier.limits.whatsappMessages) });
        return false;
      }
      case 'storage':
        return formatStorage(tier.limits.fileStorageMB);
      case 'services':
        return `${tier.limits.services}`;
      case 'ai_diagnostic':
      case 'ai_report':
        return tier.features.includes(featureKey) || tier.limits.aiCredits > 0;
      case 'patient_portal':
        return tier.limits.patientPortal;
      case 'telehealth':
        return tier.limits.telehealth ? t('values.minutesPerMonth', { value: number(tier.limits.telehealthMinutes) }) : false;
      case 'analytics':
        if (tier.features.includes('advanced_analytics')) return t('values.advanced');
        if (tier.limits.dashboardTier === 'full') return t('values.full');
        if (tier.limits.dashboardTier === 'standard') return t('values.standard');
        return t('values.basic');
      case 'support':
        if (tier.features.includes('priority_support')) return t('values.supportPhone');
        if (tier.features.includes('email_chat_support')) return t('values.supportChat');
        return t('values.supportEmail');
      default:
        return tier.features.includes(featureKey);
    }
  };

  if (!tiers) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">{t('loading')}</div>
      </div>
    );
  }

  // Hide institution tier for now (isCustom)
  const activeTiers = tiers.filter(t => !t.isCustom);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-linear-to-b from-primary/5 to-background pt-20 pb-16">
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-20 left-1/4 w-72 h-72 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        </div>

        <div className="relative container mx-auto px-4">
          {subscriptionCanceled && (
            <div className="mb-8 p-4 rounded-xl bg-amber-50 border border-amber-200 max-w-xl mx-auto">
              <p className="text-sm text-amber-800 text-center">
                {t('checkoutCanceled')}
              </p>
            </div>
          )}

          <div className="text-center max-w-3xl mx-auto mb-8">
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
              {t('title')}
            </h1>
            <p className="text-lg text-muted-foreground">
              {t('subtitle')}
            </p>
          </div>

          {/* Billing interval toggle */}
          <div className="flex items-center justify-center mb-10">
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
                  {t('saveBadge')}
                </span>
              </button>
            </div>
          </div>

          {/* Pricing Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {activeTiers.map((tier) => (
              <div
                key={tier._id}
                className={cn(
                  "relative bg-white rounded-2xl border shadow-sm overflow-hidden transition-all hover:shadow-lg",
                  tier.isPopular && "border-primary shadow-md ring-2 ring-primary/20"
                )}
              >
                {tier.isPopular && (
                  <div className="absolute top-0 right-0 bg-primary text-white text-xs font-semibold px-3 py-1 rounded-bl-lg">
                    {t('mostPopular')}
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
                      <p className="text-sm text-muted-foreground">{tierDescription(tier.description)}</p>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mb-6">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold text-foreground">
                        {getDisplayPrice(tier).label}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {getDisplayPrice(tier).sub}
                      </span>
                    </div>
                    {!(tier as any).isCustom && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {t('trialIncluded')}
                      </p>
                    )}
                  </div>

                  {/* Limits Summary */}
                  <div className="space-y-2 mb-6 pb-6 border-b">
                    {(() => {
                      const isCustom = (tier as any).isCustom;
                      const fmt = (n: number) =>
                        isCustom ? t('values.custom') : number(n);
                      return (
                        <>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('limits.patients')}</span>
                            <span className="font-medium">{fmt(tier.limits.patientCount)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('limits.records')}</span>
                            <span className="font-medium">{fmt(tier.limits.recordCount)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('limits.aiCredits')}</span>
                            <span className="font-medium">{fmt(tier.limits.aiCredits)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{t('limits.storage')}</span>
                            <span className="font-medium">
                              {isCustom ? t('values.custom') : formatStorage(tier.limits.fileStorageMB)}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* CTA Button */}
                  {(tier as any).isCustom ? (
                    <Button className="w-full" variant="outline" size="lg" asChild>
                      <Link href="/contact">
                        {t('contactSales')}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      onClick={() => handleSelectPlan(tier.name)}
                      className="w-full"
                      variant={tier.isPopular ? 'default' : 'outline'}
                      size="lg"
                    >
                      {t('startTrial')}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  )}

                  {/* Key Features */}
                  <div className="mt-6 space-y-3">
                    {tier.features.slice(0, 8).map((feature) => {
                      if (!isKnownFeature(feature)) return null;
                      return (
                        <div key={feature} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                          <span className="text-sm text-muted-foreground">{t(`features.${feature}`)}</span>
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
            ))}
          </div>

          <div className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Package className="w-4 h-4" />
            {t('topUp', { price: formatPrice(500) })}
          </div>
        </div>
      </div>

      {/* Feature Comparison Table */}
      <div className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">
            {t('compareTitle')}
          </h2>

          <div className="max-w-5xl mx-auto overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-4 px-4 font-medium text-muted-foreground">{t('featureColumn')}</th>
                  {activeTiers.map((tier) => (
                    <th key={tier._id} className="text-center py-4 px-4">
                      <span className="font-bold text-foreground">{tier.displayName}</span>
                      <p className="text-sm font-normal text-muted-foreground">
                        {t('values.perMonth', { value: formatPrice(tier.priceAmountCents) })}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_FEATURES.map((feature) => (
                  <tr key={feature} className="border-b last:border-b-0">
                    <td className="py-4 px-4 text-sm text-foreground">{t(`comparison.${feature}`)}</td>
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
      </div>

      {/* FAQ Section */}
      <div className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">
            {t('faq.title')}
          </h2>

          <div className="max-w-3xl mx-auto space-y-6">
            {FAQ_KEYS.map((key) => (
              <div key={key} className="bg-white rounded-xl p-6 border">
                <h3 className="font-semibold text-foreground mb-2">{t(`faq.${key}.question`)}</h3>
                <p className="text-muted-foreground text-sm">
                  {t(`faq.${key}.answer`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            {t('ctaTitle')}
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            {t('ctaBody')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={() => handleSelectPlan('professional')}>
              {t('startTrial')}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/contact">{t('contactSales')}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
