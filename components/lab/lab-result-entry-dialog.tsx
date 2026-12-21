"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

type AbnormalFlag = "normal" | "low" | "high" | "critical";

type ResultRow = {
  value: string;
  unit: string;
  referenceRange: string;
  abnormalFlag: AbnormalFlag | "";
  notes: string;
};

const emptyRow: ResultRow = {
  value: "",
  unit: "",
  referenceRange: "",
  abnormalFlag: "",
  notes: "",
};

export function LabResultEntryDialog({
  open,
  onOpenChange,
  labOrderId,
  examName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labOrderId: Id<"labOrders">;
  examName: string;
}) {
  const t = useTranslations("labs");
  const tCommon = useTranslations("common");
  const createResult = useMutation(api.appointments.createLabResult);
  const [rows, setRows] = useState<ResultRow[]>([{ ...emptyRow }]);
  const [submitting, setSubmitting] = useState(false);

  const updateRow = (index: number, patch: Partial<ResultRow>) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const addRow = () => setRows((prev) => [...prev, { ...emptyRow }]);
  const removeRow = (index: number) =>
    setRows((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)));

  const reset = () => setRows([{ ...emptyRow }]);

  const handleSubmit = async () => {
    const validRows = rows.filter((r) => r.value.trim().length > 0);
    if (validRows.length === 0) {
      toast.error(t("toast.enterOneValue"));
      return;
    }

    setSubmitting(true);
    try {
      for (const r of validRows) {
        await createResult({
          labOrderId,
          value: r.value.trim(),
          unit: r.unit.trim() || undefined,
          referenceRange: r.referenceRange.trim() || undefined,
          abnormalFlag: r.abnormalFlag || undefined,
          notes: r.notes.trim() || undefined,
        });
      }
      toast.success(t("toast.recorded", { count: validRows.length }));
      reset();
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast.error(t("toast.recordFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("entry.title", { name: examName })}</DialogTitle>
          <DialogDescription>
            {t("entry.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {rows.map((row, index) => (
            <div
              key={index}
              className="rounded-lg border bg-muted/30 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("result.valueNumber", { number: index + 1 })}
                </span>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-destructive hover:text-destructive"
                    onClick={() => removeRow(index)}
                    disabled={submitting}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`value-${index}`}>{t("result.value")}</Label>
                  <Input
                    id={`value-${index}`}
                    placeholder={t("result.valuePlaceholder")}
                    value={row.value}
                    onChange={(e) => updateRow(index, { value: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`unit-${index}`}>{t("result.unit")}</Label>
                  <Input
                    id={`unit-${index}`}
                    placeholder="g/dL, mg/L, …"
                    value={row.unit}
                    onChange={(e) => updateRow(index, { unit: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`ref-${index}`}>{t("result.referenceRange")}</Label>
                  <Input
                    id={`ref-${index}`}
                    placeholder={t("result.referenceRangePlaceholder")}
                    value={row.referenceRange}
                    onChange={(e) => updateRow(index, { referenceRange: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`flag-${index}`}>{t("flag.label")}</Label>
                  <Select
                    value={row.abnormalFlag || "unset"}
                    onValueChange={(v) =>
                      updateRow(index, {
                        abnormalFlag: v === "unset" ? "" : (v as AbnormalFlag),
                      })
                    }
                    disabled={submitting}
                  >
                    <SelectTrigger id={`flag-${index}`}>
                      <SelectValue placeholder={tCommon("none")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unset">{tCommon("none")}</SelectItem>
                      <SelectItem value="normal">{t("flag.normal")}</SelectItem>
                      <SelectItem value="low">{t("flag.low")}</SelectItem>
                      <SelectItem value="high">{t("flag.high")}</SelectItem>
                      <SelectItem value="critical">{t("flag.critical")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`notes-${index}`}>{t("result.notesOptional")}</Label>
                <Textarea
                  id={`notes-${index}`}
                  rows={2}
                  placeholder={t("result.notesPlaceholder")}
                  value={row.notes}
                  onChange={(e) => updateRow(index, { notes: e.target.value })}
                  disabled={submitting}
                />
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRow}
            disabled={submitting}
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            {t("entry.addAnother")}
          </Button>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
            {t("entry.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
