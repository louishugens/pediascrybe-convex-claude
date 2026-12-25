"use client"

import type { ReactNode } from "react"
import type { PaginationStatus } from "convex/react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AdminTableBodySkeleton } from "@/components/skeletons/admin-skeletons"

export type AdminColumn<Row> = {
  key: string
  header: ReactNode
  cell: (row: Row) => ReactNode
  className?: string
}

/** One paginated admin list: skeleton, rows, empty line and "Load more". */
export function AdminTable<Row extends { _id: string }>({
  columns,
  results,
  status,
  loadMore,
  pageSize,
  empty,
}: {
  columns: AdminColumn<Row>[]
  results: Row[]
  status: PaginationStatus
  loadMore: (count: number) => void
  pageSize: number
  empty: string
}) {
  const t = useTranslations("admin.common")

  if (status === "LoadingFirstPage") return <AdminTableBodySkeleton columns={columns.length} />

  return (
    <div className="space-y-4">
      {results.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} className="whitespace-nowrap">
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((row) => (
              <TableRow key={row._id}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        // A filtered page can be empty while older entries are still unread:
        // the button below then goes on with the search.
        status === "Exhausted" && (
          <p className="py-12 text-center text-muted-foreground">{empty}</p>
        )
      )}
      {status !== "Exhausted" && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            disabled={status === "LoadingMore"}
            onClick={() => loadMore(pageSize)}
          >
            {status === "LoadingMore" && <Spinner />}
            {t("loadMore")}
          </Button>
        </div>
      )}
    </div>
  )
}

export function AdminPageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground mt-1">{subtitle}</p>
    </div>
  )
}
