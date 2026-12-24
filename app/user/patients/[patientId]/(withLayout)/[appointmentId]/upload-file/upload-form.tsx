'use client'

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { useRouter } from 'next/navigation'
import { toast } from 'sonner';
import { BeatLoader } from "react-spinners"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import FileUpoad from "@/components/fileUpload"
import { refresh } from "@/app/actions"
import { useSafeForm } from "@/hooks/use-safe-form"
import { useSaveRequest } from "@/hooks/use-save-request"

const emptyForm = () => ({ url: "", name: "" })

interface UploadFormProps {
  patientId: string;
  appointmentId: string;
}

export default function UploadForm({ patientId, appointmentId }: UploadFormProps) {
  const t = useTranslations("appointments.upload")
  const tCommon = useTranslations("common")
  const router = useRouter()
  const save = useSaveRequest()
  // A file is selected in the drop zone but not uploaded yet
  const [fileSelected, setFileSelected] = useState(false)
  const [dropZoneKey, setDropZoneKey] = useState(0)
  const [fileMeta, setFileMeta] = useState<{ name: string; type: string } | null>(null)

  const schema = useMemo(() => z.object({
    url: z.string().min(1, t("fileRequired")),
    name: z.string().trim().min(1, t("nameRequired")),
  }), [t])

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    // Text, not undefined, so the name box is emptied after a save
    defaultValues: emptyForm(),
  })

  async function onSave(data: z.infer<typeof schema>) {
    // v7 upload URLs have no extension — use the uploaded file's MIME type
    // (with the original filename's extension as a fallback).
    const mime = fileMeta?.type ?? ''
    const extension = (fileMeta?.name ?? data.url)?.split('.').pop()?.toLowerCase() ?? ''
    const videoFormats = ['mp4', 'mov', 'avi', 'wmv', 'flv', 'webm']
    const isVideo = mime.startsWith('video/') || videoFormats.includes(extension)
    const fileType = isVideo ? 'VIDEO' :
      (mime === 'application/pdf' || extension === 'pdf') ? 'PDF' : 'IMAGE'
    const { url, name } = data

    const result = await save('/api/patients/saveFile', {
      url,
      name,
      fileType,
      appointmentId,
      patientId,
    })
    if (!result.ok) return false

    toast.success(t("saved"))
    void refresh([`/user/patients/${patientId}/${appointmentId}`]).catch(console.error)
    setFileMeta(null)
    return {
      resetTo: emptyForm(),
      navigate: () => router.push(`/user/patients/${patientId}/${appointmentId}/`),
    }
  }

  const { formRef, busy, submit } = useSafeForm<z.infer<typeof schema>, z.infer<typeof schema>>({
    form,
    onSave,
    initialValues: emptyForm,
    otherChanges: fileSelected,
    onDiscard: () => {
      setFileSelected(false)
      setFileMeta(null)
      setDropZoneKey((key) => key + 1) // empties the drop zone
    },
  })

  return (
    <div className="w-full h-[20rem] flex flex-col items-center justify-center p-8">
      <Form {...form}>
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            // The "Choose file" button of the drop zone has no type, so it
            // submits the form. That is not a save, but Enter in the name box is.
            const button = (event.nativeEvent as SubmitEvent).submitter
            const fromNameBox = document.activeElement?.getAttribute("name") === "name"
            if (button?.hasAttribute("data-ut-element") && !fromNameBox) {
              event.preventDefault()
              return
            }
            submit(event)
          }}
          className="w-2/3 h-full"
        >
          <h3 className="text-2xl font-bold mb-4 text-center">{t("title")}</h3>
          <p className="text-center text-muted-foreground mb-4">
            {t("formats")}
          </p>
          <FormField
            name="url"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <FileUpoad
                    key={dropZoneKey}
                    onSelect={setFileSelected}
                    endpoint="appointmentFile"
                    value={field.value}
                    onChange={field.onChange}
                    onUpload={(meta) => {
                      setFileMeta(meta)
                      if (!form.getValues('name')) {
                        // Prefill with the original filename minus its extension.
                        const nameNoExt = meta.name.replace(/\.[^/.]+$/, '')
                        form.setValue('name', nameNoExt, { shouldValidate: true })
                      }
                    }}
                  />
                </FormControl>
                <FormMessage>{form.formState.errors.url?.message}</FormMessage>
              </FormItem>
            )}
          />
          <FormField
            name="name"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="pt-4">{t("fileName")}</FormLabel>
                <FormControl>
                  <Input
                    placeholder={t("namePlaceholder")}
                    {...field}
                  />
                </FormControl>
                <FormMessage>{form.formState.errors.name?.message}</FormMessage>
              </FormItem>
            )}
          />
          <div className="flex flex-col items-center">
            <button type="submit" disabled={busy} className="mt-4 px-4 py-2 bg-primary rounded-full text-muted text-sm disabled:opacity-50">
              {
                busy
                  ?
                  <BeatLoader
                    color={"#fff"}
                    size={10}
                    aria-label={tCommon("loading")}
                    data-testid="loader"
                  />
                  :
                  tCommon("save")
              }
            </button>
          </div>
        </form>
      </Form>
    </div>
  )
}
