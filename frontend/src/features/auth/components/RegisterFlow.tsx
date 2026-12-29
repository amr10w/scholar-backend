"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MailCheck,
  RefreshCw,
  UserPlus,
  UserRoundCheck,
} from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import {
  signInWithSocial,
  signUpWithEmail,
  type SocialProvider,
} from "@/src/features/auth/auth.api";
import { useAuth } from "@/src/features/auth/AuthContext";
import {
  AuthApiError,
  sanitizeReturnTo,
} from "@/src/features/auth/auth.utils";
import {
  fetchMyProfile,
  ProfileApiError,
} from "@/src/features/profile/profile.api";
import { splitFullName } from "@/src/features/profile/profile.schema";
import CvAutofill from "@/src/features/profile/components/CvAutofill";
import type { RegistrationCvAutofill } from "@/src/features/profile/cv-autofill";
import type { UploadedCvMetadata } from "@/src/features/profile/profile.type";
import {
  deriveInitialNameFromEmail,
  fetchRegistrationSchema,
  StaleRegistrationSchemaError,
  submitRegistrationProfile,
} from "../register.api";
import {
  buildStepDefaults,
  compileRegistrationStepSchema,
  evaluateCondition,
  isFieldRequired,
  isFieldVisible,
} from "../register-compiler";
import type { PublicRegistrationSchema } from "../register.types";
import DynamicFieldRenderer from "./DynamicFieldRenderer";

const DRAFT_STORAGE_KEY = "scholar_register_step2_draft_v1";

const SOCIAL_PROVIDERS: Array<{ id: SocialProvider; label: string }> = [
  { id: "google", label: "Google" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "facebook", label: "Facebook" },
];

type FlowView = "step1" | "step2" | "verify-email" | "success";

function loadStep2Draft(): Record<string, unknown> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function saveStep2Draft(values: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    // Never persist passwords or tokens
    const safe: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(values)) {
      if (key.toLowerCase().includes("password")) continue;
      safe[key] = val;
    }
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore quota/storage errors
  }
}

