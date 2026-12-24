"use client"

import { Badge } from "@/components/ui/badge"
import { useDraftList } from "@/lib/drafts/use-draft-list"

/** Count on the "Unfinished" sidebar item. Same shape as the portal's unread count. */
export function DraftsBadge() {
  const drafts = useDraftList()
  if (!drafts || drafts.length === 0) return null
  return (
    <Badge variant="secondary" className="ml-auto text-xs px-1.5 py-0.5 min-w-5 text-center">
      {drafts.length > 99 ? "99+" : drafts.length}
    </Badge>
  )
}
