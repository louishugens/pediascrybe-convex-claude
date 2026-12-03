"use client"

import * as React from "react"
import { Label, Pie, PieChart } from "recharts"
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

interface ImmunizationStatusProps {
  // Patients with 4+ vaccination records, 1 to 3 records, and none.
  counts: { completed: number; partial: number; pending: number }
}

export function ImmunizationStatusChart({ counts }: ImmunizationStatusProps) {
  const calculateImmunizationStatus = () => {
    const { completed, partial, pending } = counts

    return [
      { status: "Completed", count: completed, fill: "var(--primary)" },
      { status: "Partial", count: partial, fill: "color-mix(in oklch, var(--primary) 60%, transparent)" },
      { status: "Pending", count: pending, fill: "color-mix(in oklch, var(--primary) 30%, transparent)" }
    ]
  }

  const chartData = calculateImmunizationStatus()
  const totalPatients = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.count, 0)
  }, [chartData])

  const chartConfig = {
    count: {
      label: "Patients",
    },
    completed: {
      label: "Completed",
      color: "var(--primary)",
    },
    partial: {
      label: "Partial",
      color: "color-mix(in oklch, var(--primary) 60%, transparent)",
    },
    pending: {
      label: "Pending",
      color: "color-mix(in oklch, var(--primary) 30%, transparent)",
    },
  } satisfies ChartConfig

  return (
    <ChartContainer
      config={chartConfig}
      className="mx-auto aspect-square max-h-[250px]"
    >
      <PieChart>
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent hideLabel />}
        />
        <Pie
          data={chartData}
          dataKey="count"
          nameKey="status"
          innerRadius={60}
          strokeWidth={5}
        >
          <Label
            content={({ viewBox }) => {
              if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                return (
                  <text
                    x={viewBox.cx}
                    y={viewBox.cy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    <tspan
                      x={viewBox.cx}
                      y={viewBox.cy}
                      className="fill-foreground text-3xl font-bold"
                    >
                      {totalPatients}
                    </tspan>
                    <tspan
                      x={viewBox.cx}
                      y={(viewBox.cy || 0) + 24}
                      className="fill-muted-foreground"
                    >
                      Total
                    </tspan>
                  </text>
                )
              }
            }}
          />
        </Pie>
      </PieChart>
    </ChartContainer>
  )
}
