"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Mail, KeyRound, ChevronRight, Check } from "lucide-react";
import { toast } from "sonner";

import { Checkbox } from "@/components/ui/primitives/checkbox";
import { cn } from "@/lib/utils";
import { PasswordInput } from "@/components/ui/auth/password-input-2";
import { signInWithGoogle } from "@/lib/auth-client";
import { loginAction } from "@/lib/auth/actions";
import { rememberNext } from "@/lib/auth/next-path";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useIsMobile } from "@/hooks/use-media-query";
import { AuthBookColumnsStrip } from "@/components/ui/auth/auth-book-columns";
import {
  authFieldStagger,
  authFieldItem,
  authViewTransition,
  AuthHeadline,
  AuthFieldShell,
  AuthInput,
  AuthPrimaryButton,
  AuthGhostButton,
  AuthDivider,
  AuthGoogleButton,
  AuthFootnote,
  ShakeOnError,
  useShakeTrigger,
  OtpBoxInput,
  authInputClass,
  authInvalidClass,
} from "@/components/ui/auth/auth-kit";
import { Spinner } from "@/components/ui/shared/spinner";

enum AuthView {
  SIGN_IN = "sign-in",
  SIGN_UP = "sign-up",
  FORGOT_PASSWORD = "forgot-password",
  OTP_LOGIN = "otp-login",
  RESET_PASSWORD = "reset-password",
}

interface AuthState {
  view: AuthView;
}

interface FormState {
  isLoading: boolean;
  error: string | null;
}

const signInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const signUpSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(50, "Username must be at most 50 characters")
    .regex(/^[a-z0-9_-]+$/, "Only lowercase letters, numbers, underscores, and hyphens"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  // PaperBoxd is 18+. Self-declared, not verified — the same standard most
  // consumer apps use, and the backend re-checks it on register.
  birthday: z
    .string()
    .min(1, "Date of birth is required")
    .refine((value) => {
      const dob = new Date(value);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) return false;
      const eighteenth = new Date(dob);
      eighteenth.setFullYear(eighteenth.getFullYear() + 18);
      return eighteenth <= new Date();
    }, { message: "You must be at least 18 years old to use PaperBoxd" }),
  terms: z
    .boolean()
    .refine((value) => value, {
      message: "You must agree to the terms",
  }),
});

type SignInFormValues = z.infer<typeof signInSchema>;
type SignUpFormValues = z.infer<typeof signUpSchema>;

const otpEmailSchema = z.object({
  email: z.string().email("Invalid email address"),
});

type OTPEmailFormValues = z.infer<typeof otpEmailSchema>;

