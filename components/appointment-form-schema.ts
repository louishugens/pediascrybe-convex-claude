import { z } from "zod"
import type { Messages } from "next-intl"

// Shared by components/add-appointment.tsx and components/edit-appointment.tsx.
// Validation messages come from appointments.form.validation, so the schema
// is built inside the component (useMemo on t) instead of at module scope.
type ValidationKey = keyof Messages["appointments"]["form"]["validation"]
type ValidationT = (key: ValidationKey) => string

export function makeAppointmentFormSchema(t: ValidationT) {
  // Replaces zod's built-in English "Invalid input" message.
  const number = () => z.coerce.number({ error: t("invalidNumber") })

  return z.object({
    height: number().min(0, t("heightMin")).nullable().optional(),
    weight: number().min(0, t("weightMin")).nullable().optional(),
    head: number().min(0, t("headMin")).nullable().optional(),
    arm: number().min(0, t("armMin")).nullable().optional(),
    thorax: number().min(0, t("thoraxMin")).nullable().optional(),
    sao2: number()
      .min(0, t("sao2Min"))
      .max(100, t("sao2Max"))
      .nullable()
      .optional(),
    temperature: number().nullable().optional(),
    pulse: number().min(0, t("pulseMin")).nullable().optional(),
    respiratory: number().min(0, t("respiratoryMin")).nullable().optional(),
    systolic: number().min(0, t("systolicMin")).nullable().optional(),
    diastolic: number().min(0, t("diastolicMin")).nullable().optional(),
    motif: z.string().optional(),
    findings: z.string().optional(),
    otherRemarks: z.string().optional(),
    internalNotes: z.string().optional(),
    serviceId: z.string().optional(),
    cost: number().min(0, t("costMin")).nullable().optional(),
  })
}

export type AppointmentFormValues = z.infer<ReturnType<typeof makeAppointmentFormSchema>>
