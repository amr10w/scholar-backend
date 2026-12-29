import { z } from "zod";
import {
  isValidUniversityEmail,
  UNIVERSITY_EMAIL_ERROR_MESSAGE,
} from "@/src/lib/university-email";
import type {
  FieldCondition,
  FieldDefinition,
  PublicRegistrationSchema,
  RegistrationStepId,
  SubFieldDefinition,
} from "./register.types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function evaluateCondition(
  condition: FieldCondition | undefined,
  values: Record<string, unknown>,
): boolean {
  if (!condition) return true;
  const actual = values[condition.field];
  return condition.in.includes(actual as string | boolean);
}

export function isFieldVisible(
  field: Pick<FieldDefinition, "visibleWhen" | "section">,
  values: Record<string, unknown>,
  sectionsById?: Map<string, { visibleWhen?: FieldCondition }>,
): boolean {
  const section = sectionsById?.get(field.section);
  if (section?.visibleWhen && !evaluateCondition(section.visibleWhen, values)) {
    return false;
  }
  return evaluateCondition(field.visibleWhen, values);
}

export function isFieldRequired(
  field: Pick<FieldDefinition, "required" | "requiredWhen">,
  values: Record<string, unknown>,
): boolean {
  if (field.required) return true;
  if (field.requiredWhen) return evaluateCondition(field.requiredWhen, values);
  return false;
}

