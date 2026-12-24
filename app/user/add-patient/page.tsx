'use client'
import Link from 'next/link'
import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import useDoctor from '@/utils/hooks/useDoctor';
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocaleFormat } from "@/hooks/use-locale-format";
import BeatLoader from 'react-spinners/BeatLoader';
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { CalendarIcon, ArrowLeft, WifiOff } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Form,
  FormControl,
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
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useNetworkStatus } from "@/lib/offline/hooks/useNetworkStatus"
import { useOfflineRoute } from "@/lib/offline/context/OfflineRouteContext"
import { offlineDb } from "@/lib/offline/db"
import type { CachedDoctor } from "@/lib/offline/types"
import { useSafeForm } from "@/hooks/use-safe-form"
import { useDraft } from "@/lib/drafts/use-draft"
import { DraftRestoreBanner, DraftSavedIndicator } from "@/components/drafts/draft-controls"
import { parseDecimalInput } from "@/lib/form-number"

const emptyForm = () => ({
  firstname: "",
  lastname: "",
  email: "",
  birthdate: undefined,
  birthWeight: "",
  mothername: "",
  sex: "",
  religion: "",
  phone: "",
  allergies: "",
  history: "",
  bloodtype: "",
  electrophoresis: "",
})

const AddPatient = () => {

  const t = useTranslations("patients.form")
  const tSex = useTranslations("patients.sex")
  const tCommon = useTranslations("common")
  const tSave = useTranslations("common.saveStatus")
  const { formatDate } = useLocaleFormat()

  const schema = useMemo(() => z.object({
    firstname: z.string().min(1, { error: t("validation.firstName") }),
    lastname:  z.string().min(1, { error: t("validation.lastName") }),
    email: z.string().optional(),
    birthdate: z.date({ error: t("validation.birthDate") }),
    birthWeight: z.preprocess(
      parseDecimalInput,
      z.number({ error: t("validation.birthWeightPositive") }).positive(t("validation.birthWeightPositive")).max(10, t("validation.birthWeightMax")).optional()
    ).optional(),
    mothername: z.string().optional(),
    sex: z.enum(["male", "female"], { error: t("validation.sex") }),
    religion: z.string().optional(),
    phone: z.string().optional(),
    allergies: z.string().optional(),
    history: z.string().optional(),
    bloodtype: z.string().optional(),
    electrophoresis: z.string().optional(),
  }), [t])

  const [cachedDoctor, setCachedDoctor] = useState<CachedDoctor | null>(null)

  type FormValues = z.infer<typeof schema>
  type FormInput = Omit<FormValues, "birthWeight" | "birthdate" | "sex"> & {
    birthWeight: string
    birthdate: Date | undefined
    sex: string
  }

  const form = useForm<FormInput>({
    resolver: zodResolver(schema) as any,
    shouldFocusError: false,
    defaultValues: emptyForm(),
  })

  const doctor = useDoctor()
  const router = useRouter()
  const { isOnline } = useNetworkStatus()
  const offlineCtx = useOfflineRoute()

  // Load cached doctor when offline
  useEffect(() => {
    if (!isOnline && !doctor) {
      offlineDb.doctors
        .toArray()
        .then((docs) => setCachedDoctor(docs[0] ?? null))
        .catch(() => setCachedDoctor(null))
    }
  }, [isOnline, doctor])

  const effectiveDoctor = doctor || cachedDoctor


  // Helper: save the patient to IndexedDB + queue for sync. Returns the page to
  // open, or false when it was not saved (the doctor then has a message).
  const savePatientOffline = async (values: FormValues) => {
    const { firstname, lastname, email, birthdate, birthWeight, mothername, sex, religion, phone, allergies, history, bloodtype, electrophoresis } = values
    // birthWeight is entered in kg but stored in grams
    const birthWeightGrams = typeof birthWeight === "number" ? Math.round(birthWeight * 1000) : undefined
    if (!effectiveDoctor) {
      toast.error(t("toast.doctorOffline"))
      return false
    }

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const now = Date.now()

    const patientDoc = {
      _id: tempId,
      doctorId: effectiveDoctor._id,
      firstname,
      lastname,
      email: email || undefined,
      phone: phone || undefined,
      birthdate: birthdate.getTime(),
      birthWeight: birthWeightGrams,
      sex: sex as "male" | "female",
      mothername: mothername || undefined,
      religion: religion || undefined,
      allergies: allergies || undefined,
      history: history || undefined,
      bloodtype: bloodtype || undefined,
      electrophoresis: electrophoresis || undefined,
      isCompleted: true,
      createdAt: now,
      updatedAt: now,
      _cachedAt: now,
    }

    await offlineDb.patients.put(patientDoc as any)

    await offlineDb.syncQueue.add({
      apiRoute: '/api/patients/addPatient',
      method: 'POST',
      payload: {
        firstname, lastname, email, birthdate, birthWeight: birthWeightGrams,
        mothername, sex, religion, phone,
        doctorId: effectiveDoctor._id,
        allergies, history, bloodtype, electrophoresis,
      },
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
      entityType: 'patient',
      entityId: tempId,
      createdAt: now,
    })

    toast.info(t("toast.savedOffline"))

    return {
      resetTo: emptyForm(),
      navigate: () => offlineCtx?.navigate(`/user/patients/${tempId}`),
    }
  }

  const saveOffline = async (values: FormValues) => {
    try {
      return await savePatientOffline(values)
    } catch (err) {
      console.error(err)
      toast.error(t("toast.offlineFailed"))
      return false
    }
  }

  const onSave = async (values: FormValues) => {
    // If clearly offline, go straight to offline path
    if (!isOnline || !navigator.onLine) return saveOffline(values)

    if (!doctor) {
      toast.error(tSave("notReady"))
      return false
    }

    const { birthWeight, ...rest } = values
    let response: Response
    try {
      response = await fetch('/api/patients/addPatient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...rest,
          // birthWeight is entered in kg but stored in grams
          birthWeight: typeof birthWeight === "number" ? Math.round(birthWeight * 1000) : undefined,
          doctorId: doctor._id,
        })
      })
    } catch (err) {
      // Network failure while supposedly online: fall back to offline save
      console.warn('Online save failed, falling back to offline:', err)
      return saveOffline(values)
    }

    // The server refused the save: a copy in the offline queue would be refused too
    if (!response.ok) {
      toast.error(response.status === 401 ? tSave("sessionExpired") : t("toast.addFailed"))
      return false
    }

    const patient = await response.json()
    return {
      resetTo: emptyForm(),
      navigate: () => router.push(`/user/patients/${patient}`),
    }
  }

  const values = useWatch({ control: form.control }) as FormInput
  const draft = useDraft<FormInput>({
    formType: "patient_new",
    patientId: "",
    patientName: `${values.firstname ?? ""} ${values.lastname ?? ""}`.trim() || undefined,
    values,
    dirty: form.formState.isDirty,
    // A kept date comes back as text
    restore: ({ birthdate, ...kept }) =>
      form.reset(
        { ...emptyForm(), ...kept, birthdate: birthdate ? new Date(birthdate) : undefined },
        { keepDefaultValues: true }
      ),
    startOver: () => form.reset(emptyForm()),
  })

  const { formRef, busy, submit } = useSafeForm<FormInput, FormValues>({
    form,
    onSave,
    initialValues: emptyForm,
    draft,
  })

  return (
    <div className="py-4">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <CardTitle className="text-xl text-primary font-bold">{t("addTitle")}</CardTitle>
              {!isOnline && (
                <Badge variant="outline" className="text-xs gap-1 text-amber-600 border-amber-300">
                  <WifiOff className="h-3 w-3" /> {t("offlineBadge")}
                </Badge>
              )}
            </div>
            <Button variant="outline" size="icon" asChild>
              <Link href="/user/patients">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <DraftRestoreBanner draft={draft} formType="patient_new" />
          <Form {...form}>
            <form ref={formRef} noValidate onSubmit={submit} className="space-y-6">
              <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="firstname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("firstName")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("firstNamePlaceholder")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("lastName")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("lastNamePlaceholder")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="mothername"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("motherName")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("motherNamePlaceholder")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("phone")}</FormLabel>
                      <FormControl>
                        <Input placeholder="+50937000000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("email")}</FormLabel>
                      <FormControl>
                        <Input placeholder="jdoe@gmail.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='sex'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("sex")}</FormLabel>
                      <Select onValueChange={(value) => value && field.onChange(value)} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("sexPlaceholder")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">{tSex("male")}</SelectItem>
                          <SelectItem value="female">{tSex("female")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="religion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("religion")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("religionPlaceholder")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="birthdate"
                  render={({ field }) => (
                    <FormItem className='flex flex-col gap-y-1'>
                      <FormLabel>{t("birthDate")}</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                formatDate(field.value, "PPP")
                              ) : (
                                <span>{t("pickDate")}</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            captionLayout="dropdown"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            startMonth={new Date(1900, 0)}
                            endMonth={new Date()}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="birthWeight"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("birthWeight")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={t("birthWeightPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="allergies"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("allergies")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("allergies")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="bloodtype"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("bloodType")}</FormLabel>
                      <Select onValueChange={(value) => value && field.onChange(value)} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("bloodTypePlaceholder")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="A+">A+</SelectItem>
                          <SelectItem value="A-">A-</SelectItem>
                          <SelectItem value="B+">B+</SelectItem>
                          <SelectItem value="B-">B-</SelectItem>
                          <SelectItem value="AB+">AB+</SelectItem>
                          <SelectItem value="AB-">AB-</SelectItem>
                          <SelectItem value="O+">O+</SelectItem>
                          <SelectItem value="O-">O-</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="electrophoresis"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("electrophoresis")}</FormLabel>
                      <FormControl>
                        <Input placeholder={t("electrophoresis")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="history"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>{t("history")}</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder={t("historyPlaceholder")} 
                          className="min-h-[120px] resize-none"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}  
                />

                <div className="flex flex-col items-center gap-2 pt-4 md:col-span-2">
                  <Button
                    type="submit"
                    disabled={busy || (!isOnline && !effectiveDoctor)}
                    className="w-full max-w-md bg-primary hover:bg-primary/80 text-lg font-semibold py-3 rounded-full"
                  >
                    {busy ? (
                      <BeatLoader color="#ffffff" size={10} aria-label={tCommon("loading")} />
                    ) : !isOnline ? (
                      t("submitOffline")
                    ) : (
                      t("submitAdd")
                    )}
                  </Button>
                  <DraftSavedIndicator draft={draft} />
                </div>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}

export default AddPatient
