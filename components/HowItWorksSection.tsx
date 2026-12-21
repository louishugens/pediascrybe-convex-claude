// components/HowItWorksSection.js

import React from 'react';
import { useTranslations } from 'next-intl';

const steps = [
  { key: 'signUp', icon: '📝' },
  { key: 'addPatients', icon: '👶' },
  { key: 'createRecords', icon: '🔍' },
  { key: 'reports', icon: '📊' },
  { key: 'review', icon: '🧠' },
] as const;

const HowItWorksSection = () => {
  const t = useTranslations('marketing.howItWorks');
  return (
    <div className="bg-background py-12">
      <div className="container mx-auto px-4">
        <h2 className="text-2xl font-bold mb-8 text-center">{t('title')}</h2>
        <div className="space-y-8">
          {steps.map((step, index) => (
            <div key={index} className="flex items-start">
              <div className="text-4xl mr-6">{index + 1}.</div>
              <div>
                <h3 className="text-xl font-semibold mb-2">{t(`items.${step.key}.title`)}</h3>
                <p>{t(`items.${step.key}.description`)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default HowItWorksSection;
