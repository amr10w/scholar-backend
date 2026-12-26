import { Member } from "./about.type";
import { avatarTone } from "@/src/features/research/researchers/researcher.utils";
import BookOpenPageIcon from "@iconify-react/mdi/book-open-page-variant-outline";
import CalendarOutlineIcon from "@iconify-react/mdi/calendar-outline";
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

export default function TeamCard({
  id,
  name,
  role,
  linkedinUrl,
  githubUrl,
  scholarUrl,
  university,
  department,
  graduationYear,
}: Member) {
  const details = [
    ...(university
      ? [{ icon: SchoolIcon, label: "University", value: university }]
      : []),
    ...(department
      ? [{ icon: BookOpenPageIcon, label: "Department", value: department }]
      : []),
    ...(graduationYear
      ? [
          {
            icon: CalendarOutlineIcon,
            label: "Graduation year",
            value: `Class of ${graduationYear}`,
          },
        ]
      : []),
  ];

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
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-bold tracking-normal text-neutral-50 ${avatarTone(id)}`}
        >
          {getInitials(name)}
        </span>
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

      {/* details */}
      {details.length > 0 ? (
        <ul className="space-y-1.5 text-sm leading-relaxed text-neutral-200">
          {details.map(({ icon: Icon, label, value }) => (
            <li key={label} className="flex items-start gap-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-accent-400" />
              <span className="wrap-break-word">{value}</span>
            </li>
          ))}
        </ul>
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
