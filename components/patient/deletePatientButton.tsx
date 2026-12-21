'use client'
import { Loader2Icon, TrashIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { deletePatient } from '@/app/actions'
import { toast } from 'sonner'
import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '../ui/dialog'
import { useRouter } from 'next/navigation'
import { Id } from '@/convex/_generated/dataModel'

export default function DeletePatientButton({ patientId }: { patientId: Id<"patients"> }) {
  return (
    <DeletePatientDialog patientId={patientId} />
  )
}

function DeletePatientDialog({ patientId }: { patientId: Id<"patients"> }) {
  const t = useTranslations('patients.delete')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size={null} className="px-4 py-1 bg-red-500 text-white rounded-full text-sm" >
          {isDeleting ? <Loader2Icon className="w-4 h-4 animate-spin" /> : <TrashIcon className="w-4 h-4" />}
          {t('title')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" onClick={() => {
              setIsDeleting(false)
            }} disabled={isDeleting}>
              {tCommon('cancel')}
            </Button>
          </DialogClose>
          <Button variant="destructive" onClick={async () => {
            setIsDeleting(true)
            const res = await deletePatient(patientId)

            if (res?.success) {
              setOpen(false)
              toast.success(t('success'))
              router.refresh()
              router.push('/user/patients')
            } else {
              toast.error(t('failed'))
              setIsDeleting(false)
            }
          }} disabled={isDeleting}>
            {isDeleting ? <Loader2Icon className="w-4 h-4 animate-spin" /> : <TrashIcon className="w-4 h-4" />}
            {tCommon('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}