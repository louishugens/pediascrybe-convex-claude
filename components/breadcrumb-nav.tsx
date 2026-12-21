"use client"

import { usePathname } from "next/navigation"
import React, { useEffect, useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useOfflineRoute } from "@/lib/offline/context/OfflineRouteContext"
import { useNetworkStatus } from "@/lib/offline/hooks/useNetworkStatus"
import { offlineDb } from "@/lib/offline/db"
import { useTranslations, type Messages } from "next-intl"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { DATE_MEDIUM } from "@/lib/i18n/format"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

interface BreadcrumbData {
  label: string
  href: string
  patientId?: string
  appointmentId?: string
  reportId?: string
  receiptId?: string
  telehealthAppointmentId?: string
}

type SegmentKey = keyof Messages["shell"]["breadcrumb"]["segments"]

/** Returns the translated label of a static route segment, or null. */
type SegmentLabel = (segment: string) => string | null

function getBreadcrumbs(
  pathname: string,
  dashboardLabel: string,
  segmentLabel: SegmentLabel
): BreadcrumbData[] {
  const segments = pathname.split("/").filter(Boolean)
  const breadcrumbs: BreadcrumbData[] = []

  // Always start with Dashboard
  breadcrumbs.push({ label: dashboardLabel, href: "/user" })

  if (segments.length > 1) {
    for (let i = 1; i < segments.length; i++) {
      const segment = segments[i]
      const href = "/" + segments.slice(0, i + 1).join("/")
      
      // Skip route groups like (withLayout)
      if (segment.startsWith("(") && segment.endsWith(")")) {
        continue
      }

      // Check if previous segment is "patients" - then this is a patient ID
      const isPatientId = segments[i - 1] === "patients" && 
        !["add-patient", "edit-patient"].includes(segment)
      
      // Check if this is an appointment ID - only if the previous segment is a patient ID
      const knownPatientSubroutes = [
        "charts", "vaccines", "reports", "receipts", "scrybegpt", "labs", "prescriptions",
        "add-record", "edit-patient", "add-exams", "add-prescription",
        "hfa", "wfa", "bfa", "hcfa", "wfl",
        "hfa5To19", "bfa5To19", "wfl0To2"
      ]
      const isAppointmentId = i >= 2 && 
        segments[i - 2] === "patients" &&
        !["add-patient", "edit-patient"].includes(segments[i - 1]) &&
        !knownPatientSubroutes.includes(segment) &&
        !segment.startsWith("print-") &&
        !segment.startsWith("edit-") &&
        !segment.startsWith("add-") &&
        !segment.startsWith("create-")

      // Check if this is a report ID (previous segment is "reports")
      const isReportId = segments[i - 1] === "reports" &&
        !segment.startsWith("create-") &&
        !segment.startsWith("edit-")

      // Check if this is a receipt ID (previous segment is "receipts")
      const isReceiptId = segments[i - 1] === "receipts" &&
        !segment.startsWith("create-") &&
        !segment.startsWith("edit-")

      // Check if this is a telehealth appointment ID (previous segment is "call" under telehealth)
      const isTelehealthId = segments[i - 1] === "call" &&
        segments.includes("telehealth")

      // Format the label
      let label = segment
      if (!isPatientId && !isAppointmentId && !isReportId && !isReceiptId && !isTelehealthId) {
        // Check if we have a translated label for this segment
        const translated = segmentLabel(segment)
        if (translated) {
          label = translated
        } else {
          // Capitalize and format the segment
          label = segment
            .split("-")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
        }
      }

      breadcrumbs.push({
        label,
        href,
        ...(isPatientId ? { patientId: segment } : {}),
        ...(isAppointmentId ? { appointmentId: segment } : {}),
        ...(isReportId ? { reportId: segment } : {}),
        ...(isReceiptId ? { receiptId: segment } : {}),
        ...(isTelehealthId ? { telehealthAppointmentId: segment } : {}),
      })
    }
  }

  return breadcrumbs
}

