import { PatientListClient, PatientListTitle } from '@/components/patientList'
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

  // Both requests start at the same time: the list queries resolve the
  // doctor from the session themselves, so they do not wait for getCurrent.
  const isSearch = searchQuery.trim().length > 0
  const doctorPromise = fetchAuthQuery(api.doctors.getCurrent)
  const firstPagePromise = isSearch
    ? null
    : preloadAuthQuery(api.patients.listPage, {
        paginationOpts: { numItems: PATIENT_PAGE_SIZE, cursor: null },
      })
  const searchPromise = isSearch
    ? preloadAuthQuery(api.patients.search, { search: searchQuery })
    : null
  // Avoid an unhandled rejection if we redirect before awaiting them.
  firstPagePromise?.catch(() => {})
  searchPromise?.catch(() => {})

  const doctor = await doctorPromise
  if (!doctor) {
    redirect("/")
  }

  const [preloadedFirstPage, preloadedSearch] = await Promise.all([
    firstPagePromise ?? undefined,
    searchPromise ?? undefined,
  ])

  return (
    <PatientListClient
      preloadedFirstPage={preloadedFirstPage}
      preloadedSearch={preloadedSearch}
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
        <p className='font-bold text-foreground'><span className='text-primary'><PatientListTitle /></span></p>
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



// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
