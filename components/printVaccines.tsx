'use client'
import { EnvelopeIcon, PhoneIcon, MapPinIcon } from '@heroicons/react/24/solid'
import {useRef} from 'react'
import { useTranslations } from 'next-intl'
import { format } from 'date-fns'
import { useReactToPrint } from 'react-to-print';
import Link from 'next/link';
import PrintHead from '@/components/printHeaderVax';
import { VaccineRecordsPrint } from '@/components/vaccineRecordsPrint';

interface VaccineRecord {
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

interface Props {
  doctor: any,
  patient: any,
  vaccines: VaccineRecord[]
}


const Print = ({doctor, patient, vaccines}: Props) => {
  const t = useTranslations('vaccines.print')
  const componentRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `${t('title')}_${patient.firstname}_${patient.lastname}_${format(new Date(), 'yyyy-MM-dd-mm-ss')}`
  });

  return (
    <div className='pt-4 h-auto relative'>
      <style type="text/css" media="print">{`
        @page {
          size: landscape;
        }
      `}</style>
      <div 
        className="w-full min-h-screen shadow-md rounded-lg px-8 py-8 flex flex-col break-after-page relative" 
        ref={componentRef}
      >
        <PrintHead doctor={doctor} />
        <div className="py-4 grow text-sm">
          <div className="flex flex-row justify-between">
            <p className="font-medium"><span className='font-light'>{t('patient')} </span>{`${patient.firstname} ${patient.lastname}`}</p>
            <p className='font-bold'>{t('title')}</p>
            <p className="font-medium"><span className='font-light'>{t('date')} </span>{format(new Date(), 'yyy-MM-dd')}</p>
          </div>
          <div className="flex flex-col h-full mt-8">
            <VaccineRecordsPrint records={vaccines} />
          </div>
        </div>
        <div className="flex flex-row-reverse">
          <div className="flex flex-row w-1/4">
            <p className='text-sm'>{t('signature')}</p>
            <div className=" flex-1 h-px ml-1 mt-4 bg-black"></div>
          </div>
        </div>
      </div>
      <div className="flex flex-row justify-between pb-2 mt-6">
        <button onClick={ () => handlePrint()} className="shadow bg-primary rounded-full py-2 px-4 text-primary-foreground text-sm">{t('button')}</button>
        <Link href={`/user/patients/${patient._id}/vaccines`} className="px-4 py-2 rounded-full bg-muted text-primary text-sm">
          {t('leave')}
        </Link>
      </div>
    </div> 
  )
}

export default Print