function Auth({
  className,
  initialView,
  next,
  ...props
}: React.ComponentProps<"div"> & { initialView?: "sign-up"; next?: string }) {
  const [state, setState] = React.useState<AuthState>({
    view: initialView === "sign-up" ? AuthView.SIGN_UP : AuthView.SIGN_IN,
  });

  // Where to land once signed in; any /auth visit without one forgets an old one.
  React.useEffect(() => rememberNext(next), [next]);

  const setView = React.useCallback((view: AuthView) => {
    setState((prev) => ({ ...prev, view }));
  }, []);

  return (
    <div data-slot="auth" className={cn("w-full", className)} {...props}>
      {(state.view === AuthView.SIGN_IN || state.view === AuthView.SIGN_UP) && (
        <div className="cw-seg mb-7" role="tablist" aria-label="Account">
          <span
            className="cw-seg-ind"
            aria-hidden
            style={{ width: "calc((100% - 8px) / 2)", transform: state.view === AuthView.SIGN_UP ? "translateX(100%)" : "none" }}
          />
          <button type="button" role="tab" aria-selected={state.view === AuthView.SIGN_IN} onClick={() => setView(AuthView.SIGN_IN)}>
            Sign in
          </button>
          <button type="button" role="tab" aria-selected={state.view === AuthView.SIGN_UP} onClick={() => setView(AuthView.SIGN_UP)}>
            Create account
          </button>
        </div>
      )}
      <AnimatePresence mode="wait">
        {state.view === AuthView.SIGN_IN && (
          <AuthSignIn
            key="sign-in"
            onSignUp={() => setView(AuthView.SIGN_UP)}
            onForgotPassword={() => setView(AuthView.FORGOT_PASSWORD)}
          />
        )}
        {state.view === AuthView.SIGN_UP && (
          <AuthSignUp key="sign-up" onSignIn={() => setView(AuthView.SIGN_IN)} />
        )}
        {state.view === AuthView.FORGOT_PASSWORD && (
          <ForgotPasswordCard
            key="forgot-password"
            onBack={() => setView(AuthView.SIGN_IN)}
            onOTPLogin={() => setView(AuthView.OTP_LOGIN)}
            onResetPassword={() => setView(AuthView.RESET_PASSWORD)}
          />
        )}
        {state.view === AuthView.OTP_LOGIN && (
          <OTPLoginCard key="otp-login" onBack={() => setView(AuthView.SIGN_IN)} />
        )}
        {state.view === AuthView.RESET_PASSWORD && (
          <ResetPasswordCard key="reset-password" onBack={() => setView(AuthView.SIGN_IN)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function NavigatingOverlay({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <Spinner className="w-8 h-8 text-muted-foreground" />
    </div>
  );
}

// ── Sign in ───────────────────────────────────────────────────────────────

interface AuthSignInProps {
  onSignUp: () => void;
  onForgotPassword: () => void;
}

function AuthSignIn({ onSignUp, onForgotPassword }: AuthSignInProps) {
  const isMobile = useIsMobile();
  const router = useRouter();
  const { setAuthUser } = useAuth();
  const [isNavigating, setIsNavigating] = React.useState(false);
  const [formState, setFormState] = React.useState<FormState>({ isLoading: false, error: null });
  const shakeTrigger = useShakeTrigger(formState.error);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: SignInFormValues) => {
    setFormState({ isLoading: true, error: null });
    try {
      const result = await loginAction(data.email, data.password);

      if (!result.success) {
        const errorMessage = result.error || "Invalid email or password";
        toast.error(errorMessage);
        setFormState({ isLoading: false, error: errorMessage });
        return;
      }

      toast.success("Signed in successfully!");
      if (result.user) setAuthUser(result.user);
      setIsNavigating(true);

      try {
        const response = await fetch("/api/onboarding/status");
        if (response.ok) {
          const data = await response.json();
          let redirectUrl = "/";
          if (!data.hasUsername) redirectUrl = "/choose-username";
          else if (data.isNewUser && !data.completed) redirectUrl = "/onboarding";
          router.push(redirectUrl);
        } else {
          router.push("/");
        }
      } catch {
        router.push("/");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Invalid email or password";
      toast.error(errorMessage);
      setFormState({ isLoading: false, error: errorMessage });
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setFormState({ isLoading: true, error: null });
      await signInWithGoogle();
    } catch {
      const errorMessage = "Failed to sign in with Google";
      toast.error(errorMessage);
      setFormState({ isLoading: false, error: errorMessage });
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <>
      <NavigatingOverlay show={isNavigating} />
      <motion.div key="sign-in" {...authViewTransition}>
        <motion.div initial="hidden" animate="show" variants={authFieldStagger}>
          <AuthHeadline title="Read anything new?" subtitle="Sign in to your account & save it!" />

          {isMobile && (
            <motion.div variants={authFieldItem} className="mb-6 rounded-xl overflow-hidden">
              <AuthBookColumnsStrip />
            </motion.div>
          )}

          <ShakeOnError trigger={shakeTrigger}>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <AuthFieldShell label="Email" htmlFor="email" error={errors.email?.message}>
                <AuthInput
                  id="email"
                  type="email"
                  placeholder="you@paperboxd.com"
                  disabled={formState.isLoading}
                  invalid={!!errors.email}
                  {...register("email")}
                />
              </AuthFieldShell>

              <AuthFieldShell
                label="Password"
                htmlFor="password"
                error={errors.password?.message}
                action={
                  <button
                    type="button"
                    onClick={onForgotPassword}
                    disabled={formState.isLoading}
                    className="text-[11.5px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Forgot?
                  </button>
                }
              >
                <PasswordInput
                  id="password"
                  placeholder="••••••••"
                  disabled={formState.isLoading}
                  inputClassName={cn(authInputClass, "pr-12", errors.password && authInvalidClass)}
                  showChecklist={false}
                  showStrengthLabel={false}
                  showStrengthMeter={false}
                  {...register("password")}
                />
              </AuthFieldShell>

              <AuthPrimaryButton type="submit" disabled={formState.isLoading}>
                {formState.isLoading ? (
                  <><Spinner className="mr-2 h-4 w-4" /> Signing in...</>
                ) : (
                  <><span>Sign in</span><ChevronRight className="h-4 w-4 ml-1" /></>
                )}
              </AuthPrimaryButton>
            </form>
          </ShakeOnError>

          <div className="mt-6 space-y-4">
            <AuthDivider />
            <AuthGoogleButton onClick={handleGoogleSignIn} disabled={formState.isLoading} />
            <AuthFootnote>
              No account?{" "}
              <button
                type="button"
                onClick={onSignUp}
                disabled={formState.isLoading}
                className="font-semibold text-foreground underline-offset-4 hover:underline"
              >
                Create one
              </button>
            </AuthFootnote>
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}

// ── Sign up ───────────────────────────────────────────────────────────────

interface AuthSignUpProps {
  onSignIn: () => void;
}

type RegisterStep = "form" | "verify";

function AuthSignUp({ onSignIn }: AuthSignUpProps) {
  const router = useRouter();
  const { setAuthUser } = useAuth();
  const [step, setStep] = React.useState<RegisterStep>("form");
  const [pendingEmail, setPendingEmail] = React.useState("");
  const [isNavigating, setIsNavigating] = React.useState(false);
  const [formState, setFormState] = React.useState<FormState>({ isLoading: false, error: null });
  const [otpCode, setOtpCode] = React.useState("");
  const [otpError, setOtpError] = React.useState<string | null>(null);
  const isSubmittingRef = React.useRef(false);
  const hasSucceededRef = React.useRef(false);
  const shakeTrigger = useShakeTrigger(formState.error);
  const otpShakeTrigger = useShakeTrigger(otpError);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    formState: { errors },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", username: "", email: "", password: "", birthday: "", terms: false },
  });

  const terms = watch("terms");

  const onSubmit = async (data: SignUpFormValues) => {
    setFormState({ isLoading: true, error: null });
    try {
      const response = await fetch("/api/auth/register/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          username: data.username,
          email: data.email,
          password: data.password,
          birthday: data.birthday,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setPendingEmail(data.email);
        setStep("verify");
        toast.success("Verification code sent to your email!");
      } else {
        const errorMessage = result.message || "Failed to send verification code";
        toast.error(errorMessage);
        setFormState({ isLoading: false, error: errorMessage });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Registration failed. Please try again.";
      toast.error(errorMessage);
      setFormState({ isLoading: false, error: errorMessage });
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const onCodeSubmit = React.useCallback(async (code: string) => {
    if (isSubmittingRef.current || hasSucceededRef.current) return;

    isSubmittingRef.current = true;
    setFormState((prev) => ({ ...prev, isLoading: true }));
    try {
      const response = await fetch("/api/auth/register/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: pendingEmail, code }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        hasSucceededRef.current = true;
        toast.success("Account created successfully!");
        if (result.user) setAuthUser(result.user);
        setIsNavigating(true);
        router.push("/onboarding");
        return;
      }

      if (!hasSucceededRef.current) {
        setOtpError(result.message || "Invalid verification code");
        toast.error(result.message || "Invalid verification code");
      }
    } catch {
      if (!hasSucceededRef.current) {
        setOtpError("An error occurred. Please try again.");
        toast.error("An error occurred. Please try again.");
      }
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
      isSubmittingRef.current = false;
    }
  }, [pendingEmail, router, setAuthUser]);

  const handleResendCode = async () => {
    const formValues = getValues();
    setFormState((prev) => ({ ...prev, isLoading: true }));
    try {
      const response = await fetch("/api/auth/register/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formValues.name,
          username: formValues.username,
          email: pendingEmail,
          password: formValues.password,
          birthday: formValues.birthday,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success("New code sent! Check your email.");
        setOtpCode("");
        setOtpError(null);
      } else {
        toast.error(result.message || "Failed to resend code");
      }
    } catch {
      toast.error("An error occurred. Please try again.");
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  React.useEffect(() => {
    if (
      otpCode.length === 6 &&
      !formState.isLoading &&
      !isSubmittingRef.current &&
      !hasSucceededRef.current &&
      step === "verify"
    ) {
      const timer = setTimeout(() => onCodeSubmit(otpCode), 400);
      return () => clearTimeout(timer);
    }
  }, [otpCode, formState.isLoading, step, onCodeSubmit]);

  const handleGoogleSignIn = async () => {
    try {
      setFormState({ isLoading: true, error: null });
      await signInWithGoogle();
    } catch {
      const errorMessage = "Failed to sign in with Google";
      toast.error(errorMessage);
      setFormState({ isLoading: false, error: errorMessage });
    } finally {
      setFormState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <>
      <NavigatingOverlay show={isNavigating} />
      <motion.div key="sign-up" {...authViewTransition}>
        <AnimatePresence mode="wait">
          {step === "form" ? (
            <motion.div
              key="form"
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, x: -16 }}
              variants={authFieldStagger}
            >
              <AuthHeadline title="Start your reading life." subtitle="Track every book worth remembering." />

              <ShakeOnError trigger={shakeTrigger}>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  <AuthFieldShell label="Name" htmlFor="name" error={errors.name?.message}>
                    <AuthInput
                      id="name"
                      type="text"
                      placeholder="Jordan Rivers"
                      disabled={formState.isLoading}
                      invalid={!!errors.name}
                      {...register("name")}
                    />
                  </AuthFieldShell>

                  <AuthFieldShell label="Username" htmlFor="username" error={errors.username?.message}>
                    <AuthInput
                      id="username"
                      type="text"
                      placeholder="yourhandle"
                      disabled={formState.isLoading}
                      invalid={!!errors.username}
                      {...register("username")}
                    />
                  </AuthFieldShell>

                  <AuthFieldShell label="Email" htmlFor="email" error={errors.email?.message}>
                    <AuthInput
                      id="email"
                      type="email"
                      placeholder="you@paperboxd.com"
                      disabled={formState.isLoading}
                      invalid={!!errors.email}
                      {...register("email")}
                    />
                  </AuthFieldShell>

                  <AuthFieldShell label="Password" htmlFor="password" error={errors.password?.message}>
                    <PasswordInput
                      id="password"
                      placeholder="Create a password"
                      disabled={formState.isLoading}
                      inputClassName={cn(authInputClass, "pr-12", errors.password && authInvalidClass)}
                      showChecklist
                      showStrengthLabel={false}
                      showStrengthMeter
                      strengthLabel="Strength"
                      wrapperClassName="space-y-2.5"
                      {...register("password")}
                    />
                  </AuthFieldShell>

                  <AuthFieldShell label="Date of birth" htmlFor="birthday" error={errors.birthday?.message}>
                    {/* Native date input: no picker dependency, platform's own accessible calendar for free. */}
                    <AuthInput
                      id="birthday"
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      disabled={formState.isLoading}
                      invalid={!!errors.birthday}
                      {...register("birthday")}
                    />
                    <p className="text-xs text-muted-foreground mt-1">PaperBoxd is for readers aged 18 and over.</p>
                  </AuthFieldShell>

                  <motion.div variants={authFieldItem} className="flex items-start gap-2.5">
                    <Checkbox
                      id="terms"
                      checked={terms}
                      onCheckedChange={(checked) => setValue("terms", checked as boolean, { shouldValidate: true })}
                      disabled={formState.isLoading}
                      className="mt-0.5 border-input data-[state=checked]:border-foreground data-[state=checked]:bg-foreground data-[state=checked]:text-background"
                    />
                    <label htmlFor="terms" className="text-xs text-muted-foreground leading-relaxed">
                      I agree to the{" "}
                      <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-foreground">
                        Terms
                      </a>{" "}
                      and{" "}
                      <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-foreground">
                        Privacy Policy
                      </a>
                      .
                    </label>
                  </motion.div>
                  {errors.terms ? <p className="text-xs text-destructive -mt-3">{errors.terms.message}</p> : null}

                  <AuthPrimaryButton type="submit" disabled={formState.isLoading}>
                    {formState.isLoading ? (
                      <><Spinner className="mr-2 h-4 w-4" /> Sending code...</>
                    ) : (
                      <><span>Continue</span><ChevronRight className="h-4 w-4 ml-1" /></>
                    )}
                  </AuthPrimaryButton>
                </form>
              </ShakeOnError>

              <div className="mt-6 space-y-4">
                <AuthDivider />
                <AuthGoogleButton onClick={handleGoogleSignIn} disabled={formState.isLoading} />
                <AuthFootnote>
                  Have an account?{" "}
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={formState.isLoading}
                    className="font-semibold text-foreground underline-offset-4 hover:underline"
                  >
                    Sign in
                  </button>
                </AuthFootnote>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="verify"
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, x: -16 }}
              variants={authFieldStagger}
              className="text-center"
            >
              <motion.p variants={authFieldItem} className="cw-label mb-3">
                Your first step
              </motion.p>
              <motion.h1
                variants={authFieldItem}
                className="cw-h2 mb-1.5"
              >
                Verify your email.
              </motion.h1>
              <motion.p variants={authFieldItem} className="text-sm text-muted-foreground mb-8">
                We sent a code to {pendingEmail}.
              </motion.p>

              <ShakeOnError trigger={otpShakeTrigger}>
                <motion.div variants={authFieldItem} className="mb-3">
                  <OtpBoxInput value={otpCode} onChange={(v) => { setOtpCode(v); setOtpError(null); }} disabled={formState.isLoading} />
                </motion.div>
              </ShakeOnError>

              <div className="min-h-[18px] mb-8">
                <AnimatePresence mode="wait">
                  {otpError ? (
                    <motion.p key={otpError} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-xs text-destructive">
                      {otpError}
                    </motion.p>
                  ) : (
                    <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-muted-foreground">
                      Enter the 6-digit code from your email
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              <AuthPrimaryButton
                type="button"
                disabled={formState.isLoading || otpCode.length !== 6}
                onClick={() => onCodeSubmit(otpCode)}
              >
                {formState.isLoading ? (
                  <><Spinner className="mr-2 h-4 w-4" /> Verifying...</>
                ) : (
                  <><KeyRound className="mr-2 h-4 w-4" /> Verify &amp; create account</>
                )}
              </AuthPrimaryButton>

              <div className="mt-3 space-y-1">
                <AuthGhostButton type="button" onClick={handleResendCode} disabled={formState.isLoading}>
                  Didn&apos;t receive it? Send again
                </AuthGhostButton>
                <AuthGhostButton
                  type="button"
                  onClick={() => {
                    setStep("form");
                    setOtpCode("");
                    setOtpError(null);
                    hasSucceededRef.current = false;
                    isSubmittingRef.current = false;
                  }}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back to registration
                </AuthGhostButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}

// ── Forgot password ──────────────────────────────────────────────────────

interface ForgotPasswordCardProps {
  onBack: () => void;
  onOTPLogin: () => void;
  onResetPassword: () => void;
}

function ForgotPasswordCard({ onBack, onOTPLogin, onResetPassword }: ForgotPasswordCardProps) {
  return (
    <motion.div key="forgot-password" {...authViewTransition}>
      <motion.div initial="hidden" animate="show" variants={authFieldStagger}>
        <AuthHeadline title="Forgot password?" subtitle="Choose how you'd like to get back in." />

        <div className="space-y-2.5">
          <motion.button
            variants={authFieldItem}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onOTPLogin}
            className="w-full flex items-center gap-4 cw-card rounded-[18px] px-4 py-3.5 hover:shadow-[0_0_0_1px_var(--input)] text-left transition-colors"
          >
            <div className="flex-shrink-0 w-9 h-9 rounded-full bg-secondary flex items-center justify-center">
              <Mail className="h-4 w-4 text-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Log in with a code</p>
              <p className="text-xs text-muted-foreground">One-time code sent to your email</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </motion.button>

          <motion.button
            variants={authFieldItem}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onResetPassword}
            className="w-full flex items-center gap-4 cw-card rounded-[18px] px-4 py-3.5 hover:shadow-[0_0_0_1px_var(--input)] text-left transition-colors"
          >
            <div className="flex-shrink-0 w-9 h-9 rounded-full bg-secondary flex items-center justify-center">
              <KeyRound className="h-4 w-4 text-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Reset password</p>
              <p className="text-xs text-muted-foreground">Get a reset link sent to your email</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </motion.button>
        </div>

        <div className="mt-6">
          <AuthGhostButton type="button" onClick={onBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
          </AuthGhostButton>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── OTP login ─────────────────────────────────────────────────────────────

interface OTPLoginCardProps {
  onBack: () => void;
}

type OTPStep = "email" | "code";

function OTPLoginCard({ onBack }: OTPLoginCardProps) {
  useSession();
  const router = useRouter();
  const { setAuthUser } = useAuth();
  const [step, setStep] = React.useState<OTPStep>("email");
  const [email, setEmail] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isNavigating, setIsNavigating] = React.useState(false);
  const [attemptsRemaining, setAttemptsRemaining] = React.useState<number | undefined>();
  const [otpCode, setOtpCode] = React.useState("");
  const [otpError, setOtpError] = React.useState<string | null>(null);
  const isSubmittingRef = React.useRef(false);
  const hasSucceededRef = React.useRef(false);
  const otpShakeTrigger = useShakeTrigger(otpError);

  const emailForm = useForm<OTPEmailFormValues>({
    resolver: zodResolver(otpEmailSchema),
    defaultValues: { email: "" },
  });

  const onEmailSubmit = async (data: OTPEmailFormValues) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/otp-login/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      const result = await response.json();

      if (response.ok) {
        setEmail(data.email);
        setStep("code");
        toast.success("Code sent! Check your email.");
      } else if (response.status === 429) {
        toast.error(result.message || "Too many requests. Please try again later.");
      } else {
        toast.error(result.message || "Failed to send code");
      }
    } catch (error) {
      console.error("Send code error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const onCodeSubmit = React.useCallback(async (code: string) => {
    if (isSubmittingRef.current || hasSucceededRef.current) return;

    isSubmittingRef.current = true;
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/otp-login/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        hasSucceededRef.current = true;
        toast.success("Signed in successfully!");
        if (result.user) setAuthUser(result.user);
        setIsNavigating(true);

        try {
          const onboardingResponse = await fetch("/api/onboarding/status");
          if (onboardingResponse.ok) {
            const onboardingData = await onboardingResponse.json();
            let redirectUrl = "/";
            if (!onboardingData.hasUsername) redirectUrl = "/choose-username";
            else if (onboardingData.isNewUser && !onboardingData.completed) redirectUrl = "/onboarding";
            router.push(redirectUrl);
          } else {
            router.push("/");
          }
        } catch (error) {
          console.error("Failed to check onboarding status:", error);
          router.push("/");
        }
        return;
      }

      if (!hasSucceededRef.current) {
        setAttemptsRemaining(result.attemptsRemaining);
        setOtpError(result.message || "Invalid code");
        if (result.message) toast.error(result.message);
      }
    } catch (error) {
      if (hasSucceededRef.current) return;
      console.error("Verify code error:", error);
      if (error instanceof Error && !error.message.includes("Failed to fetch")) {
        setOtpError("An error occurred. Please try again.");
      }
    } finally {
      setIsLoading(false);
      isSubmittingRef.current = false;
    }
  }, [email, router, setAuthUser]);

  const handleResendCode = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/otp-login/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success("New code sent! Check your email.");
        setOtpCode("");
        setOtpError(null);
        setAttemptsRemaining(undefined);
      } else {
        toast.error(result.message || "Failed to send code");
      }
    } catch (error) {
      console.error("Resend code error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    if (
      otpCode.length === 6 &&
      !isLoading &&
      !isSubmittingRef.current &&
      !hasSucceededRef.current &&
      step === "code"
    ) {
      const timer = setTimeout(() => onCodeSubmit(otpCode), 400);
      return () => clearTimeout(timer);
    }
  }, [otpCode, isLoading, step, onCodeSubmit]);

  return (
    <>
      <NavigatingOverlay show={isNavigating} />
      <motion.div key="otp-login" {...authViewTransition}>
        <AnimatePresence mode="wait">
          {step === "email" ? (
            <motion.div key="email" initial="hidden" animate="show" exit={{ opacity: 0, x: -16 }} variants={authFieldStagger}>
              <AuthHeadline title="Sign in with a code" subtitle="We'll email you a one-time verification code." />

              <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-5">
                <AuthFieldShell label="Email" htmlFor="otp-email" error={emailForm.formState.errors.email?.message}>
                  <AuthInput
                    id="otp-email"
                    type="email"
                    placeholder="you@paperboxd.com"
                    disabled={isLoading}
                    invalid={!!emailForm.formState.errors.email}
                    {...emailForm.register("email")}
                  />
                </AuthFieldShell>

                <AuthPrimaryButton type="submit" disabled={isLoading}>
                  {isLoading ? (
                    <><Spinner className="mr-2 h-4 w-4" /> Sending...</>
                  ) : (
                    <><Mail className="mr-2 h-4 w-4" /> Send code</>
                  )}
                </AuthPrimaryButton>
              </form>
            </motion.div>
          ) : (
            <motion.div key="code" initial="hidden" animate="show" exit={{ opacity: 0, x: -16 }} variants={authFieldStagger} className="text-center">
              <motion.h1
                variants={authFieldItem}
                className="cw-h2 mb-1.5"
              >
                Enter your code.
              </motion.h1>
              <motion.p variants={authFieldItem} className="text-sm text-muted-foreground mb-8">
                Sent to {email}.
              </motion.p>

              <ShakeOnError trigger={otpShakeTrigger}>
                <motion.div variants={authFieldItem} className="mb-3">
                  <OtpBoxInput value={otpCode} onChange={(v) => { setOtpCode(v); setOtpError(null); }} disabled={isLoading} />
                </motion.div>
              </ShakeOnError>

              <div className="min-h-[18px] mb-8">
                <AnimatePresence mode="wait">
                  {otpError ? (
                    <motion.p key={otpError} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-xs text-destructive">
                      {otpError}
                    </motion.p>
                  ) : attemptsRemaining !== undefined ? (
                    <motion.p key="attempts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-muted-foreground">
                      {attemptsRemaining} attempt{attemptsRemaining !== 1 ? "s" : ""} remaining
                    </motion.p>
                  ) : (
                    <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-muted-foreground">
                      Enter the 6-digit code from your email
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              <AuthPrimaryButton type="button" disabled={isLoading || otpCode.length !== 6} onClick={() => onCodeSubmit(otpCode)}>
                {isLoading ? (
                  <><Spinner className="mr-2 h-4 w-4" /> Verifying...</>
                ) : (
                  <><KeyRound className="mr-2 h-4 w-4" /> Verify code</>
                )}
              </AuthPrimaryButton>

              <div className="mt-3 space-y-1">
                <AuthGhostButton type="button" onClick={handleResendCode} disabled={isLoading}>
                  Didn&apos;t receive it? Send again
                </AuthGhostButton>
                <AuthGhostButton
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setOtpCode("");
                    setOtpError(null);
                    setAttemptsRemaining(undefined);
                  }}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Use a different email
                </AuthGhostButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6">
          <AuthGhostButton type="button" onClick={onBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
          </AuthGhostButton>
        </div>
      </motion.div>
    </>
  );
}

// ── Reset password (request link) ───────────────────────────────────────

interface ResetPasswordCardProps {
  onBack: () => void;
}

const resetPasswordEmailSchema = z.object({
  email: z.string().email("Invalid email address"),
});

type ResetPasswordEmailFormValues = z.infer<typeof resetPasswordEmailSchema>;

function ResetPasswordCard({ onBack }: ResetPasswordCardProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordEmailFormValues>({
    resolver: zodResolver(resetPasswordEmailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: ResetPasswordEmailFormValues) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      const result = await response.json();

      if (response.ok) {
        setIsSuccess(true);
        toast.success("Check your email for a password reset link");
      } else {
        toast.error(result.message || "Failed to send reset link");
      }
    } catch (error) {
      console.error("Forgot password error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div key="reset-password" {...authViewTransition}>
      <motion.div initial="hidden" animate="show" variants={authFieldStagger}>
        <AuthHeadline title="Reset your password" subtitle="We'll email you a link to set a new one." />

        {isSuccess ? (
          <motion.div variants={authFieldItem} className="text-center py-4">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
              className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-secondary"
            >
              <Check className="h-6 w-6 text-foreground" />
            </motion.div>
            <h2 className="cw-h3 mb-1.5">Check your email</h2>
            <p className="text-sm text-muted-foreground">
              We&apos;ve sent a password reset link to your email. The link expires in 1 hour.
            </p>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <AuthFieldShell label="Email" htmlFor="reset-email" error={errors.email?.message}>
              <AuthInput
                id="reset-email"
                type="email"
                placeholder="you@paperboxd.com"
                disabled={isLoading}
                invalid={!!errors.email}
                {...register("email")}
              />
            </AuthFieldShell>

            <AuthPrimaryButton type="submit" disabled={isLoading}>
              {isLoading ? (
                <><Spinner className="mr-2 h-4 w-4" /> Sending...</>
              ) : (
                <><Mail className="mr-2 h-4 w-4" /> Send reset link</>
              )}
            </AuthPrimaryButton>
          </form>
        )}

        <div className="mt-6">
          <AuthGhostButton type="button" onClick={onBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
          </AuthGhostButton>
        </div>
      </motion.div>
    </motion.div>
  );
}

export { Auth };
