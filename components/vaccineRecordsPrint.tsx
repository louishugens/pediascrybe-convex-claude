'use client'

import { useTranslations } from 'next-intl'
import { useLocaleFormat } from '@/hooks/use-locale-format'
import { useDoseLabels } from '@/components/patient/use-dose-labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface VaccineRecordWithDetails {
  _id: string;
  date: number;
  notes?: string | null;
  manufacturer: string;
  lotNumber: string;
  expiration: number;
  dosage: string;
  route: string;
  site: string;
  vaccin: {
    _id: string;
    name: string;
  } | null;
  dose: {
    _id: string;
    doseCount?: number | null;
    doseType: string;
  } | null;
}

interface VaccineRecordsPrintProps {
  records: VaccineRecordWithDetails[]
}

export function VaccineRecordsPrint({ records }: VaccineRecordsPrintProps) {
  const t = useTranslations('vaccines.records')
  const { formatDate } = useLocaleFormat()
  const { typeLabel, ordinal } = useDoseLabels()

  if (records.length === 0) {
    return null
  }

  return (
    <Table className="text-[10px]">
      <TableHeader>
        <TableRow>
          <TableHead>{t('name')}</TableHead>
          <TableHead>{t('manufacturer')}</TableHead>
          <TableHead>{t('lotNumber')}</TableHead>
          <TableHead>{t('dateAdministered')}</TableHead>
          <TableHead>{t('expirationDate')}</TableHead>
          <TableHead>{t('dosage')}</TableHead>
          <TableHead>{t('doseType')}</TableHead>
          <TableHead>{t('doseCount')}</TableHead>
          <TableHead>{t('route')}</TableHead>
          <TableHead>{t('site')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((record) => (
          <TableRow key={record._id}>
            <TableCell>{record.vaccin?.name || t('notAvailable')}</TableCell>
            <TableCell>{record.manufacturer}</TableCell>
            <TableCell>{record.lotNumber}</TableCell>
            <TableCell>{formatDate(record.date, 'P')}</TableCell>
            <TableCell>{formatDate(record.expiration, 'P')}</TableCell>
            <TableCell>{record.dosage}</TableCell>
            <TableCell>{record.dose?.doseType ? typeLabel(record.dose.doseType) : t('notAvailable')}</TableCell>
            <TableCell>{record.dose?.doseCount ? ordinal(record.dose.doseCount) : ''}</TableCell>
            <TableCell>{record.route}</TableCell>
            <TableCell>{record.site}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}