"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteServiceFormFieldAction,
  reorderServiceFormFieldsAction,
  upsertServiceFormFieldAction,
} from "@/actions/catalog.actions";
import { FORM_FIELD_PRESETS, FORM_OPTION_SET_PRESETS } from "@/lib/admin/presets";
import type { DynamicFieldSpec } from "@/lib/validations/dynamic-form";
import { FORM_FIELD_TYPES } from "@/lib/validations/services";
import type { FormFieldType } from "@/types/database";
import { DynamicServiceForm } from "@/components/services/DynamicServiceForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

function formatFieldKey(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+/, "")
    .slice(0, 64);
}

function optionsToLines(options: Array<{ label: string; value: string }>): string {
  return options.map((opt) => `${opt.label}|${opt.value}`).join("\n");
}

function parseOptionLines(raw: string): Array<{ label: string; value: string }> {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [labelPart, valPart] = line.split("|");
      const label = (labelPart ?? "").trim();
      const value = (valPart ?? formatFieldKey(label)).trim();
      return { label, value: value || formatFieldKey(label) };
    })
    .filter((o) => o.label.length > 0 && o.value.length > 0);
}

export function FormBuilderClient({
  serviceId,
  serviceTitle,
  fields,
}: {
  serviceId: string;
  serviceTitle: string;
  fields: DynamicFieldSpec[];
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [presetId, setPresetId] = useState("");
  const [label, setLabel] = useState("");
  const [fieldKey, setFieldKey] = useState("");
  const [fieldType, setFieldType] = useState<FormFieldType>("text");
  const [placeholder, setPlaceholder] = useState("");
  const [helpText, setHelpText] = useState("");
  const [optionsText, setOptionsText] = useState("");
  const [isRequired, setIsRequired] = useState(true);
  const [isActive, setIsActive] = useState(true);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sortedFields = [...fields].sort((a, b) => a.displayOrder - b.displayOrder);
  const needsOptions =
    fieldType === "select" || fieldType === "multiselect" || fieldType === "radio";

  function resetForm() {
    setEditingId(null);
    setPresetId("");
    setLabel("");
    setFieldKey("");
    setFieldType("text");
    setPlaceholder("");
    setHelpText("");
    setOptionsText("");
    setIsRequired(true);
    setIsActive(true);
  }

  function loadField(field: DynamicFieldSpec) {
    setEditingId(field.id);
    setPresetId("");
    setLabel(field.label);
    setFieldKey(field.fieldKey);
    setFieldType(field.fieldType);
    setPlaceholder(field.placeholder ?? "");
    setHelpText(field.helpText ?? "");
    setOptionsText(optionsToLines(field.options));
    setIsRequired(field.isRequired);
    setIsActive(field.isActive);
    setError(null);
  }

  function applyPreset(selectedPresetId: string) {
    if (selectedPresetId === "__none__") {
      setPresetId("");
      return;
    }
    const preset = FORM_FIELD_PRESETS.find((p) => p.id === selectedPresetId);
    if (!preset) return;

    setPresetId(preset.id);
    setLabel(preset.label);
    setFieldKey(preset.fieldKey);
    setFieldType(preset.fieldType);
    setPlaceholder(preset.placeholder);
    setHelpText(preset.helpText);
    setOptionsText(optionsToLines(preset.options));
    setIsRequired(preset.isRequired);
    setIsActive(true);
    setNotice(`Loaded "${preset.presetName}" preset — click Save Field to append.`);
  }

  async function saveField(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("save");
    setError(null);
    setNotice(null);

    try {
      const existing = sortedFields.find((f) => f.id === editingId);
      const res = await upsertServiceFormFieldAction({
        ...(editingId ? { id: editingId } : {}),
        serviceId,
        fieldKey: fieldKey || formatFieldKey(label),
        label,
        fieldType,
        placeholder,
        helpText,
        options: needsOptions ? parseOptionLines(optionsText) : [],
        validationRules: existing?.validationRules ?? {},
        isRequired,
        displayOrder: existing ? existing.displayOrder : sortedFields.length,
        isActive,
      });

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      setNotice(editingId ? `Updated field "${label}".` : `Added field "${label}" to brief form.`);
      resetForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function moveField(index: number, direction: -1 | 1) {
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= sortedFields.length) return;
    const reordered = [...sortedFields];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIndex, 0, moved);

    setBusyKey(`move:${moved.id}`);
    setError(null);
    try {
      const res = await reorderServiceFormFieldsAction(
        serviceId,
        reordered.map((f) => f.id)
      );
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function removeField(field: DynamicFieldSpec) {
    setBusyKey(`del:${field.id}`);
    setError(null);
    try {
      const res = await deleteServiceFormFieldAction(field.id, serviceId);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      if (editingId === field.id) resetForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Dynamic Brief Form Builder — {serviceTitle}
        </h1>
        <p className="text-muted-foreground text-sm">
          Insert curated brief questions in one click, pick field types cleanly, and preview what
          customers see.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Field Builder & 1-Click Presets */}
        <Card className="h-fit lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">
                {editingId ? "Edit Brief Question" : "Add Question / Field"}
              </CardTitle>
              <CardDescription>Choose a preset or configure a styled custom field.</CardDescription>
            </div>
            {editingId ? (
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                New
              </Button>
            ) : null}
          </CardHeader>

          <CardContent>
            <form onSubmit={saveField} className="space-y-4">
              <div className="bg-muted/35 space-y-2 rounded-xl border p-3">
                <Label className="flex items-center gap-1.5 text-xs font-semibold">
                  <Sparkles className="text-primary h-3.5 w-3.5" />
                  1-Click Field Preset Library
                </Label>
                <Select value={presetId || "__none__"} onValueChange={applyPreset}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Insert a standard client brief question..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Custom question (Manual)</SelectItem>
                    {FORM_FIELD_PRESETS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.presetName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fb-label">Field Label</Label>
                  <Input
                    id="fb-label"
                    value={label}
                    onChange={(e) => {
                      setLabel(e.target.value);
                      if (!editingId) setFieldKey(formatFieldKey(e.target.value));
                    }}
                    placeholder="Primary Audience & Goal"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Field Input Type</Label>
                  <Select value={fieldType} onValueChange={(v) => setFieldType(v as FormFieldType)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FORM_FIELD_TYPES.map((type) => (
                        <SelectItem key={type} value={type} className="capitalize">
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fb-key">Snapshot Key</Label>
                  <Input
                    id="fb-key"
                    value={fieldKey}
                    onChange={(e) => setFieldKey(formatFieldKey(e.target.value))}
                    placeholder="target_audience"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fb-ph">Placeholder (Optional)</Label>
                  <Input
                    id="fb-ph"
                    value={placeholder}
                    onChange={(e) => setPlaceholder(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fb-help">Help Text (Optional)</Label>
                <Input
                  id="fb-help"
                  value={helpText}
                  onChange={(e) => setHelpText(e.target.value)}
                  placeholder="Shown beneath input to guide clients"
                />
              </div>

              {needsOptions ? (
                <div className="space-y-2 rounded-xl border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="fb-opts" className="text-xs font-semibold">
                      Selectable Options (Label|value per line)
                    </Label>
                    <div className="flex flex-wrap gap-1">
                      {FORM_OPTION_SET_PRESETS.map((optSet) => (
                        <button
                          key={optSet.id}
                          type="button"
                          onClick={() => setOptionsText(optSet.value)}
                          className="hover:bg-muted rounded border px-2 py-0.5 text-[11px] font-medium"
                        >
                          {optSet.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Textarea
                    id="fb-opts"
                    rows={4}
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                    placeholder={"Clean Minimalist|minimalist\nEnterprise Corporate|enterprise"}
                    required
                  />
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-xs font-medium">Required Field</span>
                  <Switch checked={isRequired} onCheckedChange={setIsRequired} />
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-xs font-medium">Active Live</span>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>
              </div>

              <Button type="submit" disabled={busyKey !== null} className="w-full">
                <Save className="mr-2 h-4 w-4" />
                {busyKey === "save"
                  ? "Saving Field..."
                  : editingId
                    ? "Update Brief Field"
                    : "Save Field to Service"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Field Sequence + Live Preview */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Configured Questions ({sortedFields.length})
              </CardTitle>
              <CardDescription>
                Submitted briefs capture an immutable snapshot of these exact fields.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {sortedFields.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No custom brief fields configured yet — select a 1-click preset on the left.
                </p>
              ) : (
                sortedFields.map((f, idx) => (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{f.label}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {f.fieldType}
                        </Badge>
                        {f.isRequired ? <Badge variant="secondary">Required</Badge> : null}
                        {!f.isActive ? <Badge variant="destructive">Hidden</Badge> : null}
                      </div>
                      <p className="text-muted-foreground font-mono text-xs">{f.fieldKey}</p>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === 0 || busyKey !== null}
                        onClick={() => moveField(idx, -1)}
                        aria-label="Move field up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === sortedFields.length - 1 || busyKey !== null}
                        onClick={() => moveField(idx, 1)}
                        aria-label="Move field down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => loadField(f)}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={busyKey !== null}
                        onClick={() => removeField(f)}
                        aria-label="Delete field"
                      >
                        <Trash2 className="text-destructive h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Eye className="text-primary h-4 w-4" />
                Live Customer Intake Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <DynamicServiceForm fields={sortedFields} mode="preview" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
