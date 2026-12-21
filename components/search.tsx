'use client'
import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { SearchIcon } from 'lucide-react'

// Wait this long after the last keystroke before searching.
const SEARCH_DEBOUNCE_MS = 300

export default function Search() {
  const t = useTranslations("patients.list")
  const router = useRouter()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])
  return (
    <div className="relative flex flex-col justify-center items-center py-4 w-1/2">
      <span className="absolute inset-y-0 left-2 top-0 flex items-center pl-1">
        <SearchIcon className="w-4 h-4 text-slate-400" />
      </span>
      <input 
        type="search" 
        onChange={(e) => {
          const value = e.target.value
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => router.push(`?search=${value}`), SEARCH_DEBOUNCE_MS)
        }}
        placeholder={t("searchPlaceholder")}
        className="w-full h-10 pl-8 px-4 border border-slate-400 rounded-full shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm placeholder:italic placeholder:text-sm placeholder:text-slate-400"
      />
    </div>
  )
}
