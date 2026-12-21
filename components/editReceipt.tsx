'use client'

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useLocaleFormat } from '@/hooks/use-locale-format';

import { useForm, useFieldArray } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import useDoctor from '@/utils/hooks/useDoctor';
import { useState } from "react";
import BeatLoader  from 'react-spinners/BeatLoader';
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from 'sonner'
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
import { XCircleIcon } from '@heroicons/react/24/outline';
import { Id } from '@/convex/_generated/dataModel';

interface Receipt {
  _id: Id<"receipts">;
  currency?: string | null;
  services?: any;
  date?: number | null;
  cost?: number | null;
}
import countryList from 'react-select-country-list'
import countryToCurrency from 'country-to-currency'
import { CalendarIcon, Check, ChevronsUpDown } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { refresh } from '@/app/actions';
import { useSubscriptionGuard } from '@/hooks/use-subscription-guard';
import { Spinner } from '@/components/ui/spinner';

interface Props {
  receipt: Receipt,
  patientId: string
}

interface Service {
  service: string
  price: number
}

const EditReceipt = ({patientId, receipt}: Props) => {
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


  
  let [color, setColor] = useState("#ffffff")
  let [loading, setLoading] = useState(false)
  const [id, setId] = useState(receipt._id)
  const [currencyOpen, setCurrencyOpen] = useState(false)

  const services = receipt.services as unknown as Service[]

  type FormValues = z.infer<typeof schema>

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      currency: receipt.currency || "",
      date: receipt.date ? new Date(receipt.date) : undefined,
      services: services || [],
    },
  })

  const router = useRouter()
  const { requireSubscription } = useSubscriptionGuard()


  const onSubmit = async (values: FormValues) => {
    // Check subscription before proceeding
    if (!requireSubscription("updateReceipts")) return;
    
    setLoading(true)
 
    try{
      const {services, date, currency} = values
      const myCurrency = currency.split('-')[0]
      const body = {services, date, currency: myCurrency, patientId, id}
      const res = await fetch(`/api/patients/edit-receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const receipt = await res.json()
      setLoading(false)
      refresh([`/user/patients/${patientId}/receipts/${id}`, `/user/patients/${patientId}/receipts/${id}/edit-receipt`, `/user/patients/${patientId}/receipts/`])
      router.push(`/user/patients/${patientId}/receipts/${receipt._id}`)

    }
    catch(err){
      console.log(err)
      setLoading(false)
      toast.error(t('somethingWrong'))
    }
    // router.push(`/user/patients`)
  }

  const { fields, append, prepend, remove } = useFieldArray({
    name: "services",
    control: form.control,
    rules: {
      required: t("validation.serviceRequired")
    }
  });


  return ( 
  <div className="flex flex-col w-full items-start">
    <p className='text-lg text-primary font-bold'>{t('edit')}</p>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex bg-muted rounded-md p-8 flex-col mt-4 w-full text-sm">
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
                            return option ? currencyLabel(option) : field.value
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
                                  (field.value === value || field.value === countryToCurrency[option.value]) ? "opacity-100" : "opacity-0"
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
          <button className='px-4 py-0.5 rounded-full bg-primary text-primary-foreground text-sm  mt-4' type='button' onClick={() => append({service: '', price: 1})}>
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

        <button className="py-2 px-4 rounded-full bg-primary text-primary-foreground text-lg font-semibold w-1/2 center mt-8 mx-auto" type='submit'>
          {
              loading
              ?
              <span className='flex flex-row gap-2 items-center justify-center'><span>{t('saving')}</span><Spinner aria-label={tCommon('loading')} data-testid="loader"/></span>
              :
                t('save')
          }
        </button>
      </form>
    </Form>
  </div>
   );
}
 
export default EditReceipt;