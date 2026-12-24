'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useForm, useFieldArray, useWatch  } from 'react-hook-form';
import * as Yup from 'yup'
import { yupResolver } from '@hookform/resolvers/yup';
import { useRouter } from 'next/navigation'
import { BeatLoader } from 'react-spinners';
import { XCircleIcon } from '@heroicons/react/24/outline';
import { formatDistanceToNow } from "date-fns"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { Spinner } from '@/components/ui/spinner';
import { refresh } from '@/app/actions';
import { experimental_useObject as useObject } from '@ai-sdk/react';
import { examsSchema } from '@/app/api/ai/exams/schema';
import { z } from 'zod';
import { useMutation, useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { useAIQueryAccess } from '@/components/subscription-guard';
import { UpgradeModal } from '@/components/upgrade-modal';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Id } from '@/convex/_generated/dataModel';
import { toast } from 'sonner';
import { useSafeForm } from '@/hooks/use-safe-form';
import { useDraft } from '@/lib/drafts/use-draft';
import { DraftRestoreBanner, DraftSavedIndicator } from '@/components/drafts/draft-controls';
import { useSaveRequest } from '@/hooks/use-save-request';

type ExamsFormValues = { exams: { exam: string }[] }

/** The visit's exams, or one empty row. */
const toFormValues = (appointment?: any): ExamsFormValues => ({
  exams:
    Array.isArray(appointment?.labOrders) && appointment.labOrders.length > 0
      ? appointment.labOrders.map((o: { examName: string }) => ({ exam: o.examName }))
      : [{ exam: '' }],
})

const makeExamsSchema = (msg: (key: 'examRequired' | 'atLeastOne') => string) => Yup.object({
  exams: Yup.array().of(
    Yup.object().shape({
      exam: Yup.string().required(msg('examRequired')),
  })).required(msg('atLeastOne')).min(1, msg('atLeastOne'))
}).required();

