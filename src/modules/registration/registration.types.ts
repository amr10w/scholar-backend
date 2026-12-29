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

export type ProfileColumnName =
	| "firstName"
	| "lastName"
	| "gender"
	| "country"
	| "governorate"
	| "university"
	| "faculty"
	| "department"
	| "graduationYear"
	| "linkedinUrl"
	| "githubUrl"
	| "scholarUrl"
	| "skills"
	| "experience"
	| "accountType"
	| "universityEmail"
	| "graduationProject"
	| "postgraduateResearch"
	| "itiTraining"
	| "ntiTraining"
	| "internships"
	| "courses"
	| "personalProjects"
	| "extraData";

export type PersistenceTarget =
	| { kind: "auth"; key: "email" | "password" }
	| { kind: "transient" }
	| { kind: "column"; column: ProfileColumnName }
	| {
			kind: "json";
			column:
				| "graduationProject"
				| "postgraduateResearch"
				| "itiTraining"
				| "ntiTraining"
				| "extraData";
			key: string;
			nestedGroup?: "masters" | "phd";
	  };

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
	defaultValue?: string | number | boolean | string[] | Record<string, unknown>[];
	validation?: FieldValidationRules;
	/** For repeatable-group fields */
	itemLabel?: string;
	addLabel?: string;
	subFields?: SubFieldDefinition[];
	/** Auto-fill from another field if empty */
	autoFillFrom?: string;
	persistence: PersistenceTarget;
}

export interface SectionDefinition {
	id: string;
	step: RegistrationStepId;
	title: string;
	subtitle?: string;
	oldStepRef?: string;
	visibleWhen?: FieldCondition;
}

export interface RegistrationSchemaConfig {
	schemaVersion: string;
	steps: Array<{
		id: RegistrationStepId;
		title: string;
		subtitle: string;
	}>;
	sections: SectionDefinition[];
	fields: FieldDefinition[];
}

export interface PublicRegistrationSchema {
	schemaVersion: string;
	steps: RegistrationSchemaConfig["steps"];
	sections: SectionDefinition[];
	fields: Array<Omit<FieldDefinition, "persistence">>;
}
