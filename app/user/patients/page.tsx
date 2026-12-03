import { PatientListClient } from '@/components/patientList'
import { Suspense } from "react";
import Search from "@/components/search";
import PatientListSkeleton from "@/components/skeletons/patient-list-skeleton"
import { ViewTransition } from "react"
import { preloadAuthQuery, fetchAuthQuery } from "@/lib/auth-server"
import { api } from "@/convex/_generated/api"
import { redirect } from "next/navigation"
import { AddPatientButton } from "@/components/patient/add-patient-button"

// First page size. More pages load on scroll in the client list.
const PATIENT_PAGE_SIZE = 40

// Server component that fetches data
async function PatientListLoader({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const params = await searchParams
  const searchQuery = params?.search || ''

  // Both requests start at the same time: the list query resolves the doctor
  // from the session itself, so it does not wait for getCurrent.
  const doctorPromise = fetchAuthQuery(api.doctors.getCurrent)
  const firstPagePromise = preloadAuthQuery(api.patients.listPage, {
    search: searchQuery,
    paginationOpts: { numItems: PATIENT_PAGE_SIZE, cursor: null },
  })
  // Avoid an unhandled rejection if we redirect before awaiting it.
  firstPagePromise.catch(() => {})

  const doctor = await doctorPromise
  if (!doctor) {
    redirect("/")
  }

  const preloadedFirstPage = await firstPagePromise

  return (
    <PatientListClient
      preloadedFirstPage={preloadedFirstPage}
      search={searchQuery}
      pageSize={PATIENT_PAGE_SIZE}
    />
  )
}


interface PatientsProps {
  searchParams: Promise<{ search?: string }>
}

export default async function Patients({ searchParams }: PatientsProps) {
  return (
    <div className='h-full mb-8 pb-4'>
      <div className="flex flex-row w-full justify-between">
        <p className='font-bold text-foreground'><span className='text-primary'>Patient list</span></p>
        <AddPatientButton />
      </div>
      <ViewTransition>
        <div className='flex w-full justify-center'>
          <Search />
        </div>
        
        <Suspense fallback={<PatientListSkeleton />}>
          <PatientListLoader searchParams={searchParams} />
        </Suspense>
      </ViewTransition>
    </div>
  )
}


