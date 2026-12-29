import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const {
  routerReplace,
  mockSearchParams,
  getSession,
  signUpWithEmail,
  signInWithSocial,
  fetchMyProfile,
  parseRegistrationCv,
  fetchRegistrationSchema,
  submitRegistrationProfile,
} = vi.hoisted(() => ({
  routerReplace: vi.fn(),
  mockSearchParams: { current: new URLSearchParams() },
  getSession: vi.fn(),
  signUpWithEmail: vi.fn(),
  signInWithSocial: vi.fn(),
  fetchMyProfile: vi.fn(),
  parseRegistrationCv: vi.fn(),
  fetchRegistrationSchema: vi.fn(),
  submitRegistrationProfile: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: routerReplace }),
  useSearchParams: () => mockSearchParams.current,
}));

vi.mock("@/src/features/auth/auth.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.api")>();
  return {
    ...actual,
    getSession,
    signUpWithEmail,
    signInWithSocial,
  };
});

vi.mock("@/src/features/profile/profile.api", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/src/features/profile/profile.api")
  >();
  return {
    ...actual,
    fetchMyProfile,
    parseRegistrationCv,
  };
});

vi.mock("@/src/features/auth/register.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./register.api")>();
  return {
    ...actual,
    fetchRegistrationSchema,
    submitRegistrationProfile,
  };
});

import SignupPage from "@/src/app/signup/page";
import { AuthProvider, resetAuthSessionCacheForTests } from "./AuthContext";
import { compileRegistrationStepSchema } from "./register-compiler";
import { StaleRegistrationSchemaError } from "./register.api";
import type { PublicRegistrationSchema } from "./register.types";
import {
  REGISTRATION_SCHEMA_CONFIG,
  toPublicRegistrationSchema,
} from "../../../../src/modules/registration/registration.config";

const PUBLIC_SCHEMA = toPublicRegistrationSchema(
  REGISTRATION_SCHEMA_CONFIG,
) as unknown as PublicRegistrationSchema;

const fixturesPath = path.resolve(
  "../src/modules/registration/registration.parity-fixtures.json",
);
const parityFixtures = JSON.parse(readFileSync(fixturesPath, "utf8")) as {
  step1: Array<{
    name: string;
    payload: Record<string, unknown>;
    valid: boolean;
    errorPaths?: string[];
  }>;
  step2: Array<{
    name: string;
    payload: Record<string, unknown>;
    valid: boolean;
    errorPaths?: string[];
  }>;
};

const CREATED_USER = {
  id: "user-test-1",
  name: "Nadia Mansour",
  email: "nadia.test@example.com",
  emailVerified: false,
  role: "student" as const,
};

const CREATED_PROFILE = {
  userId: "user-test-1",
  firstName: "Nadia",
  lastName: "Mansour",
  gender: "female",
  country: "Egypt",
  governorate: "Cairo",
  university: "Cairo University",
  faculty: "Engineering",
  department: "ECE",
  graduationYear: 2026,
  linkedinUrl: "https://linkedin.com/in/nadia",
  githubUrl: null,
  scholarUrl: null,
  skills: ["VLSI"],
  experience: null,
};

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  window.sessionStorage.clear();
  resetAuthSessionCacheForTests();
  routerReplace.mockReset();
  getSession.mockReset();
  signUpWithEmail.mockReset();
  signInWithSocial.mockReset();
  fetchMyProfile.mockReset();
  parseRegistrationCv.mockReset();
  fetchRegistrationSchema.mockReset();
  submitRegistrationProfile.mockReset();
  fetchRegistrationSchema.mockResolvedValue(PUBLIC_SCHEMA);
});

afterEach(() => {
  window.sessionStorage.clear();
});

describe("Frontend Registration Compiler Parity", () => {
  it("matches all shared Step 1 parity fixtures identically to backend", () => {
    const schema = compileRegistrationStepSchema(PUBLIC_SCHEMA, 1);
    for (const fx of parityFixtures.step1) {
      const res = schema.safeParse(fx.payload);
      expect(res.success, fx.name).toBe(fx.valid);
      if (!res.success && fx.errorPaths) {
        const paths = res.error.issues.map((i) => i.path.join("."));
        for (const p of fx.errorPaths) {
          expect(paths, `${fx.name} missing ${p}`).toContain(p);
        }
      }
    }
  });

  it("matches all shared Step 2 parity fixtures identically to backend", () => {
    const schema = compileRegistrationStepSchema(PUBLIC_SCHEMA, 2);
    for (const fx of parityFixtures.step2) {
      const res = schema.safeParse(fx.payload);
      expect(res.success, fx.name).toBe(fx.valid);
      if (!res.success && fx.errorPaths) {
        const paths = res.error.issues.map((i) => i.path.join("."));
        for (const p of fx.errorPaths) {
          expect(paths, `${fx.name} missing ${p}`).toContain(p);
        }
      }
    }
  });
});

