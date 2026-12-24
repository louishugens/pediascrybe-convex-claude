"use client"

import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState, useEffect, useMemo } from "react"
import { useTranslations } from "next-intl"
import {
  appointmentToFormInput,
  makeAppointmentFormSchema,
  type AppointmentFormInput,
  type AppointmentFormValues,
} from "@/components/appointment-form-schema"
import { numberToInput } from "@/lib/form-number"
import { useSafeForm } from "@/hooks/use-safe-form"
import { useDraft } from "@/lib/drafts/use-draft"
import { DraftRestoreBanner, DraftSavedIndicator } from "@/components/drafts/draft-controls"
import { useAiTextField } from "@/hooks/use-ai-text-field"
import { AiReplaceDialog } from "@/components/ai-replace-dialog"
import { toast } from "sonner"
import { Spinner } from "@/components/ui/spinner"
import { refresh } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { Id } from "@/convex/_generated/dataModel"
import { useSubscriptionGuard } from "@/hooks/use-subscription-guard"
import { useOfflineMutation } from "@/lib/offline/hooks/useOfflineMutation"

interface Service {
  _id: Id<"services">;
  name: string;
  price: number;
  currency: string;
}

interface AddAppointmentProps {
  doctorId: Id<"doctors">
  patientId: Id<"patients">
  patient: any
  services: Service[]
}

