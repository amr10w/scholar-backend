import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/src/lib/api-client";
import { normalizeProfile, parseProfileCv } from "../profile.api";
import ProfileForm from "./ProfileForm";

vi.mock("../profile.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../profile.api")>();
  return { ...actual, parseProfileCv: vi.fn() };
});

const parseCv = vi.mocked(parseProfileCv);

beforeEach(() => parseCv.mockReset());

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
});
