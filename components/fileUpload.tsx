import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { X, FileIcon } from 'lucide-react';
import Image from 'next/image';

import { UploadDropzone } from "@/lib/uploadthing"
// NOTE: the prebuilt "@uploadthing/react/styles.css" is intentionally NOT
// imported — it injects a global Tailwind utility layer + preflight that
// overrides app classes (it forced the sidebar's `hidden md:block` to
// display:none on this page). Styling now comes from our own Tailwind via the
// `uploadthing/tw/v4.css` import + `@source` in css/globals.css.

const videoMimeTypes = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  webm: 'video/webm'
} as const;

interface FileUploadProps {
  endpoint: "appointmentFile",
  value: string,
  onChange: (url?: string) => void,
  onUpload?: (meta: { url: string; name: string; type: string }) => void,
  /** A file is selected but not uploaded yet */
  onSelect?: (selected: boolean) => void,
}
export default function FileUpoad({endpoint, value, onChange, onUpload, onSelect}: FileUploadProps) {
  const t = useTranslations('appointments.upload');
  const tCommon = useTranslations('common');
  // UploadThing v7 file URLs no longer contain a file extension, so prefer the
  // upload's MIME type for detection and fall back to the URL extension.
  const [uploadedType, setUploadedType] = useState<string | null>(null);
  const extension = value?.split('.').pop()?.toLowerCase();
  const isPDF = uploadedType ? uploadedType === 'application/pdf' : extension === 'pdf';
  const isVideo = uploadedType ? uploadedType.startsWith('video/') : ['mp4', 'mov', 'avi', 'webm'].includes(extension || '');
  const fileType = isPDF ? 'PDF' : isVideo ? 'VIDEO' : 'IMAGE';

  // const router = useRouter()

  // const saveFile = async (url: string|undefined, fileType: string, appointmentId: string|undefined) => {
  //   const res = await fetch(`/api/patients/saveFile`, {
  //     method: 'POST',
  //     headers: {
  //       'Content-Type': 'application/json',
  //     },
  //     body: JSON.stringify({
  //       url,
  //       fileType,
  //       appointmentId
  //     }),
  //   })
  //   const data = await res.json()
  //   if(data){
  //     toast.success("File saved!", {
  //       icon: '👏',
  //     })
  //     router.push(`/user/patients/${patientId}/${appointmentId}/`)
  //   }
  // }

  if (value && fileType !== "PDF") {
    return (
      <div className="relative h-48 w-full">
        {fileType === 'IMAGE' ? (
          <Image
            fill
            src={value}
            alt={t('previewAlt')}
            className="rounded-md object-cover"
          />
        ) : (
          <video
            controls
            className="w-full h-full rounded-md object-contain"
            playsInline
            preload="metadata"
          >
            <source
              src={value}
              type={uploadedType ?? videoMimeTypes[extension as keyof typeof videoMimeTypes]}
            />
            {t('videoUnsupported')}
          </video>
        )}
        <button
          onClick={() => onChange("")}
          className="bg-red-500 text-white p-1 rounded-full absolute -top-2 -right-2 shadow-sm"
          type="button"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    )
  }

  if (value && fileType === "PDF") {
    return (
      <div className="relative flex items-center p-2 mt-2 rounded-md bg-background/10">
        <FileIcon className="h-10 w-10 fill-muted stroke-primary" />
        <a 
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-2 text-sm text-indigo-500 dark:text-indigo-400 hover:underline"
        >
          {value}
        </a>
        <button
          onClick={() => onChange("")}
          className="bg-red-500 text-white p-1 rounded-full absolute -top-2 -right-2 shadow-sm"
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <>
    <UploadDropzone
      endpoint={endpoint}
      onChange={(files) => onSelect?.(files.length > 0)}
      className="w-full h-full mb-4"
      content={{
        label: ({ ready }) => (ready ? t('dropLabel') : tCommon('loading')),
        allowedContent: t('allowed'),
        // null keeps the built-in progress display while a file uploads
        // With a file selected, this button sends it
        button: ({ ready, isUploading, files }) =>
          isUploading ? null : !ready ? tCommon('loading') : files.length > 0 ? tCommon('upload') : t('chooseFile'),
      }}
      onClientUploadComplete={(res) => {
        const f = res?.[0];
        if (f) {
          onChange(f.url);
          setUploadedType(f.type ?? null);
          onSelect?.(false);
          onUpload?.({ url: f.url, name: f.name, type: f.type });
        }
        toast.success(t('uploaded'))
      }}
      onUploadError={(err: Error) => {
        toast.error(t(err.message.includes('FileSizeMismatch') ? 'tooLarge' : 'uploadFailed'))
        console.log(err)
      }}
    />
    </>
  )
}