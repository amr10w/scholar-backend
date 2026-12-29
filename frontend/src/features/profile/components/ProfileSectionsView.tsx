"use client";

import {
  Award,
  BookOpen,
  Briefcase,
  Code2,
  ExternalLink,
  FolderGit2,
  Microscope,
} from "lucide-react";
import Badge from "@/src/components/ui/Badge/Badge";
import type { UserProfile } from "../profile.type";

function formatDateRange(
  startDate?: string,
  endDate?: string,
  stillWorking?: boolean,
): string | null {
  if (!startDate && !endDate && !stillWorking) return null;
  if (startDate && stillWorking) return `${startDate} – Present`;
  if (startDate && endDate) return `${startDate} – ${endDate}`;
  if (startDate) return `${startDate} – Ongoing`;
  return endDate ?? null;
}

export default function ProfileSectionsView({
  profile,
}: {
  profile: UserProfile;
}) {
  const workEntries = profile.experienceEntries ?? [];
  const internships = profile.internships ?? [];
  const courses = profile.courses ?? [];
  const projects = profile.personalProjects ?? [];
  const hasTraining = Boolean(
    profile.itiTraining?.active || profile.ntiTraining?.active,
  );
  const gp = profile.graduationProject;
  const masters = profile.postgraduateResearch?.masters;
  const phd = profile.postgraduateResearch?.phd;
  const hasPostgrad = Boolean(masters?.active || phd?.active);

  return (
    <>
      {/* Structured Work Experience (or legacy plain-text experience) */}
      {workEntries.length > 0 ? (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <Briefcase aria-hidden="true" className="size-5 text-accent-300" />
            Work Experience
          </h2>
          <div className="space-y-4">
            {workEntries.map((entry, idx) => {
              const range = formatDateRange(
                entry.startDate,
                entry.endDate,
                entry.stillWorking,
              );
              return (
                <div
                  key={`${entry.company}-${entry.title}-${idx}`}
                  className="rounded-2xl border border-primary-300/25 bg-overlay/5 p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-neutral-50">
                      {entry.title || "Role"}
                      {entry.company ? ` · ${entry.company}` : ""}
                    </h3>
                    {range && (
                      <span className="text-xs text-neutral-300">{range}</span>
                    )}
                  </div>
                  {entry.email && (
                    <p className="mt-1 text-xs text-neutral-300">
                      Work Email: {entry.email}
                    </p>
                  )}
                  {entry.domains && entry.domains.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {entry.domains.map((d) => (
                        <Badge key={d} variant="outlined" intent="primary" size="sm">
                          {d}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : profile.experience ? (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-neutral-50">
            <Briefcase aria-hidden="true" className="size-5 text-accent-300" />
            Experience
          </h2>
          <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-neutral-100">
            {profile.experience}
          </p>
        </section>
      ) : null}

      {/* Internships & National Training (ITI / NTI) */}
      {(hasTraining || internships.length > 0) && (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <Award aria-hidden="true" className="size-5 text-accent-300" />
            Internships &amp; National Training
          </h2>
          <div className="space-y-4">
            {hasTraining && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {profile.itiTraining?.active && (
                  <div className="rounded-2xl border border-accent-400/35 bg-accent-700/10 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-accent-200">
                        ITI Training
                      </span>
                      {formatDateRange(
                        profile.itiTraining.startDate,
                        profile.itiTraining.endDate,
                      ) && (
                        <span className="text-xs text-neutral-300">
                          {formatDateRange(
                            profile.itiTraining.startDate,
                            profile.itiTraining.endDate,
                          )}
                        </span>
                      )}
                    </div>
                    {profile.itiTraining.track && (
                      <p className="mt-1 text-sm text-neutral-100">
                        {profile.itiTraining.track}
                      </p>
                    )}
                  </div>
                )}
                {profile.ntiTraining?.active && (
                  <div className="rounded-2xl border border-accent-400/35 bg-accent-700/10 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-accent-200">
                        NTI Training
                      </span>
                      {formatDateRange(
                        profile.ntiTraining.startDate,
                        profile.ntiTraining.endDate,
                      ) && (
                        <span className="text-xs text-neutral-300">
                          {formatDateRange(
                            profile.ntiTraining.startDate,
                            profile.ntiTraining.endDate,
                          )}
                        </span>
                      )}
                    </div>
                    {profile.ntiTraining.track && (
                      <p className="mt-1 text-sm text-neutral-100">
                        {profile.ntiTraining.track}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {internships.length > 0 && (
              <div className="space-y-3">
                {internships.map((item, idx) => {
                  const range = formatDateRange(item.startDate, item.endDate);
                  return (
                    <div
                      key={`${item.companyName}-${idx}`}
                      className="rounded-2xl border border-primary-300/25 bg-overlay/5 p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-neutral-50">
                          {item.companyName || "Internship"}
                        </h3>
                        {range && (
                          <span className="text-xs text-neutral-300">
                            {range}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-200">
                        {item.domain && <span>Domain: {item.domain}</span>}
                        {item.supervisorName && (
                          <span>Supervisor: {item.supervisorName}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Courses & Learning */}
      {courses.length > 0 && (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <BookOpen aria-hidden="true" className="size-5 text-accent-300" />
            Courses &amp; Learning
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {courses.map((course, idx) => {
              const range = formatDateRange(course.startDate, course.endDate);
              return (
                <article
                  key={`${course.courseName}-${idx}`}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-primary-300/25 bg-overlay/5 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-neutral-50">
                        {course.courseName || "Course"}
                      </h3>
                      {range && (
                        <span className="text-xs text-neutral-300">{range}</span>
                      )}
                    </div>
                    {(course.platform || course.domain) && (
                      <p className="mt-1 text-xs text-neutral-200">
                        {[course.platform, course.domain]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {course.projectTitle && (
                      <p className="mt-1.5 text-xs text-primary-200">
                        Project: {course.projectTitle}
                      </p>
                    )}
                    {course.details && (
                      <p className="mt-2 whitespace-pre-line wrap-break-word text-xs leading-relaxed text-neutral-200">
                        {course.details}
                      </p>
                    )}
                  </div>
                  {course.githubUrl && (
                    <a
                      href={course.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex w-fit items-center gap-1 text-xs font-medium text-accent-200 hover:underline"
                    >
                      <span>GitHub Repo</span>
                      <ExternalLink aria-hidden="true" className="size-3" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Personal Projects */}
      {projects.length > 0 && (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <Code2 aria-hidden="true" className="size-5 text-accent-300" />
            Personal Projects
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((proj, idx) => (
              <article
                key={`${proj.projectTitle}-${idx}`}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-primary-300/25 bg-overlay/5 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-neutral-50">
                      {proj.projectTitle || "Project"}
                    </h3>
                    {proj.domain && (
                      <Badge variant="outlined" intent="primary" size="sm">
                        {proj.domain}
                      </Badge>
                    )}
                  </div>
                  {proj.details && (
                    <p className="mt-2 whitespace-pre-line wrap-break-word text-xs leading-relaxed text-neutral-200">
                      {proj.details}
                    </p>
                  )}
                </div>
                {proj.githubUrl && (
                  <a
                    href={proj.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex w-fit items-center gap-1 text-xs font-medium text-accent-200 hover:underline"
                  >
                    <span>GitHub Repo</span>
                    <ExternalLink aria-hidden="true" className="size-3" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Graduation Project */}
      {gp && (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <FolderGit2 aria-hidden="true" className="size-5 text-accent-300" />
            Graduation Project
          </h2>
          <div className="space-y-2 text-sm text-neutral-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-neutral-50">
                {gp.title}
              </h3>
              {gp.domain && (
                <Badge variant="outlined" intent="accent" size="sm">
                  {gp.domain}
                </Badge>
              )}
            </div>
            <p className="text-xs text-neutral-200">
              {[
                gp.university,
                gp.graduationYear ? String(gp.graduationYear) : null,
                gp.peers ? `${gp.peers} peers` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {(gp.supervisor1 || gp.supervisor2) && (
              <p className="text-xs text-neutral-200">
                Supervisors:{" "}
                {[gp.supervisor1, gp.supervisor2].filter(Boolean).join(", ")}
              </p>
            )}
            {gp.sponsored && (
              <p className="text-xs text-accent-200">
                Sponsored by {gp.companyName || "Company"}
                {gp.companyMentor ? ` (Mentor: ${gp.companyMentor})` : ""}
              </p>
            )}
            {gp.details && (
              <p className="mt-2 whitespace-pre-line wrap-break-word text-xs leading-relaxed text-neutral-200">
                {gp.details}
              </p>
            )}
            {gp.link && (
              <a
                href={gp.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent-200 hover:underline"
              >
                <span>Project Link</span>
                <ExternalLink aria-hidden="true" className="size-3" />
              </a>
            )}
          </div>
        </section>
      )}

      {/* Postgraduate Research */}
      {hasPostgrad && (
        <section className="rounded-3xl border border-neutral-500/60 bg-surface/90 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-neutral-50">
            <Microscope aria-hidden="true" className="size-5 text-accent-300" />
            Postgraduate Research
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { label: "Master's Degree", data: masters },
              { label: "PhD", data: phd },
            ].map(({ label, data }) => {
              if (!data?.active) return null;
              return (
                <div
                  key={label}
                  className="rounded-2xl border border-primary-300/25 bg-overlay/5 p-4 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-neutral-50">{label}</h3>
                    {data.status && (
                      <Badge variant="outlined" intent="accent" size="sm">
                        {data.status === "in_progress"
                          ? "In Progress"
                          : "Completed"}
                      </Badge>
                    )}
                  </div>
                  {data.thesisTitle && (
                    <p className="mt-1.5 text-xs font-medium text-neutral-100">
                      {data.thesisTitle}
                    </p>
                  )}
                  {(data.university || data.department) && (
                    <p className="mt-1 text-xs text-neutral-200">
                      {[data.university, data.department]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {data.researchArea && (
                    <p className="mt-1 text-xs text-neutral-300">
                      Area: {data.researchArea}
                    </p>
                  )}
                  {data.keywords && data.keywords.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {data.keywords.map((kw) => (
                        <Badge
                          key={kw}
                          variant="outlined"
                          intent="primary"
                          size="sm"
                        >
                          {kw}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {data.supervisors && data.supervisors.length > 0 && (
                    <p className="mt-2 text-xs text-neutral-200">
                      Supervisors:{" "}
                      {data.supervisors
                        .map((s) =>
                          s.email ? `${s.name ?? ""} (${s.email})`.trim() : s.name,
                        )
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
