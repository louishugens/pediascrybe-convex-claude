"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { Send, UserPlus, Crown } from "lucide-react"

interface InviteDialogProps {
  patientId: Id<"patients">
  patientEmail?: string
  patientName: string
}

export function InviteDialog({ patientId, patientEmail, patientName }: InviteDialogProps) {
  const t = useTranslations("portal")
  const tCommon = useTranslations("common")
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(patientEmail || "")
  const [loading, setLoading] = useState(false)

  const createInvitation = useMutation(api.invitations.createInvitation)
  const hasAccess = useQuery(api.subscriptions.hasFeatureAccess, { feature: "patient_portal" })

  const handleInvite = async () => {
    if (!email.trim()) {
      toast.error(t("invite.toast.emailRequired"))
      return
    }

    setLoading(true)
    try {
      await createInvitation({ patientId, email: email.trim() })
      toast.success(t("invite.toast.sent", { email }))
      setOpen(false)
      setEmail("")
    } catch {
      toast.error(t("invite.toast.failed"))
    } finally {
      setLoading(false)
    }
  }

  // If no access, show upgrade prompt
  if (hasAccess === false) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <UserPlus className="h-4 w-4" />
            {t("invite.action")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              {t("invite.upgradeTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("invite.upgradeDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {tCommon("close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <UserPlus className="h-4 w-4" />
          {t("invite.action")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("invite.title")}</DialogTitle>
          <DialogDescription>
            {t("invite.description", { name: patientName })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label htmlFor="invite-parent-email" className="text-sm font-medium">{t("invite.emailLabel")}</label>
            <input
              id="invite-parent-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("invite.emailPlaceholder")}
              className="w-full px-4 py-2 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleInvite()
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t("invite.note")}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleInvite} disabled={loading} className="gap-2">
            {loading ? <Spinner aria-label={tCommon("loading")} /> : <Send className="h-4 w-4" />}
            {t("invite.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
