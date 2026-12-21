"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState, useEffect, useMemo } from "react"
import { useTranslations } from "next-intl"
import { makeAppointmentFormSchema, type AppointmentFormValues } from "@/components/appointment-form-schema"
import { Spinner } from "@/components/ui/spinner"
import { refresh } from "@/app/actions"
import { useCompletion } from '@ai-sdk/react'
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




type FormValues = AppointmentFormValues

interface EditAppointmentProps {
  appointment: any
  patientId: string
  patient: any
  services: Service[]
}

const EditAppointment = ({ appointment, patientId, patient, services }: EditAppointmentProps) => {
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [suggestions, setSuggestions] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)

  const router = useRouter()
  const { requireSubscription } = useSubscriptionGuard()
  const { mutate: offlineMutate } = useOfflineMutation({
    apiRoute: "/api/patients/updateAppointment",
    optimisticTable: "appointments",
    entityType: "appointment",
    buildOptimisticDoc: (payload) => ({
      ...appointment,
      ...payload,
      _cachedAt: Date.now(),
    }),
  })

  const { complete, completion, isLoading } = useCompletion({
    api: '/api/ai/diagnostic',
  });

  const t = useTranslations("appointments.form")
  const tCommon = useTranslations("common")
  const formSchema = useMemo(
    () => makeAppointmentFormSchema((key) => t(`validation.${key}`)),
    [t]
  )

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as any,
    defaultValues: {
      height: appointment.height || undefined,
      weight: appointment.weight || undefined,
      head: appointment.head || undefined,
      motif: appointment.motif || "",
      findings: appointment.findings || "",
      otherRemarks: appointment.otherRemarks || "",
      internalNotes: appointment.internalNotes || "",
      arm: appointment.arm || undefined,
      thorax: appointment.thorax || undefined,
      sao2: appointment.sao2 || undefined,
      temperature: appointment.temperature || undefined,
      pulse: appointment.pulse || undefined,
      respiratory: appointment.respiratory || undefined,
      systolic: appointment.systolic || undefined,
      diastolic: appointment.diastolic || undefined,
      serviceId: appointment.serviceId || undefined,
      cost: appointment.cost || undefined,
    },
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

  const fetchDiagnosticSuggestions = async (patient: any, appointment: any) => {
    // Check subscription before AI generation
    if (!requireSubscription("generate AI diagnostics")) return;
    
    if (symptoms) {
      setGenerating(true)

      const { firstname, lastname, email, mothername, ...patientWithoutIdentity } = patient

      const body = `The patient's information is ${JSON.stringify(patientWithoutIdentity)}. The record information is ${JSON.stringify(appointment)}.`

      await complete(body)
      setGenerating(false)
    }
  }

  // Update findings when completion is received
  useEffect(() => {
    if (completion) {
      setSuggestions(completion);
      form.setValue("findings", completion);
    }
  }, [completion, form]);

  const { appointments, ...patientWithoutAppointments } = patient

  const onSubmit = async (values: FormValues) => {
    // Check subscription before proceeding
    if (!requireSubscription("update records")) return;
    
    setLoading(true)
    try {
      const body = {
        ...values,
        appointmentId: appointment._id,
      }

      const result = await offlineMutate(body)

      if (!result.offline) {
        refresh([
          `/user/patients/${appointment.patientId}/`,
          `/user/patients/${appointment.patientId}/${appointment._id}`,
          `/user/patients/${appointment.patientId}/${appointment._id}/edit-appointment`,
        ])
      }

      router.push(`/user/patients/${patientId}/${appointment._id}`)
    } catch (err) {
      console.log(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="py-4">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-xl text-primary font-bold">{t("editTitle")}</CardTitle>
            <Button variant="outline" size="icon" asChild>
              <Link href={`/user/patients/${patientId}`} aria-label={t("backToPatient")} title={t("backToPatient")}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                          field.onChange(value);
                          const selectedService = services.find((s) => s._id === value);
                          if (selectedService) {
                            form.setValue("cost", selectedService.price);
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
                          type="number"
                          step="0.01"
                          placeholder={t("servicePricePlaceholder")}
                          {...field}
                          value={field.value ?? ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("heightPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("weightPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("headPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("armPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("thoraxPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("sao2Placeholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="0.01"
                          placeholder={t("temperaturePlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="1"
                          placeholder={t("pulsePlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="1"
                          placeholder={t("respiratoryPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="1"
                          placeholder={t("systolicPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          type="number"
                          step="1"
                          placeholder={t("diastolicPlaceholder")}
                          {...field}
                          value={field.value || ""}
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
                          (isLoading ? (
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
                                onClick={() => fetchDiagnosticSuggestions(patientWithoutAppointments, {
                                  motif: symptoms,
                                  height: height || null,
                                  weight: weight || null,
                                  head: head || null,
                                  arm: arm || null,
                                  thorax: thorax || null,
                                  sao2: sao2 || null,
                                  temperature: temperature || null,
                                  pulse: pulse || null,
                                  respiratory: respiratory || null,
                                  systolic: systolic || null,
                                  diastolic: diastolic || null,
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
                          value={completion || field.value}
                          onChange={field.onChange}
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

              <div className="flex justify-center pt-4">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full max-w-md text-lg font-semibold py-3 rounded-full"
                >
                  {loading ? (
                    <span className="flex items-center gap-2"><span>{t("savingRecord")}</span><Spinner aria-label={tCommon("loading")} /></span>
                  ) : (
                    t("updateRecord")
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}

export default EditAppointment
