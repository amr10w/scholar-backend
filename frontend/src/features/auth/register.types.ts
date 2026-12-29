export type RegistrationStepId = 1 | 2;

export type RegistrationFieldType =
  | "text"
  | "email"
  | "password"
  | "select"
  | "multi-select"
  | "country"
  | "governorate"
  | "year"
  | "number"
  | "month"
  | "url"
  | "textarea"
  | "boolean"
  | "tags"
  | "repeatable-group";

export interface FieldOption {
  value: string;
  label: string;
  description?: string;
}

export interface FieldCondition {
  field: string;
  in: Array<string | boolean>;
}

export interface FieldValidationRules {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  minItems?: number;
  maxItems?: number;
  itemMaxLength?: number;
  pattern?: string;
  patternMessage?: string;
  matchesField?: string;
  mustBeTrue?: boolean;
  universityEmail?: boolean;
}

export interface SubFieldDefinition {
  name: string;
  label: string;
  type: Exclude<RegistrationFieldType, "repeatable-group" | "password">;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  requiredWhen?: FieldCondition;
  visibleWhen?: FieldCondition;
  options?: FieldOption[];
  suggestions?: string[];
  defaultValue?: string | number | boolean | string[];
  validation?: FieldValidationRules;
}

export interface FieldDefinition {
  name: string;
  step: RegistrationStepId;
  section: string;
  type: RegistrationFieldType;
  label: string;
  placeholder?: string;
  helpText?: string;
  autoComplete?: string;
  required?: boolean;
  requiredWhen?: FieldCondition;
  visibleWhen?: FieldCondition;
  dependsOn?: string;
  dependentOptions?: Record<string, FieldOption[]>;
  options?: FieldOption[];
  suggestions?: string[];
  defaultValue?:
    | string
    | number
    | boolean
    | string[]
    | Record<string, unknown>[];
  validation?: FieldValidationRules;
  itemLabel?: string;
  addLabel?: string;
  subFields?: SubFieldDefinition[];
  autoFillFrom?: string;
}

export interface SectionDefinition {
  id: string;
  step: RegistrationStepId;
  title: string;
  subtitle?: string;
  oldStepRef?: string;
  visibleWhen?: FieldCondition;
}

export interface PublicRegistrationSchema {
  schemaVersion: string;
  steps: Array<{
    id: RegistrationStepId;
    title: string;
    subtitle: string;
  }>;
  sections: SectionDefinition[];
  fields: FieldDefinition[];
}
