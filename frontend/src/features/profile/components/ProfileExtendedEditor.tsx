"use client";

import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/src/components/ui/InputField/Input";
import {
  inputVariants,
  labelVariants,
} from "@/src/components/ui/InputField/input.style";
import type {
  ProfileCourseEntry,
  ProfileExperienceEntry,
  ProfileGraduationProject,
  ProfileInternshipEntry,
  ProfilePersonalProjectEntry,
  ProfilePostgraduateResearch,
  ProfileTrainingInfo,
} from "../profile.type";

export interface ExtendedProfileState {
  experienceEntries: ProfileExperienceEntry[];
  itiTraining: ProfileTrainingInfo;
  ntiTraining: ProfileTrainingInfo;
  internships: ProfileInternshipEntry[];
  courses: ProfileCourseEntry[];
  personalProjects: ProfilePersonalProjectEntry[];
  graduationProject: ProfileGraduationProject;
  postgraduateResearch: ProfilePostgraduateResearch;
}

interface ProfileExtendedEditorProps {
  state: ExtendedProfileState;
  onChange: (next: ExtendedProfileState) => void;
}

function ThemedSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="w-full font-main">
      <div className="relative">
        <select
          id={id}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputVariants({
            variant: "default",
            hasLabel: true,
            size: "md",
            width: "full",
            className: "cursor-pointer",
          })}
        >
          {options.map((opt) => (
            <option
              key={opt.value || "empty"}
              value={opt.value}
              className="bg-surface text-neutral-50"
            >
              {opt.label}
            </option>
          ))}
        </select>
        <label htmlFor={id} className={labelVariants({ variant: "default" })}>
          {label}
        </label>
      </div>
    </div>
  );
}

