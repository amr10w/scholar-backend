import { Member } from "./about.type";
import GithubIcon from "@iconify-react/mdi/github";
import LinkedinIcon from "@iconify-react/mdi/linkedin";
import SchoolIcon from "@iconify-react/mdi/school-outline";

const formatUrl = (url: string) =>
  /^https?:\/\//i.test(url) ? url : `https://${url}`;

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
    <div className="flex items-center justify-between gap-3 border-b-2 border-b-neutral-300 p-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Avatar */}
        <div className="w-12.5 h-12.5 p-2.5 rounded-full bg-radial from-[#5ABDB4] from-20% via-[#43978F]via-40% to-[#085B53] to-70% relative shrink-0">
          <span className="absolute inset-0 flex items-center justify-center text-accent-200 font-semibold text-xl">
            {name.charAt(0).toUpperCase()}
            {name.charAt(1).toUpperCase()}
          </span>
        </div>
        {/* content */}
        <div className="min-w-0">
          <h4 className="truncate font-medium text-xl text-accent-200 capitalize">
            {name}
          </h4>
          {role ? (
            <p className="truncate font-semibold text-accent-400 capitalize text-base">
              {role}
            </p>
          ) : null}
          {education ? (
            <p className="truncate text-sm text-neutral-200">{education}</p>
          ) : null}
        </div>
      </div>
      {links.length > 0 ? (
        <div className="flex shrink-0 items-center gap-1">
          {links.map(({ href, label, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="transition-colors hover:text-accent-200"
            >
              <Icon className="w-7 text-accent-200" />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
