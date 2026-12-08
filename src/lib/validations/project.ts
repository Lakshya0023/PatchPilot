import { z } from "zod";

export const projectStatusEnum = z.enum([
  "active",
  "in_review",
  "on_hold",
  "archived",
]);

export const projectEnvironmentEnum = z.enum([
  "production",
  "staging",
  "development",
  "internal",
]);

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(120, "Project name must be under 120 characters"),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be under 2000 characters")
    .default(""),
  status: projectStatusEnum.default("active"),
  environment: projectEnvironmentEnum.default("production"),
  repository_url: z
    .string()
    .trim()
    .url("Repository URL must be a valid https:// or http:// URL")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "Repository URL must use http or https protocol"
    )
    .optional()
    .or(z.literal("")),
  owner_id: z.string().uuid("Invalid owner identifier").nullable().optional(),
});

export const updateProjectSchema = createProjectSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  "At least one field must be provided for update"
);

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
