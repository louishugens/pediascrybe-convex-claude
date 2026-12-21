"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Calendar, Trash2, Plus } from "lucide-react"
import { toast } from "sonner"

export function ExceptionsManager() {
  const t = useTranslations("telehealth")
  const exceptions = useQuery(api.telehealthAvailability.getMyExceptions)
  const addException = useMutation(api.telehealthAvailability.addException)
  const removeException = useMutation(api.telehealthAvailability.removeException)

  const [date, setDate] = useState("")
  const [reason, setReason] = useState("")
  const [adding, setAdding] = useState(false)

  const handleAdd = async () => {
    if (!date) return
    setAdding(true)
    try {
      await addException({ date, reason: reason || undefined })
      setDate("")
      setReason("")
      toast.success(t("toast.dateBlocked"))
    } catch {
      toast.error(t("toast.blockFailed"))
    }
    setAdding(false)
  }

  const handleRemove = async (exceptionId: any) => {
    try {
      await removeException({ exceptionId })
      toast.success(t("toast.dateUnblocked"))
    } catch {
      toast.error(t("toast.unblockFailed"))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("blockedDates.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <Input
            type="date"
            aria-label={t("blockedDates.date")}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-44"
          />
          <Input
            placeholder={t("blockedDates.reasonPlaceholder")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1"
          />
          <Button onClick={handleAdd} disabled={!date || adding} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            {t("blockedDates.block")}
          </Button>
        </div>

        {exceptions && exceptions.length > 0 ? (
          <div className="space-y-2">
            {exceptions
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((exc) => (
                <div
                  key={exc._id}
                  className="flex items-center justify-between rounded-md border px-3 py-2"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{exc.date}</span>
                    {exc.reason && (
                      <span className="text-muted-foreground">{exc.reason}</span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemove(exc._id)}
                    className="h-8 w-8 text-destructive"
                    aria-label={t("blockedDates.unblock", { date: exc.date })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("blockedDates.empty")}</p>
        )}
      </CardContent>
    </Card>
  )
}
