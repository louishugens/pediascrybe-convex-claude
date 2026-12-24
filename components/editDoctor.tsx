'use client'
import { useTranslations } from "next-intl"
import { FieldError, useForm } from 'react-hook-form';
import * as yup from "yup";
import { yupResolver } from '@hookform/resolvers/yup';
import PulseLoader from "react-spinners/PulseLoader"
import { useRouter } from 'next/navigation';
import { useState } from "react";
import BeatLoader  from 'react-spinners/BeatLoader';
import { refresh } from '@/app/actions';
import { toast } from 'sonner';
import { useSafeForm } from '@/hooks/use-safe-form';
import { useSaveRequest } from '@/hooks/use-save-request';

// Stored value = IANA zone name. Labels are translated at render.
const TIMEZONE_GROUPS = [
  {
    labelKey: "americas",
    zones: [
      { value: "America/Port-au-Prince", labelKey: "portAuPrince" },
      { value: "America/New_York", labelKey: "newYork" },
      { value: "America/Chicago", labelKey: "chicago" },
      { value: "America/Denver", labelKey: "denver" },
      { value: "America/Los_Angeles", labelKey: "losAngeles" },
      { value: "America/Mexico_City", labelKey: "mexicoCity" },
      { value: "America/Bogota", labelKey: "bogota" },
      { value: "America/Lima", labelKey: "lima" },
      { value: "America/Santiago", labelKey: "santiago" },
      { value: "America/Argentina/Buenos_Aires", labelKey: "buenosAires" },
      { value: "America/Sao_Paulo", labelKey: "saoPaulo" },
      { value: "America/Santo_Domingo", labelKey: "santoDomingo" },
      { value: "America/Jamaica", labelKey: "jamaica" },
      { value: "America/Havana", labelKey: "havana" },
      { value: "America/Martinique", labelKey: "martinique" },
      { value: "America/Guadeloupe", labelKey: "guadeloupe" },
    ],
  },
  {
    labelKey: "africa",
    zones: [
      { value: "Africa/Lagos", labelKey: "lagos" },
      { value: "Africa/Accra", labelKey: "accra" },
      { value: "Africa/Nairobi", labelKey: "nairobi" },
      { value: "Africa/Johannesburg", labelKey: "johannesburg" },
      { value: "Africa/Cairo", labelKey: "cairo" },
      { value: "Africa/Casablanca", labelKey: "casablanca" },
      { value: "Africa/Dakar", labelKey: "dakar" },
      { value: "Africa/Abidjan", labelKey: "abidjan" },
      { value: "Africa/Douala", labelKey: "douala" },
      { value: "Africa/Kinshasa", labelKey: "kinshasa" },
      { value: "Africa/Addis_Ababa", labelKey: "addisAbaba" },
      { value: "Africa/Dar_es_Salaam", labelKey: "darEsSalaam" },
      { value: "Africa/Kampala", labelKey: "kampala" },
      { value: "Africa/Kigali", labelKey: "kigali" },
    ],
  },
  {
    labelKey: "europe",
    zones: [
      { value: "Europe/Paris", labelKey: "paris" },
      { value: "Europe/London", labelKey: "london" },
      { value: "Europe/Brussels", labelKey: "brussels" },
      { value: "Europe/Zurich", labelKey: "zurich" },
      { value: "Europe/Berlin", labelKey: "berlin" },
    ],
  },
  {
    labelKey: "other",
    zones: [
      { value: "Asia/Dubai", labelKey: "dubai" },
      { value: "Asia/Kolkata", labelKey: "kolkata" },
      { value: "Pacific/Honolulu", labelKey: "honolulu" },
    ],
  },
] as const

type TimezoneOption = (typeof TIMEZONE_GROUPS)[number]["zones"][number]

