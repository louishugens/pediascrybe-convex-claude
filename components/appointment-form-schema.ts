import { z } from "zod"
import type { Messages } from "next-intl"
import { numberToInput, parseDecimalInput, parseMoneyInput } from "@/lib/form-number"

// Shared by components/add-appointment.tsx and components/edit-appointment.tsx.
// Validation messages come from appointments.form.validation, so the schema
// is built inside the component (useMemo on t) instead of at module scope.
type ValidationKey = keyof Messages["appointments"]["form"]["validation"]
type ValidationT = (key: ValidationKey) => string

export function makeAppointmentFormSchema(t: ValidationT) {
  const number = () => z.number({ error: t("invalidNumber") })
  const atLeastZero = (key: ValidationKey) =>
    z.preprocess(parseDecimalInput, number().min(0, t(key)).optional()).optional()
  // Same limits as create and update in convex/appointments.ts, which refuse
  // the whole save when a value is outside them.
  const between = (min: number, max: number, key: ValidationKey) =>
    z.preprocess(parseDecimalInput, number().min(min, t(key)).max(max, t(key)).optional()).optional()

  return z.object({
    height: atLeastZero("heightMin"),
    weight: atLeastZero("weightMin"),
    head: atLeastZero("headMin"),
    arm: atLeastZero("armMin"),
    thorax: atLeastZero("thoraxMin"),
    sao2: between(0, 100, "sao2Range"),
    temperature: between(30, 45, "temperatureRange"),
    pulse: between(20, 300, "pulseRange"),
    respiratory: between(5, 80, "respiratoryRange"),
    systolic: between(30, 300, "systolicRange"),
    diastolic: between(20, 200, "diastolicRange"),
    motif: z.string().optional(),
    findings: z.string().optional(),
    otherRemarks: z.string().optional(),
    internalNotes: z.string().optional(),
    serviceId: z.string().optional(),
    cost: z.preprocess(parseMoneyInput, number().min(0, t("costMin")).optional()).optional(),
  })
}

/** What the form sends after validation. */
export type AppointmentFormValues = z.infer<ReturnType<typeof makeAppointmentFormSchema>>

/** What the boxes hold: always text, "" when empty. */
export type AppointmentFormInput = { [K in keyof Required<AppointmentFormValues>]: string }

const NUMBER_FIELDS = [
  "height", "weight", "head", "arm", "thorax", "sao2", "temperature",
  "pulse", "respiratory", "systolic", "diastolic",
] as const

/** Stored visit (or nothing, for a new visit) to box values. */
export function appointmentToFormInput(appointment?: any): AppointmentFormInput {
  // The number boxes always showed a stored 0 as empty.
  const numbers = Object.fromEntries(
    NUMBER_FIELDS.map((name) => [name, numberToInput(appointment?.[name] || undefined)])
  ) as Record<(typeof NUMBER_FIELDS)[number], string>
  return {
    ...numbers,
    motif: appointment?.motif || "",
    findings: appointment?.findings || "",
    otherRemarks: appointment?.otherRemarks || "",
    internalNotes: appointment?.internalNotes || "",
    serviceId: appointment?.serviceId || "",
    cost: numberToInput(appointment?.cost),
  }
}
