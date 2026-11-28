import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/src/lib/api-client";
import { parseProfileCv } from "../profile.api";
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
  it("reviews selected suggestions before applying and still requires a separate save", async () => {
    const submit = vi.fn();
    parseCv.mockResolvedValueOnce([
      { field: "firstName", label: "First name", value: "Nadia" },
      { field: "university", label: "University", value: "Cairo University" },
      { field: "skillsText", label: "Skills", value: "Python, VLSI" },
    ]);
    render(
      <ProfileForm mode="create" fallbackName="Existing Name" onSubmitCreate={submit} onSuccess={vi.fn()} />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "University" }), {
      target: { value: "Draft University" },
    });
    const file = selectCv();
    fireEvent.click(screen.getByRole("button", { name: "Extract details" }));

    expect(parseCv).toHaveBeenCalledWith(file, expect.any(AbortSignal));
    const firstName = await screen.findByRole("checkbox", { name: "First name" });
    expect(firstName).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "University" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Skills" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: "First Name *" })).toHaveValue("Existing");

    fireEvent.click(firstName);
    fireEvent.click(screen.getByRole("button", { name: "Apply selected details" }));

    expect(screen.getByRole("textbox", { name: "First Name *" })).toHaveValue("Nadia");
    expect(screen.getByRole("textbox", { name: "University" })).toHaveValue("Draft University");
    expect(screen.getByRole("textbox", { name: /^Skills/ })).toHaveValue("Python, VLSI");
    expect(submit).not.toHaveBeenCalled();
  });

  it("handles invalid files and parser errors while keeping manual editing available", async () => {
    parseCv.mockRejectedValueOnce(new ApiError(503, "CV autofill is unavailable."));
    render(<ProfileForm mode="create" onSuccess={vi.fn()} />);

    selectCv("profile.txt");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF or DOCX file.");
    expect(parseCv).not.toHaveBeenCalled();

    selectCv("profile.docx");
    fireEvent.click(screen.getByRole("button", { name: "Extract details" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("CV autofill is unavailable.");
    expect(screen.getByRole("textbox", { name: "First Name *" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Extract details" })).toBeEnabled();
  });
});