const AddExams = ({patient, patientId, appointment}: { patient: any; patientId: string; appointment?: any }) => {
  const t = useTranslations('labs')
  const tCommon = useTranslations('common')
  const { formatDate } = useLocaleFormat()
  const examsFormSchema = useMemo(() => makeExamsSchema((key) => t(`validation.${key}`)), [t])
  const tSave = useTranslations('common.saveStatus')
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const router = useRouter()
  // Standalone mode: no preset appointment — show the picker, default to "none".
  const isStandalone = !appointment
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | undefined>(undefined)
  const patientAppointments = useQuery(
    api.appointments.listByPatient,
    isStandalone ? { patientId: patientId as Id<'patients'> } : 'skip',
  )
  const selectedAppointment = isStandalone
    ? patientAppointments?.find((a) => a._id === selectedAppointmentId)
    : appointment
  const [thinking, setThinking] = useState(false)
  const [hasFetched, setHasFetched] = useState(false)
  const [noReturn, setNoReturn] = useState(false)

  // Subscription checks
  const { isAllowed: canUseAI, reason: aiBlockReason, isLoading: checkingAccess } = useAIQueryAccess('ai_lab_exam');
  const incrementAIQuery = useMutation(api.usage.incrementAIQuery);
  const { requireSubscription, isLoading: subscriptionLoading } = useSubscriptionGuard();
  const save = useSaveRequest();

  const { object, submit, isLoading, stop } = useObject({
    api: '/api/ai/exams',
    schema: z.object({ elements: z.array(examsSchema) }),
  });

  // This effect runs again when Next.js shows the page again: do not put back
  // suggestions that the doctor removed or already saved.
  const handledObject = useRef<typeof object>(undefined);

  useEffect(() => {
    const exams = object?.elements;
    if (exams && Array.isArray(exams) && exams.length > 0) {
      setNoReturn(false);
      if (handledObject.current === object) return;
      handledObject.current = object;
      // Get current exam names for comparison
      const currentExamNames = fields.map(f => (f as { exam?: string }).exam?.trim().toLowerCase()).filter(Boolean);
      exams.forEach(exam => {
        const examName = exam?.exam?.trim().toLowerCase();
        if (examName && !currentExamNames.includes(examName)) {
          prepend({ exam: exam!.exam! }); // Add new unique exams to the top
        }
      });
      return;
    }
    if (
      hasFetched &&
      !isLoading &&
      (!exams || (Array.isArray(exams) && exams.length === 0))
    ) {
      setNoReturn(true);
    } else {
      setNoReturn(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [object, hasFetched, isLoading]);

  const fetchExamsSuggestions = async () => {
    // Check if user can use AI
    if (!canUseAI) {
      setShowUpgradeModal(true);
      return;
    }

    setHasFetched(true);
    
    // Increment AI query usage
    try {
      await incrementAIQuery({});
    } catch (error) {
      console.error('Failed to increment AI usage:', error);
    }

      const ctxAppt = selectedAppointment;
      const body = {
        patient: {
          age: formatDistanceToNow(new Date(patient.birthdate)),
          gender: patient.sex,
          allergies: patient.allergies,
          history: patient.history,
        },
        appointment: ctxAppt
          ? {
              motif: ctxAppt.motif,
              findings: ctxAppt.findings,
              height: ctxAppt.height,
              weight: ctxAppt.weight,
              headCircumference: ctxAppt.head,
              armCircumference: ctxAppt.arm,
              thoracicCircumference: ctxAppt.thorax,
              sao2: ctxAppt.sao2,
              temperature: ctxAppt.temperature,
              pulse: ctxAppt.pulse,
              respiratory: ctxAppt.respiratory,
              systolic: ctxAppt.systolic,
              diastolic: ctxAppt.diastolic,
            }
          : undefined,
      }
      submit(body)


      // object?.forEach(exam => {
      //   prepend(exam)
      // })
      // setThinking(false)
      
      // try {
      //   const response = await fetch('/api/diagnostic', {
      //     method: 'POST',
      //     headers: {
      //       'Content-Type': 'application/json',
      //     },
      //     body: JSON.stringify({messages})
      //   });
      //   const data = await response.json();
      //   console.log('data :>> ', data);
      //   const myexams = JSON.parse(data)
      //   console.log('myexams :>> ', myexams);
      //   myexams.forEach(exam => {
      //     prepend(exam)
      //   }
      //   )
      //   setThinking(false)
      // } catch (error) {
      //   console.error("Error fetching suggestions:", error);
      // }
  };


  //   const fetchExamsSuggestions = async () => {
  //     setThinking(true)
  //       const messages = [
  //         {role: "system", content: "Generate a list of lab exams based on the patient's symptoms and diagnostics.\
  //         provide it in JSON array format as follow: [{exam: \"urines\"}, {exam: \"X-ray\"}] 'exam'. \
  //         send an empty array if no exams are suggested. Only send the JSON and nothing else"},
  //         {role: "user", content: `The patient is ${formatDistanceToNow(new Date(patient.birthdate))}`},
  //         // {role: "system", content: "mimic the pediatrician's language and resppond as if you where the pediatrician writing the diagnostic."},
  //         // {role: "system", content: "summarize your findings in a few sentences."},
  //         {role: "user", content: appointment.motif ? `The patient symptoms are ${appointment.motif}` : ''},
  //         {role: "user", content: appointment.finding ? `The pediatrician's diagnostic is ${appointment.finding}` : ''},
  //         // {role: "system", content: "Translate the list in the language the symptoms and diagnostics are provided."},
  //       ]

        
  //       try {
  //         const response = await fetch('/api/diagnostic', {
  //           method: 'POST',
  //           headers: {
  //             'Content-Type': 'application/json',
  //           },
  //           body: JSON.stringify({messages})
  //         });
  //         const data = await response.json();
  //         console.log('data :>> ', data);
  //         const myexams = JSON.parse(data)
  //         console.log('myexams :>> ', myexams);
  //         myexams.forEach(exam => {
  //           prepend(exam)
  //         }
  //         )
  //         setThinking(false)
  //       } catch (error) {
  //         console.error("Error fetching suggestions:", error);
  //       }
  //   };

  //       fetchExamsSuggestions();

  // }, [patient.birthdate]);

  // console.log('user :>> ', user);
  // console.log('day :>> ', day);
  const form = useForm<ExamsFormValues>({
    resolver: yupResolver(examsFormSchema) as any,
    shouldFocusError: false,
    defaultValues: toFormValues(appointment),
  });
  const {
    register,
    formState: { errors, isDirty },
    control,
  } = form;

  const { fields, append, prepend, remove } = useFieldArray({
    name: "exams",
    control,
    rules: {
      required: t("validation.atLeastOne")
    }
  });

  const onSave = async ({ exams }: ExamsFormValues) => {
    if (subscriptionLoading) {
      toast.error(tSave("notReady"))
      return false
    }
    // Check subscription before proceeding
    if (!requireSubscription("add lab exams")) return false

    // Pick the effective appointment: preset (in-visit) or user-picked (standalone).
    const effectiveAppointmentId = appointment?._id ?? selectedAppointmentId ?? undefined
    const result = await save('/api/patients/addExams', {
      exams,
      ...(effectiveAppointmentId ? { appointmentId: effectiveAppointmentId } : { patientId }),
    })
    if (!result.ok) return false

    setSelectedAppointmentId(undefined)
    const target = effectiveAppointmentId
      ? `/user/patients/${patientId}/${effectiveAppointmentId}` as const
      : `/user/patients/${patientId}/labs` as const
    void refresh(effectiveAppointmentId ? [target, `${target}/add-exams`] : [target]).catch(console.error)
    return {
      resetTo: isStandalone ? toFormValues() : { exams },
      navigate: () => router.push(target),
    }
  }

  const values = useWatch({ control }) as ExamsFormValues
  const patientName = `${patient.firstname} ${patient.lastname}`
  // The picked visit is part of the unfinished work
  const draft = useDraft<ExamsFormValues & { selectedAppointmentId?: string }>({
    formType: 'lab_order',
    patientId,
    targetId: appointment?._id,
    patientName,
    values: { ...values, selectedAppointmentId },
    dirty: isDirty || selectedAppointmentId !== undefined,
    base: appointment ? toFormValues(appointment) : undefined,
    restore: ({ selectedAppointmentId: visitId, exams }) => {
      form.reset(exams ? { exams } : toFormValues(appointment), { keepDefaultValues: true })
      setSelectedAppointmentId(visitId)
    },
    startOver: () => {
      form.reset(toFormValues(appointment))
      setSelectedAppointmentId(undefined)
    },
    onLeave: stop,
  })

  const { formRef, busy, submit: submitForm } = useSafeForm<ExamsFormValues, ExamsFormValues>({
    form,
    onSave,
    serverData: appointment,
    initialValues: () => toFormValues(appointment),
    otherChanges: selectedAppointmentId !== undefined,
    onDiscard: () => {
      stop()
      setSelectedAppointmentId(undefined)
    },
    draft,
  })

  return (
    <div className="pb-4">
    <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 mt-4 text-sm">
      <p>{t("form.title")}</p>
      <DraftRestoreBanner draft={draft} formType='lab_order' patientName={patientName} />
      {isStandalone && (
        <div className="mt-4">
          <label className="flex flex-col gap-2">
            <span className="font-medium text-sm">{t("form.attachToVisit")}</span>
            <Select
              value={selectedAppointmentId ?? 'none'}
              onValueChange={(v) => setSelectedAppointmentId(v === 'none' ? undefined : v)}
            >
              <SelectTrigger className="bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("form.standaloneOption")}</SelectItem>
                {(patientAppointments ?? []).map((a) => (
                  <SelectItem key={a._id} value={a._id}>
                    {formatDate(a.startDate, 'PP')}
                    {a.motif ? ` · ${a.motif}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
      )}
      <form ref={formRef} noValidate className='mt-4' onSubmit={submitForm}>
      {
        noReturn ? (
          <span className='font-light text-red-500'>{t("form.noSuggestions")}</span>
        ) : isLoading || checkingAccess ? (
          <span className='font-light text-primary flex flex-row gap-2 items-center justify-start'><span>{t("form.scrybeThinking")}</span><Spinner aria-label={tCommon("loading")} data-testid="loader"/></span>
        ) : !canUseAI ? (
          <span className='font-light text-amber-600'>
            {aiBlockReason ? t('form.featureUnavailable') : t('form.proRequired')}{' '}
            <span className='px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs cursor-pointer' onClick={() => setShowUpgradeModal(true)}>{t("form.upgrade")}</span>
          </span>
        ) : (
          <span className=' font-light text-primary'>{t("form.generateWithScrybe")}{" "}<span className='px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs cursor-pointer'  onClick={fetchExamsSuggestions}>{tCommon("yes")}</span></span>
        )
      }
      {fields.map((field, index) => {
        return (
          <section key={field.id} className="relative pt-8">
            <XCircleIcon className='h-6 w-6 text-red-500 absolute right-0 top-0 mt-4 mr-4 cursor-pointer' onClick={() => remove(index)}/>
            <div className='w-full'>
              <label className="flex flex-col mb-4 h-16">
                <span className='font-medium text-sm'>{t("form.exam", { number: index + 1 })}</span>
                <input placeholder={t("form.examPlaceholder")} className='placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full text-sm py-1 px-4' type='text' aria-invalid={!!errors?.exams?.[index]?.exam} {...register(`exams.${index}.exam`)}/>
                <p className='px-4 pt-1 text-sm text-red-600'>{errors?.exams?.[index]?.exam?.message}</p>
              </label>
            </div>
          </section>
          )
        })}
        <p className='px-4 pt-1 text-sm text-red-600'>{(errors?.exams?.root?.message ?? errors?.exams?.message)?.toString()}</p>
        <div className="flex flex-row justify-between">
          <button className='py-1 px-4 rounded-full bg-primary text-primary-foreground text-sm  mt-4' type='button' onClick={() => append({exam: ''})}>
            {tCommon("add")}
          </button>
          {<button className='py-1 px-4 rounded-full bg-primary text-primary-foreground text-sm  mt-4 disabled:opacity-50' type='submit' disabled={busy}>
            {
              busy
              ?
              <span className='flex flex-row gap-2 items-center justify-center'><span>{t("form.saving")}</span><Spinner aria-label={tCommon("loading")} data-testid="loader"/></span>
              :
                t("form.save")}
          </button>}
        </div>
        <div className='mt-2 text-right'>
          <DraftSavedIndicator draft={draft} />
        </div>
      </form>
      
    </div>
    
    {/* Upgrade Modal */}
    <UpgradeModal
      open={showUpgradeModal}
      onOpenChange={setShowUpgradeModal}
      reason={aiBlockReason?.includes('limit') ? 'ai_query_limit' : 'feature_locked'}
      featureName={t("form.aiFeatureName")}
    />
    </div>
  )
}

export default AddExams