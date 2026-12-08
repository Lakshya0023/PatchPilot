import { z } from "zod";

export const appRoleEnum = z.enum(["admin", "security_analyst", "developer"]);

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(100, "Organization name must be under 100 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be under 500 characters")
    .default(""),
});

export const addMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid member email address").max(255),
  role: appRoleEnum,
});

export const updateMemberRoleSchema = z.object({
  userId: z.string().uuid("Invalid member user ID"),
  role: appRoleEnum,
});

export const switchOrganizationSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID"),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
