'use client'
import { motion, useAnimation } from 'motion/react';
import { useEffect } from 'react';
import { useInView } from 'react-intersection-observer';
import React from 'react';
import { useTranslations } from 'next-intl';

const features = [
  { key: 'records', icon: '📝' },
  { key: 'growthCharts', icon: '📈' },
  { key: 'printing', icon: '🖨️' },
  { key: 'diagnostics', icon: '🧠' },
  { key: 'propositions', icon: '💊' },
  { key: 'chat', icon: '💬', comingSoon: true },
] as const;

const FeaturesSection = () => {
  const t = useTranslations('marketing.features');

  const controls = useAnimation();
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.2,
  });

  useEffect(() => {
    if (inView) {
      controls.start('visible');
    }
  }, [controls, inView]);

  return (
    <div ref={ref} className="bg-muted py-12 min-h-screen">
      <div className="container mx-auto px-8 md:px-16">
        <h2 className="text-2xl font-bold mb-8 text-center">{t('title')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              initial="hidden"
              animate={controls}
              variants={{
                hidden: { opacity: 0, y: 50 },
                visible: { opacity: 1, y: 0 },
              }}
              transition={{ duration: 0.8, delay: index * 0.2 }}
            >
              <div className="flex flex-col items-center bg-white p-8 rounded-md shadow-md relative">
                <div className="mb-4 text-4xl">
                  {feature.icon}  {/* Displaying the icon */}
                </div>
                <h3 className="text-xl font-semibold mb-2 self-start">{t(`items.${feature.key}.title`)}</h3>
                <p className='text-muted-foreground'>{t(`items.${feature.key}.description`)}</p>
                {'comingSoon' in feature && <span className="mt-2 text-xs bg-red-500 text-white px-2 py-1 rounded-full absolute top-2 right-2 -rotate-6">{t('comingSoon')}</span>}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default FeaturesSection;
