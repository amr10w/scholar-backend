"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import { fetchMyCvSignedUrl } from "../profile.api";

interface CvPreviewModalProps {
  isOpen: boolean;
  fileName: string;
  /** When set, renders an instant local blob preview without fetching a signed URL. */
  localPreviewUrl?: string | null;
  onClose: () => void;
}

export default function CvPreviewModal({
  isOpen,
  fileName,
  localPreviewUrl = null,
  onClose,
}: CvPreviewModalProps) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${fileName}:${attempt}`;
  const [result, setResult] = useState<{
    key: string;
    signedUrl: string | null;
    downloadUrl: string | null;
    error: string | null;
  }>();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Lock background scroll, manage focus, and close on Escape
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  // Fetch short-lived signed URLs for persistent remote PDFs
  useEffect(() => {
    if (!isOpen || localPreviewUrl) return;
    const controller = new AbortController();

    Promise.all([
      fetchMyCvSignedUrl("preview", controller.signal),
      fetchMyCvSignedUrl("download", controller.signal).catch(() => null),
    ])
      .then(([previewRes, downloadRes]) => {
        if (controller.signal.aborted) return;
        setResult({
          key: requestKey,
          signedUrl: previewRes.url,
          downloadUrl: downloadRes?.url ?? previewRes.url,
          error: null,
        });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setResult({
          key: requestKey,
          signedUrl: null,
          downloadUrl: null,
          error:
            cause instanceof Error
              ? cause.message
              : "Could not load CV preview. Please try again.",
        });
      });

    return () => controller.abort();
  }, [isOpen, localPreviewUrl, requestKey]);

  const loading = !localPreviewUrl && result?.key !== requestKey;
  const error =
    !localPreviewUrl && result?.key === requestKey ? result.error : null;
  const signedUrl =
    !localPreviewUrl && result?.key === requestKey ? result.signedUrl : null;
  const downloadUrl =
    !localPreviewUrl && result?.key === requestKey ? result.downloadUrl : null;

  const activeUrl = localPreviewUrl ?? signedUrl;
  const activeDownloadUrl = localPreviewUrl ?? downloadUrl ?? signedUrl;

  const handlePrint = useCallback(() => {
    if (!activeUrl) return;
    try {
      const frameWindow = iframeRef.current?.contentWindow;
      if (frameWindow) {
        frameWindow.focus();
        frameWindow.print();
        return;
      }
    } catch {
      // Cross-origin PDF frames (e.g. Supabase signed URLs) block contentWindow.print().
      // Fall back to opening the document in a new tab so the user can print natively.
    }
    window.open(activeUrl, "_blank", "noopener,noreferrer");
  }, [activeUrl]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-preview-modal-title"
      className="fixed inset-0 z-[100] flex flex-col bg-neutral-900/80 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Sticky Preview Toolbar */}
      <header className="shrink-0 border-b border-primary-300/30 bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent-400/35 bg-accent-700/15 text-accent-300">
              <FileText aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="cv-preview-modal-title"
                className="text-base font-semibold text-neutral-50"
              >
                CV Preview
              </h2>
              <p
                className="truncate text-xs text-neutral-300"
                title={fileName}
              >
                {fileName}
                <span aria-hidden="true" className="mx-1.5 text-neutral-400">
                  ·
                </span>
                {localPreviewUrl
                  ? "Local PDF preview"
                  : "Secure preview (expires in 5 min)"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeUrl && (
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-primary-300/35 bg-surface/60 px-3 text-xs font-semibold text-neutral-100 transition-colors hover:border-primary-200 hover:bg-primary-900/50 hover:text-neutral-50 focus-visible:outline-2 focus-visible:outline-accent-200"
              >
                <Printer aria-hidden="true" className="size-3.5" />
                <span>Print</span>
              </button>
            )}

            {activeDownloadUrl && (
              <a
                href={activeDownloadUrl}
                download={fileName}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-accent-400/60 bg-accent-700/20 px-3.5 text-xs font-semibold text-accent-200 transition-colors hover:bg-accent-700/35 focus-visible:outline-2 focus-visible:outline-accent-200"
              >
                <Download aria-hidden="true" className="size-3.5" />
                <span>Download CV</span>
              </a>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close CV preview"
              onClick={onClose}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-primary-300/35 bg-surface/60 text-neutral-200 transition-colors hover:border-primary-200 hover:bg-primary-900/50 hover:text-neutral-50 focus-visible:outline-2 focus-visible:outline-accent-200"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Document Stage */}
      <div
        className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {loading ? (
          <div
            role="status"
            className="mx-auto flex min-h-[60vh] w-full max-w-4xl flex-col items-center justify-center gap-3 rounded-2xl border border-primary-300/30 bg-surface/95 p-8 text-center shadow-2xl"
          >
            <Loader2
              aria-hidden="true"
              className="size-8 text-accent-300 motion-safe:animate-spin"
            />
            <p className="text-sm text-neutral-200">Loading CV preview…</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mx-auto flex min-h-[60vh] w-full max-w-4xl flex-col items-center justify-center gap-3 rounded-2xl border border-primary-300/30 bg-surface/95 p-8 text-center shadow-2xl"
          >
            <AlertCircle
              aria-hidden="true"
              className="size-8 text-danger-300"
            />
            <p className="max-w-md text-sm text-danger-200">{error}</p>
            <Button
              type="button"
              variant="outlined"
              intent="accent"
              size="sm"
              iconLeft={<RefreshCw aria-hidden="true" className="size-4" />}
              onClick={() => setAttempt((a) => a + 1)}
            >
              Try Again
            </Button>
          </div>
        ) : activeUrl ? (
          <div className="mx-auto flex h-full min-h-[calc(100vh-8rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-primary-300/30 bg-white-surface shadow-2xl">
            <iframe
              ref={iframeRef}
              title={`CV Preview — ${fileName}`}
              src={activeUrl}
              className="h-full min-h-[calc(100vh-8rem)] w-full flex-1 border-0 bg-white-surface"
            />
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
