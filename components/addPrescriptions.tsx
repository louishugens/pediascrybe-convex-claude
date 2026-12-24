'use client'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useForm, Control, useFieldArray, useWatch, FieldError  } from 'react-hook-form';
import * as Yup from 'yup'
import { yupResolver } from '@hookform/resolvers/yup';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation'
import { BeatLoader } from 'react-spinners';
import { XCircleIcon } from '@heroicons/react/24/outline';
import { formatDistanceToNow } from "date-fns"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import PulseLoader from "react-spinners/PulseLoader"
import  * as z from "zod"
import { refresh } from '@/app/actions';
import { experimental_useObject as useObject } from '@ai-sdk/react';
import { prescriptionsSchema } from '@/app/api/ai/prescriptions/schema';
import { useMutation, useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { useAIQueryAccess, useSubscriptionCheck } from '@/components/subscription-guard';
import { UpgradeModal } from '@/components/upgrade-modal';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';
import { ArrowLeft, PlusIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { Doc, Id } from '@/convex/_generated/dataModel';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { toast } from 'sonner';
import { useSafeForm } from '@/hooks/use-safe-form';
import { useDraft } from '@/lib/drafts/use-draft';
import { DraftRestoreBanner, DraftSavedIndicator } from '@/components/drafts/draft-controls';
import { useSaveRequest } from '@/hooks/use-save-request';
import { confirmNavigation } from '@/lib/unsaved-changes';
import { numberToInput, parseDecimalInput } from '@/lib/form-number';

type PatientType = Doc<"patients">;
type AppointmentType = Doc<"appointments"> & {
  prescriptions?: Doc<"prescriptions">[];
  labOrders?: Doc<"labOrders">[];
};


type ValidationKey =
  | 'drugRequired'
  | 'countMin'
  | 'unitRequired'
  | 'posologyRequired'
  | 'atLeastOne';

const makeFormSchema = (msg: (key: ValidationKey) => string) =>
  z.object({
    prescriptions: z
      .array(
        z.object({
          drug: z
            .string()
            .min(1, { message: msg('drugRequired') })
            .refine((value) => value.trim() !== "", {
              message: msg('drugRequired'),
            }),
          count: z.preprocess(
            parseDecimalInput,
            z.number({ error: msg('countMin') }).min(1, { message: msg('countMin') })
          ),
          unit: z.string().min(1, { message: msg('unitRequired') }).default("flacon"),
          posology: z
            .string()
            .min(1, { message: msg('posologyRequired') })
            .refine((value) => value.trim() !== "", {
              message: msg('posologyRequired'),
            }),
        })
      )
      .min(1, { message: msg('atLeastOne') }),
  });


type PrescriptionRow = { drug: string; count: string; unit: string; posology: string }
type PrescriptionsFormInput = { prescriptions: PrescriptionRow[] }
type PrescriptionsFormValues = z.infer<ReturnType<typeof makeFormSchema>>

/** The visit's prescriptions (or the given rows) and one empty row to fill in. */
const toFormValues = (
  rows?: { drug: string; count: number; unit: string; posology: string }[]
): PrescriptionsFormInput => ({
  prescriptions: [
    ...(Array.isArray(rows) ? rows : []).map((p) => ({
      drug: p.drug,
      count: numberToInput(p.count),
      unit: p.unit,
      posology: p.posology,
    })),
    { drug: '', count: '', unit: '', posology: '' },
  ],
})

const AddPrescriptions = ({patient, patientId, appointment}: {patient: PatientType, patientId: string, appointment?: AppointmentType}) => {
  const t = useTranslations('prescriptions')
  const tCommon = useTranslations('common')
  const { formatDate } = useLocaleFormat()
  const formSchema = useMemo(() => makeFormSchema((key) => t(`validation.${key}`)), [t])
  const tSave = useTranslations('common.saveStatus')
  const [noReturn, setNoReturn] = useState(false)
  const [hasFetched, setHasFetched] = useState(false)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const router = useRouter()
  const isStandalone = !appointment
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | undefined>(undefined)
  const patientAppointments = useQuery(
    api.appointments.listByPatient,
    isStandalone ? { patientId: patientId as Id<'patients'> } : 'skip',
  )
  const selectedAppointment = isStandalone
    ? patientAppointments?.find((a) => a._id === selectedAppointmentId)
    : appointment
  // const [thinking, setThinking] = useState(false)
  let [generating, setGenerating] = useState(false)

  // Subscription checks
  const { isAllowed: canUseAI, reason: aiBlockReason, isLoading: checkingAccess } = useAIQueryAccess('ai_prescription');
  const { hasAccess: hasPrescriptionAccess, isLoading: checkingPrescriptionAccess } = useSubscriptionCheck('ai_prescription');
  const incrementAIQuery = useMutation(api.usage.incrementAIQuery);
  const { requireSubscription, isLoading: subscriptionLoading } = useSubscriptionGuard();
  const save = useSaveRequest();
  const [showFeatureLockedModal, setShowFeatureLockedModal] = useState(false);

  const { object, submit, isLoading, stop } = useObject({
    api: '/api/ai/prescriptions',
    schema: z.object({ elements: z.array(prescriptionsSchema) }),
  });

  const fetchPrescriptionsSuggestions = async () => {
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
      patient:{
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
  };

  // This effect runs again when Next.js shows the page again: do not put back
  // suggestions that the doctor removed or already saved.
  const handledObject = useRef<typeof object>(undefined);

  useEffect(() => {
    const prescriptions = object?.elements;
    if (prescriptions && Array.isArray(prescriptions) && prescriptions.length > 0) {
      setNoReturn(false);
      if (handledObject.current === object) return;
      handledObject.current = object;
      // Get current drug names for comparison
      const currentDrugNames = fields.map(f => f.drug?.trim().toLowerCase());
      prescriptions.forEach(prescription => {
        if (
          prescription &&
          typeof prescription.drug === 'string' &&
          typeof prescription.count === 'number' &&
          typeof prescription.unit === 'string' &&
          typeof prescription.posology === 'string'
        ) {
          const drugName = prescription.drug.trim().toLowerCase();
          if (
            drugName &&
            !currentDrugNames.includes(drugName)
          ) {
            prepend({
              drug: prescription.drug,
              count: numberToInput(prescription.count),
              unit: prescription.unit,
              posology: prescription.posology,
            });
          }
        }
      });
      return;
    }
    if (
      hasFetched &&
      !isLoading &&
      (!prescriptions || (Array.isArray(prescriptions) && prescriptions.length === 0))
    ) {
      setNoReturn(true);
    } else {
      setNoReturn(false);
    }
  }, [object, hasFetched, isLoading]);

  // useEffect(() => {
  //   const fetchPrescriptionsSuggestions = async () => {
  //     setThinking(true)

  //       const messages = [
  //         {role: "system", content: "Generate a list of drug prescriptions based on the patient's symptoms and diagnostics.\
  //         provide it in JSON array format as in the following example : [{drug: \"Paracetamol\", count: 1, unit: \"flacon\", posology: \"1 pill twice a day\"}, ... ] \
  //         send an empty array if no drugs are suggested. Only send the JSON and nothing else. Use same language as the one used in the symptoms and diagnostics."},
  //         {role: "user", content: `The patient is ${formatDistanceToNow(new Date(patient.birthdate))}`},
  //         {role: "user", content: appointment.motif ? `The patient symptoms are ${appointment.motif}` : ''},
  //         {role: "user", content: appointment.finding ? `The pediatrician's diagnostic is ${appointment.finding}` : ''},
  //         {role: "system", content: "Translate the list in the language the symptoms and diagnostics are provided."},
  //         // {
  //         //   role: "system",
  //         //   content: "As ScrybeGPT, your task is to generate a list of drug prescriptions for a patient, based on their symptoms and diagnostics. Follow these steps:\
  //         //             \
  //         //             1. Receive and understand the patient's age, symptoms, and pediatrician's diagnosis.\
  //         //             2. Based on the age, symptoms, and diagnosis, determine appropriate medications.\
  //         //             3. For each medication, decide the quantity (count), unit (e.g., flacon, pill), and posology (e.g., '1 pill twice a day').\
  //         //             4. Compile the medications into a JSON array. Each entry should include the drug name, count, unit, and posology.\
  //         //             5. If no medications are necessary, send an empty JSON array.\
  //         //             6. Ensure the JSON array is formatted correctly.\
  //         // \
  //         //           Provide the output in the same language as the symptoms and diagnostics. Only send the JSON array as the response."
  //         // },
  //         // {
  //         //   role: "user",
  //         //   content: `The patient is ${formatDistanceToNow(new Date(patient.birthdate))}`
  //         // },
  //         // {
  //         //   role: "user",
  //         //   content: appointment.motif ? `The patient symptoms are ${appointment.motif}` : ''
  //         // },
  //         // {
  //         //   role: "user",
  //         //   content: appointment.finding ? `The pediatrician's diagnostic is ${appointment.finding}` : ''
  //         // },
  //         // {
  //         //   role: "system",
  //         //   content: "Translate the list into the language the symptoms and diagnostics are provided."
  //         // }
          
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

  //       fetchPrescriptionsSuggestions();

  // }, [patient.birthdate]);

  const form = useForm<PrescriptionsFormInput>({
    resolver: zodResolver(formSchema) as any,
    shouldFocusError: false,
    defaultValues: toFormValues(appointment?.prescriptions),
  });
  const {
    register,
    formState: { errors, isDirty },
    control,
  } = form;

  const { fields, append, prepend, remove } = useFieldArray({
    name: "prescriptions",
    control,
    rules: {
      required: t("validation.atLeastOne")
    }
  });

  const onSave = async ({ prescriptions }: PrescriptionsFormValues) => {
    if (checkingPrescriptionAccess || subscriptionLoading) {
      toast.error(tSave("notReady"))
      return false
    }
    // Check prescription feature access
    if (!hasPrescriptionAccess) {
      setShowFeatureLockedModal(true);
      return false;
    }
    // Check subscription before proceeding
    if (!requireSubscription("add prescriptions")) return false;

    const effectiveAppointmentId = appointment?._id ?? selectedAppointmentId ?? undefined
    const result = await save('/api/patients/addPrescriptions', {
      prescriptions,
      ...(effectiveAppointmentId ? { appointmentId: effectiveAppointmentId } : { patientId }),
    })
    if (!result.ok) return false

    setSelectedAppointmentId(undefined)
    const target = effectiveAppointmentId
      ? `/user/patients/${patientId}/${effectiveAppointmentId}` as const
      : `/user/patients/${patientId}/prescriptions` as const
    void refresh(effectiveAppointmentId ? [target, `${target}/add-prescription`] : [target]).catch(console.error)
    return {
      resetTo: toFormValues(isStandalone ? undefined : prescriptions),
      navigate: () => router.push(target),
    }
  }

  const values = useWatch({ control }) as PrescriptionsFormInput
  const patientName = `${patient.firstname} ${patient.lastname}`
  // The picked visit is part of the unfinished work
  const draft = useDraft<PrescriptionsFormInput & { selectedAppointmentId?: string }>({
    formType: 'prescription',
    patientId,
    targetId: appointment?._id,
    patientName,
    values: { ...values, selectedAppointmentId },
    dirty: isDirty || selectedAppointmentId !== undefined,
    base: appointment ? toFormValues(appointment?.prescriptions) : undefined,
    restore: ({ selectedAppointmentId: visitId, prescriptions }) => {
      form.reset(prescriptions ? { prescriptions } : toFormValues(appointment?.prescriptions), { keepDefaultValues: true })
      setSelectedAppointmentId(visitId)
    },
    startOver: () => {
      form.reset(toFormValues(appointment?.prescriptions))
      setSelectedAppointmentId(undefined)
    },
    onLeave: stop,
  })

  const { formRef, busy, submit: submitForm } = useSafeForm<PrescriptionsFormInput, PrescriptionsFormValues>({
    form,
    onSave,
    serverData: appointment,
    initialValues: () => toFormValues(appointment?.prescriptions),
    otherChanges: selectedAppointmentId !== undefined,
    onDiscard: () => {
      stop()
      setSelectedAppointmentId(undefined)
    },
    draft,
  })

  // console.log('errors :>> ', errors?.prescriptions?.[4].count);


  const handleBack = () => {
    confirmNavigation(() => {
      if (appointment?._id) {
        router.push(`/user/patients/${patientId}/${appointment._id}`);
      } else {
        router.push(`/user/patients/${patientId}/prescriptions`);
      }
    });
  };

  return (
    <div className="pb-4">
    <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 mt-4 text-sm">
      <div className="flex items-center justify-between mb-2">
        <p className='font-bold'>{t("form.title")}</p>
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("form.return")}
        </button>
      </div>
      <DraftRestoreBanner draft={draft} formType='prescription' patientName={patientName} />
      {isStandalone && (
        <div className="mt-2">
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
        ) : (
          <span className='font-light text-primary flex flex-row gap-2 items-center justify-start'><span>{t("form.generateWithScrybe")}</span><span className='px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs cursor-pointer' onClick={fetchPrescriptionsSuggestions}>{tCommon("yes")}</span></span>
        )
      }
      {fields.map((field, index) => {
        return (
          <div key={field.id} className="relative pt-8">
            <XCircleIcon className='h-6 w-6 text-red-500 absolute right-0 top-0 mt-4 mr-4 cursor-pointer' onClick={() => remove(index)}/>
            <div className='grid grid-cols-12 gap-4'>
              <div className="col-span-4">
                <label className="flex flex-col mb-4 h-16">
                  <span className='font-medium text-sm'>{t("form.drug", { number: index + 1 })}</span>
                  <input placeholder='Paracetamol' className='placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full text-sm py-1 px-4' type='text' aria-invalid={!!errors?.prescriptions?.[index]?.drug} {...register(`prescriptions.${index}.drug`)}/>
                  <p className='px-4 pt-1 text-sm text-red-600'>{errors?.prescriptions?.[index]?.drug?.message}</p>
                </label>
              </div>
              <div className="col-span-2">
                <label className="flex flex-col mb-4 h-16">
                  <span className='font-medium text-sm'>{t("form.count")}</span>
                  <input  
                    className='placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full text-sm py-1 px-4' 
                    type='text'
                    inputMode='numeric'
                    aria-invalid={!!errors?.prescriptions?.[index]?.count}
                    {...register(`prescriptions.${index}.count`)}
                  />
                  <p className='px-4 pt-1 text-sm text-red-600'>{errors?.prescriptions?.[index]?.count?.message}</p>
                </label>
              </div>
              <div className="col-span-2">
                <label className="flex flex-col mb-4 h-16">
                  <span className='font-medium text-sm'>{t("form.unit")}</span>
                  <input placeholder={t("form.unitPlaceholder")} className='placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full text-sm py-1 px-4' type='text' aria-invalid={!!errors?.prescriptions?.[index]?.unit} {...register(`prescriptions.${index}.unit`)}/>
                  <p className='px-4 pt-1 text-sm text-red-600'>{errors?.prescriptions?.[index]?.unit?.message}</p>
                </label>
              </div>
              <div className="col-span-4">
                <label className="flex flex-col mb-4 h-16">
                  <span className='font-medium text-sm'>{t("form.posology")}</span>
                  <input placeholder={t("form.posologyPlaceholder")} className='placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full text-sm py-1 px-4' type='text' aria-invalid={!!errors?.prescriptions?.[index]?.posology} {...register(`prescriptions.${index}.posology`)}/>
                  <p className='px-4 pt-1 text-sm text-red-600'>{errors?.prescriptions?.[index]?.posology?.message}</p>
                </label>
              </div>
            </div>
            
          </div>
          )
        })}
        <p className='px-4 pt-1 text-sm text-red-600'>{errors?.prescriptions?.root?.message ?? errors?.prescriptions?.message}</p>
        <div className="flex flex-row justify-between">
          <button className='py-1 px-4 rounded-full bg-primary/70 hover:bg-primary text-primary-foreground text-sm  mt-4 flex flex-row gap-2 items-center justify-center' type='button' onClick={() => append({drug: '', count: '1', unit: 'flacon', posology: ''})}>
            <PlusIcon className='h-4 w-4' />
            {t("form.addMedicine")}
          </button>
          {<button className='py-1 px-4 rounded-full bg-primary text-primary-foreground text-sm  mt-4 flex flex-row gap-2 items-center justify-center disabled:opacity-50' type='submit' disabled={busy}>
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
    
    {/* Upgrade Modal for AI */}
    <UpgradeModal
      open={showUpgradeModal}
      onOpenChange={setShowUpgradeModal}
      reason={aiBlockReason?.includes('limit') ? 'ai_query_limit' : 'feature_locked'}
      featureName={t("form.aiFeatureName")}
    />

    {/* Upgrade Modal for Feature Locked */}
    <UpgradeModal
      open={showFeatureLockedModal}
      onOpenChange={setShowFeatureLockedModal}
      reason="feature_locked"
      featureName={t("form.featureName")}
    />
    </div>
  )
}

export default AddPrescriptions