import { Member } from "./about.type";
import GithubIcon from "@iconify-react/mdi/github";
import LinkedinIcon from "@iconify-react/mdi/linkedin";
import SchoolIcon from "@iconify-react/mdi/school-outline";

const formatUrl = (url: string) =>
  /^https?:\/\//i.test(url) ? url : `https://${url}`;

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

const formatEducation = ({
  university,
  department,
  graduationYear,
}: Pick<Member, "university" | "department" | "graduationYear">) =>
  [university, department, graduationYear ? `Class of ${graduationYear}` : null]
    .filter(Boolean)
    .join(" · ");

export default function TeamCard({
  name,
  role,
  linkedinUrl,
  githubUrl,
  scholarUrl,
  university,
  department,
  graduationYear,
}: Member) {
  const education = formatEducation({
    university,
    department,
    graduationYear,
  });

  const links = [
    ...(linkedinUrl
      ? [
          {
            href: formatUrl(linkedinUrl),
            label: `${name} on LinkedIn`,
            Icon: LinkedinIcon,
          },
        ]
      : []),
    ...(githubUrl
      ? [
          {
            href: formatUrl(githubUrl),
            label: `${name} on GitHub`,
            Icon: GithubIcon,
          },
        ]
      : []),
    ...(scholarUrl
      ? [
          {
            href: formatUrl(scholarUrl),
            label: `${name} on Google Scholar`,
            Icon: SchoolIcon,
          },
        ]
      : []),
  ];

  return (
    <article
      aria-label={name}
      className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border border-primary-300/60 bg-brand-gradient p-4 transition-all duration-200 hover:border-accent-300/80 hover:shadow-[0_0_14px_rgba(112,181,223,0.28)]"
    >
      {/* identity */}
      <div className="flex min-w-0 items-start gap-3">
        <div className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-radial from-[#5ABDB4] from-20% via-[#43978F] via-40% to-[#085B53] to-70% shadow-sm">
          <span className="text-lg font-bold text-accent-100">
            {getInitials(name)}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="wrap-break-word text-lg font-semibold leading-snug text-neutral-50">
            {name}
          </h4>
          {role ? (
            <p className="mt-1 wrap-break-word text-sm font-medium capitalize text-accent-300">
              {role}
            </p>
          ) : null}
        </div>
      </div>

      {/* education */}
      {education ? (
        <p className="flex items-start gap-1.5 text-sm leading-relaxed text-neutral-200">
          <SchoolIcon className="mt-0.5 size-4 shrink-0 text-accent-400" />
          <span className="wrap-break-word">{education}</span>
        </p>
      ) : null}

      {/* links */}
      {links.length > 0 ? (
        <div className="mt-auto flex items-center gap-2 pt-1">
          {links.map(({ href, label, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-primary-300/40 bg-overlay/5 text-accent-200 transition-colors hover:border-accent-300 hover:bg-overlay/10 hover:text-accent-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200"
            >
              <Icon className="size-5" />
            </a>
          ))}
        </div>
      ) : null}
    </article>
  );
}
