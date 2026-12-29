import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMyCvSignedUrl, uploadMyCv } = vi.hoisted(() => ({
  fetchMyCvSignedUrl: vi.fn(),
  uploadMyCv: vi.fn(),
}));

vi.mock("../profile.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../profile.api")>();
  return {
    ...actual,
    fetchMyCvSignedUrl,
    uploadMyCv,
  };
});

import CvDocumentCard from "./CvDocumentCard";

beforeEach(() => {
  fetchMyCvSignedUrl.mockReset();
  uploadMyCv.mockReset();
  Object.defineProperty(URL, "createObjectURL", {
    writable: true,
    value: vi.fn(() => "blob:local-preview-url"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    writable: true,
    value: vi.fn(),
  });
});

describe("CvDocumentCard & CvPreviewModal", () => {
  it("opens Preview CV modal with loading state, iframe, and Download CV link for PDF CVs", async () => {
    let resolvePreview!: (value: {
      url: string;
      fileName: string;
      mimeType: string;
      updatedAt: string;
      previewable: boolean;
      expiresIn: number;
    }) => void;

    fetchMyCvSignedUrl
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePreview = resolve;
        }),
      )
      .mockResolvedValueOnce({
        url: "https://example.supabase.co/signed/download.pdf?token=dl",
        fileName: "Amr_CV.pdf",
        mimeType: "application/pdf",
        updatedAt: "2026-12-28T00:00:00Z",
        previewable: true,
        expiresIn: 300,
      });

    const { container } = render(
      <CvDocumentCard
        profile={{
          cvStoragePath: "cvs/u1/cv.pdf",
          cvFileName: "Amr_CV.pdf",
          cvMimeType: "application/pdf",
          cvUpdatedAt: "2026-12-28T00:00:00Z",
        }}
      />,
    );

    expect(screen.getByText("Amr_CV.pdf")).toBeInTheDocument();
    expect(screen.getByText("PDF")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview CV/i }));

    // Portal renders directly under document.body (outside the card <section>)
    const dialog = screen.getByRole("dialog");
    expect(dialog.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.style.overflow).toBe("hidden");
    expect(
      screen.getByRole("heading", { name: "CV Preview" }),
    ).toBeInTheDocument();

    // Loading state while signed URL is fetched
    expect(screen.getByRole("status")).toHaveTextContent(/Loading CV preview/i);

    resolvePreview({
      url: "https://example.supabase.co/signed/preview.pdf?token=prev",
      fileName: "Amr_CV.pdf",
      mimeType: "application/pdf",
      updatedAt: "2026-12-28T00:00:00Z",
      previewable: true,
      expiresIn: 300,
    });

    const iframe = await screen.findByTitle("CV Preview — Amr_CV.pdf");
    expect(iframe).toHaveAttribute(
      "src",
      "https://example.supabase.co/signed/preview.pdf?token=prev",
    );
    expect(screen.getByRole("button", { name: /Print/i })).toBeInTheDocument();
    const dlLink = screen.getByRole("link", { name: /Download CV/i });
    expect(dlLink).toHaveAttribute(
      "href",
      "https://example.supabase.co/signed/download.pdf?token=dl",
    );

    // Pressing Escape closes the preview and restores body scroll
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("renders DOCX summary card with no iframe, explicit note, Download CV, and Replace CV in edit mode", async () => {
    const onCvReplaced = vi.fn();
    uploadMyCv.mockResolvedValueOnce({
      cvStoragePath: "cvs/u1/cv.pdf",
      cvFileName: "Updated_CV.pdf",
      cvMimeType: "application/pdf",
      cvUpdatedAt: "2026-12-29T00:00:00Z",
      previewable: true,
    });

    render(
      <CvDocumentCard
        profile={{
          cvStoragePath: "cvs/u1/cv.docx",
          cvFileName: "Resume.docx",
          cvMimeType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          cvUpdatedAt: "2026-12-28T00:00:00Z",
        }}
        showReplace
        onCvReplaced={onCvReplaced}
      />,
    );

    expect(screen.getByText("Resume.docx")).toBeInTheDocument();
    expect(screen.getByText("DOCX")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Browser preview is available for PDF files only. Download your DOCX to view it.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Preview CV/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTitle(/CV Preview/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download CV/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Replace CV/i }),
    ).toBeInTheDocument();

    const newFile = new File(["%PDF-1.7"], "Updated_CV.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Replace CV file"), {
      target: { files: [newFile] },
    });

    await waitFor(() =>
      expect(onCvReplaced).toHaveBeenCalledWith(
        expect.objectContaining({
          cvFileName: "Updated_CV.pdf",
          cvStoragePath: "cvs/u1/cv.pdf",
        }),
      ),
    );
  });
});
