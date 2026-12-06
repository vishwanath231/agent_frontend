import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleX, Eye, EyeOff, FlaskConical, Lock, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SubmitButton } from "@/components/feedback/submit-button";
import { AppLoader } from "@/components/feedback/app-loader";
import { BrandMark } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_SUBTITLE, DEMO_LOGIN, MOCK_MODE } from "@/app/config/env";
import { useAnimatedThemeSwitch, useTheme } from "@/app/providers/theme-provider";
import { DEMO_IDENTITIES, allowedNext, landingPath } from "@/constants/roles";
import { describeError } from "@/api/error-mapper";
import { queryKeys } from "@/api/query-keys";
import { useAuth } from "../auth-context";
import { fetchDemoAccount } from "../api/auth-api";
import { demoAutoSignInPaused } from "../demo-sign-in";
import { loginSchema, type LoginValues } from "../schemas/login-schema";
import {
  ACCOUNT_TYPES, DEFAULT_ACCOUNT_TYPE, offerToPasswordManager, readRemembered, rememberSignIn, savedSignIn, writeRemembered, type AccountType,
} from "../account-types";

/** Sign-in text field look (design system): leading icon, focus ring at 15 %, red when invalid. */
const AUTH_INPUT =
  "h-10 w-full rounded-md border border-input bg-card pl-9 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-subtle-foreground hover:border-subtle-foreground/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70";
const AUTH_ICON = "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground";
const LABEL = "mb-1.5 text-[0.8125rem] text-foreground data-[error=true]:text-foreground";
/** White text on the dark theme's primary is 4.0:1; a slightly deeper primary keeps it at WCAG AA (about 5.9:1). */
const PRIMARY_TEXT_DARK = "dark:bg-[color-mix(in_oklab,var(--primary)_85%,black)]";

/**
 * Browser and password-manager autofill can put values into the fields without an input event (Chrome fills on page
 * load and releases the values at the first user gesture). Copy what the fields hold into the form state, so a
 * re-render never clears an autofilled value and one click on "Sign in" submits it.
 */
function syncAutofill(el: HTMLFormElement | null, form: UseFormReturn<LoginValues>) {
  if (!el) return;
  for (const name of ["email", "password"] as const) {
    const input = el.elements.namedItem(name);
    if (input instanceof HTMLInputElement && input.value !== form.getValues(name)) form.setValue(name, input.value);
  }
}

// Owner decision 06-Dec-2026: each card fills its account's email AND password, also in production. These values are
// PUBLIC: anyone who opens the login page can read them in the page source and sign in with them. Off with the mock API
// (fixture users) and in unit tests. To end the exposure: set ENABLE_ROLE_AUTOFILL to false, release, and change every
// password below.
const ENABLE_ROLE_AUTOFILL = !MOCK_MODE && import.meta.env.MODE !== "test";
const ROLE_CREDENTIALS: Record<
  string,
  { email: string; password: string }
> = ENABLE_ROLE_AUTOFILL ? {
  platform_admin: {
    email: "admin@gmail.com",
    password: "Vishwanath@2001",
  },
  sales_head: {
    email: "sales.head@gmail.com",
    password: "wV_ScKH4C2vwbDWU8auDuZDp",
  },
  sales_exec: {
    email: "sales.exec@gmail.com",
    password: "PLnfFSqFk_h5ABicAgvSabvy",
  },
  purchase_manager: {
    email: "purchase.manager@gmail.com",
    password: "sfPZmtpur77A2jAqXaQOfiE2",
  },
  purchase_exec: {
    email: "purchase.exec@gmail.com",
    password: "STkIGU9apGZmegzXh9IZJCZ9",
  },
  finance: {
    email: "finance@gmail.com",
    password: "2lPRbewKwB8KAIpTgRH-bIJU",
  },
  management: {
    email: "management@gmail.com",
    password: "AvzQaQhAiEaZd4cOrtxT-oEP",
  },
} : {};

