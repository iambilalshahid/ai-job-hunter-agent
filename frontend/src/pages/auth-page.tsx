import { EyeIcon, EyeOffIcon, LockIcon, SparklesIcon, UserIcon } from "@animateicons/react/lucide";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";
import FlexCarousel, { type FlexCarouselItem } from "@/components/react-bits/flex-carousel";
import GradientWaves from "@/components/react-bits/gradient-waves";
import LatticeLoader from "@/components/react-bits/lattice-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXPO } from "@/components/ui/motion-primitives";
import { useAuthConfigQuery, useLoginMutation, useRegisterMutation } from "@/hooks/use-auth";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(64),
  password: z.string().min(1, "Enter your password").max(128),
});

// Same rules as backend/src/validation/auth.ts registerSchema (QA-038), so the form catches them first.
const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(32, "Username must be at most 32 characters")
    .regex(/^[a-zA-Z0-9._-]+$/, "Use only letters, numbers, dot, underscore or dash"),
  email: z.string().trim().max(254).email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});

type AuthFormValues = {
  username: string;
  email?: string;
  password: string;
};

function sanitizeRedirect(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (raw === "/login" || raw === "/register") return "/";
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

const SHOWCASE_COMPANIES: FlexCarouselItem[] = [
  {
    src: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=900&q=80&auto=format&fit=crop",
    alt: "Systems Limited glass corporate tower",
    title: "Systems Limited",
    subtitle: "Senior Full-Stack · Lahore",
  },
  {
    src: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=900&q=80&auto=format&fit=crop",
    alt: "SadaPay TypeScript engineering code",
    title: "SadaPay",
    subtitle: "Product Engineer · Remote",
  },
  {
    src: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=900&q=80&auto=format&fit=crop",
    alt: "Bazaar Technologies real-time analytics",
    title: "Bazaar Technologies",
    subtitle: "Backend & Data · Karachi",
  },
  {
    src: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=900&q=80&auto=format&fit=crop",
    alt: "10Pearls AI & LLM neural architecture",
    title: "10Pearls",
    subtitle: "AI / LLM Architect · Global",
  },
  {
    src: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=900&q=80&auto=format&fit=crop",
    alt: "Educative developer workspace",
    title: "Educative",
    subtitle: "Staff Frontend · Hybrid",
  },
];

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { redirect?: string };
  const redirectTarget = sanitizeRedirect(search?.redirect);

  const { data: config } = useAuthConfigQuery();
  const signupOpen = config?.signupOpen ?? true;

  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const isPending = loginMutation.isPending || registerMutation.isPending;

  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const {
    register: registerField,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(mode === "login" ? loginSchema : registerSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
    },
  });

  const passwordValue = watch("password") ?? "";
  const strength = mode === "register" ? getPasswordStrength(passwordValue) : null;
  const shouldReduceMotion = useReducedMotion();

  const onSubmit = (data: AuthFormValues) => {
    if (isPending) return;

    if (mode === "login") {
      loginMutation.mutate(
        { username: data.username, password: data.password },
        {
          onSuccess: () => {
            toast.success("Signed in");
            void navigate({ to: redirectTarget, replace: true });
          },
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Invalid credentials");
          },
        },
      );
    } else {
      registerMutation.mutate(
        { username: data.username, email: data.email ?? "", password: data.password },
        {
          onSuccess: () => {
            toast.success("Account created — please sign in");
            void navigate({ to: "/login" });
          },
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Registration failed");
          },
        },
      );
    }
  };

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden bg-[#120b2e] text-foreground flex flex-col lg:grid lg:grid-cols-12 overflow-x-clip">
      {/* Unified Full-Screen GradientWaves Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <GradientWaves
          horizonColor="#5227FF"
          waveColor="#FF9FFC"
          crestColor="#FFFFFF"
          speed={0.4}
          amplitude={2.5}
          relief={1}
          lightAngle={120}
          mouseInteraction
          swellOnClick
          lightMode={false}
          waveScale={0.6}
          waveRatio={0.9}
          swell={35}
          turbulence={20}
          tilt={64}
          zoom={1}
          height={5.5}
          fogDepth={15}
          sheen={0}
          brightness={1}
          opacity={1}
          grain={0.2}
          quality="medium"
          intro
          parallaxStrength={0.5}
          mouseStrength={0.6}
          paused={false}
        />
      </div>

      {/* Left Visual / FlexCarousel */}
      <div className="relative z-10 lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12">

        {/* Brand */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EXPO }}
          className="relative z-10 flex items-center gap-2.5"
        >
          <div className="flex size-8 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-white shadow-sm backdrop-blur-md">
            <SparklesIcon size={16} color="currentColor" />
          </div>
          <span className="font-serif text-base font-semibold tracking-tight text-white">
            AI Job Agent
          </span>
        </motion.div>

        {/* React Bits OGL FlexCarousel with soft edge fade & blur (desktop only) */}
        <div className="relative z-10 my-6 lg:my-0 -mx-6 sm:-mx-10 lg:-mx-12 hidden lg:block h-[380px] sm:h-[440px] [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-0 z-20 w-12 backdrop-blur-[2px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-0 z-20 w-12 backdrop-blur-[2px]"
          />
          <FlexCarousel
            items={SHOWCASE_COMPANIES}
            preset="liquid"
            intro="rise"
            cardHeight={0.5}
            gap={12}
            radius={14}
            squeeze={0.2}
            focusOnClick
            captions
            autoplay
            interval={4}
            captureWheel
          />
        </div>

        {/* Tagline */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.45, ease: EXPO }}
          className="relative z-10 hidden lg:block space-y-1"
        >
          <p className="text-sm text-white/75">Reach the peak of</p>
          <p className="font-serif text-2xl italic tracking-tight text-white">
            your career!
          </p>
        </motion.div>
      </div>

      {/* Right Form Panel */}
      <div className="relative z-10 lg:col-span-7 flex flex-1 items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md rounded-3xl border border-white/20 bg-card/60 p-7 sm:p-9 shadow-2xl backdrop-blur-2xl space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {mode === "login" ? "Candidate Sign In" : "Create Account"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === "login"
                ? "Enter your credentials to access your workspace."
                : "Set up your private AI Job Agent account."}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
                  placeholder="bilal"
                  className="ps-9 text-sm"
                  {...registerField("username")}
                />
              </div>
              {errors.username && (
                <p className="text-[11px] text-destructive">{errors.username.message}</p>
              )}
            </div>

            {mode === "register" && (
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="text-xs font-medium text-foreground">
                  Email
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    <MailIcon className="size-3.5" />
                  </span>
                  <Input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="bilal@example.com"
                    className="ps-9 text-sm"
                    {...registerField("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] text-destructive">{errors.email.message}</p>
                )}
              </div>
            )}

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
                  onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                  placeholder="••••••••"
                  className="ps-9 pe-9 text-sm"
                  {...registerField("password")}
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
              {errors.password && (
                <p className="text-[11px] text-destructive">{errors.password.message}</p>
              )}

              {strength && passwordValue.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full transition-[width] duration-200 ${strength.tone}`}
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
              {isPending ? (
                <LatticeLoader
                  status="working"
                  label={mode === "login" ? "Signing in" : "Creating account"}
                  cellSize={4}
                  gap={2}
                  fontSize={13}
                  showTimer={false}
                />
              ) : mode === "login" ? (
                "Sign in"
              ) : (
                "Create account"
              )}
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
