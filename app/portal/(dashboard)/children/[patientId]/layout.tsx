"use client"

import { useTranslations } from "next-intl"
import Link from "next/link"
import { useParams, usePathname } from "next/navigation"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ChildSwitcher } from "@/components/portal/child-switcher"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import {
  User,
  Calendar,
  Syringe,
  TrendingUp,
  Upload,
  Pill,
  FlaskConical,
} from "lucide-react"

interface LayoutProps {
  children: React.ReactNode
}

const navItems = [
  { labelKey: "overview", href: "", icon: User },
  { labelKey: "visits", href: "/appointments", icon: Calendar },
  { labelKey: "medications", href: "/medications", icon: Pill },
  { labelKey: "labs", href: "/labs", icon: FlaskConical },
  { labelKey: "vaccines", href: "/vaccines", icon: Syringe },
  { labelKey: "growth", href: "/growth", icon: TrendingUp },
  { labelKey: "uploads", href: "/uploads", icon: Upload },
] as const

export default function ChildLayout({ children }: LayoutProps) {
  const t = useTranslations("portal")
  const tCommon = useTranslations("common")
  const params = useParams()
  const pathname = usePathname()
  const patientId = params.patientId as string

  const patient = useQuery(api.portal.getPatientDetails, {
    patientId: patientId as Id<"patients">,
  })

  const basePath = `/portal/children/${patientId}`

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header with child name and switcher */}
      <div className="flex items-center justify-between">
        <div>
          {patient === undefined ? (
            // Same height as the h1 line so the tab row below does not shift
            <Skeleton className="h-8 w-48" />
          ) : (
            <h1 className="text-2xl font-bold text-foreground">
              {patient ? `${patient.firstname} ${patient.lastname}` : tCommon("loading")}
            </h1>
          )}
        </div>
        <ChildSwitcher />
      </div>

      {/* Sub Navigation */}
      <nav className="flex gap-1 border-b border-border overflow-x-auto pb-px">
        {navItems.map((item) => {
          const href = `${basePath}${item.href}`
          const isActive = item.href === ""
            ? pathname === basePath
            : pathname?.startsWith(href)

          return (
            <Link
              key={item.labelKey}
              href={href as any}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap",
                isActive
                  ? "text-primary border-b-2 border-primary bg-primary/5"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <item.icon className="h-4 w-4" />
              {t(`childNav.${item.labelKey}`)}
            </Link>
          )
        })}
      </nav>

      {/* Content */}
      <div>{children}</div>
    </div>
  )
}
