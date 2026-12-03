import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, FlaskConical, ShieldCheck } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SubmitButton } from "@/components/feedback/submit-button";
import { AppLoader } from "@/components/feedback/app-loader";
import { BrandMark } from "@/components/layout/brand-mark";
import { APP_NAME, APP_SUBTITLE, DEMO_LOGIN, MOCK_MODE } from "@/app/config/env";
import { DEMO_IDENTITIES, landingPath } from "@/constants/roles";
import { describeError } from "@/api/error-mapper";
import { useAuth } from "../auth-context";
import { loginSchema, type LoginValues } from "../schemas/login-schema";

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
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9" />
          <div>
            <div className="text-[15px] font-semibold">{APP_NAME}</div>
            <div className="text-support text-sidebar-muted">{APP_SUBTITLE}</div>
          </div>
        </div>
        <div className="max-w-md">
          <h2 className="text-[28px] leading-9 font-semibold tracking-tight text-sidebar-foreground">Enquiry to quotation. Shortage to purchase order.</h2>
          <p className="mt-4 text-[14px] leading-6 text-sidebar-secondary">
            Agents prepare drafts, comparisons and recommendations with their evidence. People review, approve and send. Nothing leaves the
            company without an approval.
          </p>
          <ul className="mt-8 space-y-3 text-[13px] text-sidebar-secondary">
            {["Every external message needs an approval bound to the exact version", "Missing data and conflicts are always shown", "Every action is recorded in a tamper-evident audit log"].map((t) => (
              <li key={t} className="flex gap-2.5">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-sidebar-primary" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="text-support text-sidebar-muted">Internal use only. Access is logged.</div>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark className="size-9" />
            <div className="text-[15px] font-semibold">{APP_NAME}</div>
          </div>
          <h1 className="text-page-title">Sign in</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Use your company account to continue.</p>

          {MOCK_MODE && (
            <Alert className="mt-5 border-simulated/25 bg-simulated-subtle text-simulated">
              <FlaskConical aria-hidden />
              <AlertTitle>Demo mode with mock data</AlertTitle>
              <AlertDescription className="text-simulated">Responses come from local fixtures. Any password works for the demo identities.</AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive" className="mt-5" role="alert">
              <AlertTitle>{error.status === 401 ? "Email or password is incorrect" : error.title}</AlertTitle>
              <AlertDescription>{error.status === 401 ? "Check both and try again." : error.message}</AlertDescription>
            </Alert>
          )}

          <Form {...form}>
            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Work email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="username" autoFocus placeholder="name@company.example" className="h-10" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input type={show ? "text" : "password"} autoComplete="current-password" className="h-10 pr-10" {...field} />
                      </FormControl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="absolute top-1/2 right-1.5 -translate-y-1/2"
                        onClick={() => setShow((s) => !s)}
                        aria-label={show ? "Hide password" : "Show password"}
                        aria-pressed={show}
                      >
                        {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <SubmitButton type="submit" className="h-10 w-full" pending={form.formState.isSubmitting} pendingLabel="Signing in">
                Sign in
              </SubmitButton>
            </form>
          </Form>

          {DEMO_LOGIN && (
            <section className="mt-8" aria-labelledby="demo-ids">
              <div className="flex items-center gap-2">
                <h2 id="demo-ids" className="text-label text-subtle-foreground">Demo identities</h2>
                <span className="text-support text-muted-foreground">fills the email; enter the demo password</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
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