const AddAppointment = ({ doctorId, patientId, patient, services }: AddAppointmentProps) => {
  // Prompt that waits for the answer: replace the text or add under it
  const [waitingPrompt, setWaitingPrompt] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)
  const { mutate: offlineMutate } = useOfflineMutation({
    apiRoute: "/api/patients/addAppointment",
    optimisticTable: "appointments",
    entityType: "appointment",
    buildOptimisticDoc: (payload) => ({
      ...payload,
      _id: `offline_${Date.now()}`,
      startDate: Date.now(),
      status: "offline",
      _cachedAt: Date.now(),
    }),
  })

  const router = useRouter()
  const { requireSubscription, isLoading: subscriptionLoading } = useSubscriptionGuard()

  // Check if doctor has services
  const hasServices = services && services.length > 0

  const t = useTranslations("appointments.form")
  const tCommon = useTranslations("common")
  const tSave = useTranslations("common.saveStatus")
  const formSchema = useMemo(
    () => makeAppointmentFormSchema((key) => t(`validation.${key}`)),
    [t]
  )

  const form = useForm<AppointmentFormInput>({
    resolver: zodResolver(formSchema) as any,
    shouldFocusError: false,
    defaultValues: appointmentToFormInput(),
  })

  const symptoms = form.watch("motif")
  const height = form.watch("height")
  const weight = form.watch("weight")
  const head = form.watch("head")
  const arm = form.watch("arm")
  const thorax = form.watch("thorax")
  const sao2 = form.watch("sao2")
  const temperature = form.watch("temperature")
  const pulse = form.watch("pulse")
  const respiratory = form.watch("respiratory")
  const systolic = form.watch("systolic")
  const diastolic = form.watch("diastolic")
  const serviceId = form.watch("serviceId")
  const cost = form.watch("cost")

  useEffect(() => {
    if (!symptoms) {
      setThinking(false)
    }
    const timeoutId = setTimeout(() => {
      if (symptoms) {
        setThinking(true)
      }
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [symptoms])

  const { generate, generating, typed: typedFindings, cancel: cancelSuggestion } = useAiTextField({
    api: "/api/ai/diagnostic",
    getText: () => form.getValues("findings"),
    setText: (text) => form.setValue("findings", text, { shouldDirty: true }),
    onFailed: () => toast.error(t("suggestion.failed")),
  })

  const fetchDiagnosticSuggestions = (patient: any, appointment: any) => {
    // Check subscription before AI generation
    if (!requireSubscription("generateDiagnostics")) return;
    if (!symptoms) return;

    const { firstname, lastname, email, mothername, ...patientWithoutIdentity } = patient
    const prompt = `The patient's information is ${JSON.stringify(patientWithoutIdentity)}. The record information is ${JSON.stringify(appointment)}.`

    // Never write over the doctor's own text without asking
    if (form.getValues("findings").trim()) setWaitingPrompt(prompt)
    else void generate(prompt, "replace")
  }

  const { appointments, ...patientWithoutAppointments } = patient

  const onSave = async (values: AppointmentFormValues) => {
    if (subscriptionLoading) {
      toast.error(tSave("notReady"))
      return false
    }
    // Check subscription before proceeding
    if (!requireSubscription("addRecords")) return false

    const result = await offlineMutate({
      ...values,
      serviceId: values.serviceId || undefined,
      patientId,
      doctorId,
    })
    if (!result.success) return false

    if (!result.offline) {
      void refresh([`/user/patients/${patientId}`]).catch(console.error)
    }
    // Saved offline there is no visit id yet: go back to the patient page
    const visitId = result.offline ? undefined : (result.data as { _id?: string })?._id
    return {
      resetTo: appointmentToFormInput(),
      navigate: () =>
        router.push(visitId ? `/user/patients/${patientId}/${visitId}` : `/user/patients/${patientId}`),
    }
  }

  const values = useWatch({ control: form.control }) as AppointmentFormInput
  const patientName = `${patient.firstname} ${patient.lastname}`
  const draft = useDraft<AppointmentFormInput>({
    formType: "consultation_new",
    patientId,
    patientName,
    // While ScrybeGPT writes, keep the doctor's own text
    values: typedFindings === null ? values : { ...values, findings: typedFindings },
    dirty: form.formState.isDirty,
    restore: (kept) => form.reset({ ...appointmentToFormInput(), ...kept }, { keepDefaultValues: true }),
    startOver: () => form.reset(appointmentToFormInput()),
    onLeave: cancelSuggestion,
  })

  const { formRef, busy, submit } = useSafeForm<AppointmentFormInput, AppointmentFormValues>({
    form,
    onSave,
    invalidMessage: t("invalid"),
    initialValues: () => appointmentToFormInput(),
    onDiscard: cancelSuggestion,
    draft,
  })

  const service = form.watch("serviceId")

  // If no services, show prompt to add services
  if (!hasServices) {
    return (
      <div className="py-4">
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl text-primary font-bold">{t("newTitle")}</CardTitle>
              <Button variant="outline" size="icon" asChild>
                <Link href={`/user/patients/${patientId}`} aria-label={t("backToPatient")} title={t("backToPatient")}>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mb-4">
                <span className="text-3xl">⚠️</span>
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">{t("noServices.title")}</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                {t("noServices.body")}
              </p>
              <Button asChild>
                <Link href="/user/profile">
                  {t("noServices.cta")}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="py-4">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-xl text-primary font-bold">{t("newTitle")}</CardTitle>
            <Button variant="outline" size="icon" asChild>
              <Link href={`/user/patients/${patientId}`} aria-label={t("backToPatient")} title={t("backToPatient")}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <DraftRestoreBanner
            draft={draft}
            formType="consultation_new"
            patientName={patientName}
          />
          <Form {...form}>
            <form ref={formRef} noValidate onSubmit={submit} className="space-y-6">
              {/* Record Type (Service) Selection */}
              <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="serviceId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("recordType")}</FormLabel>
                      <Select
                        onValueChange={(value) => {
                          // Radix can send "" when the form is reset
                          if (!value) return;
                          field.onChange(value);
                          const selectedService = services.find((s) => s._id === value);
                          if (selectedService) {
                            form.setValue("cost", numberToInput(selectedService.price), { shouldDirty: true, shouldValidate: true });
                          }
                        }}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("recordTypePlaceholder")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {services.map((service) => (
                            <SelectItem key={service._id} value={service._id}>
                              {t("serviceOption", { name: service.name, price: service.price, currency: service.currency })}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="cost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("servicePrice")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("servicePricePlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Vital Signs Grid */}
              <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                <FormField
                  control={form.control}
                  name="height"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("height")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("heightPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="weight"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("weight")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("weightPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="head"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("head")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("headPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="arm"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("arm")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("armPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="thorax"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("thorax")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("thoraxPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="sao2"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("sao2")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("sao2Placeholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="temperature"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("temperature")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("temperaturePlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pulse"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("pulse")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder={t("pulsePlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="respiratory"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("respiratory")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder={t("respiratoryPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="systolic"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("systolic")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder={t("systolicPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="diastolic"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("diastolic")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder={t("diastolicPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Clinical Notes Grid */}
              <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
                <FormField
                  control={form.control}
                  name="motif"
                  render={({ field }) => (
                    <FormItem>
                      <div className="h-[17px] flex items-center">
                        <FormLabel>{t("motif")}</FormLabel>
                      </div>
                      <FormControl>
                        <Textarea
                          placeholder={t("motifPlaceholder")}
                          className="h-[120px] resize-none overflow-y-auto"
                          {...field}
                        />
                      </FormControl>
                      {patient.portalEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Eye className="h-3 w-3" />
                          {t("visibleOnPortal")}
                        </span>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="findings"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex justify-between items-center h-[17px]">
                        <FormLabel>{t("findings")}</FormLabel>
                        {thinking &&
                          symptoms &&
                          (generating ? (
                            <span className="font-light text-primary flex items-center gap-2">
                              <span className="text-sm">{t("scrybeThinking")}</span>
                              <Spinner aria-label={tCommon("loading")} data-testid="loader" />
                            </span>
                          ) : (
                            <span className="font-light text-primary text-sm">
                              {t("generateWithScrybe")}{" "}
                              <Button
                                type="button"
                                size="sm"
                                className="ml-2 py-0.5 px-3 text-xs h-auto"
                                disabled={busy}
                                onClick={() => fetchDiagnosticSuggestions(patientWithoutAppointments, {
                                  motif: symptoms,
                                  height: height || null,
                                  weight: weight || null,
                                  head: head || null,
                                  arm: arm || null,
                                  thorax: thorax || null,
                                  sao2: sao2 || null,
                                  pulse: pulse || null,
                                  respiratory: respiratory || null,
                                  systolic: systolic || null,
                                  diastolic: diastolic || null,
                                  temperature: temperature || null,
                                })}
                              >
                                {tCommon("yes")}
                              </Button>
                            </span>
                          ))}
                      </div>
                      <FormControl>
                        <Textarea
                          placeholder={t("findingsPlaceholder")}
                          className="h-[120px] resize-none overflow-y-auto"
                          readOnly={generating}
                          {...field}
                        />
                      </FormControl>
                      {patient.portalEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Eye className="h-3 w-3" />
                          {t("visibleOnPortal")}
                        </span>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="otherRemarks"
                  render={({ field }) => (
                    <FormItem className="lg:col-span-2">
                      <FormLabel>{t("otherRemarks")}</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder={t("otherRemarksPlaceholder")}
                          className="h-[120px] resize-none overflow-y-auto"
                          {...field}
                        />
                      </FormControl>
                      {patient.portalEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Eye className="h-3 w-3" />
                          {t("visibleOnPortal")}
                        </span>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Internal Notes — Private */}
              <FormField
                control={form.control}
                name="internalNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("internalNotes")}</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t("internalNotesPlaceholder")}
                        className="h-[120px] resize-none overflow-y-auto border-dashed"
                        {...field}
                      />
                    </FormControl>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <EyeOff className="h-3 w-3" />
                      {t("privateNotOnPortal")}
                    </span>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex flex-col items-center gap-2 pt-4">
                <Button
                  type="submit"
                  disabled={busy || generating}
                  className="w-full max-w-md text-lg font-semibold py-3 rounded-full"
                >
                  {busy ? <span className="flex items-center gap-2"><span>{t("savingRecord")}</span><Spinner aria-label={tCommon("loading")} /></span> : t("addRecord")}
                </Button>
                <DraftSavedIndicator draft={draft} />
              </div>
            </form>
          </Form>
          <AiReplaceDialog
            open={waitingPrompt !== null}
            onOpenChange={(open) => !open && setWaitingPrompt(null)}
            onChoose={(mode) => waitingPrompt !== null && void generate(waitingPrompt, mode)}
          />
        </CardContent>
      </Card>
    </div>
  )
}

export default AddAppointment
