import { ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

/** Pill-shaped native select; highlights itself while a non-empty value is chosen. */
const Select = ({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
}) => (
  <div className="relative">
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full appearance-none cursor-pointer rounded-full border bg-neutral-900 py-1.5 pr-8 pl-3 text-sm tracking-normal outline-none transition-colors focus-visible:border-accent-300 ${
        value ? "border-accent-300 text-accent-200" : "border-neutral-500 text-neutral-100"
      }`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-neutral-200" />
  </div>
);

export default Select;
