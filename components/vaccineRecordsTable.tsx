'use client'

import { useTranslations } from 'next-intl'
import { useLocaleFormat } from '@/hooks/use-locale-format'
import { useDoseLabels } from '@/components/patient/use-dose-labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PencilIcon } from "lucide-react";
import Link from "next/link";
import VaccineRecordDeleteButton from "./vaccineRecordDeleteButton";
import VaccineRecordView from "./vaccineRecordView";
import { Id } from "@/convex/_generated/dataModel";

interface Vaccin {
  _id: Id<"vaccins">;
  name: string;
}

interface Dose {
  _id: Id<"doses">;
  doseType: string;
  doseCount?: number | null;
}

interface VaccineRecordWithDetails {
  _id: Id<"vaccinationRecords">;
  patientId: Id<"patients">;
  date: number;
  manufacturer: string;
  lotNumber: string;
  expiration: number;
  vaccin: Vaccin | null;
  dose: Dose | null;
}

interface VaccineRecordsTableProps {
  records: VaccineRecordWithDetails[]
}

export function VaccineRecordsTable({ records }: VaccineRecordsTableProps) {
  const t = useTranslations('vaccines.records')
  const { formatDate } = useLocaleFormat()
  const { typeLabel, ordinal } = useDoseLabels()

  if (records.length === 0) {
    return null
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('name')}</TableHead>
          <TableHead>{t('manufacturer')}</TableHead>
          <TableHead>{t('lotNumber')}</TableHead>
          <TableHead>{t('dateAdministered')}</TableHead>
          <TableHead>{t('expirationDate')}</TableHead>
          <TableHead>{t('doseType')}</TableHead>
          <TableHead>{t('doseCount')}</TableHead>
          <TableHead>{t('actions')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((record) => (
          <TableRow key={record._id}>
            <TableCell>{record.vaccin?.name}</TableCell>
            <TableCell>{record.manufacturer}</TableCell>
            <TableCell>{record.lotNumber}</TableCell>
            <TableCell>{formatDate(record.date, 'P')}</TableCell>
            <TableCell>{formatDate(record.expiration, 'P')}</TableCell>
            <TableCell>{record.dose?.doseType ? typeLabel(record.dose.doseType) : ''}</TableCell>
            <TableCell>{record.dose?.doseCount ? ordinal(record.dose.doseCount) : ''}</TableCell>
            <TableCell>
              <div className="flex flex-row gap-2">
                <VaccineRecordView vaccinationRecord={record} />
                <Link href={`/user/patients/${record.patientId}/vaccines/${record._id}`} className="text-black">
                  <PencilIcon className="w-4 h-4" />
                </Link>
                <VaccineRecordDeleteButton recordId={record._id} patientId={record.patientId} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