describe("Two-Step Data-Driven RegisterFlow UI", () => {
  it("renders Step 1 from config, validates credentials, transitions to Step 2, supports courses repeatable group, and completes registration", async () => {
    getSession.mockResolvedValue(null);
    signUpWithEmail.mockResolvedValueOnce(CREATED_USER);
    submitRegistrationProfile.mockResolvedValueOnce(CREATED_PROFILE);

    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Create Your Account" }),
    ).toBeInTheDocument();

    // Empty submit shows Step 1 validation errors
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText(/Email Address is required/i),
    ).toBeInTheDocument();

    // Fill valid Step 1 credentials
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "nadia.test@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "StrongPassword123!" },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm Password/i), {
      target: { value: "StrongPassword123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByRole("heading", { name: "Complete Your Profile" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Autofill from a CV" }),
    ).toBeInTheDocument();

    // Password must never be in sessionStorage
    expect(
      window.sessionStorage.getItem("scholar_register_step2_draft_v1") ?? "",
    ).not.toContain("StrongPassword123!");

    // Dependent country -> governorate switches to select for Egypt
    fireEvent.change(screen.getByLabelText(/^Country/i), {
      target: { value: "Egypt" },
    });
    const govSelect = screen.getByLabelText(/Governorate \/ State/i);
    expect(govSelect.tagName).toBe("SELECT");
    fireEvent.change(govSelect, { target: { value: "Cairo" } });

    // Add a course in the repeatable group
    fireEvent.click(screen.getByRole("button", { name: /Add Course/i }));
    fireEvent.change(screen.getByLabelText(/Course Name/i), {
      target: { value: "Digital IC Design" },
    });

    // Fill required Step 2 fields
    fireEvent.change(screen.getByLabelText(/First Name/i), {
      target: { value: "Nadia" },
    });
    fireEvent.change(screen.getByLabelText(/Last Name/i), {
      target: { value: "Mansour" },
    });
    fireEvent.change(screen.getByLabelText(/^University\s*\*?$/i), {
      target: { value: "Cairo University" },
    });
    fireEvent.change(screen.getByLabelText(/^Faculty/i), {
      target: { value: "Engineering" },
    });
    fireEvent.change(screen.getByLabelText(/^Department/i), {
      target: { value: "ECE" },
    });
    fireEvent.change(screen.getByLabelText(/Graduation Year/i), {
      target: { value: "2026" },
    });
    fireEvent.change(screen.getByLabelText(/LinkedIn URL/i), {
      target: { value: "https://linkedin.com/in/nadia" },
    });
    fireEvent.click(
      screen.getByLabelText(/I agree to the Scholar Nexus Terms/i),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Complete Registration" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Your Profile Is Ready!" }),
    ).toBeInTheDocument();
    expect(submitRegistrationProfile).toHaveBeenCalledWith(
      PUBLIC_SCHEMA.schemaVersion,
      expect.objectContaining({
        firstName: "Nadia",
        lastName: "Mansour",
        courses: [expect.objectContaining({ courseName: "Digital IC Design" })],
      }),
    );
  });

  it("reloads schema on 409 STALE_SCHEMA without losing user-typed values", async () => {
    getSession.mockResolvedValue({
      session: { id: "s1", userId: CREATED_USER.id, expiresAt: "2027-01-01" },
      user: CREATED_USER,
    });
    fetchMyProfile.mockResolvedValue(null);

    const updatedSchema: PublicRegistrationSchema = {
      ...PUBLIC_SCHEMA,
      schemaVersion: "2026.12.v2-fresh",
      fields: [
        ...PUBLIC_SCHEMA.fields,
        {
          name: "orcidId",
          step: 2,
          section: "online-presence",
          type: "text",
          label: "ORCID iD",
          required: false,
        },
      ],
    };

    submitRegistrationProfile.mockRejectedValueOnce(
      new StaleRegistrationSchemaError(
        "The registration form was updated. Your entries were preserved.",
        updatedSchema,
      ),
    );

    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );

    // Automatically resumes Step 2 for authenticated user without profile
    expect(
      await screen.findByRole("heading", { name: "Complete Your Profile" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Autofill from a CV" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/First Name/i), {
      target: { value: "Nadia" },
    });
    fireEvent.change(screen.getByLabelText(/Last Name/i), {
      target: { value: "Mansour" },
    });
    fireEvent.change(screen.getByLabelText(/^University\s*\*?$/i), {
      target: { value: "Cairo University" },
    });
    fireEvent.change(screen.getByLabelText(/^Faculty/i), {
      target: { value: "Engineering" },
    });
    fireEvent.change(screen.getByLabelText(/^Department/i), {
      target: { value: "ECE" },
    });
    fireEvent.change(screen.getByLabelText(/Graduation Year/i), {
      target: { value: "2026" },
    });
    fireEvent.change(screen.getByLabelText(/LinkedIn URL/i), {
      target: { value: "https://linkedin.com/in/nadia" },
    });
    fireEvent.click(
      screen.getByLabelText(/I agree to the Scholar Nexus Terms/i),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Complete Registration" }),
    );

    // New field appears from updated schema while typed values remain intact
    expect(await screen.findByLabelText(/ORCID iD/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^University\s*\*?$/i)).toHaveValue(
      "Cairo University",
    );
  });

  it("initiates social sign-up with returnTo=/signup?step=profile", async () => {
    getSession.mockResolvedValue(null);
    signInWithSocial.mockResolvedValueOnce(undefined);

    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );

    const googleBtn = await screen.findByRole("button", { name: "Google" });
    fireEvent.click(googleBtn);

    await waitFor(() =>
      expect(signInWithSocial).toHaveBeenCalledWith(
        "google",
        "/signup?step=profile",
      ),
    );
  });

  it("autofills Step 2 sections from CV, flags ambiguities, and never overwrites manually edited fields", async () => {
    getSession.mockResolvedValue({
      session: { id: "s1", userId: CREATED_USER.id, expiresAt: "2027-01-01" },
      user: { ...CREATED_USER, name: null },
    });
    fetchMyProfile.mockResolvedValue(null);
    parseRegistrationCv.mockResolvedValueOnce({
      fields: {
        firstName: "Nadia",
        lastName: "Mansour",
        university: "CV University",
        universityEmail: "nadia@cu.edu.eg",
        itiActive: true,
        itiTrack: "Digital IC Design",
        courses: [{ courseName: "VLSI Verification", platform: "Coursera" }],
        personalProjects: [{ projectTitle: "RISC-V Core", domain: "Arch" }],
        internships: [{ companyName: "Siemens EDA", domain: "VLSI" }],
      },
      reviewNotes: [
        {
          field: "courses.0.startDate",
          reason: 'Date "2024" is partial or ambiguous; please review.',
        },
      ],
    });

    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Complete Your Profile" }),
    ).toBeInTheDocument();

    // User manually edits University before uploading CV
    fireEvent.change(screen.getByLabelText(/^University\s*\*?$/i), {
      target: { value: "My Manual University" },
    });

    const cvFile = new File(["PDF content"], "nadia_cv.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("CV file"), {
      target: { files: [cvFile] },
    });

    await screen.findByText("CV parsed");

    // Manual edit was preserved; empty fields & new sections were autofilled
    expect(screen.getByLabelText(/^University\s*\*?$/i)).toHaveValue(
      "My Manual University",
    );
    expect(screen.getByLabelText(/First Name/i)).toHaveValue("Nadia");
    expect(screen.getByLabelText(/University Email/i)).toHaveValue(
      "nadia@cu.edu.eg",
    );
    expect(screen.getByDisplayValue("Digital IC Design")).toBeInTheDocument();
    expect(screen.getByDisplayValue("VLSI Verification")).toBeInTheDocument();
    expect(screen.getByDisplayValue("RISC-V Core")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Siemens EDA")).toBeInTheDocument();
    // Ambiguous date flagged for review
    expect(
      screen.getByText(/Items flagged for your review/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/courses\.0\.startDate/i)).toBeInTheDocument();
  });
});
