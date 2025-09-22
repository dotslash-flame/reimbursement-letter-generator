import { z } from "zod";

const EnvSchema = z.object({
  // Optional auth vars are not validated here to avoid blocking local dev; Auth.js will error if missing
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  NEXTAUTH_SECRET: z.string().optional(),
  ALLOWED_GOOGLE_DOMAIN: z.string().optional(),
  // Google Drive upload target folder (the authenticated user must have write access)
  GOOGLE_DRIVE_FOLDER_ID: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Missing/invalid env vars:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
