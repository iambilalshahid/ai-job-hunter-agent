import { EyeIcon, EyeOffIcon, LockIcon, SparklesIcon, UserIcon } from "@animateicons/react/lucide";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXPO } from "@/components/ui/motion-primitives";
import { AmbientBackground } from "@/components/ui/spaceship";
import { useAuthConfigQuery, useLoginMutation, useRegisterMutation } from "@/hooks/use-auth";

const authSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(50),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

function sanitizeRedirect(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

function getPasswordStrength(pw: string): { label: string; pct: number; tone: string } {
  if (!pw) return { label: "", pct: 0, tone: "bg-muted" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: "Weak", pct: 25, tone: "bg-destructive" };
  if (score === 2) return { label: "Fair", pct: 55, tone: "bg-warning" };
  if (score === 3) return { label: "Good", pct: 80, tone: "bg-info" };
  return { label: "Strong", pct: 100, tone: "bg-success" };
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { redirect?: string };
  const redirectTarget = sanitizeRedirect(search?.redirect);

  const { data: config } = useAuthConfigQuery();
  const signupOpen = config?.signupOpen ?? true;

  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const isPending = loginMutation.isPending || registerMutation.isPending;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});

  const strength = mode === "register" ? getPasswordStrength(password) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;

    const parsed = authSchema.safeParse({ username, password });
    if (!parsed.success) {
      const errs: { username?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "username") errs.username = issue.message;
        if (issue.path[0] === "password") errs.password = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    if (mode === "login") {
      loginMutation.mutate(parsed.data, {
        onSuccess: () => {
          toast.success("Signed in");
          void navigate({ to: redirectTarget });
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : "Invalid credentials");
        },
      });
    } else {
      registerMutation.mutate(parsed.data, {
        onSuccess: () => {
          toast.success("Account created — please sign in");
          void navigate({ to: "/login" });
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : "Registration failed");
        },
      });
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col lg:grid lg:grid-cols-12">
      <AmbientBackground />

      {/* Brand / Flow Side */}
      <div className="lg:col-span-6 flex flex-col justify-between border-b border-border lg:border-b-0 lg:border-e p-6 sm:p-10 lg:p-14">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <SparklesIcon size={16} color="currentColor" />
          </div>
          <span className="text-sm font-semibold tracking-tight">AI Job Agent</span>
        </div>

        <div className="my-8 lg:my-0 space-y-6 max-w-md">
          <h1 className="font-serif text-3xl sm:text-4xl tracking-tight text-foreground">
            Automated outreach, tailored to your CV.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Ingest WhatsApp job posts and flyers, score them with Gemini AI against your skills
            and Pakistan city preferences, and dispatch tailored applications.
          </p>

          <div className="hidden sm:grid grid-cols-3 gap-2.5 pt-2">
            {["WhatsApp Post", "Gemini Score", "Tailored Email"].map((step, i) => (
              <motion.div
                key={step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.12, duration: 0.45, ease: EXPO }}
                className="cb-pane rounded-xl p-3 text-center"
              >
                <span className="font-mono text-[10px] text-primary">0{i + 1}</span>
                <p className="mt-1 text-xs font-medium text-foreground">{step}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <p className="hidden lg:block text-xs text-muted-foreground">
          Private single-tenant workspace · httpOnly session
        </p>
      </div>

      {/* Form Side */}
      <div className="lg:col-span-6 flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="cb-pane w-full max-w-md rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {mode === "login" ? "Sign in to your workspace" : "Create your account"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {mode === "login"
                ? "Enter your credentials to continue."
                : "Set up your private AI Job Agent account."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="auth-username" className="text-xs font-medium text-foreground">
                Username
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <UserIcon size={14} color="currentColor" />
                </span>
                <Input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="bilal"
                  className="ps-9 text-sm"
                />
              </div>
              {fieldErrors.username && (
                <p className="text-[11px] text-destructive">{fieldErrors.username}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-medium text-foreground">
                Password
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <LockIcon size={14} color="currentColor" />
                </span>
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                  placeholder="••••••••"
                  className="ps-9 pe-9 text-sm"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOffIcon size={15} color="currentColor" />
                  ) : (
                    <EyeIcon size={15} color="currentColor" />
                  )}
                </button>
              </div>
              {capsLock && (
                <p className="text-[11px] text-warning">Caps Lock is on</p>
              )}
              {fieldErrors.password && (
                <p className="text-[11px] text-destructive">{fieldErrors.password}</p>
              )}

              {strength && password.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full transition-all duration-200 ${strength.tone}`}
                      style={{ width: `${strength.pct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Strength: <span className="font-medium text-foreground">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </form>

          {mode === "login" && signupOpen && (
            <p className="text-center text-xs text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link to="/register" className="font-medium text-primary hover:underline">
                Register
              </Link>
            </p>
          )}
          {mode === "register" && (
            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
