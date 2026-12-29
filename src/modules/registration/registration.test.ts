import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
	buildRegistrationSchemaConfig,
	REGISTRATION_FIELDS,
	REGISTRATION_SCHEMA_CONFIG,
	toPublicRegistrationSchema,
} from "./registration.config.js";
import { compileRegistrationStepSchema } from "./registration.compiler.js";
import {
	buildProfilePersistencePayload,
	completeRegistrationProfile,
	isAllowedAccountType,
	mapAccountTypeToUserRole,
	StaleSchemaError,
	RegistrationValidationError,
} from "./registration.service.js";
import type { FieldDefinition } from "./registration.types.js";

const fixturesPath = path.resolve(
	"src/modules/registration/registration.parity-fixtures.json",
);
const parityFixtures = JSON.parse(readFileSync(fixturesPath, "utf8")) as {
	step1: Array<{
		name: string;
		payload: Record<string, unknown>;
		valid: boolean;
		errorPaths?: string[];
	}>;
	step2: Array<{
		name: string;
		payload: Record<string, unknown>;
		valid: boolean;
		errorPaths?: string[];
	}>;
};

describe("Registration Canonical Schema & Compiler (Backend)", () => {
	it("serves a public schema without exposing persistence targets or secrets", () => {
		const pub = toPublicRegistrationSchema(REGISTRATION_SCHEMA_CONFIG);
		expect(pub.schemaVersion).toMatch(/^2026\.12\.v1-[a-f0-9]{12}$/);
		expect(pub.steps).toHaveLength(2);
		expect(pub.sections.length).toBeGreaterThanOrEqual(12);
		for (const field of pub.fields) {
			expect("persistence" in field).toBe(false);
		}
	});

	it("matches all shared parity fixtures for Step 1", () => {
		const schema = compileRegistrationStepSchema(REGISTRATION_SCHEMA_CONFIG, 1);
		for (const fx of parityFixtures.step1) {
			const result = schema.safeParse(fx.payload);
			expect(result.success, fx.name).toBe(fx.valid);
			if (!result.success && fx.errorPaths) {
				const paths = result.error.issues.map((i) => i.path.join("."));
				for (const expectedPath of fx.errorPaths) {
					expect(paths, `${fx.name} missing ${expectedPath}`).toContain(
						expectedPath,
					);
				}
			}
		}
	});

	it("matches all shared parity fixtures for Step 2", () => {
		const schema = compileRegistrationStepSchema(REGISTRATION_SCHEMA_CONFIG, 2);
		for (const fx of parityFixtures.step2) {
			const result = schema.safeParse(fx.payload);
			expect(result.success, fx.name).toBe(fx.valid);
			if (!result.success && fx.errorPaths) {
				const paths = result.error.issues.map((i) => i.path.join("."));
				for (const expectedPath of fx.errorPaths) {
					expect(paths, `${fx.name} missing ${expectedPath}`).toContain(
						expectedPath,
					);
				}
			}
		}
	});

	it("enforces oversized input limits (string lengths and max array items)", () => {
		const schema = compileRegistrationStepSchema(REGISTRATION_SCHEMA_CONFIG, 2);
		const tooManySkills = Array.from({ length: 31 }, (_, i) => `Skill${i}`);
		const res = schema.safeParse({
			accountType: "student",
			firstName: "A".repeat(101),
			lastName: "Valid",
			university: "Cairo University",
			faculty: "Engineering",
			department: "ECE",
			graduationYear: 2026,
			linkedinUrl: "https://linkedin.com/in/test",
			skills: tooManySkills,
			agreeToTerms: true,
		});
		expect(res.success).toBe(false);
		if (!res.success) {
			const paths = res.error.issues.map((i) => i.path.join("."));
			expect(paths).toContain("firstName");
			expect(paths).toContain("skills");
		}
	});

	it("strictly allowlists self-service roles and never permits admin", () => {
		expect(isAllowedAccountType("student")).toBe(true);
		expect(isAllowedAccountType("graduate")).toBe(true);
		expect(isAllowedAccountType("industry")).toBe(true);
		expect(isAllowedAccountType("admin")).toBe(false);
		expect(mapAccountTypeToUserRole("student")).toBe("student");
		expect(mapAccountTypeToUserRole("graduate")).toBe("graduate");
		expect(mapAccountTypeToUserRole("industry")).toBe("graduate");
		expect(mapAccountTypeToUserRole("admin")).toBe("student");
	});

	it("automatically propagates a new config-only field through schemaVersion, served schema, validation, and extraData persistence", () => {
		const newField: FieldDefinition = {
			name: "orcidId",
			step: 2,
			section: "online-presence",
			type: "text",
			label: "ORCID iD",
			required: true,
			validation: {
				pattern: "^\\d{4}-\\d{4}-\\d{4}-\\d{3}[\\dX]$",
				patternMessage: "ORCID must match 0000-0000-0000-0000 format.",
			},
			persistence: { kind: "json", column: "extraData", key: "orcidId" },
		};

		const extendedConfig = buildRegistrationSchemaConfig([
			...REGISTRATION_FIELDS,
			newField,
		]);

		// 1. schemaVersion changes automatically
		expect(extendedConfig.schemaVersion).not.toBe(
			REGISTRATION_SCHEMA_CONFIG.schemaVersion,
		);

		// 2. Public schema exposes the new field
		const pub = toPublicRegistrationSchema(extendedConfig);
		expect(pub.fields.some((f) => f.name === "orcidId")).toBe(true);

		// 3. Compiled validator enforces the new required field and pattern
		const validator = compileRegistrationStepSchema(extendedConfig, 2);
		const invalidRes = validator.safeParse({
			accountType: "student",
			firstName: "Nadia",
			lastName: "Mansour",
			university: "Cairo University",
			faculty: "Engineering",
			department: "ECE",
			graduationYear: 2026,
			linkedinUrl: "https://linkedin.com/in/nadia",
			orcidId: "invalid-orcid",
			agreeToTerms: true,
		});
		expect(invalidRes.success).toBe(false);

		const validPayload = {
			accountType: "student",
			firstName: "Nadia",
			lastName: "Mansour",
			university: "Cairo University",
			faculty: "Engineering",
			department: "ECE",
			graduationYear: 2026,
			linkedinUrl: "https://linkedin.com/in/nadia",
			orcidId: "0000-0002-1825-0097",
			agreeToTerms: true,
		};
		const validRes = validator.safeParse(validPayload);
		expect(validRes.success).toBe(true);

		// 4. Persistence mapper writes it to extraData.orcidId with zero controller changes
		const persisted = buildProfilePersistencePayload(
			extendedConfig,
			validPayload,
		);
		expect(
			(persisted.extraData as Record<string, unknown>).orcidId,
		).toBe("0000-0002-1825-0097");
	});

	it("rejects stale schemaVersion with 409 StaleSchemaError containing currentSchema", async () => {
		await expect(
			completeRegistrationProfile("user-1", {
				schemaVersion: "outdated-version",
				data: {},
			}),
		).rejects.toBeInstanceOf(StaleSchemaError);

		try {
			await completeRegistrationProfile("user-1", {
				schemaVersion: "outdated-version",
				data: {},
			});
		} catch (err) {
			expect(err).toBeInstanceOf(StaleSchemaError);
			const resp = (err as StaleSchemaError).toResponse();
			expect(resp.code).toBe("STALE_SCHEMA");
			expect(resp.currentSchema.schemaVersion).toBe(
				REGISTRATION_SCHEMA_CONFIG.schemaVersion,
			);
		}
	});

	it("rejects invalid Step 2 data with 422 RegistrationValidationError and field-level errors", async () => {
		await expect(
			completeRegistrationProfile("user-1", {
				schemaVersion: REGISTRATION_SCHEMA_CONFIG.schemaVersion,
				data: { accountType: "student" },
			}),
		).rejects.toBeInstanceOf(RegistrationValidationError);
	});

	it("accepts ongoing courses with empty/absent endDate, valid YYYY-MM endDate, and rejects malformed endDate like 'Present'", () => {
		const schema = compileRegistrationStepSchema(REGISTRATION_SCHEMA_CONFIG, 2);
		const base = {
			accountType: "student",
			firstName: "Amr",
			lastName: "Wahidi",
			university: "Cairo University",
			faculty: "Engineering",
			department: "ECE",
			graduationYear: 2026,
			linkedinUrl: "https://linkedin.com/in/amr",
			agreeToTerms: true,
		};

		// Ongoing course with absent or empty endDate passes
		expect(
			schema.safeParse({
				...base,
				courses: [
					{ courseName: "Digital IC Design", startDate: "2025-01" },
					{ courseName: "UVM Verification", startDate: "2025-02", endDate: "" },
				],
			}).success,
		).toBe(true);

		// Valid YYYY-MM endDate passes
		expect(
			schema.safeParse({
				...base,
				courses: [
					{
						courseName: "Completed Course",
						startDate: "2024-01",
						endDate: "2024-06",
					},
				],
			}).success,
		).toBe(true);

		// Malformed endDate such as "Present" entered manually is rejected
		const malformed = schema.safeParse({
			...base,
			courses: [
				{
					courseName: "Digital IC Design",
					startDate: "2025-01",
					endDate: "Present",
				},
			],
		});
		expect(malformed.success).toBe(false);
		if (!malformed.success) {
			expect(malformed.error.issues.map((i) => i.path.join("."))).toContain(
				"courses.0.endDate",
			);
		}
	});

	it("validates optional universityEmail against structure and global university domains", () => {
		const schema = compileRegistrationStepSchema(REGISTRATION_SCHEMA_CONFIG, 2);
		const base = {
			accountType: "student",
			firstName: "Amr",
			lastName: "Wahidi",
			university: "Ain Shams University",
			faculty: "Engineering",
			department: "CSE",
			graduationYear: 2027,
			linkedinUrl: "https://linkedin.com/in/amr",
			agreeToTerms: true,
		};

		// Empty/omitted is valid (optional)
		expect(schema.safeParse({ ...base, universityEmail: "" }).success).toBe(
			true,
		);

		// Global university domains pass
		for (const email of [
			"2200429@edu.eng.asu.eg",
			"nadia@cu.edu.eg",
			"alice@mit.edu",
			"bob@ox.ac.uk",
			"carol@tum.de",
			"dave@utoronto.ca",
			"eve@ethz.ch",
		]) {
			expect(
				schema.safeParse({ ...base, universityEmail: email }).success,
				email,
			).toBe(true);
		}

		// Consumer / non-university / structurally invalid emails rejected
		for (const bad of [
			"student@gmail.com",
			"student@yahoo.com",
			"student@outlook.com",
			"student@company.com",
			"not-an-email",
			"a@@mit.edu",
		]) {
			const res = schema.safeParse({ ...base, universityEmail: bad });
			expect(res.success, bad).toBe(false);
			if (!res.success) {
				expect(res.error.issues.map((i) => i.path.join("."))).toContain(
					"universityEmail",
				);
			}
		}
	});
});
