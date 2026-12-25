"use client"

import type * as React from "react"
import Link from "next/link"
import Image from "next/image"
import type { Route } from "next"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  ArrowLeft,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  Stethoscope,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

type NavGroup = {
  label: "platform" | "directory"
  items: {
    key: "dashboard" | "audit" | "accounts" | "patients" | "parents" | "appointments"
    url: string
    icon: LucideIcon
  }[]
}

const groups: NavGroup[] = [
  {
    label: "platform",
    items: [
      { key: "dashboard", url: "/admin", icon: LayoutDashboard },
      { key: "audit", url: "/admin/audit", icon: ScrollText },
      { key: "accounts", url: "/admin/accounts", icon: KeyRound },
    ],
  },
  {
    label: "directory",
    items: [
      { key: "patients", url: "/admin/patients", icon: Users },
      { key: "parents", url: "/admin/parents", icon: UserRound },
      { key: "appointments", url: "/admin/appointments", icon: Stethoscope },
    ],
  },
]

export function AdminSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const t = useTranslations("admin")
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <div className="bg-primary text-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                  <Image
                    src="/icon-blue.png"
                    alt=""
                    width={20}
                    height={20}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold text-primary">Pediascrybe</span>
                  <span className="truncate text-xs text-muted-foreground">{t("brand")}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{t(`nav.${group.label}`)}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    tooltip={t(`nav.${item.key}`)}
                    isActive={pathname === item.url}
                  >
                    <Link href={item.url as Route}>
                      <item.icon />
                      <span>{t(`nav.${item.key}`)}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip={t("nav.back")}>
              <Link href="/user">
                <ArrowLeft />
                <span>{t("nav.back")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
