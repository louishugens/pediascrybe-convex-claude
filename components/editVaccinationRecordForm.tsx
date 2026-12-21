'use client'
import { Doc } from '@/convex/_generated/dataModel'
import { Form, FormField, FormItem, FormLabel, FormMessage, FormControl } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CalendarIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useLocaleFormat } from '@/hooks/use-locale-format'
import { useDoseLabels } from '@/components/patient/use-dose-labels'
import { useForm } from 'react-hook-form'
import { cn } from '@/lib/utils'
import { BeatLoader } from 'react-spinners'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Calendar } from '@/components/ui/calendar'
import { updateVaccinationRecord } from '@/app/actions'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export default function EditVaccinationRecordForm({ vaccinationRecord }: { vaccinationRecord: Doc<"vaccinationRecords"> & { vaccin: Doc<"vaccins"> | null, dose: Doc<"doses"> | null } }) {

  const t = useTranslations('vaccines.form')
  const tRecords = useTranslations('vaccines.records')
  const { formatDate } = useLocaleFormat()
  const { typeLabel, ordinal } = useDoseLabels()
  const router = useRouter()

  const formSchema = z.object({
    date: z.date(),
    lotNumber: z.string(),
    manufacturer: z.string(),
    dosage: z.string(),
    route: z.string(),
    site: z.string(),
    expiration: z.date(),
    notes: z.string().optional(),
  })
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema) as any,
    defaultValues:{
      date: new Date(vaccinationRecord.date),
      lotNumber: vaccinationRecord.lotNumber,
      manufacturer: vaccinationRecord.manufacturer,
      dosage: vaccinationRecord.dosage,
      route: vaccinationRecord.route,
      site: vaccinationRecord.site,
      expiration: new Date(vaccinationRecord.expiration),
      notes: vaccinationRecord.notes || '',
    },
  })

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    const res = await updateVaccinationRecord({
      _id: vaccinationRecord._id,
      patientId: vaccinationRecord.patientId,
      date: data.date.getTime(),
      notes: data.notes || undefined,
      manufacturer: data.manufacturer,
      lotNumber: data.lotNumber,
      expiration: data.expiration.getTime(),
      dosage: data.dosage,
      route: data.route,
      site: data.site,
    })
    console.log('res', res)
    if (res?.success) {
      toast.success(t('updated'))
      router.push(`/user/patients/${vaccinationRecord.patientId}/vaccines`)
    } else {
      toast.error(t('updateFailed'))
    }
  }

  return (
    <div>
      <Form {...form} >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 ">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>{tRecords('dateAdministered')}</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-[240px] pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          formatDate(field.value, 'PPP')
                        ) : (
                          <span>{t('pickDate')}</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) =>
                        date > new Date() || date < new Date("1900-01-01")
                      }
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
            name="lotNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tRecords('lotNumber')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="manufacturer"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tRecords('manufacturer')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dosage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('dosage')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="route"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('route')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="site"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('site')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="expiration"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>{tRecords('expirationDate')}</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-[240px] pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          formatDate(field.value, 'PPP')
                        ) : (
                          <span>{t('pickDate')}</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) =>
                        date < new Date() 
                      }
                      initialFocus
                      fromYear={new Date().getFullYear()}
                      toYear={new Date().getFullYear() + 30}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          {vaccinationRecord.dose && (
            <div className='flex flex-col gap-2'>
              <p className='text-sm font-medium'>{tRecords('doseType')}</p>
              <p className='text-sm'>{typeLabel(vaccinationRecord.dose.doseType)}</p>
            </div>
          )}

          { 
            vaccinationRecord.dose?.doseCount && <div className='flex flex-col gap-2'>
              <p className='text-sm font-medium'>{tRecords('doseCount')}</p>
              <p className='text-sm'>{ordinal(vaccinationRecord.dose.doseCount)}</p>
            </div>
          }

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('notes')}</FormLabel>
                <FormControl>
                  <Textarea 
                    {...field} 
                    value={field.value || ''} 
                    onChange={(e) => field.onChange(e.target.value || null)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={form.formState.isSubmitting}> {form.formState.isSubmitting ? <BeatLoader size={10} /> : t('updateRecord')}</Button>
        </form>
      </Form>
    </div>
  )
}
