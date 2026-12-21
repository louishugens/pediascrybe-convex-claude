"use client"

import { useTranslations } from "next-intl"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { NotificationList } from "@/components/portal/notification-list"
import { Bell } from "lucide-react"

import PortalNotificationsSkeleton from "@/components/skeletons/portal-notifications-skeleton"
export default function NotificationsPage() {
  const t = useTranslations("portal")
  const notifications = useQuery(api.portal.getNotifications)

  if (notifications === undefined) {
    return <PortalNotificationsSkeleton />
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="h-6 w-6" />
          {t("notifications.title")}
        </h1>
        <p className="text-muted-foreground mt-1">
          {t("notifications.description")}
        </p>
      </div>

      <NotificationList notifications={notifications} />
    </div>
  )
}
