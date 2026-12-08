import { z } from "zod";

export const MAX_SNIPPET_CHARS = 200_000;

export const startScanSchema = z
  .object({
    project_id: z.string().uuid("Select a valid project"),
    mode: z.enum(["repository", "snippet"]),
    run_dependencies: z.boolean().default(true),
    run_ai_review: z.boolean().default(true),
    snippet: z
      .object({
        filename: z
          .string()
          .trim()
          .max(200, "File name must be under 200 characters")
          .regex(/^[\w./@+-]*$/, "File name may only contain letters, numbers, dots, dashes, slashes and underscores")
          .default(""),
        code: z
          .string()
          .min(1, "Paste some code to scan")
          .max(MAX_SNIPPET_CHARS, `Code must be under ${MAX_SNIPPET_CHARS.toLocaleString()} characters`),
      })
      .optional(),
  })
  .refine((v) => v.run_dependencies || v.run_ai_review, {
    message: "Enable at least one scanner",
    path: ["run_ai_review"],
  })
  .refine((v) => v.mode !== "snippet" || Boolean(v.snippet?.code.trim()), {
    message: "Paste some code to scan",
    path: ["snippet", "code"],
  });

export type StartScanInput = z.infer<typeof startScanSchema>;
