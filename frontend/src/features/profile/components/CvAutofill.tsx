"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, FileText, Loader2, Upload } from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import { ApiError } from "@/src/lib/api-client";
import { MAX_CV_SIZE, type CvSuggestion } from "../cv-autofill";
import { parseProfileCv } from "../profile.api";
import type { ProfileFormValues } from "../profile.type";

interface CvAutofillProps {
  values: ProfileFormValues;
  onApply: (changes: Partial<ProfileFormValues>) => void;
  disabled: boolean;
}

export default function CvAutofill({ values, onApply, disabled }: CvAutofillProps) {
  const headingId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [suggestions, setSuggestions] = useState<CvSuggestion[] | null>(null);
  const [selection, setSelection] = useState<Partial<Record<CvSuggestion["field"], boolean>>>({});
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const changes = suggestions?.filter(({ field, value }) => values[field].trim() !== value) ?? [];
  const isSelected = (field: CvSuggestion["field"]) => selection[field] ?? !values[field].trim();
  const selected = changes.filter(({ field }) => isSelected(field));

  const pickFile = (next: File) => {
    setSuggestions(null);
    setSelection({});
    setStatus(null);
    setError(null);
    setFile(null);

    if (!/\.(pdf|docx)$/i.test(next.name)) {
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (next.size === 0 || next.size > MAX_CV_SIZE) {
      setError(next.size === 0 ? "This file is empty. Choose another CV." : "Choose a CV that is 5 MB or smaller.");
      return;
    }
    setFile(next);
  };

  const readFile = async () => {
    if (!file || request.current || disabled) return;
    const controller = new AbortController();
    request.current = controller;
    setIsReading(true);
    setError(null);
    setStatus(null);
    setSuggestions(null);
    setSelection({});
    try {
      const parsed = await parseProfileCv(file, controller.signal);
      if (!controller.signal.aborted) setSuggestions(parsed);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof ApiError ? cause.message : "Couldn't read this CV. Please try again.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setIsReading(false);
    }
  };

  const apply = () => {
    const updates = Object.fromEntries(selected.map(({ field, value }) => [field, value]));
    onApply(updates);
    setSuggestions(null);
    setSelection({});
    setFile(null);
    setStatus("Applied " + selected.length + (selected.length === 1 ? " field." : " fields.") + " Review your profile before saving.");
  };

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-2xl border border-accent-400/35 bg-accent-700/10 p-4 sm:p-5"
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-400/35 bg-accent-700/20 text-accent-200">
            <FileText aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <h3 id={headingId} className="text-base font-semibold text-neutral-50">
              Autofill from a CV
            </h3>
            <p className="text-sm text-neutral-200">
              Import a PDF or DOCX up to 5 MB. Your CV text is sent to Google Gemini to extract suggestions.
            </p>
          </div>
        </div>
        <input
          ref={fileInput}
          type="file"
          aria-label="CV file"
          accept=".pdf,.docx"
          hidden
          disabled={disabled || isReading}
          onChange={({ currentTarget }) => {
            const next = currentTarget.files?.[0];
            currentTarget.value = "";
            if (next) pickFile(next);
          }}
        />
        <Button
          type="button"
          variant="outlined"
          intent="accent"
          size="sm"
          className="min-h-10 rounded-xl"
          iconLeft={<Upload aria-hidden="true" className="size-4" />}
          disabled={disabled || isReading}
          onClick={() => fileInput.current?.click()}
        >
          {file ? "Change CV" : "Choose CV"}
        </Button>
      </div>

      {file && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-600/60 bg-surface/60 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm text-neutral-100" title={file.name}>
            {file.name}
          </span>
          {suggestions === null && (
            <Button
              type="button"
              intent="accent"
              size="sm"
              className="min-h-10 rounded-lg"
              disabled={disabled || isReading}
              onClick={() => void readFile()}
              iconLeft={isReading ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : undefined}
            >
              {isReading ? "Reading CV…" : "Extract details"}
            </Button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-danger-200">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      {(isReading || status || (suggestions && changes.length === 0)) && (
        <p role="status" className="text-sm text-accent-200">
          {isReading ? "Looking for profile details in your CV." : status ?? (
            suggestions?.length ? "Your profile already includes the extracted details." : "No matching profile details were found."
          )}
        </p>
      )}

      {changes.length > 0 && (
        <fieldset className="space-y-3" disabled={disabled}>
          <legend className="text-sm font-semibold text-neutral-50">Review extracted details</legend>
          <p className="text-sm text-neutral-200">
            Empty fields are selected. Select another field to replace its current value.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {changes.map(({ field, label, value }) => (
              <label
                key={field}
                className="flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-neutral-600/60 bg-surface/70 p-3"
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-accent-400"
                  checked={isSelected(field)}
                  onChange={(event) => setSelection({ ...selection, [field]: event.currentTarget.checked })}
                  aria-label={label}
                  aria-describedby={headingId + "-" + field + "-details"}
                />
                <span id={headingId + "-" + field + "-details"} className="min-w-0 space-y-1 text-sm">
                  <span className="block font-semibold text-neutral-50">{label}</span>
                  <span className="block max-h-32 overflow-auto wrap-break-word whitespace-pre-line text-neutral-100">{value}</span>
                  {values[field].trim() && (
                    <span className="block max-h-20 overflow-auto wrap-break-word whitespace-pre-line text-xs text-neutral-200">
                      Current value: {values[field]}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
          <Button
            type="button"
            intent="accent"
            size="sm"
            className="min-h-10 rounded-xl"
            disabled={disabled || selected.length === 0}
            onClick={apply}
          >
            Apply selected details
          </Button>
        </fieldset>
      )}
    </section>
  );
}
