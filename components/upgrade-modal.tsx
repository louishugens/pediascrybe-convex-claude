'use client'

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Crown, 
  Sparkles, 
  Zap, 
  ArrowRight, 
  Lock,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocaleFormat } from '@/hooks/use-locale-format';

type UpgradeReason = 
  | 'feature_locked'
  | 'patient_limit'
  | 'ai_query_limit'
  | 'document_limit';

interface UpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason: UpgradeReason;
  featureName?: string;
  currentCount?: number;
  limit?: number;
}

const REASON_CONFIG = {
  feature_locked: {
    icon: <Lock className="w-6 h-6" />,
    titleKey: 'featureLockedTitle',
  },
  patient_limit: {
    icon: <AlertTriangle className="w-6 h-6" />,
    titleKey: 'patientLimitTitle',
    limitKey: 'patientLimit',
    noLimitKey: 'patientLimitGeneric',
  },
  ai_query_limit: {
    icon: <TrendingUp className="w-6 h-6" />,
    titleKey: 'aiLimitTitle',
    limitKey: 'aiLimit',
    noLimitKey: 'aiLimitGeneric',
  },
  document_limit: {
    icon: <TrendingUp className="w-6 h-6" />,
    titleKey: 'documentLimitTitle',
    limitKey: 'documentLimit',
    noLimitKey: 'documentLimitGeneric',
  },
} as const;

type TierKey = 'essentials' | 'professional' | 'complete' | 'institution';

export function UpgradeModal({
  open,
  onOpenChange,
  reason,
  featureName,
  limit,
}: UpgradeModalProps) {
  const tiers = useQuery(api.stripe.getSubscriptionTiers);
  const currentSubscription = useQuery(api.subscriptions.getCurrentSubscriptionDetails);

  const t = useTranslations('billing.upgrade');
  const tPricing = useTranslations('billing.pricing');
  const tTiers = useTranslations('billing.tiers');
  const { number } = useLocaleFormat();

  const config = REASON_CONFIG[reason];
  const description =
    'limitKey' in config
      ? limit === undefined
        ? t(config.noLimitKey)
        : t(config.limitKey, { limit })
      : t('featureLocked', { feature: featureName || t('thisFeature') });
  const currentTierName = currentSubscription?.tier || 'free';

  const getTierIcon = (tierName: string) => {
    switch (tierName) {
      case 'essentials':
        return <Zap className="w-5 h-5" />;
      case 'professional':
        return <Sparkles className="w-5 h-5" />;
      case 'complete':
        return <Crown className="w-5 h-5" />;
      case 'institution':
        return <Crown className="w-5 h-5" />;
      default:
        return <Zap className="w-5 h-5" />;
    }
  };

  const getTierColor = (tierName: string) => {
    switch (tierName) {
      case 'essentials':
        return 'bg-blue-100 text-blue-600 border-blue-200';
      case 'professional':
        return 'bg-primary/10 text-primary border-primary/20';
      case 'complete':
        return 'bg-amber-100 text-amber-600 border-amber-200';
      case 'institution':
        return 'bg-purple-100 text-purple-600 border-purple-200';
      default:
        return 'bg-muted text-muted-foreground border-muted';
    }
  };

  // Filter tiers that are higher than current (exclude institution — contact sales only)
  const availableUpgrades = tiers?.filter((tier) => {
    if (tier.name === 'institution') return false;
    const tierOrder = ['free', 'essentials', 'professional', 'complete'];
    return tierOrder.indexOf(tier.name) > tierOrder.indexOf(currentTierName);
  }) || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className={cn(
            "w-12 h-12 rounded-xl flex items-center justify-center mb-2",
            reason === 'feature_locked' ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"
          )}>
            {config.icon}
          </div>
          <DialogTitle>{t(config.titleKey)}</DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Upgrade Options */}
          {availableUpgrades.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">{t('options')}</p>
              {availableUpgrades.map((tier) => (
                <div
                  key={tier._id}
                  className={cn(
                    "p-4 rounded-xl border transition-colors",
                    tier.isPopular 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center",
                        getTierColor(tier.name)
                      )}>
                        {getTierIcon(tier.name)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-foreground">{tier.displayName}</h4>
                          {tier.isPopular && (
                            <Badge variant="secondary" className="text-xs">
                              {t('recommended')}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{tTiers.has(tier.name as TierKey) ? tTiers(tier.name as TierKey) : tier.description}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                          <span>
                            {t('patients', { count: tier.limits.patientCount })}
                          </span>
                          <span>•</span>
                          <span>
                            {t('credits', { count: (tier.limits as any).aiCredits ?? 0 })}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground">
                        {tPricing('amountPerMonth', {
                          amount: number(tier.priceAmountCents / 100, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('highest')}
            </p>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              {t('maybeLater')}
            </Button>
            <Button asChild className="flex-1">
              <Link href="/user/pricing">
                {t('viewAll')}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Hook to use the upgrade modal
export function useUpgradeModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [modalProps, setModalProps] = useState<Omit<UpgradeModalProps, 'open' | 'onOpenChange'>>({
    reason: 'feature_locked',
  });

  const showUpgradeModal = (props: Omit<UpgradeModalProps, 'open' | 'onOpenChange'>) => {
    setModalProps(props);
    setIsOpen(true);
  };

  const UpgradeModalComponent = () => (
    <UpgradeModal
      open={isOpen}
      onOpenChange={setIsOpen}
      {...modalProps}
    />
  );

  return {
    showUpgradeModal,
    UpgradeModal: UpgradeModalComponent,
  };
}

// Standalone component for feature-locked features
interface FeatureLockedProps {
  featureName: string;
  requiredTier: string;
  children?: React.ReactNode;
}

export function FeatureLocked({ featureName, requiredTier, children }: FeatureLockedProps) {
  const tGuard = useTranslations('billing.guard');
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <div 
        className="relative cursor-pointer group"
        onClick={() => setShowModal(true)}
      >
        <div className="absolute inset-0 bg-background/60 backdrop-blur-sm rounded-lg z-10 flex items-center justify-center">
          <div className="text-center p-4">
            <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground">{featureName}</p>
            <p className="text-xs text-muted-foreground">
              {tGuard('upgradeTo', { plan: requiredTier })}
            </p>
          </div>
        </div>
        <div className="opacity-30 pointer-events-none">
          {children}
        </div>
      </div>

      <UpgradeModal
        open={showModal}
        onOpenChange={setShowModal}
        reason="feature_locked"
        featureName={featureName}
      />
    </>
  );
}
