"use client"

import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { useLocale, useTranslations } from "next-intl"
import { DATE_FNS_LOCALES } from "@/lib/i18n/format"
import { api } from "@/convex/_generated/api"
import type { Preloaded } from "convex/react"
import { useConvexAuth, usePaginatedQuery, useQuery } from "convex/react"
import { jsonToConvex } from "convex/values"
import type { PaginationResult } from "convex/server"
import type { Doc } from "@/convex/_generated/dataModel"
import { useEffect, useMemo, useRef, useState } from "react"
import { useNetworkStatus } from "@/lib/offline/hooks/useNetworkStatus"
import { cacheDocuments } from "@/lib/offline/cache-manager"
import { offlineDb } from "@/lib/offline/db"
import { Loader2, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PatientListProps {
  // Fetched on the server so the list paints at once. Exactly one is set:
  // the first page without a search, or the first 50 matches with a search.
  preloadedFirstPage?: Preloaded<typeof api.patients.listPage>
  preloadedSearch?: Preloaded<typeof api.patients.search>
  search: string
  pageSize: number
}

type SearchResult = { patients: Doc<"patients">[]; totalMatches: number }

// Client component so the page header stays in the prerendered App Shell.
export function PatientListTitle() {
  const t = useTranslations("patients.list")
  return <>{t("title")}</>
}

// Client component: shows the server-fetched data, then takes over with a
// live query. Without a search it pages (load more on scroll or click); with a
// search it shows the first 50 matches and the total.
export function PatientListClient({ preloadedFirstPage, preloadedSearch, search, pageSize }: PatientListProps) {
  const t = useTranslations("patients.list")
  const tCommon = useTranslations("common")
  const locale = useLocale()
  const isSearch = search.trim().length > 0
  const initialPage = useMemo(
    () =>
      preloadedFirstPage
        ? (jsonToConvex(preloadedFirstPage._valueJSON) as unknown as PaginationResult<Doc<"patients">>)
        : null,
    [preloadedFirstPage]
  )
  const initialSearch = useMemo(
    () =>
      preloadedSearch
        ? (jsonToConvex(preloadedSearch._valueJSON) as unknown as SearchResult)
        : null,
    [preloadedSearch]
  )
  const { isAuthenticated } = useConvexAuth()
  const { results, status, loadMore } = usePaginatedQuery(
    api.patients.listPage,
    isAuthenticated && !isSearch ? {} : "skip",
    { initialNumItems: pageSize }
  )
  const liveSearch = useQuery(
    api.patients.search,
    isAuthenticated && isSearch ? { search } : "skip"
  )
  const searchResult = liveSearch ?? initialSearch

  let patients: Doc<"patients">[]
  let canLoadMore = false
  if (isSearch) {
    patients = searchResult?.patients ?? []
  } else if (status === "LoadingFirstPage") {
    patients = initialPage?.page ?? []
    canLoadMore = initialPage ? !initialPage.isDone : false
  } else {
    patients = results
    canLoadMore = status === "CanLoadMore"
  }
  const totalMatches = isSearch ? searchResult?.totalMatches ?? 0 : 0
  const { isOnline } = useNetworkStatus()
  const [offlinePatients, setOfflinePatients] = useState<any[]>([])

  // Cache-on-read: save patients to IndexedDB when online
  useEffect(() => {
    if (isOnline && patients.length > 0) {
      cacheDocuments("patients", patients).catch(() => {})
    }
  }, [isOnline, patients])

  // Read from IndexedDB when offline
  useEffect(() => {
    if (isOnline) return

    offlineDb.patients.toArray().then((cached) => {
      setOfflinePatients(cached.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)))
    }).catch(() => setOfflinePatients([]))
  }, [isOnline])

  const displayPatients = isOnline ? patients : offlinePatients

  // Auto-load the next page when the "Load more" row scrolls into view.
  const loadMoreRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = loadMoreRef.current
    if (!el || status !== "CanLoadMore") return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMore(pageSize)
    }, { rootMargin: "200px" })
    observer.observe(el)
    return () => observer.disconnect()
  }, [status, loadMore, pageSize])

  return (
    <>
      {!isOnline && displayPatients.length > 0 && (
        <div className="flex items-center gap-2 mt-2 text-xs text-amber-600">
          <WifiOff className="h-3 w-3" />
          <span>{t("offlineNotice")}</span>
        </div>
      )}
      {displayPatients.length === 0 && (
        <div className="flex flex-col items-start justify-center mt-4">
          <p className="text-sm text-slate-500 italic">{t("empty")}</p>
        </div>
      )}
      {isOnline && isSearch && totalMatches > patients.length && (
        <p className="text-sm text-slate-500 italic mt-4">
          {t("searchTruncated", { shown: patients.length, total: totalMatches })}
        </p>
      )}
      <div className="grid gap-4 grid-cols-3 mt-4 pb-4">
        {displayPatients.map((patient) => (
          <div
            className="basis-1/3 h-auto rounded-lg p-4 border border-slate-300 hover:border-blue-200 hover:shadow-md"
            key={patient._id}
          >
            <p className="text-base font-semibold text-slate-900">
              {patient.firstname} {patient.lastname}
            </p>
            <p className="text-sm font-light text-slate-900 mt-2 mb-4">
              {t.rich("age", {
                age: formatDistanceToNow(new Date(patient.birthdate), { locale: DATE_FNS_LOCALES[locale] }),
                strong: (chunks) => <span className="font-medium">{chunks}</span>,
              })}
            </p>
            <div className="flex flex-row justify-between mt-6">
              <Link
                href={`/user/patients/${patient._id}`}
                className="py-2 px-4 rounded-full bg-muted text-primary text-xs font-medium"
              >
                {tCommon("view")}
              </Link>
              <Link
                href={`/user/patients/${patient._id}/add-record`}
                className="py-2 px-4 rounded-full bg-primary text-xs text-white font-medium"
              >
                {t("addRecord")}
              </Link>
            </div>
          </div>
        ))}
      </div>
      {isOnline && canLoadMore && (
        <div ref={loadMoreRef} className="flex justify-center pb-4">
          <Button
            variant="outline"
            disabled={status !== "CanLoadMore"}
            onClick={() => loadMore(pageSize)}
          >
            {status === "LoadingMore" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {tCommon("loading")}
              </>
            ) : (
              t("loadMore")
            )}
          </Button>
        </div>
      )}
    </>
  )
}

// Keep this for backwards compatibility during migration
export default function PatientList(props: PatientListProps) {
  return <PatientListClient {...props} />
}

