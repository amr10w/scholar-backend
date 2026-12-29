import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

const {
  routerPush,
  routerReplace,
  mockSearchParams,
  mockPathname,
  getSession,
  signInWithEmail,
  signUpWithEmail,
  signInWithSocial,
  signOut,
  fetchMyProfile,
  createMyProfile,
  updateMyProfile,
  deleteMyProfile,
  fetchRegistrationSchema,
  submitRegistrationProfile,
} = vi.hoisted(() => ({
  routerPush: vi.fn(),
  routerReplace: vi.fn(),
  mockSearchParams: { current: new URLSearchParams() },
  mockPathname: { current: "/" },
  getSession: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  signInWithSocial: vi.fn(),
  signOut: vi.fn(),
  fetchMyProfile: vi.fn(),
  createMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  deleteMyProfile: vi.fn(),
  fetchRegistrationSchema: vi.fn(),
  submitRegistrationProfile: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, replace: routerReplace }),
  usePathname: () => mockPathname.current,
  useSearchParams: () => mockSearchParams.current,
}));

vi.mock("@/src/features/auth/auth.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.api")>();
  return {
    ...actual,
    getSession,
    signInWithEmail,
    signUpWithEmail,
    signInWithSocial,
    signOut,
  };
});

vi.mock("@/src/features/profile/profile.api", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/src/features/profile/profile.api")
  >();
  return {
    ...actual,
    fetchMyProfile,
    createMyProfile,
    updateMyProfile,
    deleteMyProfile,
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

import Header from "@/src/components/Header";
import LoginPage from "@/src/app/login/page";
import SignupPage from "@/src/app/signup/page";
import ProfilePageClient from "@/src/features/profile/components/ProfilePageClient";
import { AuthProvider, resetAuthSessionCacheForTests } from "./AuthContext";
import { AuthApiError } from "./auth.utils";
import { ProfileApiError } from "@/src/features/profile/profile.api";

const SIGNED_IN_SESSION = {
  session: { id: "sess-1", userId: "user-1", expiresAt: "2026-12-01T00:00:00Z" },
  user: {
    id: "user-1",
    name: "Nadia Mansour",
    email: "nadia@example.com",
    emailVerified: false,
    role: "student" as const,
  },
};

const SAMPLE_PROFILE = {
  userId: "user-1",
  firstName: "Nadia",
  lastName: "Mansour",
  gender: "female",
  country: "Egypt",
  governorate: "Cairo",
  university: "Cairo University",
  faculty: "Engineering",
  department: "Electronics",
  graduationYear: 2026,
  linkedinUrl: "https://linkedin.com/in/nadia",
  githubUrl: null,
  scholarUrl: null,
  skills: ["VLSI", "Python"],
  experience: "<b>Plain text only</b><script>alert(1)</script>",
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
  resetAuthSessionCacheForTests();
  routerPush.mockReset();
  routerReplace.mockReset();
  mockSearchParams.current = new URLSearchParams();
  mockPathname.current = "/";
  getSession.mockReset();
  signInWithEmail.mockReset();
  signUpWithEmail.mockReset();
  signInWithSocial.mockReset();
  signOut.mockReset();
  fetchMyProfile.mockReset();
  createMyProfile.mockReset();
  updateMyProfile.mockReset();
  deleteMyProfile.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AuthProvider & Header", () => {
  it("deduplicates getSession under StrictMode, shows neutral placeholder without Login flash, and handles keyboard user menu + sign-out", async () => {
    let resolveSession!: (val: typeof SIGNED_IN_SESSION | null) => void;
    getSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );

    render(
      <StrictMode>
        <AuthProvider>
          <Header />
        </AuthProvider>
      </StrictMode>,
    );

    // Loading state shows neutral placeholder, NOT the Login button
    expect(screen.getByTestId("header-auth-loading")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
    expect(getSession).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSession(SIGNED_IN_SESSION);
    });

    const trigger = await screen.findByRole("button", {
      name: /Nadia Mansour/i,
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: /Profile/i })).toHaveAttribute(
      "href",
      "/profile",
    );

    // Escape closes menu and returns focus to trigger
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(trigger);

    // Sign-out failure keeps user signed in and surfaces alert
    fireEvent.click(trigger);
    signOut.mockRejectedValueOnce(new AuthApiError(500, "Sign-out failed", "server"));
    fireEvent.click(screen.getByRole("menuitem", { name: /Sign out/i }));
    const menu = screen.getByRole("menu");
    expect(await within(menu).findByRole("alert")).toHaveTextContent(
      "Sign-out failed",
    );

    // Sign-out success clears session and redirects home
    signOut.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole("menuitem", { name: /Sign out/i }));
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/"));
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });
});

describe("LoginPage", () => {
  it("blocks external returnTo, respects safe internal returnTo, and handles social provider errors gracefully", async () => {
    getSession.mockResolvedValue(null);
    mockSearchParams.current = new URLSearchParams("returnTo=//evil.com/steal");

    signInWithEmail.mockResolvedValueOnce(SIGNED_IN_SESSION.user);
    signInWithSocial.mockRejectedValueOnce(
      new AuthApiError(
        500,
        "This social sign-in provider is not available right now.",
        "provider_unavailable",
      ),
    );

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => expect(getSession).toHaveBeenCalled());

    // Social provider failure shows graceful alert without breaking page
    fireEvent.click(screen.getByRole("button", { name: "Google" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not available right now/i,
    );

    // Sign-in with malicious returnTo falls back to "/"
    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "nadia@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => expect(routerReplace).toHaveBeenCalledWith("/"));
  });

  it("redirects already signed-in users away from /login", async () => {
    getSession.mockResolvedValue(SIGNED_IN_SESSION);
    mockSearchParams.current = new URLSearchParams("returnTo=%2Fprofile");

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => expect(routerReplace).toHaveBeenCalledWith("/profile"));
  });
});