/**
 * UI-PL-01: sign in with the company email and password (existing /auth/login: session cookie, CSRF, rate limit and
 * lockout stay server-side), then open the page the user was sent from if they may open it, else their start page
 * (Approvals). The account-type cards describe the configured roles; choosing one grants nothing.
 *
 * Demo sign-in: when the server reports a demo account (DEMO_LOGIN_EMAIL, non-live profiles; the account checked in its
 * database), its email fills the field and the page signs in to it automatically through POST /auth/demo-login (an
 * ordinary server session, no password anywhere in the browser), unless someone chose Sign out on this device. Then
 * the password form stays for other users, with a button to continue as the demo account.
 */
export function LoginPage() {
  const { status, user, login, demoLogin } = useAuth();
  const qc = useQueryClient();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const [remembered] = useState(readRemembered);
  const [accountType, setAccountType] = useState(remembered?.role ?? DEFAULT_ACCOUNT_TYPE);
  const [remember, setRemember] = useState(!!remembered);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(null);
  /** Why choosing a card filled nothing (per account type, so it disappears when another card is selected). */
  const [notice, setNotice] = useState<{ role: string; text: string } | null>(null);
  const fillSeq = useRef(0);
  const initialCredentials = ENABLE_ROLE_AUTOFILL
    ? ROLE_CREDENTIALS[accountType]
    : undefined;
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialCredentials?.email ?? remembered?.email ?? "",
      password: initialCredentials?.password ?? "",
    },
  });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // Capture phase on the document runs before React's own handlers: sync before a click, key press or blur can
    // re-render a field (which would reset an autofilled value to the empty form state).
    const sync = () => syncAutofill(formRef.current, form);
    const events = ["pointerdown", "keydown", "focusout"] as const;
    for (const ev of events) document.addEventListener(ev, sync, true);
    return () => {
      for (const ev of events) document.removeEventListener(ev, sync, true);
    };
  }, [form]);

  const next = sp.get("next");
  const selected = ACCOUNT_TYPES.find((t) => t.role === accountType) ?? ACCOUNT_TYPES[0];

  // Asked on every visit while signed out (the server may have changed or deactivated the account meanwhile).
  const demoQuery = useQuery({
    queryKey: queryKeys.demoAccount,
    queryFn: ({ signal }) => fetchDemoAccount(signal),
    enabled: status === "anonymous",
    staleTime: 0,
    retry: false,
  });
  const demoAccount = demoQuery.data?.enabled ? demoQuery.data : null;
  const demoEmail = demoAccount?.email;
  const demoSignIn = useMutation({
    mutationFn: (email: string) => demoLogin(email),
    onSuccess: (u) => navigate(allowedNext(next, u.roles, u.permissions) ?? landingPath(u.roles, u.permissions), { replace: true }),
    onError: () => void qc.invalidateQueries({ queryKey: queryKeys.demoAccount }), // e.g. deactivated meanwhile: hide the offer
  });
  const { mutate: startDemoSignIn } = demoSignIn;
  const autoTried = useRef(false);

  // Fill the email field with the demo account, unless the user typed one or this device remembers theirs.
  useEffect(() => {
    if (ENABLE_ROLE_AUTOFILL || !demoEmail) return;
    const current = form.getValues("email");
    if (form.getFieldState("email").isDirty || (current && current !== demoEmail)) return;
    form.setValue("email", demoEmail, { shouldValidate: true });
  }, [demoEmail, form]);

  // Sign in automatically, once per page visit, unless paused by an explicit Sign out on this device.
  useEffect(() => {
    if (ENABLE_ROLE_AUTOFILL || status !== "anonymous" || !demoEmail || autoTried.current || demoAutoSignInPaused()) return;
    autoTried.current = true;
    startDemoSignIn(demoEmail);
  }, [status, demoEmail, startDemoSignIn]);

  if (status === "loading") return <AppLoader />;
  if (status === "authenticated" && user) return <Navigate to={allowedNext(next, user.roles, user.permissions) ?? landingPath(user.roles, user.permissions)} replace />;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    demoSignIn.reset();
    try {
      const u = await login(v.email, v.password);
      offerToPasswordManager(v.email.trim(), v.password, u.name);
      if (remember) rememberSignIn(v.email.trim(), accountType, u.roles);
      else writeRemembered(null);
      navigate(allowedNext(next, u.roles, u.permissions) ?? landingPath(u.roles, u.permissions), { replace: true });
    } catch (e) {
      setError(describeError(e));
      form.setValue("password", "");
      form.setFocus("password");
    }
  });
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    syncAutofill(e.currentTarget, form); // the values the fields hold now, autofilled ones included
    return submit(e);
  };

  /**
   * Choosing a card (click, tap, Enter or Space; also on the card that is already selected) fills the sign-in for it:
   * the email remembered for that account type on this device (demo builds: the seeded demo email), and the email and
   * password saved in the browser's password manager when the browser offers one. Local demo mode fills both fields directly.
   */

  const fillFor = async (role: string) => {
    setAccountType(role);
    console.log(`fillFor(${role})`);
    setNotice(null);
    setError(null);

    const seq = ++fillSeq.current;

    const focusLater = (fn: () => void) =>
      window.setTimeout(() => {
        if (seq !== fillSeq.current) return;
        fn();
      }, 0);

    // Direct autofill for demo accounts
    const account = ENABLE_ROLE_AUTOFILL ? ROLE_CREDENTIALS[role] : undefined;

    if (account) {
      form.setValue("email", account.email, {
        shouldValidate: true,
        shouldDirty: true,
      });

      form.setValue("password", account.password, {
        shouldValidate: true,
        shouldDirty: true,
      });

      focusLater(() =>
        formRef.current
          ?.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
          )
          ?.focus()
      );

      return;
    }

    // Existing browser-based sign-in fallback
    const known =
      remembered?.accounts[role] ??
      (DEMO_LOGIN
        ? DEMO_IDENTITIES.find((d) => d.role === role)?.email
        : undefined);

    // Clear previous account credentials
    form.setValue("email", known ?? "", {
      shouldValidate: true,
    });

    form.setValue("password", "");

    const saved = await savedSignIn();

    // Another role was selected meanwhile
    if (seq !== fillSeq.current) return;

    if (saved && known && saved.id === known) {
      form.setValue("email", saved.id, {
        shouldValidate: true,
      });

      form.setValue("password", saved.password, {
        shouldValidate: true,
      });

      focusLater(() =>
        formRef.current
          ?.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
          )
          ?.focus()
      );

      return;
    }

    if (known) {
      focusLater(() => form.setFocus("password"));
    } else {
      const name =
        ACCOUNT_TYPES.find((t) => t.role === role)?.name ??
        role;

      setNotice({
        role,
        text: `No sign-in for ${name} is saved in this browser yet. Sign in once and let the browser save the password; next time this card fills it.`,
      });

      focusLater(() => form.setFocus("email"));
    }
  };

  const [featured, ...others] = ACCOUNT_TYPES;
  const SelectedIcon = selected.icon;
  const shownError = error ?? (demoSignIn.error ? describeError(demoSignIn.error) : null);

  return (
    <div className="relative min-h-svh overflow-x-hidden bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] bg-[linear-gradient(to_right,color-mix(in_oklab,var(--primary)_16%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--primary)_16%,transparent)_1px,transparent_1px)] mask-[linear-gradient(to_bottom,#000_0%,transparent_100%)] bg-size-[32px_32px]"
      />
      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-6 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex rounded-sm bg-white p-1.5 shadow-sm ring-1 ring-black/5">
            <BrandMark className="size-7" />
          </span>
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight text-foreground">{APP_NAME}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{APP_SUBTITLE}</p>
          </div>
        </div>
        <ThemeSwitch />
      </header>

      <main className="relative mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:py-12">
        {/* Sign-in first in reading order (and on small screens); placed on the right from lg. */}
        <section aria-labelledby="sign-in-title" className="lg:sticky lg:top-8 lg:col-start-2 lg:row-start-1">
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <h1 id="sign-in-title" className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Use your company account to continue.</p>
            <p className="mt-4 flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
              <SelectedIcon aria-hidden className="size-3.5 shrink-0 text-primary" />
              Account type: <span className="font-medium text-foreground">{selected.name}</span>
            </p>
            {notice?.role === accountType && (
              <p role="status" className="mt-2 text-xs text-muted-foreground">
                {notice.text}
              </p>
            )}

            {MOCK_MODE && (
              <Alert className="mt-4 border-simulated/25 bg-simulated-subtle text-simulated">
                <FlaskConical aria-hidden />
                <AlertTitle>Demo mode with mock data</AlertTitle>
                <AlertDescription className="text-simulated">Responses come from local fixtures. Any password works for the demo identities.</AlertDescription>
              </Alert>
            )}

            {shownError && (
              <Alert variant="destructive" className="mt-4" role="alert">
                <CircleX aria-hidden />
                <AlertTitle>{shownError.status === 401 ? "Email or password is incorrect" : shownError.title}</AlertTitle>
                <AlertDescription>{shownError.status === 401 ? "Check both and try again." : shownError.message}</AlertDescription>
              </Alert>
            )}

            <Form {...form}>
              <form ref={formRef} method="post" onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="gap-0">
                      <FormLabel className={LABEL}>Work email</FormLabel>
                      <div className="relative">
                        <Mail aria-hidden className={AUTH_ICON} />
                        <FormControl>
                          <input type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoFocus={!remembered} spellCheck={false} placeholder="you@company.com" className={AUTH_INPUT} {...field} />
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
                      <FormLabel className={LABEL}>Password</FormLabel>
                      <div className="relative">
                        <Lock aria-hidden className={AUTH_ICON} />
                        <FormControl>
                          <input type={show ? "text" : "password"} autoComplete="current-password" autoFocus={!!remembered} placeholder="Enter your password" className={cn(AUTH_INPUT, "pr-10")} {...field} />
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
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground select-none">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
                    checked={remember}
                    aria-describedby="remember-hint"
                    onChange={(e) => {
                      setRemember(e.target.checked);
                      if (!e.target.checked) writeRemembered(null); // forget at once, not only at the next sign-in
                    }}
                  />
                  <span>
                    Remember my email on this device
                    <span id="remember-hint" className="block text-xs text-muted-foreground">Only on a device you trust. This option remembers your email only.</span>
                  </span>
                </label>
                <SubmitButton type="submit" size="lg" disabled={demoSignIn.isPending} className={cn("w-full", PRIMARY_TEXT_DARK, "dark:hover:bg-[color-mix(in_oklab,var(--primary)_75%,black)]")} pending={form.formState.isSubmitting} pendingLabel="Signing in">
                  Sign in
                </SubmitButton>
              </form>
            </Form>

            {/* {demoAccount && (
              <div className="mt-5 border-t border-hairline pt-4">
                <p id="demo-sign-in-note" className="flex gap-2 text-xs text-muted-foreground">
                  <FlaskConical aria-hidden className="mt-px size-3.5 shrink-0 text-simulated" />
                  <span>
                    Demo environment: continue as <span className="font-medium text-foreground">{demoAccount.name}</span> ({demoAccount.email}) without a password.
                  </span>
                </p>
                <SubmitButton
                  type="button"
                  variant="outline"
                  className="mt-3 w-full"
                  aria-describedby="demo-sign-in-note"
                  disabled={form.formState.isSubmitting}
                  pending={demoSignIn.isPending}
                  pendingLabel="Signing in to the demo account"
                  onClick={() => {
                    setError(null);
                    demoSignIn.mutate(demoAccount.email);
                  }}
                >
                  Continue as demo account
                </SubmitButton>
              </div>
            )} */}

            <p className="mt-6 flex gap-2 border-t border-hairline pt-4 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden strokeWidth={1.75} className="mt-px size-4 shrink-0 text-primary" />
              Nothing leaves the company without an approval. Every action is recorded in the audit log.
            </p>
          </div>
        </section>

        <section aria-labelledby="account-types-title" className="lg:col-start-1 lg:row-start-1">
          <h2 id="account-types-title" className="text-lg font-semibold tracking-tight text-foreground">Choose your account type</h2>
          <p id="account-types-note" className="mt-1 text-sm text-muted-foreground">
            {ENABLE_ROLE_AUTOFILL ? "Choose a card to fill its email and password." :"Choose a card to fill the sign-in your browser saved for it."} Your access always comes from your own account,
            not from this choice.
            {DEMO_LOGIN && !ENABLE_ROLE_AUTOFILL && " Demo build: without a saved sign-in, the card fills its demo email."}
          </p>
          <fieldset className="mt-5" aria-describedby="account-types-note">
            <legend className="sr-only">Account type</legend>
            <AccountCard t={featured} checked={accountType === featured.role} onSelect={() => { if (ENABLE_ROLE_AUTOFILL) void fillFor(featured.role); else setAccountType(featured.role); }} onActivate={() => void fillFor(featured.role)} />
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {others.map((t) => (
                <AccountCard key={t.role} t={t} checked={accountType === t.role} onSelect={() => { if (ENABLE_ROLE_AUTOFILL) void fillFor(t.role); else setAccountType(t.role); }} onActivate={() => void fillFor(t.role)} />
              ))}
            </div>
          </fieldset>
        </section>
      </main>
    </div>
  );
}

