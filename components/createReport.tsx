'use client'

import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import useDoctor from '@/utils/hooks/useDoctor';
import { useMemo, useState } from "react";
import BeatLoader  from 'react-spinners/BeatLoader';
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from 'sonner'
import PulseLoader from "react-spinners/PulseLoader"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import EditDoctor from '@/components/editDoctor';
import { Editor } from '@/components/editor';
import { useCompletion } from '@ai-sdk/react';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';
import { useAIQueryAccess } from '@/components/subscription-guard';
import { UpgradeModal } from '@/components/upgrade-modal';
import { ViewTransition } from 'react';
import { Spinner } from '@/components/ui/spinner'
import { Id, Doc } from '@/convex/_generated/dataModel';

interface CreateReportProps {
  patientId: Id<"patients">;
  patient: Doc<"patients">;
  records: Doc<"appointments">[];
}

const CreateReport = ({patientId, patient, records}: CreateReportProps) => {

  const t = useTranslations('reports')
  const tCommon = useTranslations('common')
  const [generating, setGenerating] = useState(false)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  
  // Check for ai_report feature access
  const { isAllowed: canUseAIReport, reason: aiBlockReason, isLoading: checkingAccess } = useAIQueryAccess('ai_report');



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


    setGenerating(true)
    try {
      const response = await fetch('/api/ai/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({messages})
      })

      if (!response.ok) {
        throw new Error('Failed to generate report')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let content = ''

      if (!reader) {
        throw new Error('No reader available')
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        content += chunk

        // Update form as we receive chunks
        // Remove markdown code blocks and body tags
        const cleanContent = content
          .replace(/^```html\n?/i, '')
          .replace(/```$/g, '')
          .replace(/<\/?body>/g, '')
          .trim()
        // Ensure the content is wrapped in a paragraph if it's plain text
        const formattedContent = cleanContent.startsWith('<') ? cleanContent : `<p>${cleanContent}</p>`
        
        form.setValue('content', formattedContent, {
          shouldValidate: true,
          shouldDirty: true,
          shouldTouch: true
        })
      }
    } catch (error) {
      console.error('Error generating report:', error)
      toast.error(t('toast.generateFailed'))
    } finally {
      setGenerating(false)
    }
  }

  const schema = useMemo(() => z.object({
    reportType: z.string({ error: t('validation.typeRequired') }),
    content:  z.string({ error: t('validation.contentRequired') }),
  }), [t])


  
  let [color, setColor] = useState("#ffffff")
  let [loading, setLoading] = useState(false)



  type FormValues = z.infer<typeof schema>

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const reportType = form.watch('reportType')



  const doctor = useDoctor()
  const router = useRouter()
  const { requireSubscription } = useSubscriptionGuard()


  const onSubmit = async (values: FormValues) => {
    // Check subscription before proceeding
    if (!requireSubscription("create reports")) return;
    
    setLoading(true)
 
    try{
      const {reportType, content} = values
      const body = {reportType, content, patientId}
      const res = await fetch('/api/patients/create-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const report = await res.json()

      router.refresh()
      router.push(`/user/patients/${patientId}/reports/${report._id}`)

    }
    catch(err){
      console.log(err)
      setLoading(false)
      toast.error(t('toast.saveFailed'))
    }
    // router.push(`/user/patients`)
  }


  return ( 
  <div className="flex flex-col w-full items-start">
    <p className='text-lg text-primary font-bold my-4'>{t('form.createTitle')}</p>
    <ViewTransition>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex bg-muted rounded-md p-4 flex-col w-full text-sm">
          <div className="grid gap-x-8 gap-y-8 grid-cols-2">
            <FormField
              control={form.control}
              name='reportType'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('form.type')}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                  <span className=' font-light text-primary'>{t('form.generateWithScrybe')}{' '}<span className='px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs cursor-pointer'  onClick={fetchReportSuggestions}>{tCommon('yes')}</span></span>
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
                    {/* <Textarea placeholder="Medical history" {...field} /> */}
                    <Editor 
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}  
            />
          <button className="py-2 px-4 rounded-full bg-primary text-primary-foreground text-lg font-semibold w-1/2 center mt-8 mx-auto" type='submit'>
            {
              loading
              ?
              <span className='flex flex-row gap-2 items-center justify-center'><span>{t('form.saving')}</span><Spinner aria-label={tCommon('loading')} data-testid="loader"/></span>
              :
                t('form.save')
            }
          </button>
        </form>
      </Form>
    </ViewTransition>
    
    {/* Upgrade Modal for AI Report */}
    <UpgradeModal
      open={showUpgradeModal}
      onOpenChange={setShowUpgradeModal}
      reason={aiBlockReason?.includes('limit') ? 'ai_query_limit' : 'feature_locked'}
      featureName={t('form.aiFeatureName')}
    />
  </div>
   );
}

export default CreateReport;