"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import { ApiError } from "@/src/lib/api-client";
import { MAX_CV_SIZE, type CvSuggestion } from "../cv-autofill";
import { parseProfileCv } from "../profile.api";
import type { ProfileFormValues } from "../profile.type";

interface CvAutofillProps {
  values: ProfileFormValues;
  onApply: (suggestions: CvSuggestion[], valuesAtUpload: ProfileFormValues) => void;
  isReading: boolean;
  onReadingChange: (isReading: boolean) => void;
  disabled: boolean;
}

export default function CvAutofill({
  values,
  onApply,
  isReading,
  onReadingChange,
  disabled,
}: CvAutofillProps) {
  const headingId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"parsed" | "empty" | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const readFile = async (next: File) => {
    if (request.current || disabled) return;
    setStatus(null);
    setError(null);

    if (!/\.(pdf|docx)$/i.test(next.name)) {
      setFile(null);
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (next.size === 0 || next.size > MAX_CV_SIZE) {
      setFile(null);
      setError(next.size === 0 ? "This file is empty. Choose another CV." : "Choose a CV that is 5 MB or smaller.");
      return;
    }
    setFile(next);

    const controller = new AbortController();
    request.current = controller;
    onReadingChange(true);
    try {
      const suggestions = await parseProfileCv(next, controller.signal);
      if (controller.signal.aborted) return;
      if (suggestions.length === 0) {
        setStatus("empty");
        return;
      }
      onApply(suggestions, values);
      setStatus("parsed");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof ApiError ? cause.message : "Couldn't read this CV. Please try again.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) onReadingChange(false);
    }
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
              Upload a PDF or DOCX up to 5 MB. Google Gemini uses the CV text and embedded PDF links to fill in your profile.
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
            if (next) void readFile(next);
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
          {file ? "Upload another CV" : "Upload CV"}
        </Button>
      </div>

      {file && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-600/60 bg-surface/60 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm text-neutral-100" title={file.name}>
            {file.name}
          </span>
          {isReading && (
            <Loader2 aria-hidden="true" className="size-4 shrink-0 text-accent-200 motion-safe:animate-spin" />
          )}
          {error && (
            <Button
              type="button"
              intent="accent"
              size="sm"
              className="min-h-10 rounded-lg"
              disabled={disabled || isReading}
              onClick={() => void readFile(file)}
            >
              Retry upload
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
      {(isReading || status) && (
        <div role="status">
          {status === "parsed" ? (
            <div className="space-y-1 rounded-xl border border-accent-400/45 bg-accent-700/20 px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-accent-100">
                <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-accent-300" />
                CV parsed
              </p>
              <p className="pl-7 text-sm text-neutral-200">
                Review the details below and make any edits before saving.
              </p>
            </div>
          ) : (
            <p className="text-sm text-accent-200">
              {isReading
                ? "Reading your CV…"
                : "No matching profile details were found. You can fill in the fields below."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