/** One account type as a radio card. The administrator card is the primary one: accent tile, highlighted border, "Full Access". */
function AccountCard({ t, checked, onSelect, onActivate }: { t: AccountType; checked: boolean; onSelect: () => void; onActivate: () => void }) {
  const id = `account-${t.role}`;
  const Icon = t.icon;
  const big = !!t.featured;
  return (
    <label
      htmlFor={id}
      data-checked={checked || undefined}
      // A pointer click on the card. The click the browser then forwards to the radio (and arrow-key moves) only select.
      onClick={(e) => {
        if (!(e.target instanceof HTMLInputElement) && (!ENABLE_ROLE_AUTOFILL || checked)) onActivate();
      }}
      className={cn(
        "relative flex cursor-pointer gap-3 rounded-lg border bg-card pr-9 transition-[border-color,box-shadow,background-color] duration-150 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/35",
        big
          ? "gap-4 border-primary/40 bg-[color-mix(in_oklab,var(--primary)_6%,var(--card))] p-4 shadow-sm sm:p-5"
          : "border-border p-3.5 hover:border-subtle-foreground/40",
        checked && (big ? "border-primary ring-2 ring-primary/20" : "border-primary/70 bg-[color-mix(in_oklab,var(--primary)_4%,var(--card))]"),
      )}
    >
      <input
        id={id}
        type="radio"
        name="account-type"
        value={t.role}
        checked={checked}
        onChange={onSelect}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            if (ENABLE_ROLE_AUTOFILL) e.preventDefault();
            onActivate();
          }
        }}
        className="sr-only"
        aria-labelledby={big ? `${id}-name ${id}-badge` : `${id}-name`}
        aria-describedby={`${id}-desc ${id}-perm`}
      />
      <span
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center rounded-md transition-colors",
          big ? "size-11 bg-primary text-primary-foreground shadow-sm" : "size-8 bg-muted text-muted-foreground",
          checked && !big && "bg-primary/10 text-primary",
        )}
      >
        <Icon className={big ? "size-5.5" : "size-4"} strokeWidth={big ? 2 : 1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span id={`${id}-name`} className={cn("font-semibold text-foreground", big ? "text-base" : "text-sm")}>{t.name}</span>
          {big && (
            <span id={`${id}-badge`} className={cn("rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] leading-4 font-semibold text-primary-foreground", PRIMARY_TEXT_DARK)}>
              Full Access
            </span>
          )}
        </span>
        <span id={`${id}-desc`} className={cn("mt-0.5 block text-pretty", big ? "text-sm text-foreground/85" : "text-xs text-muted-foreground")}>{t.description}</span>
        <span id={`${id}-perm`} className={cn("block text-pretty text-xs text-muted-foreground", big ? "mt-2" : "mt-1.5")}>{t.permissions}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "absolute top-3 right-3 grid size-4.5 place-items-center rounded-full border transition-colors",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
        )}
      >
        {checked && <Check className="size-3" strokeWidth={3} />}
      </span>
    </label>
  );
}

function ThemeSwitch() {
  const { resolvedTheme } = useTheme();
  const switchTheme = useAnimatedThemeSwitch();
  const dark = resolvedTheme === "dark";
  return (
    <Button type="button" variant="outline" size="icon" onClick={() => switchTheme()} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </Button>
  );
}
