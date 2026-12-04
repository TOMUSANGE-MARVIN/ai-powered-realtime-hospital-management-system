import type { Route } from "../+types/root";
import { Mail } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import type z from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { forgotPasswordSchema } from "@/components/auth/password.schema";
import { CustomInput } from "@/components/global/CustomInput";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Forgot password" }];
}

type FormValues = z.infer<typeof forgotPasswordSchema>;

const ForgotPassword = () => {
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const form = useForm<FormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const isSending = form.formState.isSubmitting;

  const onSubmit = async ({ email }: FormValues) => {
    setError("");
    const { error } = await authClient.requestPasswordReset({ email });
    if (error) {
      setError(error.message || "Something went wrong. Please try again.");
      return;
    }
    setSentTo(email);
  };

  return (
    <AuthCard
      title={sentTo ? "Check your email" : "Forgot your password?"}
      subtitle={
        sentTo
          ? `If an account exists for ${sentTo}, we've sent it a link to choose a new password. The link expires in 1 hour.`
          : "Enter your email and we'll send you a link to choose a new one."
      }
    >
      {!sentTo && (
        <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
          {error && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          )}
          <CustomInput
            control={form.control}
            name="email"
            label="Email Address"
            placeholder="name@hospital.com"
            type="email"
            startIcon={<Mail size={18} />}
          />
          <Button
            type="submit"
            disabled={isSending}
            className="w-full rounded-2xl py-6 font-bold text-base"
          >
            {isSending ? "Sending..." : "Send reset link"}
          </Button>
        </form>
      )}
      <p className="text-center mt-6">
        <Link to="/login" className="text-sm font-bold text-blue-600">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
};

export default ForgotPassword;
