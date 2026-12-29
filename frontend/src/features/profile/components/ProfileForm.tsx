"use client";

import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import Button from "@/src/components/ui/Button/Button";
import { Input } from "@/src/components/ui/InputField/Input";
import {
  inputVariants,
  labelVariants,
} from "@/src/components/ui/InputField/input.style";
import type { CvSuggestion } from "../cv-autofill";
import {
  GENDER_OPTIONS,
  MAX_GRADUATION_YEAR,
  MIN_GRADUATION_YEAR,
  diffProfileChanges,
  formValuesToCreateInput,
  profileToFormValues,
  validateProfileForm,
} from "../profile.schema";
import { ProfileApiError } from "../profile.api";
import type {
  CreateProfileInput,
  ProfileFormValues,
  UpdateProfileInput,
  UploadedCvMetadata,
  UserProfile,
} from "../profile.type";
import CvAutofill from "./CvAutofill";
import ProfileExtendedEditor, {
  type ExtendedProfileState,
} from "./ProfileExtendedEditor";

function buildInitialExtendedState(
  profile?: UserProfile | null,
): ExtendedProfileState {
  return {
    experienceEntries: profile?.experienceEntries ?? [],
    itiTraining: profile?.itiTraining ?? { active: false },
    ntiTraining: profile?.ntiTraining ?? { active: false },
    internships: profile?.internships ?? [],
    courses: profile?.courses ?? [],
    personalProjects: profile?.personalProjects ?? [],
    graduationProject: profile?.graduationProject ?? {},
    postgraduateResearch: profile?.postgraduateResearch ?? {},
  };
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

interface ProfileFormProps {
  mode: "create" | "edit";
  initialProfile?: UserProfile | null;
  fallbackName?: string | null;
  onSubmitCreate?: (input: CreateProfileInput) => Promise<UserProfile>;
  onSubmitEdit?: (changes: UpdateProfileInput) => Promise<UserProfile>;
  onSuccess: (profile: UserProfile) => void;
  onCancel?: () => void;
  onSkip?: () => void;
  onConflictRecover?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onCvUploaded?: (meta: UploadedCvMetadata) => void;
  submitLabel?: string;
}

export default function ProfileForm({
  mode,
  initialProfile = null,
  fallbackName = null,
  onSubmitCreate,
  onSubmitEdit,
  onSuccess,
  onCancel,
  onSkip,
  onConflictRecover,
  onDirtyChange,
  onCvUploaded,
  submitLabel,
}: ProfileFormProps) {
  const formId = useId();
  const [{ values, fieldErrors }, setDraft] = useState<{
    values: ProfileFormValues;
    fieldErrors: Record<string, string>;
  }>(() => ({
    values: profileToFormValues(initialProfile, fallbackName),
    fieldErrors: {},
  }));
  const [extended, setExtended] = useState<ExtendedProfileState>(() =>
    buildInitialExtendedState(initialProfile),
  );
  const initialExtended = useMemo(
    () => buildInitialExtendedState(initialProfile),
    [initialProfile],
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReadingCv, setIsReadingCv] = useState(false);

  const pendingChanges = useMemo(() => {
    if (mode !== "edit" || !initialProfile) return null;
    const diff: UpdateProfileInput = diffProfileChanges(initialProfile, values);
    if (!jsonEqual(initialExtended.experienceEntries, extended.experienceEntries)) {
      diff.experience = extended.experienceEntries.filter(
        (e) => e.company.trim() || e.title.trim(),
      );
    }
    if (!jsonEqual(initialExtended.itiTraining, extended.itiTraining)) {
      diff.itiTraining = extended.itiTraining.active
        ? extended.itiTraining
        : null;
    }
    if (!jsonEqual(initialExtended.ntiTraining, extended.ntiTraining)) {
      diff.ntiTraining = extended.ntiTraining.active
        ? extended.ntiTraining
        : null;
    }
    if (!jsonEqual(initialExtended.internships, extended.internships)) {
      diff.internships = extended.internships.filter(
        (i) => i.companyName.trim() || i.domain?.trim(),
      );
    }
    if (!jsonEqual(initialExtended.courses, extended.courses)) {
      diff.courses = extended.courses.filter(
        (c) => c.courseName.trim() || c.platform?.trim(),
      );
    }
    if (!jsonEqual(initialExtended.personalProjects, extended.personalProjects)) {
      diff.personalProjects = extended.personalProjects.filter(
        (p) => p.projectTitle.trim() || p.details?.trim(),
      );
    }
    if (!jsonEqual(initialExtended.graduationProject, extended.graduationProject)) {
      const gp = extended.graduationProject;
      const hasGp = Boolean(
        gp.title?.trim() || gp.domain?.trim() || gp.supervisor1?.trim() || gp.details?.trim(),
      );
      diff.graduationProject = hasGp ? gp : null;
    }
    if (
      !jsonEqual(
        initialExtended.postgraduateResearch,
        extended.postgraduateResearch,
      )
    ) {
      const hasPg = Boolean(
        extended.postgraduateResearch.masters?.active ||
          extended.postgraduateResearch.phd?.active,
      );
      diff.postgraduateResearch = hasPg ? extended.postgraduateResearch : null;
    }
    return diff;
  }, [mode, initialProfile, values, initialExtended, extended]);

  const isDirty = Boolean(
    pendingChanges && Object.keys(pendingChanges).length > 0,
  );
  const hasChanges = mode === "create" || isDirty;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const setFieldErrors = (errors: Record<string, string>) => {
    setDraft((previous) => ({ ...previous, fieldErrors: errors }));
  };

  const setField = (key: keyof ProfileFormValues, next: string) => {
    setDraft((previous) => {
      const errors = { ...previous.fieldErrors };
      delete errors[key];
      return { values: { ...previous.values, [key]: next }, fieldErrors: errors };
    });
    setFormError(null);
    setSuccessMessage(null);
  };

  const applyCvSuggestions = (suggestions: CvSuggestion[], valuesAtUpload: ProfileFormValues) => {
    setDraft((previous) => {
      const nextValues = { ...previous.values };
      const errors = { ...previous.fieldErrors };
      for (const { field, value } of suggestions) {
        if (previous.values[field] === valuesAtUpload[field]) {
          nextValues[field] = value;
          delete errors[field];
        }
      }
      return { values: nextValues, fieldErrors: errors };
    });
    setFormError(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || isReadingCv) return;

    const validation = validateProfileForm(values);
    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      setFormError("Please fix the highlighted fields before continuing.");
      const firstErrorField = Object.keys(validation.fieldErrors)[0];
      if (firstErrorField) {
        requestAnimationFrame(() => {
          const el = document.getElementById(`${formId}-${firstErrorField}`);
          if (el) {
            el.scrollIntoView?.({ behavior: "smooth", block: "center" });
            el.focus();
          }
        });
      }
      return;
    }

    if (mode === "edit" && (!pendingChanges || Object.keys(pendingChanges).length === 0)) {
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setConflictDetected(false);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      let saved: UserProfile;
      if (mode === "create") {
        if (!onSubmitCreate) throw new Error("Missing create handler.");
        const baseCreate = formValuesToCreateInput(values);
        const cleanedExp = extended.experienceEntries.filter(
          (e) => e.company.trim() || e.title.trim(),
        );
        const cleanedInternships = extended.internships.filter(
          (i) => i.companyName.trim() || i.domain?.trim(),
        );
        const cleanedCourses = extended.courses.filter(
          (c) => c.courseName.trim() || c.platform?.trim(),
        );
        const cleanedProjects = extended.personalProjects.filter(
          (p) => p.projectTitle.trim() || p.details?.trim(),
        );
        saved = await onSubmitCreate({
          ...baseCreate,
          ...(cleanedExp.length > 0 ? { experience: cleanedExp } : {}),
          ...(extended.itiTraining.active
            ? { itiTraining: extended.itiTraining }
            : {}),
          ...(extended.ntiTraining.active
            ? { ntiTraining: extended.ntiTraining }
            : {}),
          ...(cleanedInternships.length > 0
            ? { internships: cleanedInternships }
            : {}),
          ...(cleanedCourses.length > 0 ? { courses: cleanedCourses } : {}),
          ...(cleanedProjects.length > 0
            ? { personalProjects: cleanedProjects }
            : {}),
          ...(extended.graduationProject.title?.trim()
            ? { graduationProject: extended.graduationProject }
            : {}),
          ...(extended.postgraduateResearch.masters?.active ||
          extended.postgraduateResearch.phd?.active
            ? { postgraduateResearch: extended.postgraduateResearch }
            : {}),
        });
      } else {
        if (!onSubmitEdit || !pendingChanges) {
          throw new Error("Missing edit handler.");
        }
        saved = await onSubmitEdit(pendingChanges);
        setSuccessMessage("Profile updated successfully.");
      }
      onSuccess(saved);
    } catch (cause) {
      if (cause instanceof ProfileApiError) {
        if (cause.fieldErrors) setFieldErrors(cause.fieldErrors);
        if (cause.kind === "conflict") {
          setConflictDetected(true);
        }
        setFormError(cause.message);
      } else {
        setFormError(
          cause instanceof Error
            ? cause.message
            : "Could not save your profile. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldId = (name: string) => `${formId}-${name}`;
  const errorId = (name: string) => `${formId}-${name}-error`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-accent-400/60 bg-accent-700/20 px-4 py-3 text-sm text-accent-200"
        >
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <CvAutofill
        values={values}
        existingCv={
          initialProfile?.cvStoragePath
            ? {
                storagePath: initialProfile.cvStoragePath,
                fileName: initialProfile.cvFileName,
                updatedAt: initialProfile.cvUpdatedAt,
              }
            : null
        }
        onApply={applyCvSuggestions}
        onCvUploaded={onCvUploaded}
        isReading={isReadingCv}
        onReadingChange={setIsReadingCv}
        disabled={isSubmitting}
      />

      {/* Personal Information */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Personal Information
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Input
              id={fieldId("firstName")}
              name="firstName"
              label="First Name *"
              autoComplete="given-name"
              placeholder="e.g. Ahmed"
              value={values.firstName}
              onChange={(e) => setField("firstName", e.target.value)}
              error={fieldErrors.firstName}
              aria-describedby={
                fieldErrors.firstName ? errorId("firstName") : undefined
              }
              required
            />
            {fieldErrors.firstName && (
              <p
                id={errorId("firstName")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.firstName}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("lastName")}
              name="lastName"
              label="Last Name *"
              autoComplete="family-name"
              placeholder="e.g. Mohamed"
              value={values.lastName}
              onChange={(e) => setField("lastName", e.target.value)}
              error={fieldErrors.lastName}
              aria-describedby={
                fieldErrors.lastName ? errorId("lastName") : undefined
              }
              required
            />
            {fieldErrors.lastName && (
              <p
                id={errorId("lastName")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="w-full font-main">
            <div className="relative">
              <select
                id={fieldId("gender")}
                name="gender"
                value={values.gender}
                onChange={(e) => setField("gender", e.target.value)}
                className={inputVariants({
                  variant: "default",
                  hasLabel: true,
                  size: "md",
                  width: "full",
                  className: "cursor-pointer",
                })}
              >
                {GENDER_OPTIONS.map((opt) => (
                  <option
                    key={opt.value || "none"}
                    value={opt.value}
                    className="bg-surface text-neutral-50"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              <label
                htmlFor={fieldId("gender")}
                className={labelVariants({ variant: "default" })}
              >
                Gender
              </label>
            </div>
          </div>

          <div>
            <Input
              id={fieldId("country")}
              name="country"
              label="Country"
              autoComplete="country-name"
              placeholder="e.g. Egypt"
              value={values.country}
              onChange={(e) => setField("country", e.target.value)}
              error={fieldErrors.country}
              aria-describedby={
                fieldErrors.country ? errorId("country") : undefined
              }
            />
            {fieldErrors.country && (
              <p id={errorId("country")} className="mt-1 text-xs text-danger-300">
                {fieldErrors.country}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("governorate")}
              name="governorate"
              label="Governorate / City"
              placeholder="e.g. Cairo"
              value={values.governorate}
              onChange={(e) => setField("governorate", e.target.value)}
              error={fieldErrors.governorate}
              aria-describedby={
                fieldErrors.governorate ? errorId("governorate") : undefined
              }
            />
            {fieldErrors.governorate && (
              <p
                id={errorId("governorate")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.governorate}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      {/* Academic Background */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Academic Background
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Input
              id={fieldId("university")}
              name="university"
              label="University"
              placeholder="e.g. Cairo University"
              value={values.university}
              onChange={(e) => setField("university", e.target.value)}
              error={fieldErrors.university}
            />
            {fieldErrors.university && (
              <p className="mt-1 text-xs text-danger-300">
                {fieldErrors.university}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("faculty")}
              name="faculty"
              label="Faculty"
              placeholder="e.g. Faculty of Engineering"
              value={values.faculty}
              onChange={(e) => setField("faculty", e.target.value)}
              error={fieldErrors.faculty}
            />
            {fieldErrors.faculty && (
              <p className="mt-1 text-xs text-danger-300">
                {fieldErrors.faculty}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("department")}
              name="department"
              label="Department"
              placeholder="e.g. Electronics & Communications"
              value={values.department}
              onChange={(e) => setField("department", e.target.value)}
              error={fieldErrors.department}
            />
            {fieldErrors.department && (
              <p className="mt-1 text-xs text-danger-300">
                {fieldErrors.department}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("graduationYear")}
              name="graduationYear"
              label="Graduation Year"
              type="text"
              inputMode="numeric"
              placeholder={`${MIN_GRADUATION_YEAR}–${MAX_GRADUATION_YEAR}`}
              value={values.graduationYear}
              onChange={(e) => setField("graduationYear", e.target.value)}
              error={fieldErrors.graduationYear}
              aria-describedby={
                fieldErrors.graduationYear
                  ? errorId("graduationYear")
                  : undefined
              }
            />
            {fieldErrors.graduationYear && (
              <p
                id={errorId("graduationYear")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.graduationYear}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("universityEmail")}
              name="universityEmail"
              label="University Email"
              type="email"
              placeholder="name@university.edu"
              value={values.universityEmail ?? ""}
              onChange={(e) => setField("universityEmail", e.target.value)}
              error={fieldErrors.universityEmail}
            />
            {fieldErrors.universityEmail && (
              <p className="mt-1 text-xs text-danger-300">
                {fieldErrors.universityEmail}
              </p>
            )}
          </div>

          <div className="w-full font-main">
            <div className="relative">
              <select
                id={fieldId("accountType")}
                name="accountType"
                value={values.accountType ?? ""}
                onChange={(e) => setField("accountType", e.target.value)}
                className={inputVariants({
                  variant: "default",
                  hasLabel: true,
                  size: "md",
                  width: "full",
                  className: "cursor-pointer",
                })}
              >
                <option value="" className="bg-surface text-neutral-50">
                  Not specified
                </option>
                <option value="student" className="bg-surface text-neutral-50">
                  Student
                </option>
                <option value="graduate" className="bg-surface text-neutral-50">
                  Graduate
                </option>
                <option value="industry" className="bg-surface text-neutral-50">
                  Industry Professional
                </option>
              </select>
              <label
                htmlFor={fieldId("accountType")}
                className={labelVariants({ variant: "default" })}
              >
                Account Type
              </label>
            </div>
          </div>
        </div>
      </fieldset>

      {/* Links, Skills & Experience */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Links, Skills &amp; Experience
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Input
              id={fieldId("linkedinUrl")}
              name="linkedinUrl"
              label="LinkedIn URL"
              type="url"
              placeholder="https://linkedin.com/in/..."
              value={values.linkedinUrl}
              onChange={(e) => setField("linkedinUrl", e.target.value)}
              error={fieldErrors.linkedinUrl}
              aria-describedby={
                fieldErrors.linkedinUrl ? errorId("linkedinUrl") : undefined
              }
            />
            {fieldErrors.linkedinUrl && (
              <p
                id={errorId("linkedinUrl")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.linkedinUrl}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("githubUrl")}
              name="githubUrl"
              label="GitHub URL"
              type="url"
              placeholder="https://github.com/..."
              value={values.githubUrl}
              onChange={(e) => setField("githubUrl", e.target.value)}
              error={fieldErrors.githubUrl}
              aria-describedby={
                fieldErrors.githubUrl ? errorId("githubUrl") : undefined
              }
            />
            {fieldErrors.githubUrl && (
              <p
                id={errorId("githubUrl")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.githubUrl}
              </p>
            )}
          </div>

          <div>
            <Input
              id={fieldId("scholarUrl")}
              name="scholarUrl"
              label="Google Scholar URL"
              type="url"
              placeholder="https://scholar.google.com/..."
              value={values.scholarUrl}
              onChange={(e) => setField("scholarUrl", e.target.value)}
              error={fieldErrors.scholarUrl}
              aria-describedby={
                fieldErrors.scholarUrl ? errorId("scholarUrl") : undefined
              }
            />
            {fieldErrors.scholarUrl && (
              <p
                id={errorId("scholarUrl")}
                className="mt-1 text-xs text-danger-300"
              >
                {fieldErrors.scholarUrl}
              </p>
            )}
          </div>
        </div>

        <div>
          <Input
            id={fieldId("skillsText")}
            name="skillsText"
            label="Skills (comma-separated)"
            placeholder="e.g. VLSI, SystemVerilog, Python, Next.js"
            value={values.skillsText}
            onChange={(e) => setField("skillsText", e.target.value)}
            error={fieldErrors.skillsText}
          />
          {fieldErrors.skillsText && (
            <p className="mt-1 text-xs text-danger-300">
              {fieldErrors.skillsText}
            </p>
          )}
        </div>

        <div>
          <Input
            id={fieldId("experience")}
            name="experience"
            label="Experience"
            multiline
            rows={3}
            placeholder="Briefly describe your research, internships, or industry roles"
            value={values.experience}
            onChange={(e) => setField("experience", e.target.value)}
            error={fieldErrors.experience}
          />
          {fieldErrors.experience && (
            <p className="mt-1 text-xs text-danger-300">
              {fieldErrors.experience}
            </p>
          )}
        </div>
      </fieldset>

      <ProfileExtendedEditor
        state={extended}
        onChange={(next) => {
          setExtended(next);
          setFormError(null);
          setSuccessMessage(null);
        }}
      />

      <div className="flex flex-col gap-3 border-t border-neutral-600/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {formError && (
            <div
              role="alert"
              className="flex flex-col gap-1.5 rounded-2xl border border-danger-400/60 bg-danger-800/20 px-4 py-2.5 text-sm text-danger-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-danger-300"
                />
                <span>{formError}</span>
              </div>
              {conflictDetected && onConflictRecover && (
                <button
                  type="button"
                  onClick={onConflictRecover}
                  className="self-start text-xs font-semibold text-accent-200 underline underline-offset-2 hover:text-accent-100 cursor-pointer"
                >
                  View existing profile
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
          {onSkip && (
            <Button
              type="button"
              variant="outlined"
              intent="primary"
              disabled={isSubmitting}
              onClick={onSkip}
              className="min-h-11 rounded-xl"
            >
              Finish Later
            </Button>
          )}
          {onCancel && (
            <Button
              type="button"
              variant="outlined"
              intent="primary"
              disabled={isSubmitting}
              onClick={onCancel}
              className="min-h-11 rounded-xl"
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            variant="solid"
            intent="accent"
            disabled={isSubmitting || isReadingCv || !hasChanges}
            className="min-h-11 rounded-xl bg-action-accent px-5 font-semibold text-on-action hover:bg-action-accent-hover disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
                Saving…
              </span>
            ) : (
              (submitLabel ??
              (mode === "create" ? "Save Profile" : "Save Changes"))
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