// Component to render a breadcrumb item with patient/appointment title lookup
function DynamicBreadcrumbItem({
  crumb,
  isLast,
}: {
  crumb: BreadcrumbData
  isLast: boolean
}) {
  const { isOnline } = useNetworkStatus()
  const offlineCtx = useOfflineRoute()
  const t = useTranslations("shell.breadcrumb")
  const { dateTime, locale } = useLocaleFormat()
  const formatCrumbDate = (value: number | string | Date) =>
    dateTime(new Date(value), DATE_MEDIUM)
  const [cachedLabel, setCachedLabel] = useState<string | null>(null)

  // Fetch patient name if this is a patient ID breadcrumb
  // Skip all queries when offline — fall back to IndexedDB below
  const patient = useQuery(
    api.patients.getById,
    isOnline && crumb.patientId ? { patientId: crumb.patientId as Id<"patients"> } : "skip"
  )

  // Fetch appointment info if this is an appointment ID breadcrumb
  const appointment = useQuery(
    api.appointments.getById,
    isOnline && crumb.appointmentId ? { appointmentId: crumb.appointmentId as Id<"appointments"> } : "skip"
  )

  // Fetch report info if this is a report ID breadcrumb
  const report = useQuery(
    api.reports.getById,
    isOnline && crumb.reportId ? { reportId: crumb.reportId as Id<"reports"> } : "skip"
  )

  // Fetch receipt info if this is a receipt ID breadcrumb
  const receipt = useQuery(
    api.receipts.getById,
    isOnline && crumb.receiptId ? { receiptId: crumb.receiptId as Id<"receipts"> } : "skip"
  )

  // Fetch telehealth appointment info (doctor sees patient name)
  const telehealthApt = useQuery(
    api.telehealth.getById,
    isOnline && crumb.telehealthAppointmentId ? { id: crumb.telehealthAppointmentId as Id<"telehealthAppointments"> } : "skip"
  )

  // Offline: fall back to IndexedDB for labels
  useEffect(() => {
    if (isOnline) {
      setCachedLabel(null)
      return
    }

    const loadFromCache = async () => {
      try {
        if (crumb.patientId) {
          const p = await offlineDb.patients.get(crumb.patientId)
          if (p) setCachedLabel(`${p.firstname} ${p.lastname}`)
        } else if (crumb.appointmentId) {
          const apt = await offlineDb.appointments.get(crumb.appointmentId)
          if (apt) {
            let serviceName = t("record")
            if (apt.serviceId) {
              const svc = await offlineDb.services.get(apt.serviceId)
              if (svc) serviceName = svc.name
            }
            setCachedLabel(
              t("recordWithDate", {
                type: serviceName,
                date: formatCrumbDate(apt.startDate),
              })
            )
          }
        }
      } catch {
        // Ignore cache errors
      }
    }

    loadFromCache()
    // t and formatCrumbDate change only with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, crumb.patientId, crumb.appointmentId, locale])

  // Determine the display label
  let displayLabel = crumb.label
  if (crumb.patientId && patient) {
    displayLabel = `${patient.firstname} ${patient.lastname}`
  } else if (crumb.appointmentId && appointment) {
    // Format as "{recordType} - {date}"
    displayLabel = t("recordWithDate", {
      type: appointment.service?.name || t("record"),
      date: formatCrumbDate(appointment.startDate),
    })
  } else if (crumb.reportId && report) {
    // Format as "{reportType} - {date}" (reportType is stored data)
    displayLabel = t("recordWithDate", {
      type: report.reportType,
      date: formatCrumbDate(report.createdAt),
    })
  } else if (crumb.receiptId && receipt) {
    // Format as "Receipt - {date}"
    displayLabel = t("receiptWithDate", {
      date: formatCrumbDate(receipt.date || receipt.createdAt),
    })
  } else if (crumb.telehealthAppointmentId && telehealthApt) {
    // Doctor sees patient name
    displayLabel = telehealthApt.patientName
  } else if (cachedLabel) {
    // Offline fallback from IndexedDB
    displayLabel = cachedLabel
  }

  // When offline, use the offline router for navigation
  const handleClick = (e: React.MouseEvent) => {
    if (offlineCtx?.isOfflineRouting) {
      e.preventDefault()
      offlineCtx.navigate(crumb.href)
    }
  }

  if (isLast) {
    return <BreadcrumbPage>{displayLabel}</BreadcrumbPage>
  }

  return (
    <BreadcrumbLink href={crumb.href} onClick={handleClick}>
      {displayLabel}
    </BreadcrumbLink>
  )
}

export function BreadcrumbNav() {
  const pathname = usePathname()
  const offlineCtx = useOfflineRoute()
  const t = useTranslations("shell.breadcrumb")

  const segmentLabel: SegmentLabel = (segment) =>
    t.has(`segments.${segment}` as `segments.${SegmentKey}`)
      ? t(`segments.${segment}` as `segments.${SegmentKey}`)
      : null

  // Use the effective route (offline route when offline, real pathname when online)
  const effectivePath = offlineCtx?.effectiveRoute ?? pathname
  const breadcrumbs = getBreadcrumbs(effectivePath, t("dashboard"), segmentLabel)

  return (
    <Breadcrumb aria-label={t("ariaLabel")}>
      <BreadcrumbList>
        {breadcrumbs.map((crumb, index) => (
          <React.Fragment key={crumb.href}>
            {index > 0 && (
              <BreadcrumbSeparator className="hidden md:block" />
            )}
            <BreadcrumbItem
              className={
                index === breadcrumbs.length - 1 ? "" : "hidden md:block"
              }
            >
              <DynamicBreadcrumbItem
                crumb={crumb}
                isLast={index === breadcrumbs.length - 1}
              />
            </BreadcrumbItem>
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
