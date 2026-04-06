import { ZodError, ZodSchema } from "zod";

type ValidationResult<T> = { success: true; data: T } | { success: false; errors: { field: string; message: string }[] };

export function validate<T>(schema: ZodSchema<T>, input: unknown): ValidationResult<T> {
  try {
    return { success: true, data: schema.parse(input) };
  } catch (err) {
    if (err instanceof ZodError) {
      return { success: false, errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })) };
    }
    throw err;
  }
}
