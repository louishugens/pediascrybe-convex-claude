"use client"

import * as React from "react"
import {
  Users,
  UserPlus,
  User,
  PenSquare,
  CalendarDays,
  LayoutDashboard,
  Settings,
  Video,
  MessageCircle,
  Sparkles,
  FlaskConical,
  FilePen,
  ShieldCheck,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { NavMain, type NavItem } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { DraftsBadge } from "@/components/drafts/drafts-badge"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

const baseNavItems: NavItem[] = [
  {
    titleKey: "dashboard",
    actionName: "Dashboard",
    url: "/user",
    icon: LayoutDashboard,
  },
  {
    titleKey: "patients",
    actionName: "Patients",
    url: "/user/patients",
    icon: Users,
  },
  {
    titleKey: "labsInbox",
    actionName: "Labs inbox",
    url: "/user/labs",
    icon: FlaskConical,
  },
  {
    titleKey: "unfinished",
    actionName: "Unfinished",
    url: "/user/drafts",
    icon: FilePen,
    badge: DraftsBadge,
  },
  {
    titleKey: "addPatient",
    actionName: "Add Patient",
    url: "/user/add-patient",
    icon: UserPlus,
    feature: "emr",
  },
  {
    titleKey: "profile",
    actionName: "Profile",
    url: "/user/profile",
    icon: User,
  },
  {
    titleKey: "editProfile",
    actionName: "Edit Profile",
    url: "/user/edit-profile",
    icon: PenSquare,
  },
]

// Shown to the admin role only. The admin area has its own sidebar.
const adminNavItem: NavItem = {
  titleKey: "admin",
  actionName: "Admin",
  url: "/admin",
  icon: ShieldCheck,
}

const scrybegptNavItems: NavItem[] = [
  {
    titleKey: "chat",
    actionName: "Chat",
    url: "/user/scrybegpt",
    icon: Sparkles,
  },
  {
    titleKey: "whatsapp",
    actionName: "WhatsApp",
    url: "/user/settings/whatsapp",
    icon: MessageCircle,
    feature: "whatsapp_scrybegpt",
  },
]

const telehealthNavItems: NavItem[] = [
  {
    titleKey: "availability",
    actionName: "Availability",
    url: "/user/telehealth/availability",
    icon: CalendarDays,
    feature: "telehealth",
  },
  {
    titleKey: "appointments",
    actionName: "Appointments",
    url: "/user/telehealth/appointments",
    icon: Video,
    feature: "telehealth",
  },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const t = useTranslations("shell")
  const appUser = useQuery(api.appUsers.getCurrentAppUser)
  const navItems = appUser?.role === "admin" ? [...baseNavItems, adminNavItem] : baseNavItems
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/user">
                <div className="bg-primary text-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                  <Image
                    src="/icon-blue.png"
                    alt="Pediascrybe"
                    width={20}
                    height={20}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold text-primary">
                    Pediascrybe
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {t("brand.tagline")}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} label={t("sidebar.groups.navigation")} />
        <NavMain items={scrybegptNavItems} label={t("sidebar.groups.scrybegpt")} />
        <NavMain items={telehealthNavItems} label={t("sidebar.groups.telehealth")} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
