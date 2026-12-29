"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Input } from "@/src/components/ui/InputField/Input";
import type {
  FieldDefinition,
  SubFieldDefinition,
} from "../register.types";
import {
  buildEmptyGroupRow,
  evaluateCondition,
} from "../register-compiler";

interface DynamicFieldRendererProps {
  field: FieldDefinition;
  value: unknown;
  allValues: Record<string, unknown>;
  error?: string;
  fieldErrors?: Record<string, string>;
  required: boolean;
  idPrefix: string;
  onChange: (nextValue: unknown) => void;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-primary-300/35 bg-neutral-800/80 px-3.5 py-2.5 text-sm text-neutral-50 placeholder:text-neutral-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200";

const ERROR_BORDER_CLASS = "border-danger-400";

function FieldLabel({
  htmlFor,
  label,
  required,
  helpText,
}: {
  htmlFor?: string;
  label: string;
  required: boolean;
  helpText?: string;
}) {
  return (
    <div className="mb-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-neutral-100"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-accent-300">
            *
          </span>
        )}
      </label>
      {helpText && (
        <p className="mt-0.5 text-xs text-neutral-300">{helpText}</p>
      )}
    </div>
  );
}

function TagsInputControl({
  id,
  label,
  required,
  helpText,
  placeholder,
  value,
  suggestions,
  maxItems = 30,
  error,
  onChange,
}: {
  id: string;
  label: string;
  required: boolean;
  helpText?: string;
  placeholder?: string;
  value: string[];
  suggestions?: string[];
  maxItems?: number;
  error?: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const errId = error ? `${id}-error` : undefined;

  const addTag = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (value.length >= maxItems) return;
    if (value.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return;
    onChange([...value, cleaned]);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(draft.replace(/,/g, ""));
      setDraft("");
    }
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
  };

  const remainingSuggestions = (suggestions ?? []).filter(
    (s) => !value.some((t) => t.toLowerCase() === s.toLowerCase()),
  );

  return (
    <div>
      <FieldLabel
        htmlFor={id}
        label={label}
        required={required}
        helpText={helpText}
      />
      <div
        className={`flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border bg-neutral-800/80 px-3 py-2 ${
          error ? ERROR_BORDER_CLASS : "border-primary-300/35"
        }`}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full border border-primary-300/40 bg-primary-500/20 px-2.5 py-0.5 text-xs font-medium text-primary-100"
          >
            {tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => removeTag(tag)}
              className="rounded-full p-0.5 text-primary-200 hover:text-neutral-50 focus-visible:outline-2 focus-visible:outline-accent-200"
            >
              <X aria-hidden="true" className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) {
              addTag(draft);
              setDraft("");
            }
          }}
          placeholder={placeholder ?? "Type and press Enter"}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          className="min-w-28 flex-1 bg-transparent text-sm text-neutral-50 placeholder:text-neutral-300 focus:outline-none"
        />
      </div>

      {remainingSuggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {remainingSuggestions.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => addTag(chip)}
              disabled={value.length >= maxItems}
              className="rounded-full border border-primary-300/30 bg-neutral-700/60 px-2.5 py-1 text-xs text-neutral-200 transition-colors hover:border-primary-300 hover:text-neutral-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent-200"
            >
              + {chip}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
          {error}
        </p>
      )}
    </div>
  );
}

