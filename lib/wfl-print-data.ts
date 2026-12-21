// Rows for the printed Weight for Length charts.
//
// The reference tables do not all use the same step: 65 to 120 cm has one row
// per 0.1 cm (551 rows), 45 to 110 cm has one row per 0.5 cm (131 rows). The
// horizontal position therefore comes from the table's own `height` list. The
// fallback step is used only when a table has no such list.

export type WflReference = {
  height?: number[] | null
  p03?: number[] | null
  p15?: number[] | null
  p50?: number[] | null
  p85?: number[] | null
  p97?: number[] | null
} | null | undefined

export type WflMeasurement = { length: number; value: number }

export type WflRow = { length: number } & Record<string, number | null>

const round1 = (n: number) => Math.round(n * 10) / 10

export function buildWflPrintData(
  reference: WflReference,
  measurements: WflMeasurement[],
  options: { start: number; fallbackStep: number; patientKey: string },
): WflRow[] {
  const { start, fallbackStep, patientKey } = options
  const rowCount = Math.max(
    reference?.p03?.length || 0,
    reference?.p15?.length || 0,
    reference?.p50?.length || 0,
    reference?.p85?.length || 0,
    reference?.p97?.length || 0,
  )
  if (rowCount === 0) return []

  const heights = reference?.height
  // Use the stored list only when it is complete, starts where the chart
  // starts and always increases.
  const hasHeights =
    Array.isArray(heights) &&
    heights.length === rowCount &&
    Math.abs(heights[0] - start) < 0.05 &&
    heights.every((h, i) => typeof h === "number" && (i === 0 || h > heights[i - 1]))

  const rows: WflRow[] = []
  for (let i = 0; i < rowCount; i++) {
    const length = hasHeights ? (heights as number[])[i] : start + i * fallbackStep
    rows.push({
      length: round1(length),
      "3rd": reference?.p03?.[i] ?? null,
      "15th": reference?.p15?.[i] ?? null,
      "50th": reference?.p50?.[i] ?? null,
      "85th": reference?.p85?.[i] ?? null,
      "97th": reference?.p97?.[i] ?? null,
      [patientKey]: null,
    } as WflRow)
  }

  // Put each measurement on the nearest row. A measurement outside the table
  // range is not drawn.
  const step = rowCount > 1 ? Math.abs(rows[1].length - rows[0].length) : fallbackStep
  const tolerance = step / 2 + 1e-9
  for (const m of measurements) {
    let best = -1
    let bestDistance = Infinity
    for (let i = 0; i < rows.length; i++) {
      const d = Math.abs(rows[i].length - m.length)
      if (d < bestDistance) {
        bestDistance = d
        best = i
      }
    }
    if (best >= 0 && bestDistance <= tolerance) {
      rows[best][patientKey] = m.value
    }
  }

  return rows
}
