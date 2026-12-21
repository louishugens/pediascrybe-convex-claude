'use client'
import Link from 'next/link'
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocaleFormat } from "@/hooks/use-locale-format";
import BeatLoader from 'react-spinners/BeatLoader';
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { CalendarIcon, ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"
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
import { refresh } from '@/app/actions';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';

const EditPatient = ({patient, doctorId}) => {
  // const schema = yup.object({
  //   firstname: yup.string().required("Please enter patient's first name"),
  //   lastname:  yup.string().required("Please enter patient's last name"),
  //   email: yup.string().email('Invalid email').nullable(),
  //   birthdate: yup.date().required("Please enter patient's birth date"),
  //   mothername: yup.string(),
  //   sex: yup.string(),
  //   religion: yup.string().nullable(true),
  //   phone: yup.string()
  // }).required();

  const t = useTranslations("patients.form")
  const tSex = useTranslations("patients.sex")
  const tCommon = useTranslations("common")
  const { formatDate } = useLocaleFormat()

  const schema = useMemo(() => z.object({
    firstname: z.string().min(1, { message: t("validation.firstName") }),
    lastname: z.string().min(1, { message: t("validation.lastName") }),
    email: z.union([
      z.email({ message: t("validation.email") }),
      z.literal('')
    ]).optional(),
    birthdate: z.date({ message: t("validation.birthDate") }),
    birthWeight: z.number().positive(t("validation.birthWeightPositive")).max(10, t("validation.birthWeightMax")).optional(),
    mothername: z.string().optional(),
    sex: z.string().min(1, { message: t("validation.sex") }),
    religion: z.string().optional(),
    phone: z.string().optional(),
    allergies: z.string().optional(),
    history: z.string().optional(),
    bloodtype: z.string().optional(),
    electrophoresis: z.string().optional(),
  }), [t])

  type FormValues = z.infer<typeof schema>
  
  const [loading, setLoading] = useState(false)

  const form = useForm<FormValues>({
    defaultValues:{
      firstname: patient.firstname || null,
      lastname: patient.lastname || null,
      email: patient.email || "",
      phone: patient.phone || "",
      birthdate: new Date(patient.birthdate) || undefined,
      // stored in grams, edited in kg
      birthWeight: typeof patient.birthWeight === "number" ? patient.birthWeight / 1000 : undefined,
      mothername: patient.mothername || "",
      sex: patient.sex || "",
      religion: patient.religion || "",
      allergies: patient.allergies || "",
      history: patient.history || "",
      bloodtype: patient.bloodtype || "",
      electrophoresis: patient.electrophoresis || "",
    },
    resolver: zodResolver(schema),
    mode: 'onBlur',
    reValidateMode: 'onBlur'
  });

  const router = useRouter()
  const { requireSubscription } = useSubscriptionGuard()


  const onSubmit = async (values) => {
    // Check subscription before proceeding
    if (!requireSubscription("updatePatients")) return;
    
    setLoading(true)
 
    try{
      const {firstname, lastname, email, birthdate, birthWeight, mothername, sex, religion, phone, allergies, history, bloodtype, electrophoresis} = values
      // birthWeight is edited in kg but stored in grams
      const birthWeightGrams = typeof birthWeight === "number" ? Math.round(birthWeight * 1000) : undefined
      const body = {firstname, lastname, email, birthdate, birthWeight: birthWeightGrams, mothername, sex, religion, phone, id: patient._id, allergies, history, bloodtype, electrophoresis}
      await fetch('/api/patients/updatePatient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      // router.refresh()
      refresh([`/user/patients/${patient._id}`, `/user/patients/${patient._id}/edit-patient`])
      router.push(`/user/patients/${patient._id}`, {scroll: true})

    }
    catch(err){
      console.log(err)
      setLoading(false)
    }
    finally {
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
              <Link href={`/user/patients/${patient._id}`}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                      <Input 
                        placeholder="jdoe@gmail.com" 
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
                name='sex'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("sex")}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                    {/* <FormControl>
                      <Input type="date" {...field} />
                    </FormControl> */}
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
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        placeholder={t("birthWeightPlaceholder")}
                        value={field.value ?? ""}
                        onChange={(e) => {
                          const n = e.target.valueAsNumber;
                          field.onChange(e.target.value === "" || Number.isNaN(n) ? undefined : n);
                        }}
                        onBlur={field.onBlur}
                        name={field.name}
                        ref={field.ref}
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
                    <FormLabel>
                      {t("bloodType")}
                      </FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="electrophoresis"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("electrophoresis")}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder={t("electrophoresis")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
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

              <div className="flex justify-center pt-4 md:col-span-2">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full max-w-md bg-primary hover:bg-primary/80 text-lg font-semibold py-3 rounded-full"
                >
                  {loading ? (
                    <BeatLoader color="#ffffff" size={10} aria-label={tCommon("loading")} />
                  ) : (
                    t("submitEdit")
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

export default EditPatient