function clearStep2Draft() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export default function RegisterFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    status: authStatus,
    user,
    setAuthenticatedUser,
    refreshSession,
    updateDisplayName,
  } = useAuth();
  const formId = useId();
  const formContainerRef = useRef<HTMLDivElement | null>(null);
  const dirtyFieldsRef = useRef<Set<string>>(new Set());

  const safeReturnTo = sanitizeReturnTo(
    searchParams.get("returnTo") ?? searchParams.get("next"),
    "/profile",
  );

  const [schema, setSchema] = useState<PublicRegistrationSchema | null>(null);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [loadingSchema, setLoadingSchema] = useState(true);

  const [view, setView] = useState<FlowView>("step1");
  const [accountCreated, setAccountCreated] = useState(false);
  const [checkingExistingProfile, setCheckingExistingProfile] = useState(false);

  const [step1Values, setStep1Values] = useState<Record<string, unknown>>({});
  const [step2Values, setStep2Values] = useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [infoNotice, setInfoNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReadingCv, setIsReadingCv] = useState(false);
  const [uploadedCvMeta, setUploadedCvMeta] =
    useState<UploadedCvMetadata | null>(null);
  const [pendingProvider, setPendingProvider] = useState<SocialProvider | null>(
    null,
  );

  const loadSchema = useCallback(async (force = false) => {
    setLoadingSchema(true);
    setSchemaError(null);
    try {
      const fetched = await fetchRegistrationSchema(force);
      setSchema(fetched);
      setStep1Values((prev) => ({
        ...buildStepDefaults(fetched, 1),
        ...prev,
      }));
      setStep2Values((prev) => {
        const draft = loadStep2Draft();
        return {
          ...buildStepDefaults(fetched, 2),
          ...(draft ?? {}),
          ...prev,
        };
      });
    } catch (cause) {
      setSchemaError(
        cause instanceof Error
          ? cause.message
          : "Unable to load registration form configuration.",
      );
    } finally {
      setLoadingSchema(false);
    }
  }, []);

  useEffect(() => {
    void loadSchema(false);
  }, [loadSchema]);

  // Detect signed-in user visiting /signup (social sign-up callback or abandoned Step 2):
  // If no profile exists yet, resume Step 2; if profile already exists, redirect to safeReturnTo.
  useEffect(() => {
    if (authStatus !== "authenticated" || !user?.id) return;
    if (view === "success" || view === "verify-email") return;
    if (accountCreated) return;

    let active = true;
    setCheckingExistingProfile(true);
    fetchMyProfile()
      .then((existing) => {
        if (!active) return;
        if (existing) {
          router.replace(safeReturnTo);
          return;
        }
        // Account exists without profile: resume Step 2!
        setAccountCreated(true);
        setView("step2");
        setInfoNotice(
          "Your account is ready. Complete your profile details below to finish registration.",
        );
        if (user.name) {
          const { firstName, lastName } = splitFullName(user.name);
          setStep2Values((prev) => ({
            ...prev,
            firstName:
              typeof prev.firstName === "string" && prev.firstName.trim()
                ? prev.firstName
                : firstName,
            lastName:
              typeof prev.lastName === "string" && prev.lastName.trim()
                ? prev.lastName
                : lastName,
          }));
        }
      })
      .catch(() => {
        // Non-blocking: let user continue
      })
      .finally(() => {
        if (active) setCheckingExistingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [authStatus, user, view, accountCreated, router, safeReturnTo]);

  // Save Step 2 draft in sessionStorage (never includes password)
  useEffect(() => {
    if (view === "step2" && Object.keys(step2Values).length > 0) {
      saveStep2Draft(step2Values);
    }
  }, [view, step2Values]);

  const sectionsById = useMemo(
    () => new Map((schema?.sections ?? []).map((s) => [s.id, s])),
    [schema],
  );

  const focusFirstError = useCallback(
    (errors: Record<string, string>) => {
      const firstKey = Object.keys(errors)[0];
      if (!firstKey) return;
      const targetId = `${formId}-${firstKey.replace(/\./g, "-")}`;
      const el =
        document.getElementById(targetId) ??
        formContainerRef.current?.querySelector<HTMLElement>(
          `[aria-invalid="true"]`,
        );
      if (el && typeof el.focus === "function") {
        el.focus();
      }
    },
    [formId],
  );

  const handleStep1FieldChange = (name: string, nextVal: unknown) => {
    setStep1Values((prev) => ({ ...prev, [name]: nextVal }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    setFormError("");
  };

  const handleStep2FieldChange = (name: string, nextVal: unknown) => {
    dirtyFieldsRef.current.add(name);
    setStep2Values((prev) => {
      const updated: Record<string, unknown> = { ...prev, [name]: nextVal };

      // Clear dependent governorate if country changes
      if (schema) {
        for (const f of schema.fields) {
          if (f.dependsOn === name && prev[name] !== nextVal) {
            updated[f.name] = "";
          }
          // Auto-fill target field if still empty
          if (
            f.autoFillFrom === name &&
            (!prev[f.name] || prev[f.name] === prev[name])
          ) {
            updated[f.name] = nextVal;
          }
        }
      }
      return updated;
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k === name || k.startsWith(`${name}.`)) delete next[k];
      }
      return next;
    });
    setFormError("");
  };

  const handleStep1Submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!schema || isSubmitting || pendingProvider) return;

    // If account was already created and user went back, just advance to Step 2
    if (accountCreated) {
      setFieldErrors({});
      setFormError("");
      setView("step2");
      return;
    }

    const step1Validator = compileRegistrationStepSchema(schema, 1);
    const parsed = step1Validator.safeParse(step1Values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_form";
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      setFormError("Please fix the highlighted fields to continue.");
      requestAnimationFrame(() => focusFirstError(errs));
      return;
    }

    setFieldErrors({});
    setFormError("");
    setIsSubmitting(true);

    const email = String(step1Values.email ?? "").trim();
    const password = String(step1Values.password ?? "");

    try {
      const initialName = deriveInitialNameFromEmail(email);
      const createdUser = await signUpWithEmail(
        initialName,
        email,
        password,
        "student",
      );
      setAuthenticatedUser(createdUser);
      setAccountCreated(true);
      // Clear password from memory immediately after account creation
      setStep1Values((prev) => ({
        ...prev,
        password: "",
        confirmPassword: "",
      }));
      void refreshSession({ silent: true });
      setView("step2");
    } catch (cause) {
      if (cause instanceof AuthApiError) {
        if (cause.kind === "unverified_email") {
          setView("verify-email");
          return;
        }
        if (cause.fieldErrors) {
          setFieldErrors(cause.fieldErrors);
          requestAnimationFrame(() => focusFirstError(cause.fieldErrors!));
        }
        setFormError(cause.message);
      } else {
        setFormError(
          cause instanceof Error
            ? cause.message
            : "Account creation failed. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSocialSignUp = async (provider: SocialProvider) => {
    if (isSubmitting || pendingProvider) return;
    setFormError("");
    setPendingProvider(provider);
    try {
      await signInWithSocial(provider, "/signup?step=profile");
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : `${provider} sign-up is currently unavailable. Please use email and password.`,
      );
      setPendingProvider(null);
    }
  };

  const applyRegistrationCvAutofill = useCallback(
    (autofill: RegistrationCvAutofill) => {
      const isFieldPopulated = (val: unknown): boolean => {
        if (typeof val === "string") return val.trim().length > 0;
        if (Array.isArray(val)) return val.length > 0;
        if (typeof val === "boolean") return val === true;
        if (typeof val === "number") return Number.isFinite(val);
        return false;
      };

      const appliedKeys: string[] = [];
      setStep2Values((prev) => {
        const next = { ...prev };
        for (const [key, val] of Object.entries(autofill.fields)) {
          // Never overwrite any field manually edited by the user or already populated
          if (dirtyFieldsRef.current.has(key)) continue;
          if (isFieldPopulated(prev[key])) continue;
          next[key] = val;
          appliedKeys.push(key);
        }
        return next;
      });

      if (appliedKeys.length > 0) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          for (const key of appliedKeys) {
            delete next[key];
            for (const errKey of Object.keys(next)) {
              if (errKey.startsWith(`${key}.`)) delete next[errKey];
            }
          }
          return next;
        });
      }
      setFormError("");
    },
    [],
  );

  const handleStep2Submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!schema || isSubmitting || isReadingCv) return;

    // Filter payload to only fields defined in Step 2 of current schema
    const step2Keys = new Set(
      schema.fields.filter((f) => f.step === 2).map((f) => f.name),
    );
    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(step2Values)) {
      if (step2Keys.has(k)) payload[k] = v;
    }

    const step2Validator = compileRegistrationStepSchema(schema, 2);
    const parsed = step2Validator.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_form";
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      setFormError("Please fix the highlighted fields before submitting.");
      requestAnimationFrame(() => focusFirstError(errs));
      return;
    }

    setFieldErrors({});
    setFormError("");
    setInfoNotice("");
    setIsSubmitting(true);

    try {
      const profile = uploadedCvMeta
        ? await submitRegistrationProfile(
            schema.schemaVersion,
            payload,
            uploadedCvMeta,
          )
        : await submitRegistrationProfile(schema.schemaVersion, payload);
      const fullName = `${profile.firstName} ${profile.lastName}`.trim();
      if (fullName) updateDisplayName(fullName);
      void refreshSession({ silent: true });
      clearStep2Draft();
      setView("success");
    } catch (cause) {
      if (cause instanceof StaleRegistrationSchemaError) {
        const nextSchema = cause.currentSchema;
        setSchema(nextSchema);
        setStep2Values((prev) => ({
          ...buildStepDefaults(nextSchema, 2),
          ...prev,
        }));
        setInfoNotice(cause.message);
        setFormError("");
      } else if (cause instanceof ProfileApiError) {
        if (cause.kind === "conflict") {
          clearStep2Draft();
          router.replace("/profile");
          return;
        }
        if (cause.fieldErrors) {
          setFieldErrors(cause.fieldErrors);
          requestAnimationFrame(() => focusFirstError(cause.fieldErrors!));
        }
        setFormError(cause.message);
      } else {
        setFormError(
          cause instanceof Error
            ? cause.message
            : "Failed to save profile. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingSchema || checkingExistingProfile) {
    return (
      <section className="w-full max-w-md rounded-4xl border border-primary-300/35 bg-surface/90 px-6 py-12 text-center backdrop-blur-2xl">
        <Loader2
          aria-hidden="true"
          className="mx-auto h-8 w-8 text-primary-300 motion-safe:animate-spin"
        />
        <p className="mt-3 text-sm text-neutral-200">
          Loading registration form…
        </p>
      </section>
    );
  }

  if (schemaError || !schema) {
    return (
      <section className="w-full max-w-md rounded-4xl border border-danger-400/40 bg-surface/90 px-6 py-8 text-center backdrop-blur-2xl">
        <AlertCircle
          aria-hidden="true"
          className="mx-auto h-8 w-8 text-danger-300"
        />
        <h1 className="mt-3 text-lg font-semibold text-neutral-50">
          Could Not Load Registration
        </h1>
        <p className="mt-2 text-sm text-neutral-200">
          {schemaError ?? "Registration schema unavailable."}
        </p>
        <div className="mt-5">
          <Button
            type="button"
            variant="solid"
            intent="primary"
            onClick={() => void loadSchema(true)}
            iconLeft={<RefreshCw aria-hidden="true" className="h-4 w-4" />}
          >
            Try Again
          </Button>
        </div>
      </section>
    );
  }

  const step1Meta = schema.steps.find((s) => s.id === 1);
  const step2Meta = schema.steps.find((s) => s.id === 2);
  const step1Fields = schema.fields.filter((f) => f.step === 1);
  const step2Sections = schema.sections.filter((s) => s.step === 2);
  const progressPercent = view === "step1" ? 50 : 100;

  return (
    <div
      ref={formContainerRef}
      className={`w-full animate-[fadeInUp_500ms_ease-out] ${
        view === "step2" ? "max-w-3xl" : "max-w-md"
      }`}
    >
      {/* Two-step progress bar */}
      {(view === "step1" || view === "step2") && (
        <div className="mb-4" aria-label="Registration progress">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-neutral-200">
            <span>{view === "step1" ? "Step 1 of 2" : "Step 2 of 2"}</span>
            <span>
              {view === "step1"
                ? step1Meta?.title ?? "Account"
                : step2Meta?.title ?? "Profile"}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-700"
          >
            <div
              className="h-full rounded-full bg-action-accent transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {view === "step1" && (
        <section>
          <div className="rounded-4xl border border-primary-300/35 bg-surface/90 px-6 py-8 shadow-lg backdrop-blur-2xl sm:px-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary-300/80 bg-primary-400/10 text-primary-300">
              <UserPlus aria-hidden="true" className="h-7 w-7" />
            </div>

            <div className="mt-4 text-center">
              <h1 className="text-h2-sm font-semibold text-neutral-50 sm:text-h2">
                {step1Meta?.title ?? "Create Your Account"}
              </h1>
              <p className="mt-1.5 text-sm text-neutral-200">
                {step1Meta?.subtitle ?? "Step 1 of 2 — Account credentials"}
              </p>
            </div>

            {accountCreated ? (
              <div className="mt-6 space-y-4">
                <p
                  role="status"
                  className="rounded-xl border border-accent-400/40 bg-accent-800/20 px-4 py-3 text-sm text-accent-200"
                >
                  Your account ({user?.email ?? String(step1Values.email ?? "")}
                  ) is already created and signed in. Continue to Step 2 to
                  finish your profile.
                </p>
                <Button
                  type="button"
                  variant="solid"
                  intent="primary"
                  onClick={() => setView("step2")}
                  className="h-11 w-full rounded-xl bg-action-accent text-base font-semibold text-on-action hover:bg-action-accent-hover"
                >
                  Continue to Profile Details
                </Button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleStep1Submit}
                  noValidate
                  className="mt-6 space-y-4"
                >
                  {step1Fields.map((field) => (
                    <DynamicFieldRenderer
                      key={field.name}
                      field={field}
                      value={step1Values[field.name]}
                      allValues={step1Values}
                      error={fieldErrors[field.name]}
                      fieldErrors={fieldErrors}
                      required={isFieldRequired(field, step1Values)}
                      idPrefix={formId}
                      onChange={(nextVal) =>
                        handleStep1FieldChange(field.name, nextVal)
                      }
                    />
                  ))}

                  {formError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-danger-400/50 bg-danger-800/20 px-3 py-2 text-center text-sm text-danger-300"
                    >
                      {formError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="solid"
                    intent="primary"
                    disabled={isSubmitting || Boolean(pendingProvider)}
                    className="h-11 w-full rounded-xl bg-action-accent text-base font-semibold text-on-action hover:bg-action-accent-hover"
                  >
                    {isSubmitting ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 motion-safe:animate-spin"
                        />
                        Creating Account…
                      </span>
                    ) : (
                      "Continue"
                    )}
                  </Button>
                </form>

                {/* Social Sign-Up */}
                <div className="mt-6">
                  <div className="relative flex items-center justify-center">
                    <span className="w-full border-t border-primary-300/25" />
                    <span className="whitespace-nowrap bg-surface px-3 text-xs uppercase tracking-wider text-neutral-300">
                      Or continue with
                    </span>
                    <span className="w-full border-t border-primary-300/25" />
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {SOCIAL_PROVIDERS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isSubmitting || Boolean(pendingProvider)}
                        onClick={() => void handleSocialSignUp(p.id)}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-primary-300/35 bg-neutral-800/60 px-3 text-xs font-medium text-neutral-100 transition-colors hover:border-primary-300 hover:bg-neutral-700/70 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent-200"
                      >
                        {pendingProvider === p.id ? (
                          <Loader2
                            aria-hidden="true"
                            className="h-4 w-4 motion-safe:animate-spin"
                          />
                        ) : (
                          p.label
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <p className="mt-4 text-center text-sm text-neutral-200">
            Already Have An Account?{" "}
            <Link
              href="/login"
              className="text-accent-200 transition-colors hover:text-accent-100"
            >
              Login Now
            </Link>
          </p>
        </section>
      )}

      {view === "step2" && (
        <section>
          <div className="rounded-4xl border border-primary-300/35 bg-surface/90 px-5 py-7 shadow-lg backdrop-blur-2xl sm:px-8">
            <div className="mb-6 flex items-start gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-accent-400/80 bg-accent-400/10 text-accent-300">
                <UserRoundCheck aria-hidden="true" className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-h2-sm font-semibold text-neutral-50 sm:text-h2">
                  {step2Meta?.title ?? "Complete Your Profile"}
                </h1>
                <p className="mt-1 text-sm text-neutral-200">
                  {step2Meta?.subtitle ??
                    "Step 2 of 2 — Academic & professional details"}
                </p>
              </div>
            </div>

            {infoNotice && (
              <p
                role="status"
                className="mb-5 rounded-xl border border-accent-400/40 bg-accent-800/20 px-4 py-3 text-sm text-accent-200"
              >
                {infoNotice}
              </p>
            )}

            <div className="mb-6">
              <CvAutofill
                onApplyRegistration={applyRegistrationCvAutofill}
                onCvUploaded={setUploadedCvMeta}
                isReading={isReadingCv}
                onReadingChange={setIsReadingCv}
                disabled={isSubmitting}
              />
            </div>

            <form
              onSubmit={handleStep2Submit}
              noValidate
              className="space-y-8"
            >
              {step2Sections.map((section) => {
                if (!evaluateCondition(section.visibleWhen, step2Values)) {
                  return null;
                }
                const sectionFields = schema.fields.filter(
                  (f) =>
                    f.step === 2 &&
                    f.section === section.id &&
                    isFieldVisible(f, step2Values, sectionsById),
                );
                if (sectionFields.length === 0) return null;

                return (
                  <fieldset
                    key={section.id}
                    className="space-y-4 rounded-2xl border border-primary-300/25 bg-neutral-800/35 p-4 sm:p-5"
                  >
                    <legend className="px-2 text-base font-semibold text-primary-100">
                      {section.title}
                    </legend>
                    {section.subtitle && (
                      <p className="-mt-2 text-xs text-neutral-300">
                        {section.subtitle}
                      </p>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      {sectionFields.map((field) => {
                        const fullWidth =
                          field.type === "repeatable-group" ||
                          field.type === "textarea" ||
                          field.type === "tags" ||
                          field.type === "boolean" ||
                          field.type === "multi-select" ||
                          (field.type === "select" &&
                            Boolean(
                              field.options?.some((o) => Boolean(o.description)),
                            ));

                        return (
                          <div
                            key={field.name}
                            className={fullWidth ? "sm:col-span-2" : ""}
                          >
                            <DynamicFieldRenderer
                              field={field}
                              value={step2Values[field.name]}
                              allValues={step2Values}
                              error={fieldErrors[field.name]}
                              fieldErrors={fieldErrors}
                              required={isFieldRequired(field, step2Values)}
                              idPrefix={formId}
                              onChange={(nextVal) =>
                                handleStep2FieldChange(field.name, nextVal)
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger-400/50 bg-danger-800/20 px-4 py-3 text-center text-sm text-danger-300"
                >
                  {formError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="outlined"
                  intent="primary"
                  disabled={isSubmitting}
                  onClick={() => {
                    setFormError("");
                    setFieldErrors({});
                    setView("step1");
                  }}
                  iconLeft={<ArrowLeft aria-hidden="true" className="h-4 w-4" />}
                  className="h-11 rounded-xl border border-primary-300/70 px-5 text-sm font-medium text-primary-100 hover:bg-primary-400/10"
                >
                  Back to Step 1
                </Button>

                <Button
                  type="submit"
                  variant="solid"
                  intent="primary"
                  disabled={isSubmitting || isReadingCv}
                  className="h-11 rounded-xl bg-action-accent px-6 text-base font-semibold text-on-action hover:bg-action-accent-hover"
                >
                  {isSubmitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 motion-safe:animate-spin"
                      />
                      Saving Profile…
                    </span>
                  ) : (
                    "Complete Registration"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </section>
      )}

      {view === "verify-email" && (
        <section className="rounded-4xl border border-primary-300/35 bg-surface/90 px-6 py-10 text-center shadow-lg backdrop-blur-2xl sm:px-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-accent-400/80 bg-accent-400/10 text-accent-200">
            <MailCheck aria-hidden="true" className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-h2-sm font-semibold text-neutral-50 sm:text-h2">
            Verify Your Email
          </h1>
          <p className="mt-2 text-sm text-neutral-200">
            We sent a verification link to your email address. Once verified,
            return here to complete Step 2 of your profile.
          </p>
          <div className="mt-6">
            <Link
              href="/login"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-action-primary px-5 text-sm font-semibold text-on-action hover:bg-action-primary-hover"
            >
              Go to Login
            </Link>
          </div>
        </section>
      )}

      {view === "success" && (
        <section className="rounded-4xl border border-primary-300/35 bg-surface/90 px-6 py-10 text-center shadow-lg backdrop-blur-2xl sm:px-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-accent-400/80 bg-accent-400/10 text-accent-200">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-h2-sm font-semibold text-primary-100 sm:text-h2">
            Your Profile Is Ready!
          </h1>
          <p className="mt-2 text-sm text-neutral-200">
            Dive in and explore researchers, papers, publications, and careers.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/profile"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-action-accent px-5 text-sm font-semibold text-on-action transition-colors hover:bg-action-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200"
            >
              View My Profile
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-primary-300/80 px-5 text-sm font-semibold text-primary-100 transition-colors hover:bg-primary-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200"
            >
              Explore NEXUS
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