const EditDoctor = ({doctor, detectedTimezone}: {doctor: any, detectedTimezone?: string}) => {
  const t = useTranslations("profile")
  const tCommon = useTranslations("common")
  const schema = yup.object({
    firstname: yup.string().required(t("edit.validation.firstname")),
    lastname:  yup.string().required(t("edit.validation.lastname")),
    email: yup.string().email(t("edit.validation.emailInvalid")).required(t("edit.validation.email")),
    phone: yup.string().required(t("edit.validation.phone")),
    spec: yup.string().required(t("edit.validation.spec")),
    address:yup.string(),
    timezone: yup.string(),
  }).required();
  
  let [color, setColor] = useState("#ffffff")

  const toFormValues = () => ({
    firstname: doctor.firstname || '',
    lastname: doctor.lastname || '',
    email: doctor.email || '',
    phone: doctor.phone || '',
    spec: doctor.spec || '',
    address: doctor.address || '',
    timezone: doctor.timezone || detectedTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  type FormValues = ReturnType<typeof toFormValues>

  const form = useForm<FormValues>({
    defaultValues: toFormValues(),
    resolver: yupResolver(schema) as any,
    shouldFocusError: false,
  });
  const { register, formState: { errors } } = form;

  const router = useRouter()


  const save = useSaveRequest()

  const onSave = async (values: FormValues) => {
    const result = await save('/api/doctor/edit', { ...values, id: doctor._id })
    if (!result.ok) return false as const

    toast.success(t("edit.toast.updated"))
    // Revalidate cache and navigate
    await refresh(['/user/profile', '/user/edit-profile']).catch(console.error)
    return { resetTo: values, navigate: () => router.push('/user/profile') }
  }

  const { formRef, busy, submit } = useSafeForm<FormValues, FormValues>({
    form,
    onSave,
    serverData: doctor,
    initialValues: toFormValues,
  })

  return (
    <div className="flex flex-col w-full items-center">
      <p className=' text-2xl text-primary font-bold'>{t("edit.title")}</p>
      <form ref={formRef} noValidate className="flex flex-col mt-8 w-2/3 text-sm" onSubmit={submit}>
        <div className="grid gap-x-8 gap-y-4 grid-cols-2 mt-4">
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.firstname")}</span>
            <input
              placeholder={t("edit.firstnamePlaceholder")}
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="text"
              aria-invalid={!!errors.firstname}
              {...register('firstname')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors?.firstname?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.lastname")}</span>
            <input
              placeholder={t("edit.lastnamePlaceholder")}
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="text"
              aria-invalid={!!errors.lastname}
              {...register('lastname')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.lastname?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.phone")}</span>
            <input
              placeholder="+50937000000"
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="tel"
              aria-invalid={!!errors.phone}
              {...register('phone')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.phone?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.email")}</span>
            <input
              placeholder="johndoe@example.com"
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="email"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.email?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.specialty")}</span>
            <input
              placeholder={t("edit.specialtyPlaceholder")}
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="text"
              aria-invalid={!!errors.spec}
              {...register('spec')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.spec?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.address")}</span>
            <input
              placeholder={t("edit.addressPlaceholder")}
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              type="text"
              aria-invalid={!!errors.address}
              {...register('address')}
            />
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.address?.message?.toString()}</p>
          </label>
          <label className="flex flex-col mb-4 h-16">
            <span className="font-medium">{t("edit.timezone")}</span>
            <select
              className="placeholder:italic placeholder:text-sm bg-white shadow-md rounded-full py-2 px-4 border-none"
              aria-invalid={!!errors.timezone}
              {...register('timezone')}
            >
              {TIMEZONE_GROUPS.map((group) => (
                <optgroup key={group.labelKey} label={t(`edit.timezoneGroups.${group.labelKey}`)}>
                  {(group.zones as readonly TimezoneOption[]).map((zone) => (
                    <option key={zone.value} value={zone.value}>
                      {t(`timezones.${zone.labelKey}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className='px-4 pt-1 text-sm text-red-600'>{errors.timezone?.message?.toString()}</p>
          </label>
        </div>

        <button className="py-2 px-4 rounded-full bg-primary text-primary-foreground text-lg font-semibold w-1/2 center mt-4 mx-auto disabled:opacity-50" type='submit' disabled={busy}>
          {
              busy
              ?
              <BeatLoader
                color={color}
                size={10}
                aria-label={tCommon("loading")}
                data-testid="loader"
              />
              :
                tCommon("submit")
          }
        </button>
      </form>
    </div>
  )
}

export default EditDoctor