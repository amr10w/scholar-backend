"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import { ApiError } from "@/src/lib/api-client";
import {
  MAX_CV_SIZE,
  type CvReviewNote,
  type CvSuggestion,
  type RegistrationCvAutofill,
} from "../cv-autofill";
import {
  fetchMyCvAvailability,
  parseExistingProfileCv,
  parseExistingRegistrationCv,
  parseProfileCv,
  parseRegistrationCv,
  uploadMyCv,
} from "../profile.api";
import type { ProfileFormValues, UploadedCvMetadata } from "../profile.type";
import CvPreviewModal from "./CvPreviewModal";

export interface ExistingCvInfo {
  storagePath?: string | null;
  fileName?: string | null;
  updatedAt?: string | null;
}

interface CvAutofillProps {
  values?: ProfileFormValues;
  existingCv?: ExistingCvInfo | null;
  onApply?: (suggestions: CvSuggestion[], valuesAtUpload: ProfileFormValues) => void;
  onApplyRegistration?: (autofill: RegistrationCvAutofill) => void;
  onCvUploaded?: (meta: UploadedCvMetadata) => void;
  isReading: boolean;
  onReadingChange: (isReading: boolean) => void;
  disabled: boolean;
}

export default function CvAutofill({
  values,
  existingCv = null,
  onApply,
  onApplyRegistration,
  onCvUploaded,
  isReading,
  onReadingChange,
  disabled,
}: CvAutofillProps) {
  const headingId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"parsed" | "empty" | null>(null);
  const [activeAction, setActiveAction] = useState<"upload" | "existing" | null>(
    null,
  );
  const [lastSource, setLastSource] = useState<"upload" | "existing" | null>(
    null,
  );
  const [reviewNotes, setReviewNotes] = useState<CvReviewNote[]>([]);

  // Verify real storage availability whenever existingCv metadata changes
  const availabilityKey = existingCv?.storagePath
    ? `${existingCv.storagePath}:${existingCv.updatedAt ?? ""}`
    : null;
  const [availability, setAvailability] = useState<{
    key: string;
    available: boolean;
    fileName?: string | null;
  } | null>(null);

  useEffect(() => {
    if (!availabilityKey) return;
    const controller = new AbortController();

    fetchMyCvAvailability(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setAvailability({
          key: availabilityKey,
          available: Boolean(res.available),
          fileName: res.fileName ?? existingCv?.fileName ?? null,
        });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAvailability({ key: availabilityKey, available: false });
      });

    return () => controller.abort();
  }, [availabilityKey, existingCv?.fileName]);

  const canUseExistingCv = Boolean(
    availabilityKey &&
      availability?.key === availabilityKey &&
      availability.available,
  );
  const existingCvFileName =
    availability?.key === availabilityKey
      ? (availability.fileName ?? existingCv?.fileName ?? null)
      : (existingCv?.fileName ?? null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const readFile = async (next: File) => {
    if (request.current || disabled || isReading) return;
    setStatus(null);
    setError(null);
    setReviewNotes([]);

    if (!/\.(pdf|docx)$/i.test(next.name)) {
      setFile(null);
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (next.size === 0 || next.size > MAX_CV_SIZE) {
      setFile(null);
      setError(
        next.size === 0
          ? "This file is empty. Choose another CV."
          : "Choose a CV that is 2 MB or smaller.",
      );
      return;
    }
    setFile(next);
    // Instant local preview for PDF uploads (DOCX is not previewed in an iframe)
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(
      /\.pdf$/i.test(next.name) && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(next)
        : null,
    );

    const controller = new AbortController();
    request.current = controller;
    setActiveAction("upload");
    setLastSource("upload");
    onReadingChange(true);

    // Persist CV to private Supabase Storage in parallel when caller wants persistence
    if (onCvUploaded) {
      void uploadMyCv(next, controller.signal)
        .then((meta) => {
          if (!controller.signal.aborted) onCvUploaded(meta);
        })
        .catch(() => {
          // Non-blocking for CV autofill if storage bucket/env is not configured yet
        });
    }
    try {
      if (onApplyRegistration) {
        const autofill = await parseRegistrationCv(next, controller.signal);
        if (controller.signal.aborted) return;
        setReviewNotes(autofill.reviewNotes);
        if (
          Object.keys(autofill.fields).length === 0 &&
          autofill.reviewNotes.length === 0
        ) {
          setStatus("empty");
          return;
        }
        onApplyRegistration(autofill);
        setStatus("parsed");
      } else if (onApply && values) {
        const suggestions = await parseProfileCv(next, controller.signal);
        if (controller.signal.aborted) return;
        if (suggestions.length === 0) {
          setStatus("empty");
          return;
        }
        onApply(suggestions, values);
        setStatus("parsed");
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Couldn't read this CV. Please try again.",
        );
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setActiveAction(null);
        onReadingChange(false);
      }
    }
  };

  const readExistingCv = async () => {
    if (request.current || disabled || isReading || !canUseExistingCv) return;
    setStatus(null);
    setError(null);
    setReviewNotes([]);

    const controller = new AbortController();
    request.current = controller;
    setActiveAction("existing");
    setLastSource("existing");
    onReadingChange(true);

    try {
      if (onApplyRegistration) {
        const autofill = await parseExistingRegistrationCv(controller.signal);
        if (controller.signal.aborted) return;
        setReviewNotes(autofill.reviewNotes);
        if (
          Object.keys(autofill.fields).length === 0 &&
          autofill.reviewNotes.length === 0
        ) {
          setStatus("empty");
          return;
        }
        onApplyRegistration(autofill);
        setStatus("parsed");
      } else if (onApply && values) {
        const suggestions = await parseExistingProfileCv(controller.signal);
        if (controller.signal.aborted) return;
        if (suggestions.length === 0) {
          setStatus("empty");
          return;
        }
        onApply(suggestions, values);
        setStatus("parsed");
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        if (cause instanceof ApiError && cause.status === 404 && availabilityKey) {
          // Hide "Use Existing CV" immediately if the stored CV was deleted or is missing
          setAvailability({ key: availabilityKey, available: false });
        }
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Couldn't read your existing CV. Please try again or upload a new CV.",
        );
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setActiveAction(null);
        onReadingChange(false);
      }
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-2xl border border-accent-400/35 bg-accent-700/10 p-4 sm:p-5"
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-400/35 bg-accent-700/20 text-accent-200">
            <FileText aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <h3 id={headingId} className="text-base font-semibold text-neutral-50">
              Autofill from a CV
            </h3>
            <p className="text-sm text-neutral-200">
              {canUseExistingCv
                ? existingCvFileName
                  ? `Use your saved CV (${existingCvFileName}) or upload a new PDF or DOCX up to 2 MB.`
                  : "Use your saved CV or upload a new PDF or DOCX up to 2 MB."
                : "Upload a PDF or DOCX up to 2 MB."}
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
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
          {canUseExistingCv && (
            <Button
              type="button"
              variant="solid"
              intent="accent"
              size="sm"
              className="min-h-10 rounded-xl bg-action-accent px-4 font-semibold text-on-action hover:bg-action-accent-hover"
              iconLeft={
                isReading && activeAction === "existing" ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin"
                  />
                ) : (
                  <FileCheck2 aria-hidden="true" className="size-4" />
                )
              }
              disabled={disabled || isReading}
              onClick={() => void readExistingCv()}
            >
              {isReading && activeAction === "existing"
                ? "Reading CV…"
                : "Use Existing CV"}
            </Button>
          )}
          <Button
            type="button"
            variant="outlined"
            intent="accent"
            size="sm"
            className="min-h-10 rounded-xl"
            iconLeft={
              isReading && activeAction === "upload" ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <Upload aria-hidden="true" className="size-4" />
              )
            }
            disabled={disabled || isReading}
            onClick={() => fileInput.current?.click()}
          >
            {file
              ? "Upload another CV"
              : canUseExistingCv
                ? "Upload New CV"
                : "Upload CV"}
          </Button>
        </div>
      </div>

      {file && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-600/60 bg-surface/60 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm text-neutral-100" title={file.name}>
            {file.name}
          </span>
          {localPreviewUrl && (
            <Button
              type="button"
              variant="outlined"
              intent="accent"
              size="sm"
              className="min-h-9 rounded-lg"
              iconLeft={<Eye aria-hidden="true" className="size-3.5" />}
              onClick={() => setIsPreviewOpen(true)}
            >
              Preview PDF
            </Button>
          )}
          {isReading && activeAction === "upload" && (
            <Loader2 aria-hidden="true" className="size-4 shrink-0 text-accent-200 motion-safe:animate-spin" />
          )}
          {error && lastSource === "upload" && (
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

      {file && localPreviewUrl && (
        <CvPreviewModal
          isOpen={isPreviewOpen}
          fileName={file.name}
          localPreviewUrl={localPreviewUrl}
          onClose={() => setIsPreviewOpen(false)}
        />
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
                {lastSource === "existing"
                  ? "Profile autofilled from your existing CV"
                  : "CV parsed"}
              </p>
              <p className="pl-7 text-sm text-neutral-200">
                Review the details below and make any edits before saving.
              </p>
              {reviewNotes.length > 0 && (
                <div className="mt-2 rounded-lg border border-primary-300/35 bg-surface/70 px-3 py-2 text-xs text-neutral-100">
                  <p className="font-semibold text-primary-200">
                    Items flagged for your review (left blank instead of guessing):
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {reviewNotes.map((note, idx) => (
                      <li key={`${note.field}-${idx}`}>
                        <span className="font-medium">{note.field}:</span> {note.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-accent-200">
              {isReading
                ? activeAction === "existing"
                  ? "Reading your existing CV…"
                  : "Reading your CV…"
                : "No matching profile details were found. You can fill in the fields below."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
