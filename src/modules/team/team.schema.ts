import z from "zod";

// Mirrors the TeamMember prisma model. `subTeam` is constrained to the same
// values as the SubTeam enum in the schema.
export const createTeamMemberSchema = z.object({
	fullName: z.string().min(1).max(200),
	university: z.string().max(200).optional(),
	faculty: z.string().max(200).optional(),
	department: z.string().max(200).optional(),
	graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
	subTeam: z.enum([
		"PRODUCT_OPERATIONS",
		"SOFTWARE_ENGINEERING",
		"DATA_ANALYTICS",
		"QUALITY_ASSURANCE",
	]),
	role: z.string().max(100).optional(),
	linkedinUrl: z.url().max(500).optional(),
	githubUrl: z.url().max(500).optional(),
	scholarUrl: z.url().max(500).optional(),
});

// PATCH updates any subset of fields, so every field becomes optional.
export const updateTeamMemberSchema = createTeamMemberSchema.partial();

export const teamIdSchema = z.object({
	id: z.coerce.number().int().positive(),
});

export type CreateTeamMember = z.infer<typeof createTeamMemberSchema>;
export type UpdateTeamMember = z.infer<typeof updateTeamMemberSchema>;
