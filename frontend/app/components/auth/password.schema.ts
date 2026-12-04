import * as z from "zod";

export const forgotPasswordSchema = z.object({
  email: z.email("Please enter a valid email address"),
});

// Same limits the backend (better-auth) enforces.
export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .max(128, "Use at most 128 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
