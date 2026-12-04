import { useMemo, useState } from "react";
import type { List, UserRef } from "@/api/types";
import { queryKeys } from "@/api/query-keys";
import { useApiQuery } from "@/hooks/use-api";
import { Panel } from "@/components/shared/section";
import { Combobox } from "@/components/forms/combobox";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/feedback/submit-button";
import { useAuth } from "@/features/auth";
import { roleLabel } from "@/constants/roles";
import { formatDateTime } from "@/utils/date";
import { useDelegate } from "../api/approval-queries";

/** API-53 delegation: route my approvals to another eligible user until a date (audited). */
export function DelegationPanel() {
  const { user } = useAuth();
  const users = useApiQuery<List<UserRef>>(queryKeys.users, "/api/v1/users", { staleTime: 5 * 60_000 });
  const m = useDelegate();
  const [to, setTo] = useState<string | null>(null);
  const [until, setUntil] = useState("");
  const [touched, setTouched] = useState(false);
  const options = useMemo(() => (users.data?.items ?? []).filter((u) => u.id !== user?.id).map((u) => ({ value: u.id, label: u.name, description: `${u.id} · ${u.roles.map(roleLabel).join(", ")}` })), [users.data, user]);
  if (!user) return null;
  const err = !to ? "Choose a delegate" : !until ? "Choose an end date" : new Date(until) <= new Date() ? "The end must be in the future" : null;
  return (
    <Panel title="Approval delegation" description="While delegated, your pending approvals can be decided by the delegate. The server checks the delegate's eligibility.">
      <div className="grid max-w-xl gap-4">
        <p className="text-[0.8125rem]">
          {user.delegate_to ? <>Currently delegated to <strong>{user.delegate_to}</strong>{user.delegate_until ? ` until ${formatDateTime(user.delegate_until)}` : ""}.</> : "No delegation is active."}
        </p>
        <Field label="Delegate to" required error={touched && !to ? "Choose a delegate" : null}>
          <Combobox options={options} value={to} onChange={setTo} loading={users.isLoading} placeholder="Select user" searchPlaceholder="Search name or role" />
        </Field>
        <Field label="Until" htmlFor="del-until" required error={touched && to && err !== "Choose a delegate" ? err : null}>
          <Input id="del-until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <SubmitButton pending={m.isPending && !!to} onClick={async () => { setTouched(true); if (err) return; await m.mutateAsync({ delegate_to: to, until: new Date(until).toISOString() }); }}>Set delegation</SubmitButton>
          {user.delegate_to && <Button variant="outline" disabled={m.isPending} onClick={() => m.mutate({ delegate_to: null, until: null })}>End delegation</Button>}
        </div>
      </div>
    </Panel>
  );
}
