import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeError } from "@/api/error-mapper";
import { changePassword } from "../api/auth-api";

/** Mirrors the server rule (app/core/security.py password_problems): length first; the server has the final word. */
export const PASSWORD_MIN_LENGTH = 12;

/**
 * Self-service password change (production hardening): replaces a password an administrator issued. The server checks
 * the current password and the rules, and signs out every other session of the user; this one stays signed in.
 */
export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const err = {
    current: !current ? "Enter your current password" : null,
    next: next.length < PASSWORD_MIN_LENGTH ? `Use at least ${PASSWORD_MIN_LENGTH} characters` : next === current ? "Choose a password you have not used here" : null,
    confirm: confirm !== next ? "The two new passwords differ" : null,
  };
  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setTouched(false);
    setError(null);
  };
  const submit = async () => {
    setTouched(true);
    setError(null);
    if (err.current || err.next || err.confirm) return;
    setPending(true);
    try {
      const r = await changePassword(current, next);
      toast.success(r.other_sessions_revoked ? `Password changed. ${r.other_sessions_revoked} other session(s) were signed out.` : "Password changed.");
      reset();
      onOpenChange(false);
    } catch (e) {
      setError(describeError(e).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (pending) return;
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-[26rem]">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>At least {PASSWORD_MIN_LENGTH} characters. A short sentence is easier to remember than symbols. Your other sessions will be signed out.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Field label="Current password" htmlFor="pw-current" required error={touched ? err.current : null}>
            <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} aria-invalid={touched && !!err.current} />
          </Field>
          <Field label="New password" htmlFor="pw-new" required error={touched ? err.next : null}>
            <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={touched && !!err.next} />
          </Field>
          <Field label="Repeat the new password" htmlFor="pw-confirm" required error={touched ? err.confirm : null}>
            <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={touched && !!err.confirm} />
          </Field>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>Cancel</Button>
            <SubmitButton type="submit" pending={pending} pendingLabel="Saving">Change password</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
