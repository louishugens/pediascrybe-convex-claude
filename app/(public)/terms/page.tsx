'use client'
import React from 'react'
import { useTranslations } from 'next-intl'

// Client component: the locale comes from the provider, so the page needs no
// request data and stays instant on client navigation.
const bold = (chunks: React.ReactNode) => <span className='font-semibold'>{chunks}</span>

const TermsPage = () => {
  const t = useTranslations('marketing.terms')
  return (
    <section className='my-24 mx-8 md:mx-24 text-sm'>
      <h1 className='scroll-m-20 pb-4  text-3xl font-extrabold tracking-tight lg:text-4xl'>{t('title')}</h1>
      <h2 className="scroll-m-20 pt-4 text-xl font-semibold tracking-tight first:mt-0">{t('introduction.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('introduction.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('useOfPlatform.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('useOfPlatform.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('responsibilities.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">
        {t.rich('responsibilities.judgment', { b: bold })}
        <br />{t.rich('responsibilities.accuracy', { b: bold })}
        <br />{t.rich('responsibilities.confidentiality', { b: bold })}
      </p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('aiLimitations.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">
        {t.rich('aiLimitations.supplementary', { b: bold })}
        <br />{t.rich('aiLimitations.noLiability', { b: bold })}
        <br />{t.rich('aiLimitations.ongoing', { b: bold })}
      </p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('account.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">
        {t.rich('account.security', { b: bold })}
        <br />{t.rich('account.accuracy', { b: bold })}
      </p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('intellectualProperty.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">
        {t.rich('intellectualProperty.ownership', { b: bold })}
        <br />{t.rich('intellectualProperty.restrictions', { b: bold })}
      </p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('liability.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('liability.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('servicesAndPrices.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('servicesAndPrices.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('changes.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('changes.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('governingLaw.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t('governingLaw.body')}</p>
      <h2 className="scroll-m-20 pt-6 text-xl font-semibold tracking-tight first:mt-0">{t('contact.title')}</h2>
      <p className="leading-7 [&:not(:first-child)]:mt-2">{t.rich('contact.body', {
        email: 'info@pediascrybe.com',
        link: (chunks) => <a className='text-blue-700 italic ' href='mailto:info@pediascrybe.com'>{chunks}</a>,
      })}</p>
    </section>
  )
}

export default TermsPage