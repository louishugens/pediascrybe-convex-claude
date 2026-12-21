'use client'
import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from './ui/button'
import { deleteVaccine } from '@/app/actions'
import { X, Loader2 } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip"
import { toast } from 'sonner'
import { Id } from '@/convex/_generated/dataModel'

export function DeleteVaccinComponent({ vaccineId }: { vaccineId: Id<"vaccins"> }) {
  const t = useTranslations('vaccines.profile')
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      const res = await deleteVaccine(vaccineId)
      if (res.success) {
        toast.success(t('deleted'))
      } else {
        // deleteVaccine (app/actions.ts) returns English text, not a code
        toast.error(t(res.error?.includes('vaccination records') ? 'deleteHasRecords' : 'deleteFailed'))
      }
    } catch (error) {
      console.error('Failed to delete vaccine:', error)
      toast.error(t('deleteFailed'))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="destructive"
            size="icon"
            className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full"
            onClick={handleDelete}
            disabled={isDeleting}
            aria-label={t('delete')}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <X className="h-3 w-3" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p>{t('delete')}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
