import z from "zod";

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters").optional(),
  email: z.email("Invalid email address").optional(),
  phoneNumber: z.string().min(6, "Phone number must have at least 6 digits").optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
