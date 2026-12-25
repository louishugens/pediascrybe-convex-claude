"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { confirmNavigation } from "@/lib/unsaved-changes"
import { useSubscriptionGuard } from "@/hooks/use-subscription-guard"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export interface NavItem {
  /** Key under shell.sidebar.items */
  titleKey: SidebarItemKey
  /**
   * English name passed to the subscription guard. The guard picks the
   * dialog icon from this text, so it stays English until the billing
   * namespace converts the subscription dialog.
   */
  actionName: string
  url: string
  icon?: LucideIcon
  feature?: string // If set, requires this feature to navigate
  /** Live count at the end of the row */
  badge?: React.ComponentType
}

type SidebarItemKey =
  | "dashboard"
  | "patients"
  | "labsInbox"
  | "unfinished"
  | "addPatient"
  | "profile"
  | "editProfile"
  | "admin"
  | "chat"
  | "whatsapp"
  | "availability"
  | "appointments"

export function NavMain({
  items,
  label,
}: {
  items: NavItem[]
  label: string
}) {
  const t = useTranslations("shell.sidebar.items")
  const pathname = usePathname()
  const router = useRouter()
  const { requireFeature } = useSubscriptionGuard()

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const title = t(item.titleKey)
          const isActive =
            item.url === "/user"
              ? pathname === "/user"
              : pathname?.includes(item.url)

          if (item.feature) {
            return (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  tooltip={title}
                  isActive={isActive}
                  onClick={() => {
                    if (requireFeature(item.feature!, item.actionName)) {
                      confirmNavigation(() => router.push(item.url as any))
                    }
                  }}
                  // Stays a button so the feature check runs before any
                  // navigation; prefetch the route's App Shell on intent so
                  // the click paints at once when access is granted.
                  onMouseEnter={() => router.prefetch(item.url as any)}
                  onFocus={() => router.prefetch(item.url as any)}
                >
                  {item.icon && <item.icon />}
                  <span>{title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          return (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                asChild
                tooltip={title}
                isActive={isActive}
              >
                <Link href={item.url as any}>
                  {item.icon && <item.icon />}
                  <span>{title}</span>
                  {item.badge && <item.badge />}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
