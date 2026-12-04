import type { Route } from "../+types/root";
import { Lock } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import type z from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { resetPasswordSchema } from "@/components/auth/password.schema";
import { CustomInput } from "@/components/global/CustomInput";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Reset password" },
    // The address holds the reset token; never send it on as a referrer.
    { name: "referrer", content: "no-referrer" },
  ];
}

type FormValues = z.infer<typeof resetPasswordSchema>;

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [error, setError] = useState("");
  const [linkExpired, setLinkExpired] = useState(false);
  const [done, setDone] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const isSaving = form.formState.isSubmitting;

  const onSubmit = async ({ password }: FormValues) => {
    setError("");
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token: token!,
    });
    if (error) {
      if (error.code === "INVALID_TOKEN") setLinkExpired(true);
      else setError(error.message || "Something went wrong. Please try again.");
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <AuthCard
        title="Password changed"
        subtitle="Sign in with your new password, here or in the Ask Musawo app."
      >
        <Button asChild className="w-full rounded-2xl py-6 font-bold text-base">
          {/* A full page load, so a session signed out by the reset isn't
              still cached. */}
          <a href="/login">Go to sign in</a>
        </Button>
      </AuthCard>
    );
  }

  if (!token || linkExpired) {
    return (
      <AuthCard
        title="Link not valid"
        subtitle="This reset link has expired or has already been used."
      >
        <Button asChild className="w-full rounded-2xl py-6 font-bold text-base">
          <Link to="/forgot-password">Get a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      subtitle="Use at least 8 characters."
    >
      <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}
        <CustomInput
          control={form.control}
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          startIcon={<Lock size={18} />}
        />
        <CustomInput
          control={form.control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          startIcon={<Lock size={18} />}
        />
        <Button
          type="submit"
          disabled={isSaving}
          className="w-full rounded-2xl py-6 font-bold text-base"
        >
          {isSaving ? "Saving..." : "Save new password"}
        </Button>
      </form>
    </AuthCard>
  );
};

export default ResetPassword;
