import { getTranslations } from "next-intl/server"
import Link from 'next/link'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from '@/components/ui/button';
import { Info, Pencil, X } from 'lucide-react';
import { DeleteVaccinComponent } from '@/components/deleteVaccinComponent';
import { DeleteServiceComponent } from '@/components/deleteServiceComponent';
import { AddServiceForm } from '@/components/addServiceForm';
import { redirect } from 'next/navigation';
import { EditServiceForm } from '@/components/editServiceForm';
import { Suspense, ViewTransition } from 'react';
import ProfilePageSkeleton from '@/components/skeletons/profile-page-skeleton';
import { preloadAuthQuery, fetchAuthQuery } from '@/lib/auth-server';
import { api } from '@/convex/_generated/api';
import { getCurrentDoctor } from '@/lib/convex-data';
import { SubscriptionSection } from '@/components/subscription-section';
import { SubscriptionLink } from '@/components/subscription-link';

const ProfilePage = async () => {
  return (
    <ViewTransition>
      <Suspense fallback={<ProfilePageSkeleton />}>
        <ProfilePageContainer />
      </Suspense>
    </ViewTransition>
  )
}

export default ProfilePage

async function ProfilePageContainer() {
  const t = await getTranslations("profile")
  const doctor = await getCurrentDoctor();
  
  if (!doctor) {
    redirect('/');
  }

  // Fetch tracked vaccines and services
  const [trackedVaccines, services] = await Promise.all([
    fetchAuthQuery(api.vaccines.getDoctorTrackedVaccines, { doctorId: doctor._id }),
    fetchAuthQuery(api.services.getServicesByDoctorId, { doctorId: doctor._id }),
  ]);

  return (
    <div className='flex flex-col w-full'>
      <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 ">
        <div className="flex flex-row w-full justify-between">
          <p className=' font-light text-slate-900'>
            {t.rich("page.doctorName", {
              name: `${doctor.firstname} ${doctor.lastname}`,
              strong: (chunks) => <span className=' font-bold '>{chunks}</span>,
            })}
          </p>
          <Link
            className='self-end px-4 py-2 bg-primary text-white rounded-full text-sm'
            href={`/user/edit-profile`}>{t("page.editProfile")}</Link>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4">
          <p className="text-sm font-semibold">{t("page.email")} <span className="font-normal">{doctor.email}</span></p>
          <p className="text-sm font-semibold">{t("page.phone")} <span className="font-normal">{doctor.phone}</span></p>
          <p className="text-sm font-semibold">{t("page.specialty")} <span className="font-normal">{doctor.spec}</span></p>
          <p className="text-sm font-semibold col-span-2">{t("page.address")} <span className="font-normal">{doctor.address}</span></p>
        </div>
      </div>
      
      {/* Subscription Plan Section */}
      <SubscriptionSection />
      
      <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 mt-4">
        <div className="flex flex-row items-center justify-between mb-4">
          <p className="text-sm font-semibold">{t("page.trackedVaccines")}</p>
          {trackedVaccines && trackedVaccines.length > 0 ? (
            <SubscriptionLink feature="vaccination_management" featureDisplayName="Vaccination Management" href="/user/profile/add-vaccines" className="text-sm font-semibold text-white bg-primary rounded-full px-4 py-2">{t("page.updateVaccines")}</SubscriptionLink>
          ) : (
            <SubscriptionLink feature="vaccination_management" featureDisplayName="Vaccination Management" href="/user/profile/add-vaccines" className="text-sm font-semibold text-white bg-primary rounded-full px-4 py-2">{t("page.addVaccines")}</SubscriptionLink>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {trackedVaccines?.map((vaccine: any) => (
            <Card key={vaccine._id} className="rounded-md pt-0 overflow-visible">
              <CardContent className="p-4 relative">
                <DeleteVaccinComponent vaccineId={vaccine._id} />
                <Popover>
                  <PopoverTrigger>
                    <div className="h-auto px-4 py-2 space-x-2 bg-white hover:bg-slate-100 rounded-md flex flex-row items-start cursor-pointer">
                      <Info className="h-3 w-3 mt-1" />
                      <p className="text-sm font-semibold text-left">{vaccine.name}</p>
                    </div>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start" side="top">
                    <div className="pl-4 py-2">
                      <p className="text-sm font-semibold">{t("page.doses")}</p>
                      {vaccine.doses?.map((dose: any) => (
                        <div key={dose._id} className="py-2">
                          {dose?.doseCount && <p className="text-sm">{t.rich("page.doseCount", { count: dose.doseCount, strong: (chunks) => <span className="font-semibold">{chunks}</span> })}</p>}
                          <p className="text-sm">{t("page.doseType", { type: t(`page.doseTypes.${dose.doseType as "regular" | "annual" | "booster" | "unique"}`) })}</p>
                          {dose?.maxAge != null && <p className="text-sm">{t("page.maxAge", { count: dose.maxAge })}</p>}
                        </div>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <div className="w-full h-auto shadow-md rounded-lg p-4 bg-slate-50 mt-4">
        <div className="flex flex-row items-center justify-between mb-4">
          <p className="text-sm font-semibold">{t("page.services")}</p>
          <AddServiceForm className="text-sm font-semibold text-white bg-primary rounded-full px-4 py-2" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {services && services.length > 0 ? (
            services.map((service: any) => (
              <Card key={service._id} className="rounded-md pt-0 overflow-visible">
                <CardContent className="p-4 relative">
                  <DeleteServiceComponent serviceId={service._id} />
                  <div className="h-auto px-4 py-2 space-y-2 bg-white rounded-md">
                    <p className="text-sm font-semibold">{service.name}</p>
                    <p className="text-xs text-slate-600 italic">{service.type}</p>
                    <p className="text-sm text-slate-600">
                      {service.price.toFixed(2)} {service.currency}
                    </p>
                  </div>
                </CardContent>
                <CardFooter>
                  <EditServiceForm service={service} />
                </CardFooter>
              </Card>
            ))
          ) : (
            <p className="text-sm text-slate-500 col-span-full">{t("page.noServices")}</p>
          )}
        </div>
      </div>
    </div>
  )
}

// Instant navigation: the route renders its App Shell (frame + skeletons)
// without waiting on request data; Next validates this in development.
export const instant = true
