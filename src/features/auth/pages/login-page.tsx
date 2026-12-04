import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleX, Eye, EyeOff, FlaskConical, Lock, Mail, ShieldCheck } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SubmitButton } from "@/components/feedback/submit-button";
import { AppLoader } from "@/components/feedback/app-loader";
import { BrandMark } from "@/components/layout/brand-mark";
import { GearArt } from "@/components/brand/gear-art";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_SUBTITLE, DEMO_LOGIN, MOCK_MODE } from "@/app/config/env";
import { DEMO_IDENTITIES, landingPath } from "@/constants/roles";
import { describeError } from "@/api/error-mapper";
import { useAuth } from "../auth-context";
import { loginSchema, type LoginValues } from "../schemas/login-schema";

/** Sign-in text field look (design system): leading icon, 32px tall, focus ring at 15 %, red when invalid. */
const AUTH_INPUT =
  "h-10 w-full rounded-md border border-input bg-card pl-9 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-subtle-foreground hover:border-subtle-foreground/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70";
const AUTH_ICON = "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground";

/** UI-PL-01: sign in, then land on the role's start screen (or the page the user was sent from). */
export function LoginPage() {
  const { status, user, login } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(null);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const next = sp.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;

  if (status === "loading") return <AppLoader />;
  if (status === "authenticated" && user) return <Navigate to={safeNext ?? landingPath(user.roles, user.permissions)} replace />;

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const u = await login(v.email, v.password);
      navigate(safeNext ?? landingPath(u.roles, u.permissions), { replace: true });
    } catch (e) {
      setError(describeError(e));
      form.setValue("password", "");
      form.setFocus("password");
    }
  });

  return (
    // Design system auth layout: brand panel and form side by side from lg (5fr / 6fr), stacked below it.
    <div className="grid min-h-svh grid-cols-1 bg-background lg:grid-cols-[5fr_6fr]">
      <aside className="relative hidden flex-col overflow-hidden bg-[color-mix(in_oklab,var(--primary)_90%,black)] p-8 text-sidebar-foreground sm:p-10 lg:flex xl:p-12">
        <GearArt className="pointer-events-none absolute -right-24 -bottom-28 w-[36rem] text-white/[0.14]" />

        <div className="relative flex items-center gap-3">
          <span className="flex rounded-sm bg-white p-1.5 shadow-sm">
            <BrandMark className="size-8" />
          </span>
          <div className="leading-tight">
            <p className="text-lg font-semibold tracking-tight text-white">{APP_NAME}</p>
            <p className="mt-0.5 text-xs text-white/70">{APP_SUBTITLE}</p>
          </div>
        </div>

        <div className="relative mt-14 max-w-xl xl:mt-16">
          <span aria-hidden className="mb-5 block h-1 w-12 rounded-full bg-jlk-sky" />
          <h2 className="text-3xl leading-[1.15] font-semibold tracking-tight text-balance text-white xl:text-4xl">Enquiry to quotation. Shortage to purchase order.</h2>
          <p className="mt-5 max-w-md text-base/7 text-white/75">
            <span className="block">Agents prepare drafts, comparisons and recommendations with their evidence.</span>
            <span className="block font-semibold text-white">People review, approve and send. Nothing leaves the company without an approval.</span>
          </p>
          <ul className="mt-8 max-w-md space-y-3 text-sm text-white/75">
            {["Every external message needs an approval bound to the exact version", "Missing data and conflicts are always shown", "Every action is recorded in a tamper-evident audit log"].map((t) => (
              <li key={t} className="flex gap-2.5">
                <ShieldCheck aria-hidden strokeWidth={1.75} className="mt-0.5 size-4 shrink-0 text-jlk-sky" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-6 py-12 sm:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--primary)_22%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--primary)_22%,transparent)_1px,transparent_1px)] mask-[linear-gradient(to_bottom_left,#000_0%,transparent_65%)] bg-size-[32px_32px]"
        />
        <div className="relative w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex rounded-sm bg-white p-1.5 shadow-sm">
              <BrandMark className="size-8" />
            </span>
            <div className="leading-tight">
              <p className="text-lg font-semibold tracking-tight text-foreground">{APP_NAME}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{APP_SUBTITLE}</p>
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Use your company account to continue.</p>

          {MOCK_MODE && (
            <Alert className="mt-5 border-simulated/25 bg-simulated-subtle text-simulated">
              <FlaskConical aria-hidden />
              <AlertTitle>Demo mode with mock data</AlertTitle>
              <AlertDescription className="text-simulated">Responses come from local fixtures. Any password works for the demo identities.</AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive" className="mt-5" role="alert">
              <CircleX aria-hidden />
              <AlertTitle>{error.status === 401 ? "Email or password is incorrect" : error.title}</AlertTitle>
              <AlertDescription>{error.status === 401 ? "Check both and try again." : error.message}</AlertDescription>
            </Alert>
          )}

          <Form {...form}>
            <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="gap-0">
                    <FormLabel className="mb-1.5 text-[0.8125rem] text-foreground data-[error=true]:text-foreground">Work email</FormLabel>
                    <div className="relative">
                      <Mail aria-hidden className={AUTH_ICON} />
                      <FormControl>
                        <input type="email" autoComplete="username" autoFocus placeholder="you@company.com" className={AUTH_INPUT} {...field} />
                      </FormControl>
                    </div>
                    <FormMessage className="mt-1.5" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="gap-0">
                    <FormLabel className="mb-1.5 text-[0.8125rem] text-foreground data-[error=true]:text-foreground">Password</FormLabel>
                    <div className="relative">
                      <Lock aria-hidden className={AUTH_ICON} />
                      <FormControl>
                        <input type={show ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" className={cn(AUTH_INPUT, "pr-10")} {...field} />
                      </FormControl>
                      <button
                        type="button"
                        className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded text-subtle-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        onClick={() => setShow((s) => !s)}
                        aria-label={show ? "Hide password" : "Show password"}
                        aria-pressed={show}
                      >
                        {show ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                      </button>
                    </div>
                    <FormMessage className="mt-1.5" />
                  </FormItem>
                )}
              />
              <SubmitButton type="submit" size="lg" className="w-full" pending={form.formState.isSubmitting} pendingLabel="Signing in">
                Sign in
              </SubmitButton>
            </form>
          </Form>

          {DEMO_LOGIN && (
            <section className="mt-8" aria-labelledby="demo-ids">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-px flex-1 bg-hairline" />
                <h2 id="demo-ids" className="label-caps text-subtle-foreground">Demo identities</h2>
                <span aria-hidden className="h-px flex-1 bg-hairline" />
              </div>
              <p className="mt-1.5 text-center text-xs text-muted-foreground">Fills the email; enter the demo password.</p>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {DEMO_IDENTITIES.map((d) => (
                  <Button
                    key={d.role}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="justify-start font-normal"
                    onClick={() => {
                      form.setValue("email", d.email, { shouldValidate: true });
                      form.setFocus("password");
                    }}
                  >
                    {d.label}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
