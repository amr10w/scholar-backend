import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { normalizeProfile } from "../profile.api";
import ProfileSectionsView from "./ProfileSectionsView";
import ProfileForm from "./ProfileForm";

const FULL_PROFILE = normalizeProfile({
  userId: "u-1",
  firstName: "Amr",
  lastName: "Wahidi",
  accountType: "student",
  university: "Ain Shams University",
  faculty: "Faculty of Engineering",
  department: "Computer and System Engineering",
  graduationYear: 2027,
  universityEmail: "amr@eng.asu.edu.eg",
  linkedinUrl: "https://linkedin.com/in/amr",
  skills: ["Python", "C++"],
  experience: [
    {
      company: "Siemens EDA",
      title: "DV Engineer",
      startDate: "2025-07",
      stillWorking: true,
      domains: ["VLSI"],
    },
  ],
  itiTraining: { active: true, track: "Digital IC Design", startDate: "2024-10" },
  ntiTraining: { active: true, track: "Embedded Linux", startDate: "2024-02", endDate: "2024-04" },
  internships: [
    { companyName: "Si-Vision", domain: "Analog Design", supervisorName: "Eng. Karim" },
  ],
  courses: [
    {
      courseName: "Digital IC Design",
      platform: "Coursera",
      startDate: "2025-01",
      githubUrl: "https://github.com/amr/ic",
    },
  ],
  personalProjects: [
    {
      projectTitle: "RISC-V Core",
      domain: "Computer Architecture",
      details: "5-stage pipelined processor",
    },
  ],
  graduationProject: {
    title: "Low-Power AI Accelerator",
    domain: "ASIC",
    supervisor1: "Dr. Tarek",
    sponsored: true,
    companyName: "ACME Chips",
  },
  postgraduateResearch: {
    masters: {
      active: true,
      status: "in_progress",
      thesisTitle: "Quantized Transformers",
      university: "Ain Shams University",
      department: "CSE",
    },
  },
});

describe("ProfileSectionsView & ProfileForm extended fields", () => {
  it("renders all new profile sections in ProfileSectionsView", () => {
    render(<ProfileSectionsView profile={FULL_PROFILE} />);

    expect(screen.getByText(/DV Engineer · Siemens EDA/i)).toBeInTheDocument();
    expect(screen.getByText("ITI Training")).toBeInTheDocument();
    expect(screen.getAllByText("Digital IC Design")).toHaveLength(2);
    expect(screen.getByText("NTI Training")).toBeInTheDocument();
    expect(screen.getByText("Si-Vision")).toBeInTheDocument();
    expect(screen.getByText("RISC-V Core")).toBeInTheDocument();
    expect(screen.getByText("Low-Power AI Accelerator")).toBeInTheDocument();
    expect(screen.getByText("Quantized Transformers")).toBeInTheDocument();
  });

  it("edits extended sections in ProfileForm and sends minimal partial PATCH", async () => {
    const onSubmitEdit = vi.fn().mockResolvedValue(FULL_PROFILE);
    const onSuccess = vi.fn();

    render(
      <ProfileForm
        mode="edit"
        initialProfile={FULL_PROFILE}
        onSubmitEdit={onSubmitEdit}
        onSuccess={onSuccess}
      />,
    );

    const saveBtn = screen.getByRole("button", { name: "Save Changes" });
    expect(saveBtn).toBeDisabled();

    // Add a new course
    fireEvent.click(screen.getByRole("button", { name: "Add Course" }));
    fireEvent.change(screen.getByLabelText("Course 2 Name"), {
      target: { value: "UVM Verification" },
    });

    expect(saveBtn).toBeEnabled();
    fireEvent.click(saveBtn);

    await waitFor(() =>
      expect(onSubmitEdit).toHaveBeenCalledWith({
        courses: [
          expect.objectContaining({ courseName: "Digital IC Design" }),
          expect.objectContaining({ courseName: "UVM Verification" }),
        ],
      }),
    );
  });
});