export default function ProfileExtendedEditor({
  state,
  onChange,
}: ProfileExtendedEditorProps) {
  const update = <K extends keyof ExtendedProfileState>(
    key: K,
    value: ExtendedProfileState[K],
  ) => {
    onChange({ ...state, [key]: value });
  };

  const masters = state.postgraduateResearch.masters ?? { active: false };
  const phd = state.postgraduateResearch.phd ?? { active: false };

  return (
    <div className="space-y-6">
      {/* Structured Work Experience */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Structured Work Experience
        </legend>
        {state.experienceEntries.map((entry, idx) => (
          <div
            key={idx}
            className="space-y-4 rounded-2xl border border-primary-300/30 bg-surface/60 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary-200">
                Position #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.filter((_, i) => i !== idx),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-danger-400/40 px-2.5 py-1 text-xs text-danger-300 hover:bg-danger-800/20 cursor-pointer"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Company Name"
                aria-label={`Experience ${idx + 1} Company`}
                placeholder="e.g. Siemens EDA"
                value={entry.company}
                onChange={(e) =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.map((row, i) =>
                      i === idx ? { ...row, company: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                label="Job Title / Position"
                aria-label={`Experience ${idx + 1} Title`}
                placeholder="e.g. Digital Verification Engineer"
                value={entry.title}
                onChange={(e) =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.map((row, i) =>
                      i === idx ? { ...row, title: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="Start Date"
                aria-label={`Experience ${idx + 1} Start Date`}
                value={entry.startDate ?? ""}
                onChange={(e) =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.map((row, i) =>
                      i === idx
                        ? { ...row, startDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="End Date"
                aria-label={`Experience ${idx + 1} End Date`}
                disabled={Boolean(entry.stillWorking)}
                value={entry.stillWorking ? "" : (entry.endDate ?? "")}
                onChange={(e) =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.map((row, i) =>
                      i === idx
                        ? { ...row, endDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-neutral-200">
              <input
                type="checkbox"
                checked={Boolean(entry.stillWorking)}
                onChange={(e) =>
                  update(
                    "experienceEntries",
                    state.experienceEntries.map((row, i) =>
                      i === idx
                        ? {
                            ...row,
                            stillWorking: e.target.checked,
                            endDate: e.target.checked ? undefined : row.endDate,
                          }
                        : row,
                    ),
                  )
                }
                className="accent-action-accent"
              />
              Still working here
            </label>
          </div>
        ))}
        {state.experienceEntries.length < 10 && (
          <button
            type="button"
            onClick={() =>
              update("experienceEntries", [
                ...state.experienceEntries,
                { company: "", title: "", stillWorking: true },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary-300/60 px-3.5 py-2 text-xs font-medium text-primary-200 transition-colors hover:border-primary-200 hover:bg-primary-500/10 cursor-pointer"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add Work Experience
          </button>
        )}
      </fieldset>

      {/* ITI & NTI Training */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          National Training (ITI / NTI)
        </legend>

        <div className="space-y-3 rounded-2xl border border-primary-300/30 bg-surface/60 p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-100">
            <input
              type="checkbox"
              checked={Boolean(state.itiTraining.active)}
              onChange={(e) =>
                update("itiTraining", {
                  ...state.itiTraining,
                  active: e.target.checked,
                })
              }
              className="accent-action-accent"
            />
            Took ITI Training
          </label>
          {state.itiTraining.active && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="ITI Track Name"
                aria-label="ITI Track Name"
                placeholder="e.g. Digital IC Design"
                value={state.itiTraining.track ?? ""}
                onChange={(e) =>
                  update("itiTraining", {
                    ...state.itiTraining,
                    track: e.target.value,
                  })
                }
              />
              <Input
                type="month"
                label="ITI Start Date"
                aria-label="ITI Start Date"
                value={state.itiTraining.startDate ?? ""}
                onChange={(e) =>
                  update("itiTraining", {
                    ...state.itiTraining,
                    startDate: e.target.value || undefined,
                  })
                }
              />
              <Input
                type="month"
                label="ITI End Date"
                aria-label="ITI End Date"
                value={state.itiTraining.endDate ?? ""}
                onChange={(e) =>
                  update("itiTraining", {
                    ...state.itiTraining,
                    endDate: e.target.value || undefined,
                  })
                }
              />
            </div>
          )}

          <div className="border-t border-primary-300/20 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-100">
              <input
                type="checkbox"
                checked={Boolean(state.ntiTraining.active)}
                onChange={(e) =>
                  update("ntiTraining", {
                    ...state.ntiTraining,
                    active: e.target.checked,
                  })
                }
                className="accent-action-accent"
              />
              Took NTI Training
            </label>
          </div>
          {state.ntiTraining.active && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="NTI Track Name"
                aria-label="NTI Track Name"
                placeholder="e.g. Deep Learning & Computer Vision"
                value={state.ntiTraining.track ?? ""}
                onChange={(e) =>
                  update("ntiTraining", {
                    ...state.ntiTraining,
                    track: e.target.value,
                  })
                }
              />
              <Input
                type="month"
                label="NTI Start Date"
                aria-label="NTI Start Date"
                value={state.ntiTraining.startDate ?? ""}
                onChange={(e) =>
                  update("ntiTraining", {
                    ...state.ntiTraining,
                    startDate: e.target.value || undefined,
                  })
                }
              />
              <Input
                type="month"
                label="NTI End Date"
                aria-label="NTI End Date"
                value={state.ntiTraining.endDate ?? ""}
                onChange={(e) =>
                  update("ntiTraining", {
                    ...state.ntiTraining,
                    endDate: e.target.value || undefined,
                  })
                }
              />
            </div>
          )}
        </div>
      </fieldset>

      {/* Internships */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Internships
        </legend>
        {state.internships.map((item, idx) => (
          <div
            key={idx}
            className="space-y-4 rounded-2xl border border-primary-300/30 bg-surface/60 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary-200">
                Internship #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  update(
                    "internships",
                    state.internships.filter((_, i) => i !== idx),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-danger-400/40 px-2.5 py-1 text-xs text-danger-300 hover:bg-danger-800/20 cursor-pointer"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Company Name"
                aria-label={`Internship ${idx + 1} Company`}
                placeholder="e.g. STMicroelectronics"
                value={item.companyName}
                onChange={(e) =>
                  update(
                    "internships",
                    state.internships.map((row, i) =>
                      i === idx ? { ...row, companyName: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                label="Domain"
                aria-label={`Internship ${idx + 1} Domain`}
                placeholder="e.g. VLSI"
                value={item.domain ?? ""}
                onChange={(e) =>
                  update(
                    "internships",
                    state.internships.map((row, i) =>
                      i === idx ? { ...row, domain: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="Start Date"
                aria-label={`Internship ${idx + 1} Start Date`}
                value={item.startDate ?? ""}
                onChange={(e) =>
                  update(
                    "internships",
                    state.internships.map((row, i) =>
                      i === idx
                        ? { ...row, startDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="End Date"
                aria-label={`Internship ${idx + 1} End Date`}
                value={item.endDate ?? ""}
                onChange={(e) =>
                  update(
                    "internships",
                    state.internships.map((row, i) =>
                      i === idx
                        ? { ...row, endDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
              <div className="sm:col-span-2">
                <Input
                  label="Supervisor Name"
                  aria-label={`Internship ${idx + 1} Supervisor`}
                  placeholder="Optional"
                  value={item.supervisorName ?? ""}
                  onChange={(e) =>
                    update(
                      "internships",
                      state.internships.map((row, i) =>
                        i === idx
                          ? { ...row, supervisorName: e.target.value }
                          : row,
                      ),
                    )
                  }
                />
              </div>
            </div>
          </div>
        ))}
        {state.internships.length < 10 && (
          <button
            type="button"
            onClick={() =>
              update("internships", [...state.internships, { companyName: "" }])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary-300/60 px-3.5 py-2 text-xs font-medium text-primary-200 transition-colors hover:border-primary-200 hover:bg-primary-500/10 cursor-pointer"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add Internship
          </button>
        )}
      </fieldset>

      {/* Courses & Learning */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Courses &amp; Learning
        </legend>
        {state.courses.map((course, idx) => (
          <div
            key={idx}
            className="space-y-4 rounded-2xl border border-primary-300/30 bg-surface/60 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary-200">
                Course #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  update(
                    "courses",
                    state.courses.filter((_, i) => i !== idx),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-danger-400/40 px-2.5 py-1 text-xs text-danger-300 hover:bg-danger-800/20 cursor-pointer"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Course Name"
                aria-label={`Course ${idx + 1} Name`}
                placeholder="e.g. Digital IC Design"
                value={course.courseName}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx ? { ...row, courseName: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                label="Platform / Provider"
                aria-label={`Course ${idx + 1} Platform`}
                placeholder="e.g. Coursera, Udemy"
                value={course.platform ?? ""}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx ? { ...row, platform: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="Start Date"
                aria-label={`Course ${idx + 1} Start Date`}
                value={course.startDate ?? ""}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx
                        ? { ...row, startDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
              <Input
                type="month"
                label="End Date"
                aria-label={`Course ${idx + 1} End Date`}
                value={course.endDate ?? ""}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx
                        ? { ...row, endDate: e.target.value || undefined }
                        : row,
                    ),
                  )
                }
              />
              <Input
                label="Domain"
                aria-label={`Course ${idx + 1} Domain`}
                placeholder="e.g. VLSI"
                value={course.domain ?? ""}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx ? { ...row, domain: e.target.value } : row,
                    ),
                  )
                }
              />
              <Input
                type="url"
                label="GitHub Repo"
                aria-label={`Course ${idx + 1} GitHub URL`}
                placeholder="https://github.com/..."
                value={course.githubUrl ?? ""}
                onChange={(e) =>
                  update(
                    "courses",
                    state.courses.map((row, i) =>
                      i === idx ? { ...row, githubUrl: e.target.value } : row,
                    ),
                  )
                }
              />
              <div className="sm:col-span-2">
                <Input
                  multiline
                  rows={2}
                  label="Details"
                  aria-label={`Course ${idx + 1} Details`}
                  placeholder="Optional details"
                  value={course.details ?? ""}
                  onChange={(e) =>
                    update(
                      "courses",
                      state.courses.map((row, i) =>
                        i === idx ? { ...row, details: e.target.value } : row,
                      ),
                    )
                  }
                />
              </div>
            </div>
          </div>
        ))}
        {state.courses.length < 10 && (
          <button
            type="button"
            onClick={() =>
              update("courses", [...state.courses, { courseName: "" }])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary-300/60 px-3.5 py-2 text-xs font-medium text-primary-200 transition-colors hover:border-primary-200 hover:bg-primary-500/10 cursor-pointer"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add Course
          </button>
        )}
      </fieldset>

      {/* Personal Projects */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Personal Projects
        </legend>
        {state.personalProjects.map((proj, idx) => (
          <div
            key={idx}
            className="space-y-4 rounded-2xl border border-primary-300/30 bg-surface/60 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary-200">
                Project #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  update(
                    "personalProjects",
                    state.personalProjects.filter((_, i) => i !== idx),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-danger-400/40 px-2.5 py-1 text-xs text-danger-300 hover:bg-danger-800/20 cursor-pointer"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Project Title"
                aria-label={`Project ${idx + 1} Title`}
                placeholder="e.g. RISC-V Core"
                value={proj.projectTitle}
                onChange={(e) =>
                  update(
                    "personalProjects",
                    state.personalProjects.map((row, i) =>
                      i === idx
                        ? { ...row, projectTitle: e.target.value }
                        : row,
                    ),
                  )
                }
              />
              <Input
                label="Domain"
                aria-label={`Project ${idx + 1} Domain`}
                placeholder="e.g. Computer Architecture"
                value={proj.domain ?? ""}
                onChange={(e) =>
                  update(
                    "personalProjects",
                    state.personalProjects.map((row, i) =>
                      i === idx ? { ...row, domain: e.target.value } : row,
                    ),
                  )
                }
              />
              <div className="sm:col-span-2">
                <Input
                  type="url"
                  label="GitHub Repo"
                  aria-label={`Project ${idx + 1} GitHub URL`}
                  placeholder="https://github.com/..."
                  value={proj.githubUrl ?? ""}
                  onChange={(e) =>
                    update(
                      "personalProjects",
                      state.personalProjects.map((row, i) =>
                        i === idx ? { ...row, githubUrl: e.target.value } : row,
                      ),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  multiline
                  rows={2}
                  label="Project Details"
                  aria-label={`Project ${idx + 1} Details`}
                  placeholder="Describe your project"
                  value={proj.details ?? ""}
                  onChange={(e) =>
                    update(
                      "personalProjects",
                      state.personalProjects.map((row, i) =>
                        i === idx ? { ...row, details: e.target.value } : row,
                      ),
                    )
                  }
                />
              </div>
            </div>
          </div>
        ))}
        {state.personalProjects.length < 10 && (
          <button
            type="button"
            onClick={() =>
              update("personalProjects", [
                ...state.personalProjects,
                { projectTitle: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary-300/60 px-3.5 py-2 text-xs font-medium text-primary-200 transition-colors hover:border-primary-200 hover:bg-primary-500/10 cursor-pointer"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add Project
          </button>
        )}
      </fieldset>

      {/* Graduation Project */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Graduation Project
        </legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Project Title"
            aria-label="Graduation Project Title"
            placeholder="e.g. Low-Power AI Accelerator"
            value={state.graduationProject.title ?? ""}
            onChange={(e) =>
              update("graduationProject", {
                ...state.graduationProject,
                title: e.target.value,
              })
            }
          />
          <Input
            label="Project Domain"
            aria-label="Graduation Project Domain"
            placeholder="e.g. VLSI, AI, Embedded"
            value={state.graduationProject.domain ?? ""}
            onChange={(e) =>
              update("graduationProject", {
                ...state.graduationProject,
                domain: e.target.value,
              })
            }
          />
          <Input
            label="Supervisor 1 Name"
            aria-label="Graduation Project Supervisor 1"
            placeholder="e.g. Dr. Ahmed Hassan"
            value={state.graduationProject.supervisor1 ?? ""}
            onChange={(e) =>
              update("graduationProject", {
                ...state.graduationProject,
                supervisor1: e.target.value,
              })
            }
          />
          <Input
            type="url"
            label="GitHub / Drive Link"
            aria-label="Graduation Project Link"
            placeholder="https://..."
            value={state.graduationProject.link ?? ""}
            onChange={(e) =>
              update("graduationProject", {
                ...state.graduationProject,
                link: e.target.value,
              })
            }
          />
          <div className="sm:col-span-2">
            <Input
              multiline
              rows={2}
              label="Project Details"
              aria-label="Graduation Project Details"
              placeholder="Max 500 characters"
              maxLength={500}
              value={state.graduationProject.details ?? ""}
              onChange={(e) =>
                update("graduationProject", {
                  ...state.graduationProject,
                  details: e.target.value,
                })
              }
            />
          </div>
        </div>
      </fieldset>

      {/* Postgraduate Research */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold tracking-wide text-primary-200 uppercase">
          Postgraduate Research
        </legend>

        <div className="space-y-4 rounded-2xl border border-primary-300/30 bg-surface/60 p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-100">
            <input
              type="checkbox"
              checked={Boolean(masters.active)}
              onChange={(e) =>
                update("postgraduateResearch", {
                  ...state.postgraduateResearch,
                  masters: { ...masters, active: e.target.checked },
                })
              }
              className="accent-action-accent"
            />
            Master&apos;s Degree
          </label>
          {masters.active && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Thesis Topic Title"
                aria-label="Master's Thesis Title"
                value={masters.thesisTitle ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    masters: { ...masters, thesisTitle: e.target.value },
                  })
                }
              />
              <ThemedSelect
                id="profile-masters-status"
                label="Master's Status"
                value={masters.status ?? ""}
                onChange={(val) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    masters: {
                      ...masters,
                      status: val as "" | "in_progress" | "completed",
                    },
                  })
                }
                options={[
                  { value: "", label: "Select status" },
                  { value: "in_progress", label: "In Progress" },
                  { value: "completed", label: "Completed" },
                ]}
              />
              <Input
                label="University"
                aria-label="Master's University"
                value={masters.university ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    masters: { ...masters, university: e.target.value },
                  })
                }
              />
              <Input
                label="Department"
                aria-label="Master's Department"
                value={masters.department ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    masters: { ...masters, department: e.target.value },
                  })
                }
              />
            </div>
          )}

          <div className="border-t border-primary-300/20 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-100">
              <input
                type="checkbox"
                checked={Boolean(phd.active)}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    phd: { ...phd, active: e.target.checked },
                  })
                }
                className="accent-action-accent"
              />
              PhD
            </label>
          </div>
          {phd.active && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Thesis Topic Title"
                aria-label="PhD Thesis Title"
                value={phd.thesisTitle ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    phd: { ...phd, thesisTitle: e.target.value },
                  })
                }
              />
              <ThemedSelect
                id="profile-phd-status"
                label="PhD Status"
                value={phd.status ?? ""}
                onChange={(val) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    phd: {
                      ...phd,
                      status: val as "" | "in_progress" | "completed",
                    },
                  })
                }
                options={[
                  { value: "", label: "Select status" },
                  { value: "in_progress", label: "In Progress" },
                  { value: "completed", label: "Completed" },
                ]}
              />
              <Input
                label="University"
                aria-label="PhD University"
                value={phd.university ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    phd: { ...phd, university: e.target.value },
                  })
                }
              />
              <Input
                label="Department"
                aria-label="PhD Department"
                value={phd.department ?? ""}
                onChange={(e) =>
                  update("postgraduateResearch", {
                    ...state.postgraduateResearch,
                    phd: { ...phd, department: e.target.value },
                  })
                }
              />
            </div>
          )}
        </div>
      </fieldset>
    </div>
  );
}
