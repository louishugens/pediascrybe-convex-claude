'use client'

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useLocaleFormat } from '@/hooks/use-locale-format';

import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useState } from "react";
import BeatLoader from 'react-spinners/BeatLoader';
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from 'sonner'
import countryList from 'react-select-country-list'
import countryToCurrency from 'country-to-currency'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CalendarIcon, Check, ChevronsUpDown } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { XCircleIcon } from '@heroicons/react/24/outline';
import { Spinner } from '@/components/ui/spinner';
import { useSafeForm } from '@/hooks/use-safe-form';
import { useSaveRequest } from '@/hooks/use-save-request';
import { useDraft } from '@/lib/drafts/use-draft';
import { DraftRestoreBanner, DraftSavedIndicator } from '@/components/drafts/draft-controls';
import { refresh } from '@/app/actions';


const emptyForm = () => ({
  currency: "",
  date: undefined as Date | undefined,
  services: [] as { service: string; price: number }[],
})

export default function CreateReceiptForm({ patientId }: { patientId: string }) {

  const t = useTranslations('billing.receipts')
  const tCommon = useTranslations('common')
  const { formatDate, locale } = useLocaleFormat()
  const options = useMemo(() => countryList().getData(), [])
  // Country names in the UI language. Form values keep the English name.
  const countryNames = useMemo(() => {
    const names = locale === 'en' ? null : new Intl.DisplayNames([locale], { type: 'region' })
    return new Map(options.map((o) => [o.value, names?.of(o.value) ?? o.label]))
  }, [options, locale])
  const currencyLabel = (option: { value: string; label: string }) =>
    `${countryToCurrency[option.value]} (${countryNames.get(option.value) ?? option.label})`

  const schema = useMemo(() => z.object({
    currency: z.string().min(1, t("validation.currency")),
    date: z.date({ message: t("validation.date") }),
    services: z
      .array(
        z.object({
          service: z.string().min(1, t("validation.serviceName")),
          price: z.number().min(1, t("validation.price")),
        })
      )
      .min(1, t("validation.serviceRequired")),
  }), [t])

  type FormValues = z.infer<typeof schema>
  type FormInput = Omit<FormValues, 'date'> & { date: Date | undefined }

  const [currencyOpen, setCurrencyOpen] = useState(false)

  const form = useForm<FormInput>({
    resolver: zodResolver(schema) as any,
    shouldFocusError: false,
    defaultValues: emptyForm(),
  })

  const router = useRouter()
  const save = useSaveRequest()


  const onSave = async ({ services, date, currency }: FormValues) => {
    const result = await save('/api/patients/create-receipt', {
      services, date, currency: currency.split('-')[0], patientId,
    })
    if (!result.ok) return false

    void refresh([`/user/patients/${patientId}/receipts`]).catch(console.error)
    return {
      resetTo: emptyForm(),
      navigate: () => router.push(`/user/patients/${patientId}/receipts/${result.data.id}`),
    }
  }

  const values = useWatch({ control: form.control }) as FormInput
  const draft = useDraft<FormInput>({
    formType: 'receipt_new',
    patientId,
    values,
    dirty: form.formState.isDirty,
    // A kept date comes back as text
    restore: ({ date, ...kept }) =>
      form.reset(
        { ...emptyForm(), ...kept, date: date ? new Date(date) : undefined },
        { keepDefaultValues: true }
      ),
    startOver: () => form.reset(emptyForm()),
  })

  const { formRef, busy, submit } = useSafeForm<FormInput, FormValues>({
    form,
    onSave,
    initialValues: () => emptyForm(),
    draft,
  })

  const { fields, append, prepend, remove } = useFieldArray({
    name: "services",
    control: form.control,
    rules: {
      required: t("validation.serviceRequired")
    }
  });


  return (
    <div className="flex flex-col w-full items-start">
      <p className='text-lg text-primary font-bold'>{t('create')}</p>
      <div className='mt-4 w-full'>
        <DraftRestoreBanner draft={draft} formType='receipt_new' />
      </div>
      <Form {...form}>
        <form ref={formRef} noValidate onSubmit={submit} className="flex bg-muted rounded-md p-8 flex-col mt-4 w-full text-sm">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className='flex flex-col gap-y-1'>
                <FormLabel>{t('transactionDate')}</FormLabel>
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
                          <span>{t('pickDate')}</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) =>
                        date > new Date() || date < new Date("1900-01-01")
                      }
                      defaultMonth={new Date()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* <FormField
          control={form.control}
          name='service'
          render={({ field }) => (
            <FormItem className='mt-8'>
              <FormLabel>Service</FormLabel>
                <Input placeholder="Record type, exam reading, ..." {...field} />
              <FormMessage />
            </FormItem>
          )}
        /> */}
          {/* <FormField
          control={form.control}
          name="cost"
          render={({ field }) => (
            <FormItem className='mt-8'>
              <FormLabel>Cost</FormLabel>
              <FormControl>
                <Input 
                  placeholder="Cost" 
                  type='number' 
                  // onChange={event => field.onChange(+event.target.value)}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}  
        /> */}
          <FormField
            control={form.control}
            name='currency'
            render={({ field }) => (
              <FormItem className='mt-8 flex flex-col'>
                <FormLabel>{t('yourCurrency')}</FormLabel>
                <Popover open={currencyOpen} onOpenChange={setCurrencyOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={currencyOpen}
                        className={cn(
                          "w-full justify-between",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value
                          ? (() => {
                              const option = options.find((o) => `${countryToCurrency[o.value]}-(${o.label})` === field.value)
                              return option ? currencyLabel(option) : t('currencyPlaceholder')
                            })()
                          : t('currencyPlaceholder')}
                        <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput placeholder={t('searchCurrency')} />
                      <CommandList>
                        <CommandEmpty>{t('noCurrency')}</CommandEmpty>
                        <CommandGroup>
                          {options.map((option, index) => {
                            const value = `${countryToCurrency[option.value]}-(${option.label})`
                            const label = currencyLabel(option)
                            return (
                              <CommandItem
                                key={index}
                                value={label}
                                onSelect={() => {
                                  field.onChange(value)
                                  setCurrencyOpen(false)
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    field.value === value ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {label}
                              </CommandItem>
                            )
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-row justify-between">
            <h4 className='text-sm font-semibold mt-8'>{t('services')}</h4>
            <button className='px-4 py-0.5 rounded-full bg-primary text-primary-foreground text-sm  mt-4' type='button' onClick={() => append({ service: '', price: 1 })}>
              {tCommon('add')}
            </button>
          </div>

          {fields.map((field, index) => {
            return (
              <section key={field.id} className="relative pt-8">
                <XCircleIcon className='h-6 w-6 text-red-500 absolute right-0 top-0 mt-4 mr-4 cursor-pointer' onClick={() => remove(index)} />
                <div className='grid grid-cols-12 gap-4'>
                  <div className="col-span-6">
                    <FormField
                      control={form.control}
                      name={`services.${index}.service`}
                      render={({ field }) => (
                        <FormItem className='mt-8'>
                          <FormLabel>{t('service')}</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder={t('servicePlaceholder')}
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="col-span-6">
                    <FormField
                      control={form.control}
                      name={`services.${index}.price`}
                      render={({ field }) => (
                        <FormItem className='mt-8'>
                          <FormLabel>{t('price')}</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder={t('price')}
                              type='number' 
                              {...field}
                              value={field.value ?? ''}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </section>
            )
          })}
          <p className='px-4 pt-1 text-sm text-red-600'>{form.formState.errors?.services?.message as React.ReactNode}</p>

          <button className="py-2 px-4 rounded-full bg-primary text-primary-foreground text-lg font-semibold w-1/2 center mt-8 mx-auto disabled:opacity-50" type='submit' disabled={busy}>
            {
              busy
                ?
                <span className='flex flex-row gap-2 items-center justify-center'><span>{t('saving')}</span><Spinner aria-label={tCommon('loading')} data-testid="loader"/></span>
                :
                t('save')
            }
          </button>
          <div className='mt-2 text-center'>
            <DraftSavedIndicator draft={draft} />
          </div>
        </form>
      </Form>
    </div>
  );
}
