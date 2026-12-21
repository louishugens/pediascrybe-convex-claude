'use client'
import { EnvelopeIcon, PhoneIcon } from '@heroicons/react/24/solid'
import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useReactToPrint } from 'react-to-print'
import { format } from 'date-fns'
import Link from 'next/link'
import PrintHead from './printHeader'
import { Doc } from '@/convex/_generated/dataModel'
import { Button } from './ui/button'
import { PrinterIcon } from 'lucide-react'

interface PrintProps {
  appointment: (Doc<"appointments"> & {
    prescriptions?: Doc<"prescriptions">[]
    labOrders?: Doc<"labOrders">[]
  }) | null
  doctor: Doc<"doctors"> | null
  patient: Doc<"patients"> | null
}

const Print = ({appointment, doctor, patient}: PrintProps) => {
  const t = useTranslations('appointments.print')
  const tDetail = useTranslations('appointments.detail')
  const tSex = useTranslations('patients.sex')
  const tCommon = useTranslations('common')
  const componentRef = useRef<HTMLDivElement>(null)
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `${t('title')}_${patient?.firstname}_${patient?.lastname}_${appointment?.startDate ? format(appointment.startDate, 'yyy-MM-dd') : ''}`
  })

  const medication = appointment?.prescriptions ?? []
  const exams = appointment?.labOrders ?? []

  return (
    <div className="">
    <div className='pt-4 min-h-screen  shadow-md rounded-lg overflow-y-auto'>
      <div className="w-full min-h-screen px-16 py-8 flex flex-col overflow-auto" 
ref={componentRef}>
        <PrintHead doctor={doctor} />
        <div className="py-4 grow">
          <div className="flex flex-col h-full ">
            <div className="flex flex-row justify-between pt-4 pb-8">
              <p className='text-lg font-semibold'>{t('title')}</p>
              <p className="font-semibold"><span className='font-light'>{t('date')} </span>{appointment?.startDate && format(new Date(appointment.startDate), 'yyy-MM-dd')}</p>
            </div>
          
            <div className="flex flex-col mb-8">
              <p className='text-xl font-light italic text-center'>{t('patientInfo')}</p>
              <div className="grid grid-cols-3 gap-4 mt-4">
                <p className="text-base font-semibold">{t('name')} <span className="font-bold">{`${patient?.firstname} ${patient?.lastname}`}</span></p>
                <p className="text-base font-semibold">{t('birthDate')} <span className="font-normal ">{patient?.birthdate && format(new Date(patient.birthdate), 'dd-MM-yyyy')}</span></p>
                <p className="text-base font-semibold">{t('sex')} <span className="font-normal">{patient?.sex === 'male' || patient?.sex === 'female' ? tSex(patient.sex) : patient?.sex}</span></p>
                <p className="text-base font-semibold">{t('phone')} <span className="font-normal">{patient?.phone}</span></p>
                <p className="text-base font-semibold">{t('email')} <span className="font-normal">{patient?.email}</span></p>
                <p className="text-base font-semibold">{t('motherName')} <span className="font-normal">{patient?.mothername}</span></p>
                <p className="text-base font-semibold">{t('religion')} <span className="font-normal">{patient?.religion}</span></p>
                <p className="text-base font-semibold">{t('allergies')} <span className="font-normal">{patient?.allergies}</span></p>
                <p className="text-base font-semibold">{t('bloodType')} <span className="font-normal">{patient?.bloodtype}</span></p>
                <p className="text-base font-semibold">{t('electrophoresis')} <span className="font-normal">{patient?.electrophoresis}</span></p>
              </div>
              <p className="text-base font-semibold mt-4">{t('history')} <span className="font-normal">{patient?.history}</span></p>
            </div>
            <p className='text-xl font-light italic text-center mb-4'>{t('appointmentInfo')}</p>
            <div className="grid gap-x-4 gap-y-4 grid-cols-3 mt-4 mb-4">
              <p className="font-semibold">{tDetail('height')} <span className='font-normal'>{appointment?.height} cm</span></p>
              <p className="font-semibold">{tDetail('weight')} <span className='font-normal'>{appointment?.weight} kg</span></p>
              <p className="font-semibold">{tDetail('head')} <span className='font-normal'>{appointment?.head} cm</span></p>
              <p className="font-semibold">{tDetail('arm')} <span className='font-normal'>{appointment?.arm} cm</span></p>
              <p className="font-semibold">{tDetail('thorax')} <span className='font-normal'>{appointment?.thorax} cm</span></p>
              <p className="font-semibold">{tDetail('sao2')} <span className='font-normal'>{appointment?.sao2} %</span></p>
              <p className="font-semibold">{tDetail('temperature')} <span className='font-normal'>{appointment?.temperature} °C</span></p>
              <p className="font-semibold">{tDetail('pulse')} <span className='font-normal'>{appointment?.pulse} bpm</span></p>
              <p className="font-semibold">{tDetail('respiratory')} <span className="font-normal">{appointment?.respiratory} rpm</span></p>
              <p className="font-semibold">{tDetail('systolic')} <span className='font-normal'>{appointment?.systolic} mmHg</span></p>
              <p className="font-semibold">{tDetail('diastolic')} <span className='font-normal'>{appointment?.diastolic} mmHg</span></p>
            </div>
            <div className="grid gap-x-8 gap-y-2 grid-cols-1 mt-4">
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('motif')}</p>
                <p className="w-full h-auto px-2 pt-0 pb-2 mt-1">{appointment?.motif}</p>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('findings')}</p>
                <p className="w-full h-auto px-2 pt-0 pb-2 mt-1">{appointment?.findings}</p>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('otherRemarks')}</p>
                <p className="w-full h-auto px-2 pt-0 pb-2 mt-1">{appointment?.otherRemarks}</p>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('prescription')}</p>
                <div className="w-full h-auto px-2 pt-0 pb-2 mt-1">
                  {medication?.map((medication, index) =>(
                    <div key={index}>
                      <p className="font-semibold">-{medication.drug}, <span className="italic font-normal">{medication.count} {medication.count > 1 ? "flacons": "flacon"}</span></p>
                      <p>{medication.posology}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('labExams')}</p>
                <ul className="w-full h-auto px-2 pt-0 pb-2 mt-1 overflow-scroll">
                  {exams?.map((exam, index) =>(
                    <li key={index}>-{exam.examName}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{tDetail('recommendations')}</p>
                <p className="w-full h-auto px-2 pt-0 pb-2 mt-1">{appointment?.recommendation}</p>
              </div>
              
            </div>

          </div>
        </div>
        <div className="flex flex-row-reverse py-4">
          <div className="flex flex-row w-2/5">
            <p>{t('signature')}</p>
            <div className=" flex-1 h-px ml-1 mt-4 bg-black"></div>
          </div>
        </div>
      </div>

    </div> 
    <div className="flex flex-row justify-between py-4">
        <Button
          onClick={() => handlePrint()}
          variant="outline"
          className="print:hidden shadow bg-primary rounded-full py-2 px-4 text-primary-foreground text-sm"
        >
          <PrinterIcon className="mr-2 h-4 w-4" />
          {tCommon('print')}
        </Button>
        <Link href={`/user/patients/${patient?._id}/${appointment?._id}`} className="px-4 py-2 rounded-full bg-muted text-primary text-sm">
          {t('leave')}
        </Link>
      </div>
    </div>
  )
}

export default Print