describe("SignupPage (with recoverable profile completion step)", () => {
  it("completes account signup, recovers from a failed profile submission, and reaches ready state", async () => {
    const {
      REGISTRATION_SCHEMA_CONFIG,
      toPublicRegistrationSchema,
    } = await import(
      "../../../../src/modules/registration/registration.config"
    );
    fetchRegistrationSchema.mockResolvedValue(
      toPublicRegistrationSchema(REGISTRATION_SCHEMA_CONFIG),
    );
    getSession.mockResolvedValue(null);
    signUpWithEmail.mockResolvedValueOnce(SIGNED_IN_SESSION.user);
    submitRegistrationProfile
      .mockRejectedValueOnce(
        new ProfileApiError(500, "Temporary server error", "server"),
      )
      .mockResolvedValueOnce(SAMPLE_PROFILE);

    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );
    await waitFor(() => expect(getSession).toHaveBeenCalled());

    expect(
      await screen.findByRole("heading", { name: "Create Your Account" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "nadia@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm Password/i), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByRole("heading", { name: "Complete Your Profile" }),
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
      target: { value: "Electronics" },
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

    // First attempt fails -> user stays on form and sees error
    fireEvent.click(
      screen.getByRole("button", { name: "Complete Registration" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Temporary server error",
    );

    // Retry succeeds -> ready state
    fireEvent.click(
      screen.getByRole("button", { name: "Complete Registration" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Your Profile Is Ready!" }),
    ).toBeInTheDocument();
  });
});

describe("ProfilePageClient (protected route, plain-text rendering, partial PATCH, Delete Profile)", () => {
  it("redirects unauthenticated visitors to /login?returnTo=%2Fprofile", async () => {
    getSession.mockResolvedValue(null);
    render(
      <AuthProvider>
        <ProfilePageClient />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(routerReplace).toHaveBeenCalledWith("/login?returnTo=%2Fprofile"),
    );
  });

  it("renders profile safely as plain text, sends partial PATCH, updates header name, and requires typed DELETE confirmation", async () => {
    getSession.mockResolvedValue(SIGNED_IN_SESSION);
    fetchMyProfile.mockResolvedValue(SAMPLE_PROFILE);
    updateMyProfile.mockResolvedValue({
      ...SAMPLE_PROFILE,
      firstName: "Nadia-Updated",
    });
    deleteMyProfile.mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <Header />
        <ProfilePageClient />
      </AuthProvider>,
    );

    // Script-like experience text renders literally as plain text (no <script> tag executed)
    expect(
      await screen.findByText("<b>Plain text only</b><script>alert(1)</script>"),
    ).toBeInTheDocument();

    // Edit Profile: Save disabled until a field changes
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    const saveBtn = screen.getByRole("button", { name: "Save Changes" });
    expect(saveBtn).toBeDisabled();

    fireEvent.change(screen.getByDisplayValue("Nadia"), {
      target: { value: "Nadia-Updated" },
    });
    expect(saveBtn).toBeEnabled();
    fireEvent.click(saveBtn);

    await waitFor(() =>
      expect(updateMyProfile).toHaveBeenCalledWith({
        firstName: "Nadia-Updated",
      }),
    );

    // Header display name updated live
    expect(
      await screen.findByRole("button", { name: /Nadia-Updated Mansour/i }),
    ).toBeInTheDocument();

    // Delete Profile requires typing DELETE and explains what remains
    fireEvent.click(screen.getByRole("button", { name: /Delete Profile/i }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/login account/i);

    const confirmBtn = within(dialog).getByRole("button", {
      name: /^Delete Profile$/i,
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("DELETE"), {
      target: { value: "DELETE" },
    });
    expect(confirmBtn).toBeEnabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(deleteMyProfile).toHaveBeenCalledWith("user-1"));
    expect(
      await screen.findByRole("heading", { name: "Complete Your Profile" }),
    ).toBeInTheDocument();
  });

  it("navigates to /profile?edit=1 on Edit Profile, shows Back to Profile, and asks before discarding unsaved edits", async () => {
    getSession.mockResolvedValue(SIGNED_IN_SESSION);
    fetchMyProfile.mockResolvedValue(SAMPLE_PROFILE);

    render(
      <AuthProvider>
        <ProfilePageClient />
      </AuthProvider>,
    );

    const editBtn = await screen.findByRole("button", { name: /Edit Profile/i });
    fireEvent.click(editBtn);

    expect(routerPush).toHaveBeenCalledWith("/profile?edit=1", {
      scroll: false,
    });
    const backButtons = screen.getAllByRole("button", {
      name: /Back to Profile/i,
    });
    expect(backButtons.length).toBeGreaterThanOrEqual(1);

    // Make an unsaved edit
    fireEvent.change(screen.getByDisplayValue("Nadia"), {
      target: { value: "Nadia-Unsaved" },
    });

    // Clicking Back to Profile opens the Discard confirmation dialog
    fireEvent.click(backButtons[0]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(/Discard unsaved changes/i);

    // Keep Editing preserves the unsaved value
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep Editing" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Nadia-Unsaved")).toBeInTheDocument();

    // Discard Changes exits edit mode back to profile view
    fireEvent.click(backButtons[0]);
    const dialog2 = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog2).getByRole("button", { name: "Discard Changes" }),
    );
    expect(
      await screen.findByRole("button", { name: /Edit Profile/i }),
    ).toBeInTheDocument();
  });
});