function validateScalarValue(
  field: Pick<
    FieldDefinition | SubFieldDefinition,
    "name" | "label" | "type" | "options" | "validation"
  >,
  rawValue: unknown,
  required: boolean,
  ctx: z.RefinementCtx,
  path: (string | number)[],
  allowedDependentOptions?: string[],
): unknown {
  const rules = field.validation ?? {};

  if (field.type === "boolean") {
    const boolVal = Boolean(rawValue);
    if ((required || rules.mustBeTrue) && !boolVal) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} is required.`,
      });
    }
    return boolVal;
  }

  if (field.type === "tags" || field.type === "multi-select") {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
      if (required) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `${field.label} is required.`,
        });
      }
      return [];
    }
    if (!Array.isArray(rawValue)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} must be a list.`,
      });
      return [];
    }
    const maxItems = rules.maxItems ?? 30;
    const itemMaxLength = rules.itemMaxLength ?? 80;
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const item of rawValue) {
      if (typeof item !== "string") {
        ctx.addIssue({
          code: "custom",
          path,
          message: `${field.label} items must be text.`,
        });
        return cleaned;
      }
      const trimmed = item.trim();
      if (!trimmed) continue;
      if (trimmed.length > itemMaxLength) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `Each ${field.label} item must be ${itemMaxLength} characters or fewer.`,
        });
        return cleaned;
      }
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push(trimmed);
      }
    }
    if (cleaned.length > maxItems) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} may have at most ${maxItems} items.`,
      });
    }
    if (required && cleaned.length < (rules.minItems ?? 1)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} is required.`,
      });
    }
    if (field.type === "multi-select" && field.options?.length) {
      const allowed = new Set(field.options.map((o) => o.value));
      for (const item of cleaned) {
        if (!allowed.has(item)) {
          ctx.addIssue({
            code: "custom",
            path,
            message: `${field.label} contains an invalid selection.`,
          });
          break;
        }
      }
    }
    return cleaned;
  }

  if (field.type === "year" || field.type === "number") {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
      if (required) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `${field.label} is required.`,
        });
      }
      return null;
    }
    const num =
      typeof rawValue === "number"
        ? rawValue
        : typeof rawValue === "string" && rawValue.trim() !== ""
          ? Number(rawValue.trim())
          : Number.NaN;
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} must be a whole number.`,
      });
      return null;
    }
    if (rules.min !== undefined && num < rules.min) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} must be at least ${rules.min}.`,
      });
    }
    if (rules.max !== undefined && num > rules.max) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} must be at most ${rules.max}.`,
      });
    }
    return num;
  }

  if (rawValue === undefined || rawValue === null) {
    if (required) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} is required.`,
      });
    }
    return null;
  }
  if (typeof rawValue !== "string") {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${field.label} must be text.`,
    });
    return null;
  }

  const val = field.type === "password" ? rawValue : rawValue.trim();
  if (!val) {
    if (required) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${field.label} is required.`,
      });
    }
    return null;
  }

  if (rules.minLength !== undefined && val.length < rules.minLength) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${field.label} must be at least ${rules.minLength} characters.`,
    });
  }
  const maxLen = rules.maxLength ?? (field.type === "textarea" ? 2000 : 300);
  if (val.length > maxLen) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${field.label} must be ${maxLen} characters or fewer.`,
    });
  }

  if (field.type === "email" && !EMAIL_REGEX.test(val)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `Please enter a valid ${field.label.toLowerCase()}.`,
    });
  } else if (
    field.type === "email" &&
    rules.universityEmail &&
    !isValidUniversityEmail(val)
  ) {
    ctx.addIssue({
      code: "custom",
      path,
      message: UNIVERSITY_EMAIL_ERROR_MESSAGE,
    });
  }

  if (field.type === "url" && !isValidHttpUrl(val)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${field.label} must start with http:// or https://.`,
    });
  }

  if (field.type === "month" && !MONTH_REGEX.test(val)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${field.label} must be in YYYY-MM format.`,
    });
  }

  if (field.type === "select" && field.options?.length) {
    const allowed = new Set(field.options.map((o) => o.value));
    if (!allowed.has(val)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `Please select a valid ${field.label.toLowerCase()}.`,
      });
    }
  }

  if (
    field.type === "governorate" &&
    allowedDependentOptions &&
    allowedDependentOptions.length > 0 &&
    !allowedDependentOptions.includes(val)
  ) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `Please select a valid ${field.label.toLowerCase()}.`,
    });
  }

  if (rules.pattern) {
    const regex = new RegExp(rules.pattern);
    if (!regex.test(val)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: rules.patternMessage ?? `${field.label} format is invalid.`,
      });
    }
  }

  return val;
}

export function compileRegistrationStepSchema(
  config: Pick<PublicRegistrationSchema, "sections" | "fields">,
  step: RegistrationStepId,
) {
  const stepFields = config.fields.filter((f) => f.step === step);
  const allowedKeys = new Set(stepFields.map((f) => f.name));
  const sectionsById = new Map(config.sections.map((s) => [s.id, s]));

  return z.record(z.string(), z.unknown()).superRefine((input, ctx) => {
    for (const key of Object.keys(input)) {
      if (!allowedKeys.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `Unknown field: ${key}.`,
        });
      }
    }

    for (const field of stepFields) {
      if (!isFieldVisible(field, input, sectionsById)) continue;

      const required = isFieldRequired(field, input);
      const rawValue = input[field.name];

      if (field.type === "repeatable-group") {
        const maxItems = field.validation?.maxItems ?? 10;
        const minItems = required ? (field.validation?.minItems ?? 1) : 0;

        if (rawValue === undefined || rawValue === null) {
          if (minItems > 0) {
            ctx.addIssue({
              code: "custom",
              path: [field.name],
              message: `Please add at least ${minItems} ${field.itemLabel?.toLowerCase() ?? "entry"}.`,
            });
          }
          continue;
        }

        if (!Array.isArray(rawValue)) {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: `${field.label} must be a list.`,
          });
          continue;
        }

        if (rawValue.length > maxItems) {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: `${field.label} may have at most ${maxItems} entries.`,
          });
          continue;
        }

        const subFields = field.subFields ?? [];
        const allowedSubKeys = new Set(subFields.map((sf) => sf.name));

        const nonEmptyRows: Array<{
          row: Record<string, unknown>;
          idx: number;
        }> = [];
        rawValue.forEach((item, idx) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            ctx.addIssue({
              code: "custom",
              path: [field.name, idx],
              message: `Invalid ${field.itemLabel?.toLowerCase() ?? "entry"}.`,
            });
            return;
          }
          const rowObj = item as Record<string, unknown>;
          for (const subKey of Object.keys(rowObj)) {
            if (!allowedSubKeys.has(subKey)) {
              ctx.addIssue({
                code: "custom",
                path: [field.name, idx, subKey],
                message: `Unknown field: ${subKey}.`,
              });
            }
          }
          const hasAnyValue = subFields.some((sf) => {
            const v = rowObj[sf.name];
            if (sf.type === "boolean") return false;
            if (Array.isArray(v)) return v.length > 0;
            return typeof v === "string" ? v.trim().length > 0 : v != null;
          });
          if (hasAnyValue || required) {
            nonEmptyRows.push({ row: rowObj, idx });
          }
        });

        if (nonEmptyRows.length < minItems) {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: `Please add at least ${minItems} ${field.itemLabel?.toLowerCase() ?? "entry"}.`,
          });
        }

        for (const { row, idx } of nonEmptyRows) {
          for (const sf of subFields) {
            if (!evaluateCondition(sf.visibleWhen, row)) continue;
            const sfRequired =
              Boolean(sf.required) ||
              (sf.requiredWhen
                ? evaluateCondition(sf.requiredWhen, row)
                : false);
            validateScalarValue(sf, row[sf.name], sfRequired, ctx, [
              field.name,
              idx,
              sf.name,
            ]);
          }
        }
        continue;
      }

      let allowedDep: string[] | undefined;
      if (
        field.type === "governorate" &&
        field.dependsOn &&
        field.dependentOptions
      ) {
        const parentVal = input[field.dependsOn];
        if (typeof parentVal === "string" && field.dependentOptions[parentVal]) {
          allowedDep = field.dependentOptions[parentVal].map((o) => o.value);
        }
      }

      validateScalarValue(
        field,
        rawValue,
        required,
        ctx,
        [field.name],
        allowedDep,
      );

      if (field.validation?.matchesField) {
        const targetVal = input[field.validation.matchesField];
        if (rawValue !== targetVal) {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: `${field.label} must match ${field.validation.matchesField}.`,
          });
        }
      }
    }
  });
}

export function buildStepDefaults(
  config: PublicRegistrationSchema,
  step: RegistrationStepId,
): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const field of config.fields) {
    if (field.step !== step) continue;
    if (field.defaultValue !== undefined) {
      defaults[field.name] = Array.isArray(field.defaultValue)
        ? [...field.defaultValue]
        : field.defaultValue;
    } else if (field.type === "boolean") {
      defaults[field.name] = false;
    } else if (field.type === "tags" || field.type === "multi-select") {
      defaults[field.name] = [];
    } else if (field.type === "repeatable-group") {
      defaults[field.name] = [];
    } else {
      defaults[field.name] = "";
    }
  }
  return defaults;
}

export function buildEmptyGroupRow(
  field: FieldDefinition,
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const sf of field.subFields ?? []) {
    if (sf.defaultValue !== undefined) {
      row[sf.name] = Array.isArray(sf.defaultValue)
        ? [...sf.defaultValue]
        : sf.defaultValue;
    } else if (sf.type === "boolean") {
      row[sf.name] = false;
    } else if (sf.type === "tags" || sf.type === "multi-select") {
      row[sf.name] = [];
    } else {
      row[sf.name] = "";
    }
  }
  return row;
}
