import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/src/lib/api-client";
import {
  fetchMyCvAvailability,
  normalizeProfile,
  parseExistingProfileCv,
  parseProfileCv,
  uploadMyCv,
} from "../profile.api";
import ProfileForm from "./ProfileForm";

vi.mock("../profile.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../profile.api")>();
  return {
    ...actual,
    parseProfileCv: vi.fn(),
    parseExistingProfileCv: vi.fn(),
    fetchMyCvAvailability: vi.fn(),
    uploadMyCv: vi.fn(),
  };
});

const parseCv = vi.mocked(parseProfileCv);
const parseExistingCv = vi.mocked(parseExistingProfileCv);
const checkCvAvailability = vi.mocked(fetchMyCvAvailability);
const uploadCv = vi.mocked(uploadMyCv);

beforeEach(() => {
  parseCv.mockReset();
  parseExistingCv.mockReset();
  checkCvAvailability.mockReset();
  uploadCv.mockReset();
  checkCvAvailability.mockResolvedValue({ available: false });
});

function selectCv(name = "profile.pdf") {
  const file = new File(["CV contents"], name);
  fireEvent.change(screen.getByLabelText("CV file"), { target: { files: [file] } });
  return file;
}

describe("profile CV autofill", () => {
  it("fills the draft from the CV, preserves edits made during upload, and waits for Save", async () => {
    const submit = vi.fn().mockResolvedValue(normalizeProfile({ userId: "example" }));
    let finishExtraction!: (fields: Awaited<ReturnType<typeof parseProfileCv>>) => void;
    parseCv.mockReturnValueOnce(new Promise((resolve) => { finishExtraction = resolve; }));
    render(
      <ProfileForm mode="create" fallbackName="Existing Name" onSubmitCreate={submit} onSuccess={vi.fn()} />,
    );
    // No existing CV -> "Use Existing CV" is completely hidden
    expect(
      screen.queryByRole("button", { name: /Use Existing CV/i }),
    ).not.toBeInTheDocument();

    const file = selectCv();
    expect(parseCv).toHaveBeenCalledWith(file, expect.any(AbortSignal));
    expect(screen.getByRole("status")).toHaveTextContent("Reading your CV");
    expect(screen.getByRole("button", { name: "Save Profile" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "University" }), {
      target: { value: "Draft University" },
    });
    finishExtraction([
      { field: "firstName", value: "Nadia" },
      { field: "university", value: "Cairo University" },
      { field: "skillsText", value: "Python, VLSI" },
    ]);

    await screen.findByText("CV parsed");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Review the details below and make any edits before saving.",
    );
    expect(screen.getByRole("textbox", { name: "First Name *" })).toHaveValue("Nadia");
    expect(screen.getByRole("textbox", { name: "Last Name *" })).toHaveValue("Name");
    expect(screen.getByRole("textbox", { name: "University" })).toHaveValue("Draft University");
    expect(screen.getByRole("textbox", { name: /^Skills/ })).toHaveValue("Python, VLSI");
    expect(submit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save Profile" }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      firstName: "Nadia",
      university: "Draft University",
      skills: ["Python", "VLSI"],
    })));
  });

  it("handles invalid files and parser errors while keeping manual editing available", async () => {
    parseCv.mockRejectedValueOnce(new ApiError(503, "CV autofill is unavailable."));
    render(<ProfileForm mode="create" onSuccess={vi.fn()} />);

    selectCv("profile.txt");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF or DOCX file.");
    expect(parseCv).not.toHaveBeenCalled();

    selectCv("profile.docx");
    expect(await screen.findByRole("alert")).toHaveTextContent("CV autofill is unavailable.");
    expect(screen.getByRole("textbox", { name: "First Name *" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Retry upload" })).toBeEnabled();
  });

  it("shows Use Existing CV only when verified available, parses without re-uploading, and preserves manual edits", async () => {
    checkCvAvailability.mockResolvedValueOnce({
      available: true,
      fileName: "Saved_Resume.pdf",
      mimeType: "application/pdf",
      updatedAt: "2026-12-28T00:00:00Z",
    });

    let finishExisting!: (fields: Awaited<ReturnType<typeof parseExistingProfileCv>>) => void;
    parseExistingCv.mockReturnValueOnce(
      new Promise((resolve) => {
        finishExisting = resolve;
      }),
    );

    const existingProfile = normalizeProfile({
      userId: "u1",
      firstName: "Old",
      lastName: "Name",
      university: "Old Uni",
      cvStoragePath: "cvs/u1/cv.pdf",
      cvFileName: "Saved_Resume.pdf",
      cvMimeType: "application/pdf",
      cvUpdatedAt: "2026-12-28T00:00:00Z",
    });

    render(
      <ProfileForm
        mode="edit"
        initialProfile={existingProfile}
        onSubmitEdit={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    const useExistingBtn = await screen.findByRole("button", {
      name: /Use Existing CV/i,
    });
    expect(
      screen.getByRole("button", { name: /Upload New CV/i }),
    ).toBeInTheDocument();

    // Click Use Existing CV -> shows loading state, no duplicate upload
    fireEvent.click(useExistingBtn);
    expect(parseExistingCv).toHaveBeenCalledTimes(1);
    expect(uploadCv).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Reading your existing CV",
    );

    // Edit University while parsing is in flight -> should NOT be overwritten
    fireEvent.change(screen.getByRole("textbox", { name: "University" }), {
      target: { value: "Manually Edited Uni" },
    });

    finishExisting([
      { field: "firstName", value: "Amr" },
      { field: "university", value: "Ain Shams University" },
      { field: "skillsText", value: "TypeScript, Next.js" },
    ]);

    await screen.findByText("Profile autofilled from your existing CV");
    expect(screen.getByRole("textbox", { name: "First Name *" })).toHaveValue("Amr");
    expect(screen.getByRole("textbox", { name: "University" })).toHaveValue(
      "Manually Edited Uni",
    );
    expect(screen.getByRole("textbox", { name: /^Skills/ })).toHaveValue(
      "TypeScript, Next.js",
    );
    expect(uploadCv).not.toHaveBeenCalled();
  });

  it("hides Use Existing CV when DB metadata exists but storage file is missing, and hides on 404 during parse without corrupting form data", async () => {
    // 1. Missing in storage on initial check -> button stays hidden
    checkCvAvailability.mockResolvedValueOnce({ available: false });
    const profileWithStaleCv = normalizeProfile({
      userId: "u1",
      firstName: "Amr",
      lastName: "Wahidi",
      cvStoragePath: "cvs/u1/cv.pdf",
      cvFileName: "Missing.pdf",
      cvMimeType: "application/pdf",
      cvUpdatedAt: "2026-12-28T00:00:00Z",
    });

    const { rerender } = render(
      <ProfileForm
        mode="edit"
        initialProfile={profileWithStaleCv}
        onSubmitEdit={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    await waitFor(() => expect(checkCvAvailability).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole("button", { name: /Use Existing CV/i }),
    ).not.toBeInTheDocument();

    // 2. Available initially, then deleted before click (404) -> hides button and preserves form data
    checkCvAvailability.mockResolvedValueOnce({
      available: true,
      fileName: "Deleted.pdf",
    });
    parseExistingCv.mockRejectedValueOnce(
      new ApiError(
        404,
        "Your saved CV file is no longer available in storage. Please upload a new CV.",
      ),
    );

    rerender(
      <ProfileForm
        mode="edit"
        initialProfile={{
          ...profileWithStaleCv,
          cvUpdatedAt: "2026-12-29T00:00:00Z",
        }}
        onSubmitEdit={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    const btn = await screen.findByRole("button", { name: /Use Existing CV/i });
    fireEvent.click(btn);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your saved CV file is no longer available in storage.",
    );
    expect(
      screen.queryByRole("button", { name: /Use Existing CV/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "First Name *" })).toHaveValue("Amr");
  });
});
