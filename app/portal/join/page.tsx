"use client"

import { useTranslations } from "next-intl"
import { useSearchParams, useRouter } from "next/navigation"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { useState, Suspense } from "react"
import { CheckCircle2, XCircle, ArrowRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

function JoinContent() {
  const t = useTranslations("portal")
  const tCommon = useTranslations("common")
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get("token") || ""
  const [accepting, setAccepting] = useState(false)

  const validation = useQuery(api.invitations.validateInvitation, { token })
  const acceptInvitation = useMutation(api.invitations.acceptInvitation)
  const { data: session } = authClient.useSession()

  const handleAccept = async () => {
    if (!token) return
    setAccepting(true)
    try {
      await acceptInvitation({ token })
      toast.success(t("join.toast.accepted"))
      router.push("/portal")
    } catch {
      toast.error(t("join.toast.failed"))
    } finally {
      setAccepting(false)
    }
  }

  // Loading state
  if (validation === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner aria-label={tCommon("loading")} />
      </div>
    )
  }

  // Invitation already accepted — show success message instead of error
  if (!validation.valid && validation.error?.includes("accepted")) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">{t("join.alreadyTitle")}</h1>
          <p className="text-muted-foreground">
            {t("join.alreadyDescription")}
          </p>
          <Button asChild>
            <Link href="/">{t("join.signIn")}</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Invalid token
  if (!validation.valid) {
    // The server sends English text; map it to a translated reason.
    const invalidReason = validation.error?.includes("not found")
      ? t("join.reason.notFound")
      : validation.error?.includes("expired")
        ? t("join.reason.expired")
        : t("join.reason.notValid")

    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <XCircle className="w-8 h-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold">{t("join.invalidTitle")}</h1>
          <p className="text-muted-foreground">{invalidReason}</p>
          <Button asChild>
            <Link href="/">{t("join.goHome")}</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Valid token but not logged in — redirect to signup
  if (!session?.user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="max-w-md w-full space-y-6">
          <div className="text-center">
            <Image
              src="/logo.png"
              alt="Pediascrybe"
              width={180}
              height={50}
              className="mx-auto mb-6"
            />
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold mb-2">{t("join.invitedTitle")}</h1>
            <p className="text-muted-foreground">
              {t.rich("join.invited", {
                doctor: validation.invitation?.doctorName ?? "",
                child: validation.invitation?.patientName ?? "",
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </p>
          </div>

          <div className="bg-muted/50 rounded-xl p-4 space-y-2">
            <p className="text-sm text-muted-foreground">
              {t("join.needAccount")}
            </p>
          </div>

          <div className="space-y-3">
            <Button className="w-full" size="lg" asChild>
              <Link href={`/portal/signup?token=${token}&email=${encodeURIComponent(validation.invitation?.email || "")}`}>
                {t("join.createAccount")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button variant="outline" className="w-full" size="lg" asChild>
              <Link href={`/?redirect=/portal/join?token=${token}`}>
                {t("join.signIn")}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Valid token and logged in — show accept button
  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center">
          <Image
            src="/logo.png"
            alt="Pediascrybe"
            width={180}
            height={50}
            className="mx-auto mb-6"
          />
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">{t("join.accept")}</h1>
          <p className="text-muted-foreground">
            {t.rich("join.invitedPortal", {
              doctor: validation.invitation?.doctorName ?? "",
              child: validation.invitation?.patientName ?? "",
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </p>
        </div>

        <Button
          className="w-full"
          size="lg"
          onClick={handleAccept}
          disabled={accepting}
        >
          {accepting ? <Spinner aria-label={tCommon("loading")} /> : t("join.accept")}
          {!accepting && <ArrowRight className="w-4 h-4 ml-2" />}
        </Button>
      </div>
    </div>
  )
}

export default function JoinPage() {
  const tCommon = useTranslations("common")
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <Spinner aria-label={tCommon("loading")} />
      </div>
    }>
      <JoinContent />
    </Suspense>
  )
}
