'use client'

import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from "react";
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from 'sonner'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Editor } from '@/components/editor';
import { refresh } from '@/app/actions';
import { Id, Doc } from '@/convex/_generated/dataModel';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';
import { useSafeForm } from '@/hooks/use-safe-form';
import { useSaveRequest } from '@/hooks/use-save-request';
import { useDraft } from '@/lib/drafts/use-draft';
import { DraftRestoreBanner, DraftSavedIndicator } from '@/components/drafts/draft-controls';
import { useAiReportText } from '@/hooks/use-ai-report-text';
import { useAIQueryAccess } from '@/components/subscription-guard';
import { UpgradeModal } from '@/components/upgrade-modal';
import { ViewTransition } from 'react';
import { Spinner } from '@/components/ui/spinner'

interface EditReportProps {
  patientId: Id<"patients">;
  report: Doc<"reports">;
  patient: Doc<"patients">;
  records: Doc<"appointments">[];
}

const toFormValues = (report: Doc<"reports">) => ({
  reportType: report.reportType as string,
  content: report.content ?? '',
})

const EditReport = ({patientId, report, patient, records}: EditReportProps) => {
  const t = useTranslations('reports')
  const tCommon = useTranslations('common')
  const tSave = useTranslations('common.saveStatus')
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  
  // Check for ai_report feature access
  const { isAllowed: canUseAIReport, reason: aiBlockReason, isLoading: checkingAccess } = useAIQueryAccess('ai_report');

  const schema = useMemo(() => z.object({
    reportType: z.string().min(1, t('validation.typeRequired')),
    content: z.string().min(1, t('validation.contentRequired')),
  }), [t])

  type FormValues = z.infer<typeof schema>

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: toFormValues(report),
  })

  const reportType = form.watch('reportType')

  const router = useRouter()
  const { requireSubscription, isLoading: subscriptionLoading } = useSubscriptionGuard()
  const save = useSaveRequest()

  const fetchReportSuggestions = async () => {
    // Check if user can use AI Report feature
    if (!canUseAIReport) {
      setShowUpgradeModal(true);
      return;
    }

    // Calculate age from birthdate with granularity for infants
    const birthDate = new Date(patient.birthdate);
    const today = new Date();
    const diffMs = today.getTime() - birthDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    let age: string;
    if (diffDays < 7) {
      age = `${diffDays} day${diffDays !== 1 ? 's' : ''}`;
    } else if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      age = `${weeks} week${weeks !== 1 ? 's' : ''}`;
    } else if (diffDays < 365) {
      const months = Math.floor(diffDays / 30);
      age = `${months} month${months !== 1 ? 's' : ''}`;
    } else {
      const years = Math.floor(diffDays / 365);
      age = `${years} year${years !== 1 ? 's' : ''}`;
    }

    // Format patient info with readable birthdate and calculated age
    const patientInfo = {
      ...patient,
      birthdate: birthDate.toLocaleDateString(),
      age: age,
    };

    const messages = [
      {
        role: "system",
        content: `As ScrybeGPT, your task is to generate a medical ${reportType} or certificate based on the patient's profile and past records, and then output only the HTML-formatted section of the ${reportType}. Follow these steps:
      
                  1. Review the patient's profile and list of past records.
                  2. Summarize the key medical information, including patient details, record dates, symptoms, findings, and recommendations.
                  3. Format this summary using HTML tags for headings, paragraphs, and lists.
                  4. Identify the language used most frequently in the record motifs. If it's different from English, translate the summary into that language.
                  5. After creating the HTML-formatted ${reportType}, output only this section enclosed within HTML tags.
      
                Respond with just the body section of the HTML-formatted medical ${reportType} and ensure it's in the language most frequently identified in the record motifs.`
      },
      {
        role: "user",
        content: `The patient's information are ${JSON.stringify(patientInfo)}`,
      },
      {
        role: "user",
        content: `The patient's records are ${JSON.stringify(records)}`,
      },
      {
        role: "user",
        content: `The report type is ${reportType}`, 
      },
      {
        role: "system",
        content: `Translate the ${reportType} into the most frequently identified language from the record's motif data, and ensure proper HTML formatting.`
      },
      {
        role: "system",
        content: `Filter out everything except the HTML body section of the ${reportType}. The output should start with <body> and end with </body>.`
      }
    ]

    await generate(messages)
  }

  const onSave = async ({ reportType, content }: FormValues) => {
    if (subscriptionLoading) {
      toast.error(tSave('notReady'))
      return false
    }
    // Check subscription before proceeding
    if (!requireSubscription("update reports")) return false

    const result = await save('/api/patients/edit-report', { reportType, content, patientId, id: report._id })
    if (!result.ok) return false

    const target = `/user/patients/${patientId}/reports/${report._id}` as const
    void refresh([target, `${target}/edit-report`, `/user/patients/${patientId}/reports/`]).catch(console.error)
    return {
      resetTo: { reportType, content },
      navigate: () => router.push(target),
    }
  }

  const { generate, generating, typed: typedContent, cancel: cancelSuggestion } = useAiReportText({
    getText: () => form.getValues('content'),
    setText: (html) => form.setValue('content', html, { shouldDirty: true }),
    onFailed: () => toast.error(t('toast.generateFailed')),
  })

  const values = useWatch({ control: form.control }) as FormValues
  const patientName = `${patient.firstname} ${patient.lastname}`
  const draft = useDraft<FormValues>({
    formType: 'report_edit',
    patientId,
    targetId: report._id,
    patientName,
    // While ScrybeGPT writes, keep the doctor's own text
    values: typedContent === null ? values : { ...values, content: typedContent },
    dirty: form.formState.isDirty,
    base: toFormValues(report),
    restore: (kept) => form.reset({ ...toFormValues(report), ...kept }, { keepDefaultValues: true }),
    startOver: () => form.reset(toFormValues(report)),
    onLeave: cancelSuggestion,
  })

  const { formRef, busy, submit } = useSafeForm<FormValues, FormValues>({
    form,
    onSave,
    serverData: report,
    initialValues: () => toFormValues(report),
    onDiscard: cancelSuggestion,
    draft,
  })

  return ( 
  <div className="flex flex-col w-full items-start">
    <p className='text-lg text-primary font-bold my-4'>{t('form.editTitle')}</p>
    <div className='w-full'>
      <DraftRestoreBanner
        draft={draft}
        formType='report_edit'
        patientName={patientName}
        describeValue={(field, value) =>
          field === 'reportType' && typeof value === 'string' && t.has(`type.${value}` as never)
            ? t(`type.${value}` as never)
            : undefined
        }
      />
    </div>
    <ViewTransition>
      <Form {...form}>
        <form ref={formRef} noValidate onSubmit={submit} className="flex bg-muted rounded-md p-4 flex-col w-full text-sm">
          <div className="grid gap-x-8 gap-y-8 grid-cols-2">
            <FormField
              control={form.control}
              name='reportType'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('form.type')}</FormLabel>
                  <Select 
                    value={field.value}
                    // Radix can send "" when the form is reset
                    onValueChange={(value) => value && field.onChange(value)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('form.typePlaceholder')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Report">{t('type.Report')}</SelectItem>
                      <SelectItem value="Certificate">{t('type.Certificate')}</SelectItem>
                      <SelectItem value="ReferenceNote">{t('type.ReferenceNote')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div>
        {
            reportType && 
              (
                generating
                ?
                  <span className=' font-light text-primary flex flex-row gap-2 items-center justify-start'><span>{t('form.scrybeThinking')}</span><Spinner aria-label={tCommon('loading')} data-testid="loader"/></span>
                :
                  <span className=' font-light text-primary'>{t('form.regenerateWithScrybe')}{' '}<span className='px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs cursor-pointer'  onClick={fetchReportSuggestions}>{tCommon('yes')}</span></span>
              )
            
          } 
          </div>
          <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem className='mt-4'>
                  <FormLabel>{t('form.content')}</FormLabel>
                  <FormControl>
                    <Editor 
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}  
            />
          <button className="py-2 px-4 rounded-full bg-primary text-primary-foreground text-lg font-semibold w-1/2 center mt-8 mx-auto disabled:opacity-50" type='submit' disabled={busy || generating}>
            {
              busy
              ?
              <span className='flex flex-row gap-2 items-center justify-center'><span>{t('form.saving')}</span><Spinner aria-label={tCommon('loading')} data-testid="loader"/></span>
              :
                t('form.save')
            }
          </button>
          <div className='mt-2 text-center'>
            <DraftSavedIndicator draft={draft} />
          </div>
        </form>
      </Form>
    </ViewTransition>

    {/* Upgrade Modal for Feature Locked */}
    <UpgradeModal
      open={showUpgradeModal}
      onOpenChange={setShowUpgradeModal}
      reason="feature_locked"
      featureName={t('form.aiFeatureName')}
    />
  </div>
   );
}
 
export default EditReport;
