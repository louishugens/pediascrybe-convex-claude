'use client'

import { TrashIcon, Loader2Icon } from "lucide-react";
import { deleteVaccinationRecord } from "@/app/actions";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";

export default function VaccineRecordDeleteButton({ recordId, patientId }: { recordId: Id<"vaccinationRecords">, patientId: Id<"patients"> }) {
  const t = useTranslations("vaccines.records")
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  return (
    <div className="flex items-center justify-center cursor-pointer" onClick={async () => {
      setIsDeleting(true)
      const res = await deleteVaccinationRecord(recordId, patientId)
      setIsDeleting(false)
      if (res.success) {
        toast.success(t("deleted"))

      } else {
        toast.error(t("deleteFailed"))

      }
      router.push(`/user/patients/${patientId}/vaccines`)
    }}>
      {isDeleting ? <Loader2Icon className="w-4 h-4 animate-spin" /> : <TrashIcon className="w-4 h-4" />}
    </div>
  )
}