function SubFieldControl({
  subField,
  value,
  rowIndex,
  parentName,
  idPrefix,
  error,
  onChange,
}: {
  subField: SubFieldDefinition;
  value: unknown;
  rowIndex: number;
  parentName: string;
  idPrefix: string;
  error?: string;
  onChange: (next: unknown) => void;
}) {
  const id = `${idPrefix}-${parentName}-${rowIndex}-${subField.name}`;
  const errId = error ? `${id}-error` : undefined;
  const required = Boolean(subField.required);

  if (subField.type === "boolean") {
    const active = Boolean(value);
    return (
      <div>
        <span className="mb-1.5 block text-sm font-medium text-neutral-100">
          {subField.label}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={active}
            onClick={() => onChange(true)}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-200 ${
              active
                ? "border-primary-300 bg-action-primary text-on-action"
                : "border-primary-300/30 bg-neutral-800/70 text-neutral-200 hover:border-primary-300/60"
            }`}
          >
            Yes
          </button>
          <button
            type="button"
            aria-pressed={!active}
            onClick={() => onChange(false)}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-200 ${
              !active
                ? "border-primary-300 bg-action-primary text-on-action"
                : "border-primary-300/30 bg-neutral-800/70 text-neutral-200 hover:border-primary-300/60"
            }`}
          >
            No
          </button>
        </div>
      </div>
    );
  }

  if (subField.type === "tags") {
    return (
      <TagsInputControl
        id={id}
        label={subField.label}
        required={required}
        helpText={subField.helpText}
        placeholder={subField.placeholder}
        value={Array.isArray(value) ? (value as string[]) : []}
        suggestions={subField.suggestions}
        maxItems={subField.validation?.maxItems ?? 20}
        error={error}
        onChange={onChange}
      />
    );
  }

  if (subField.type === "textarea") {
    const strVal = typeof value === "string" ? value : "";
    return (
      <div>
        <FieldLabel
          htmlFor={id}
          label={subField.label}
          required={required}
          helpText={subField.helpText}
        />
        <textarea
          id={id}
          name={`${parentName}[${rowIndex}].${subField.name}`}
          rows={3}
          maxLength={subField.validation?.maxLength}
          placeholder={subField.placeholder}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
        />
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  const inputType =
    subField.type === "email"
      ? "email"
      : subField.type === "url"
        ? "url"
        : subField.type === "month"
          ? "month"
          : subField.type === "year" || subField.type === "number"
            ? "number"
            : "text";

  return (
    <div>
      <FieldLabel
        htmlFor={id}
        label={subField.label}
        required={required}
        helpText={subField.helpText}
      />
      <input
        id={id}
        name={`${parentName}[${rowIndex}].${subField.name}`}
        type={inputType}
        placeholder={subField.placeholder}
        value={value === null || value === undefined ? "" : String(value)}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        required={required}
        className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
      />
      {error && (
        <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
          {error}
        </p>
      )}
    </div>
  );
}

export default function DynamicFieldRenderer({
  field,
  value,
  allValues,
  error,
  fieldErrors,
  required,
  idPrefix,
  onChange,
}: DynamicFieldRendererProps) {
  const id = `${idPrefix}-${field.name}`;
  const errId = error ? `${id}-error` : undefined;

  // Password and Step 1 Email fields use the shared NEXUS Input primitive so all Step 1 controls match
  if (field.type === "password" || (field.type === "email" && field.step === 1)) {
    return (
      <div>
        <Input
          id={id}
          label={field.label}
          name={field.name}
          autoComplete={field.autoComplete}
          placeholder={field.placeholder}
          type={field.type === "password" ? "password" : "email"}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          error={error}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          required={required}
        />
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Card-style select when options have descriptions (e.g. accountType)
  if (
    field.type === "select" &&
    field.options?.some((o) => Boolean(o.description))
  ) {
    const selected = typeof value === "string" ? value : "";
    return (
      <div>
        <span className="mb-2 block text-sm font-medium text-neutral-100">
          {field.label}
          {required && (
            <span aria-hidden="true" className="ml-1 text-accent-300">
              *
            </span>
          )}
        </span>
        <div
          id={id}
          role="radiogroup"
          aria-label={field.label}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          className="grid gap-3 sm:grid-cols-3"
        >
          {field.options.map((opt) => {
            const isSelected = selected === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange(opt.value)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200 ${
                  isSelected
                    ? "border-primary-200 bg-primary-500/20"
                    : "border-primary-300/25 bg-neutral-700/60 hover:border-primary-300/50 hover:bg-neutral-600/70"
                }`}
              >
                <span className="text-base font-semibold text-neutral-50">
                  {opt.label}
                </span>
                {opt.description && (
                  <span className="mt-1 text-xs text-neutral-200">
                    {opt.description}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {error && (
          <p id={errId} role="alert" className="mt-1.5 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Standard select or country select
  if (field.type === "select" || field.type === "country") {
    const strVal = typeof value === "string" ? value : "";
    return (
      <div>
        <FieldLabel
          htmlFor={id}
          label={field.label}
          required={required}
          helpText={field.helpText}
        />
        <select
          id={id}
          name={field.name}
          autoComplete={field.autoComplete}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          required={required}
          className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
        >
          <option value="">{field.placeholder ?? "Select an option"}</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Dependent governorate: select when parent has options, free-text otherwise
  if (field.type === "governorate") {
    const parentVal = field.dependsOn ? allValues[field.dependsOn] : undefined;
    const depOptions =
      typeof parentVal === "string" && field.dependentOptions?.[parentVal]
        ? field.dependentOptions[parentVal]
        : null;
    const strVal = typeof value === "string" ? value : "";

    return (
      <div>
        <FieldLabel
          htmlFor={id}
          label={field.label}
          required={required}
          helpText={field.helpText}
        />
        {depOptions ? (
          <select
            id={id}
            name={field.name}
            autoComplete={field.autoComplete}
            value={strVal}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={errId}
            required={required}
            className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
          >
            <option value="">Select governorate</option>
            {depOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id}
            name={field.name}
            type="text"
            autoComplete={field.autoComplete}
            placeholder={field.placeholder}
            value={strVal}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={errId}
            required={required}
            className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
          />
        )}
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Multi-select checkbox pills
  if (field.type === "multi-select") {
    const selected = Array.isArray(value) ? (value as string[]) : [];
    const toggle = (optVal: string) => {
      if (selected.includes(optVal)) {
        onChange(selected.filter((v) => v !== optVal));
      } else {
        onChange([...selected, optVal]);
      }
    };
    return (
      <div>
        <FieldLabel
          label={field.label}
          required={required}
          helpText={field.helpText}
        />
        <div
          id={id}
          className="flex flex-wrap gap-2"
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
        >
          {(field.options ?? []).map((opt) => {
            const active = selected.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(opt.value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-200 ${
                  active
                    ? "border-primary-200 bg-action-primary text-on-action"
                    : "border-primary-300/35 bg-neutral-800/70 text-neutral-200 hover:border-primary-300"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Boolean: checkbox when mustBeTrue (terms), Yes/No toggle otherwise
  if (field.type === "boolean") {
    const boolVal = Boolean(value);
    if (field.validation?.mustBeTrue) {
      return (
        <div>
          <label
            htmlFor={id}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-primary-300/25 bg-neutral-800/50 p-3.5 text-sm text-neutral-100"
          >
            <input
              id={id}
              name={field.name}
              type="checkbox"
              checked={boolVal}
              onChange={(e) => onChange(e.target.checked)}
              aria-invalid={Boolean(error)}
              aria-describedby={errId}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-action-accent focus-visible:outline-2 focus-visible:outline-accent-200"
            />
            <span>
              {field.label}
              {required && (
                <span aria-hidden="true" className="ml-1 text-accent-300">
                  *
                </span>
              )}
            </span>
          </label>
          {error && (
            <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
              {error}
            </p>
          )}
        </div>
      );
    }

    return (
      <div>
        <span className="mb-1.5 block text-sm font-medium text-neutral-100">
          {field.label}
        </span>
        <div id={id} className="flex max-w-xs gap-2">
          <button
            type="button"
            aria-pressed={boolVal}
            onClick={() => onChange(true)}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-200 ${
              boolVal
                ? "border-primary-200 bg-action-primary text-on-action"
                : "border-primary-300/30 bg-neutral-800/70 text-neutral-200 hover:border-primary-300/60"
            }`}
          >
            Yes
          </button>
          <button
            type="button"
            aria-pressed={!boolVal}
            onClick={() => onChange(false)}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-200 ${
              !boolVal
                ? "border-primary-200 bg-action-primary text-on-action"
                : "border-primary-300/30 bg-neutral-800/70 text-neutral-200 hover:border-primary-300/60"
            }`}
          >
            No
          </button>
        </div>
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Tags
  if (field.type === "tags") {
    return (
      <TagsInputControl
        id={id}
        label={field.label}
        required={required}
        helpText={field.helpText}
        placeholder={field.placeholder}
        value={Array.isArray(value) ? (value as string[]) : []}
        suggestions={field.suggestions}
        maxItems={field.validation?.maxItems ?? 30}
        error={error}
        onChange={onChange}
      />
    );
  }

  // Textarea
  if (field.type === "textarea") {
    const strVal = typeof value === "string" ? value : "";
    const maxLen = field.validation?.maxLength;
    return (
      <div>
        <FieldLabel
          htmlFor={id}
          label={field.label}
          required={required}
          helpText={field.helpText}
        />
        <textarea
          id={id}
          name={field.name}
          rows={4}
          maxLength={maxLen}
          placeholder={field.placeholder}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={errId}
          required={required}
          className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
        />
        {maxLen && (
          <p className="mt-1 text-right text-xs text-neutral-300">
            {strVal.length} / {maxLen}
          </p>
        )}
        {error && (
          <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Repeatable Group
  if (field.type === "repeatable-group") {
    const rows = Array.isArray(value)
      ? (value as Record<string, unknown>[])
      : [];
    const maxItems = field.validation?.maxItems ?? 10;
    const itemLabel = field.itemLabel ?? "Entry";

    const addRow = () => {
      if (rows.length >= maxItems) return;
      onChange([...rows, buildEmptyGroupRow(field)]);
    };

    const removeRow = (index: number) => {
      onChange(rows.filter((_, idx) => idx !== index));
    };

    const updateSubField = (index: number, subName: string, nextVal: unknown) => {
      const nextRows = rows.map((row, idx) =>
        idx === index ? { ...row, [subName]: nextVal } : row,
      );
      onChange(nextRows);
    };

    return (
      <div id={id} className="space-y-3">
        <div className="flex items-center justify-between">
          <FieldLabel
            label={field.label}
            required={required}
            helpText={field.helpText}
          />
          <span className="text-xs text-neutral-300">
            {rows.length} / {maxItems}
          </span>
        </div>

        {rows.map((row, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-primary-300/30 bg-neutral-800/60 p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-primary-300/20 pb-2">
              <span className="text-sm font-semibold text-primary-100">
                {itemLabel} #{idx + 1}
              </span>
              <button
                type="button"
                aria-label={`Remove ${itemLabel} ${idx + 1}`}
                onClick={() => removeRow(idx)}
                className="inline-flex items-center gap-1 rounded-lg border border-danger-400/40 px-2.5 py-1 text-xs font-medium text-danger-300 hover:bg-danger-800/20 focus-visible:outline-2 focus-visible:outline-accent-200"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(field.subFields ?? []).map((sf) => {
                if (!evaluateCondition(sf.visibleWhen, row)) return null;
                const subError =
                  fieldErrors?.[`${field.name}.${idx}.${sf.name}`];
                const fullWidth =
                  sf.type === "textarea" || sf.type === "tags";
                return (
                  <div
                    key={sf.name}
                    className={fullWidth ? "sm:col-span-2" : ""}
                  >
                    <SubFieldControl
                      subField={sf}
                      value={row[sf.name]}
                      rowIndex={idx}
                      parentName={field.name}
                      idPrefix={idPrefix}
                      error={subError}
                      onChange={(next) => updateSubField(idx, sf.name, next)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {rows.length < maxItems && (
          <button
            type="button"
            onClick={addRow}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary-300/50 bg-transparent px-4 py-2.5 text-sm font-medium text-primary-200 transition-colors hover:border-primary-200 hover:bg-primary-500/10 focus-visible:outline-2 focus-visible:outline-accent-200"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {field.addLabel ?? `Add ${itemLabel}`}
          </button>
        )}

        {error && (
          <p id={errId} role="alert" className="text-xs text-danger-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Default scalar inputs: text, email, url, year, number, month
  const inputType =
    field.type === "email"
      ? "email"
      : field.type === "url"
        ? "url"
        : field.type === "month"
          ? "month"
          : field.type === "year" || field.type === "number"
            ? "number"
            : "text";

  return (
    <div>
      <FieldLabel
        htmlFor={id}
        label={field.label}
        required={required}
        helpText={field.helpText}
      />
      <input
        id={id}
        name={field.name}
        type={inputType}
        autoComplete={field.autoComplete}
        placeholder={field.placeholder}
        min={field.validation?.min}
        max={field.validation?.max}
        value={value === null || value === undefined ? "" : String(value)}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        required={required}
        className={`${INPUT_CLASS} ${error ? ERROR_BORDER_CLASS : ""}`}
      />
      {error && (
        <p id={errId} role="alert" className="mt-1 text-xs text-danger-300">
          {error}
        </p>
      )}
    </div>
  );
}
