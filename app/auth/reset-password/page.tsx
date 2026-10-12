"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Loader2, ArrowLeft, Eye, EyeOff, Check } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Label } from "@/components/ui/primitives/label";
import { cn } from "@/lib/utils";
import { AuthShell } from "@/components/ui/auth/auth-shell";
import { PasswordInput } from "@/components/ui/auth/password-input-2";
import { AuthInput, AuthPrimaryButton, AuthGhostButton, authInputClass } from "@/components/ui/auth/auth-kit";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[0-9]/, "Password must contain at least 1 number")
      .regex(/[a-z]/, "Password must contain at least 1 lowercase letter")
      .regex(/[A-Z]/, "Password must contain at least 1 uppercase letter")
      .regex(/[!-\/:-@[-`{-~]/, "Password must contain at least 1 special character"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const token = searchParams.get("token");
  const email = searchParams.get("email");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  React.useEffect(() => {
    if (!token || !email) {
      toast.error("Invalid or missing reset token");
    }
  }, [token, email]);

  const onSubmit = async (data: ResetPasswordFormValues) => {
    if (!token || !email) {
      toast.error("Invalid or missing reset token");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email, newPassword: data.password }),
      });

      const result = await response.json();

      if (response.ok) {
        setIsSuccess(true);
        toast.success("Password reset successful!");
        setTimeout(() => {
          router.push("/auth?success=password-reset");
        }, 2000);
      } else {
        toast.error(result.message || "Failed to reset password");
      }
    } catch (error) {
      console.error("Reset password error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!token || !email) {
    return (
      <main className="relative min-h-screen overflow-hidden">
        <AuthShell
          title="Invalid reset link"
          description="This password reset link is invalid or has expired."
          badge={undefined}
          sideContent={undefined}
        >
          <div className="space-y-3 text-center">
            <p className="text-sm text-white/50">Please request a new password reset link.</p>
            <Link href="/auth/forgot-password">
              <AuthGhostButton type="button" className="border border-white/10">
                Request new link
              </AuthGhostButton>
            </Link>
            <Link
              href="/auth"
              className="inline-flex items-center text-sm text-white/40 hover:text-white transition-colors"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to sign in
            </Link>
          </div>
        </AuthShell>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <AuthShell
        title="Reset your password"
        description="Enter your new password below."
        badge={undefined}
        sideContent={undefined}
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.32, 0, 0.16, 1] }}
        >
          {isSuccess ? (
            <div className="space-y-4 text-center py-4">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10"
              >
                <Check className="h-6 w-6 text-emerald-400" />
              </motion.div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-white">Password reset successful</h2>
                <p className="text-sm text-white/50">Redirecting to sign in...</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-white/70 text-xs uppercase tracking-wider">
                  New password
                </Label>
                <PasswordInput
                  id="password"
                  placeholder="Enter your new password"
                  disabled={isLoading}
                  inputClassName={cn(authInputClass, "pr-12", errors.password && "border-rose-500/50")}
                  strengthLabel="Strength"
                  showStrengthLabel={false}
                  wrapperClassName="space-y-2.5"
                  {...register("password")}
                />
                {errors.password ? <p className="text-xs text-rose-400">{errors.password.message}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-white/70 text-xs uppercase tracking-wider">
                  Confirm new password
                </Label>
                <div className="relative">
                  <AuthInput
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your new password"
                    disabled={isLoading}
                    invalid={!!errors.confirmPassword}
                    className="pr-10"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword ? (
                  <p className="text-xs text-rose-400">{errors.confirmPassword.message}</p>
                ) : null}
              </div>

              <AuthPrimaryButton type="submit" disabled={isLoading}>
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Resetting...</>
                ) : (
                  "Reset password"
                )}
              </AuthPrimaryButton>

              <div className="text-center">
                <Link
                  href="/auth"
                  className="inline-flex items-center text-sm text-white/40 hover:text-white transition-colors"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to sign in
                </Link>
              </div>
            </form>
          )}
        </motion.div>
      </AuthShell>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="relative min-h-screen overflow-hidden">
          <AuthShell title="Loading..." description="Please wait..." badge={undefined} sideContent={undefined}>
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-white/60" />
            </div>
          </AuthShell>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
