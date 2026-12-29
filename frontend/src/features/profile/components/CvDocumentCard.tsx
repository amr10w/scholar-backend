"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Eye,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import Badge from "@/src/components/ui/Badge/Badge";
import Button from "@/src/components/ui/Button/Button";
import { MAX_CV_SIZE } from "../cv-autofill";
import { fetchMyCvSignedUrl, uploadMyCv } from "../profile.api";
import type { UploadedCvMetadata, UserProfile } from "../profile.type";
import CvPreviewModal from "./CvPreviewModal";

const PDF_MIME_TYPE = "application/pdf";

interface CvDocumentCardProps {
  profile: Pick<
    UserProfile,
    "cvStoragePath" | "cvFileName" | "cvMimeType" | "cvUpdatedAt"
  >;
  showReplace?: boolean;
  onCvReplaced?: (meta: UploadedCvMetadata) => void;
}

function formatUpdatedAt(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function CvDocumentCard({
  profile,
  showReplace = false,
  onCvReplaced,
}: CvDocumentCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const hasCv = Boolean(profile.cvStoragePath && profile.cvFileName);
  const isPdf = profile.cvMimeType === PDF_MIME_TYPE;
  const fileName = profile.cvFileName ?? "CV";
  const formattedDate = formatUpdatedAt(profile.cvUpdatedAt);

  const handleDownload = async () => {
    if (isDownloading) return;
    setError(null);
    setIsDownloading(true);
    try {
      const res = await fetchMyCvSignedUrl("download");
      const link = document.createElement("a");
      link.href = res.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.download = res.fileName ?? fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not download CV. Please try again.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleReplaceFile = async (file: File) => {
    setError(null);
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (file.size === 0 || file.size > MAX_CV_SIZE) {
      setError(
        file.size === 0
          ? "This file is empty. Choose another CV."
          : "Choose a CV that is 2 MB or smaller.",
      );
      return;
    }

    // Instant local preview for PDFs while replacing
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const nextBlobUrl = /\.pdf$/i.test(file.name)
      ? URL.createObjectURL(file)
      : null;
    setLocalPreviewUrl(nextBlobUrl);

    setIsReplacing(true);
    try {
      const uploaded = await uploadMyCv(file);
      onCvReplaced?.(uploaded);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not upload replacement CV. Please try again.",
      );
    } finally {
      setIsReplacing(false);
    }
  };

  if (!hasCv && !showReplace) return null;

  if (!hasCv && showReplace) {
    return (
      <section className="rounded-3xl border border-primary-300/35 bg-surface/90 p-6 backdrop-blur-xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-accent-400/35 bg-accent-700/15 text-accent-300">
              <FileText aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-neutral-50">
                Curriculum Vitae (CV)
              </h2>
              <p className="mt-1 text-xs text-neutral-200">
                No CV saved yet. Upload a PDF (for preview &amp; download) or
                DOCX (for download) up to 2 MB.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Upload CV file"
              accept=".pdf,.docx"
              hidden
              disabled={isReplacing}
              onChange={({ currentTarget }) => {
                const next = currentTarget.files?.[0];
                currentTarget.value = "";
                if (next) void handleReplaceFile(next);
              }}
            />
            <Button
              type="button"
              variant="solid"
              intent="accent"
              size="sm"
              disabled={isReplacing}
              className="min-h-10 rounded-xl bg-action-accent px-4 font-semibold text-on-action hover:bg-action-accent-hover"
              iconLeft={
                isReplacing ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin"
                  />
                ) : (
                  <Upload aria-hidden="true" className="size-4" />
                )
              }
              onClick={() => fileInputRef.current?.click()}
            >
              {isReplacing ? "Uploading…" : "Upload CV"}
            </Button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 text-xs text-danger-200"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-primary-300/35 bg-surface/90 p-6 backdrop-blur-xl">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-accent-400/35 bg-accent-700/15 text-accent-300">
            <FileText aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-bold text-neutral-50">
                {fileName}
              </h2>
              <Badge
                variant="outlined"
                intent={isPdf ? "accent" : "primary"}
                size="sm"
              >
                {isPdf ? "PDF" : "DOCX"}
              </Badge>
            </div>
            {formattedDate && (
              <p className="mt-1 text-xs text-neutral-300">
                Last updated: {formattedDate}
              </p>
            )}
            {!isPdf && (
              <p className="mt-1.5 text-xs text-neutral-200">
                Browser preview is available for PDF files only. Download your
                DOCX to view it.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isPdf && (
            <Button
              type="button"
              variant="solid"
              intent="accent"
              size="sm"
              className="min-h-10 rounded-xl bg-action-accent px-4 font-semibold text-on-action hover:bg-action-accent-hover"
              iconLeft={<Eye aria-hidden="true" className="size-4" />}
              onClick={() => setIsPreviewOpen(true)}
            >
              Preview CV
            </Button>
          )}

          <Button
            type="button"
            variant={isPdf ? "outlined" : "solid"}
            intent="accent"
            size="sm"
            disabled={isDownloading}
            className={
              isPdf
                ? "min-h-10 rounded-xl"
                : "min-h-10 rounded-xl bg-action-accent px-4 font-semibold text-on-action hover:bg-action-accent-hover"
            }
            iconLeft={
              isDownloading ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <Download aria-hidden="true" className="size-4" />
              )
            }
            onClick={() => void handleDownload()}
          >
            {isDownloading ? "Preparing…" : "Download CV"}
          </Button>

          {showReplace && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Replace CV file"
                accept=".pdf,.docx"
                hidden
                disabled={isReplacing}
                onChange={({ currentTarget }) => {
                  const next = currentTarget.files?.[0];
                  currentTarget.value = "";
                  if (next) void handleReplaceFile(next);
                }}
              />
              <Button
                type="button"
                variant="outlined"
                intent="primary"
                size="sm"
                disabled={isReplacing}
                className="min-h-10 rounded-xl"
                iconLeft={
                  isReplacing ? (
                    <Loader2
                      aria-hidden="true"
                      className="size-4 motion-safe:animate-spin"
                    />
                  ) : (
                    <Upload aria-hidden="true" className="size-4" />
                  )
                }
                onClick={() => fileInputRef.current?.click()}
              >
                {isReplacing ? "Uploading…" : "Replace CV"}
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 text-xs text-danger-200"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {isPdf && (
        <CvPreviewModal
          isOpen={isPreviewOpen}
          fileName={fileName}
          localPreviewUrl={localPreviewUrl}
          onClose={() => setIsPreviewOpen(false)}
        />
      )}
    </section>
  );
}
