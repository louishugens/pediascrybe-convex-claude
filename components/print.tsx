'use client'
import { EnvelopeIcon, PhoneIcon, MapPinIcon } from '@heroicons/react/24/solid'
import {useRef} from 'react'
// import { useReactToPrint } from 'react-to-print'
import { format } from 'date-fns'
import { useReactToPrint } from 'react-to-print';
import Link from 'next/link';
import PrintHead from './printHeader';
import { useTranslations } from 'next-intl';



const Print = ({appointment, doctor, patient, exams, backUrl}: {appointment: any, doctor: any, patient: any, exams: boolean, backUrl?: string}) => {
  const t = useTranslations('print')
  const string = exams ? t('document.testsFileName') : t('document.prescriptionsFileName')
  const componentRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `${string}_${patient.firstname}_${patient.lastname}_${format(appointment.startDate, 'yyy-MM-dd')}`
  });


  return (
    <div className='pt-4 h-auto relative '>
      <div 
        className="w-full min-h-screen shadow-md rounded-lg px-16 py-8 flex flex-col  break-after-page relative" 
        ref={componentRef}
      >
        <PrintHead doctor={doctor} />
        {/* <div className="flex flex-col items-center py-2">
          <h3 className=' text-2xl font-bold'><span className=' font-light'>Dr </span>{`${doctor.firstname} ${doctor.lastname}`}</h3>
          <h4 className=' text-xl font-light italic'>{doctor.spec}</h4>
          <p className="font-light text-sm flex flex-row">
            <PhoneIcon className="h-3 w-3 mt-1"/>
            <span>
            : {doctor.phone}, &nbsp; 
            </span>
            <EnvelopeIcon className="h-3 w-3 mt-1"/>
            <span>
            : {doctor.email}
            </span>
          </p>
          {doctor.address && <p className='font-light text-sm flex flex-row'>
            <MapPinIcon className="h-3 w-3 mt-1"/>
            <span>
              : {doctor.address}
            </span>
          </p>}
        </div> */}
        <div className="py-4 grow">
          <div className="flex flex-col h-full ">
            <p className='text-lg font-semibold text-center py-4 flex-none'>{exams ? t('document.testsTitle') : t('document.prescriptionTitle')}</p>
            <div className="flex flex-row justify-between flex-none">
              <p className="font-bold">{t.rich('document.patient', { name: `${patient.firstname} ${patient.lastname}`, light: (chunks) => <span className='font-light'>{chunks}</span> })}</p>
              <p className="font-semibold">{t.rich('document.date', { date: format(appointment.startDate, 'yyy-MM-dd'), light: (chunks) => <span className='font-light'>{chunks}</span> })}</p>
            </div>
            <div className="grow">
              <div className="my-8">
                {
                  exams
                  ?
                    appointment.labOrders?.map((order, index) =>(
                      <p key={index} className="font-bold">-{order.examName}</p>
                    ))
                  :
                    appointment.prescriptions?.map((rx, index) =>(
                      <div key={index}>
                        <p className="font-bold">-{rx.drug}, <span className="italic font-normal">{rx.count} {rx.unit ? rx.unit : 'flacon'}</span></p>
                        <p>{rx.posology}</p>
                      </div>
                    ))
                }
              </div>
            </div>
            {/* <div className="flex flex-row-reverse">
              <div className="flex flex-row w-1/3">
                <p>Signature:</p>
                <div className=" flex-1 h-px ml-1 mt-4 bg-black"></div>
              </div>
            </div> */}
          </div>
        </div>
        <div className="flex flex-row-reverse">
          <div className="flex flex-row w-2/5">
            <p>{t('document.signature')}</p>
            <div className=" flex-1 h-px ml-1 mt-4 bg-black"></div>
          </div>
        </div>
        {/* <div className="flex flex-col items-center py-2 h-12 ">
          <p className="font-light text-sm flex flex-row">
            <PhoneIcon className="h-3 w-3 mt-1"/>
            <span>
            : {doctor.phone}, &nbsp; 
            </span>
            <EnvelopeIcon className="h-3 w-3 mt-1"/>
            <span>
            : {doctor.email}
            </span>
          </p>
          {doctor.address && <p className='font-light text-sm flex flex-row'>
            <MapPinIcon className="h-3 w-3 mt-1"/>
            <span>
              : {doctor.address}
            </span>
          </p>}
        </div> */}
      </div>
      <div className="flex flex-row justify-between pb-2 mt-6">
        <button onClick={() => handlePrint()} className="shadow bg-primary rounded-full py-2 px-4 text-primary-foreground text-sm">{t('actions.print')}</button>
        <Link href={(backUrl || `/user/patients/${patient._id}/${appointment._id}`) as any} className="px-4 py-2 rounded-full bg-muted text-primary text-sm">
          {t('actions.leave')}
        </Link>
      </div>
    </div> 
  )
}

export default Print


