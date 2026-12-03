import PortalTelehealthAppointmentsSkeleton from "@/components/skeletons/portal-telehealth-appointments-skeleton"

// Same skeleton the page shows while its data loads: the route's loading
// frame for navigations whose App Shell is not prefetched yet.
export default function Loading() {
  return <PortalTelehealthAppointmentsSkeleton />
}
