import { useState } from "react";
import { Link2, Link2Off, RefreshCw } from "lucide-react";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { formatAge, formatDateTime } from "@/utils/date";
import { useOutlookConnect, useOutlookDisconnect, useOutlookStatus, useOutlookSync, type OutlookStatus } from "../api/mail-connection-queries";

const STATUS: Record<OutlookStatus["status"], { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
  connected: { tone: "success", label: "Connected" },
  pending: { tone: "warning", label: "Sign-in in progress" },
  error: { tone: "danger", label: "Needs attention" },
  disconnected: { tone: "neutral", label: "Not connected" },
};

/** Result codes the OAuth callback appends (?outlook=…); never provider text. */
export const CONNECT_RESULT: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Outlook connected. Mail received from now on is read every minute." },
  cancelled: { ok: false, text: "Sign-in was cancelled. Nothing changed." },
  wrong_account: { ok: false, text: "That Microsoft account is not the configured one (OUTLOOK_EMAIL). Sign in with the configured account." },
  expired: { ok: false, text: "The sign-in link expired or was already used. Start again." },
  error: { ok: false, text: "Microsoft sign-in failed. Check the app registration and the server log, then try again." },
};

/** PROPOSED (agent-backend B-04): the Outlook mailbox the agents read, and whether approved mail is really sent from it. */
export function MailConnectionPanel({ result }: { result?: string | null }) {
  const { can } = useAuth();
  const q = useOutlookStatus();
  const connect = useOutlookConnect();
  const sync = useOutlookSync();
  const disconnect = useOutlookDisconnect();
  const [confirm, setConfirm] = useState(false);
  const canWrite = can("policies.write");
  const outcome = result ? CONNECT_RESULT[result] ?? CONNECT_RESULT.error : null;

  if (q.isLoading) return <TableSkeleton rows={5} columns={2} withToolbar={false} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  const st = STATUS[s.status];
  const connected = s.status === "connected";

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {outcome && <InlineWarning tone={outcome.ok ? "info" : "warning"} className="xl:col-span-2">{outcome.text}</InlineWarning>}
      <Panel
        title="Outlook mailbox"
        description="Customer enquiries and supplier replies arrive here and enter the same pipeline as simulator mail. Tokens stay on the server."
      >
        {!s.configured ? (
          <InlineWarning tone="info">
            Outlook is not configured on the server. Set OUTLOOK_ENABLED, OUTLOOK_CLIENT_ID and OUTLOOK_CLIENT_SECRET in agent-backend's .env and restart it.
          </InlineWarning>
        ) : (
          <dl className="grid grid-cols-[9.375rem_minmax(0,1fr)] gap-y-2 text-[0.8125rem]">
            <dt className="text-muted-foreground">Status</dt><dd><Pill tone={st.tone}>{st.label}</Pill></dd>
            <dt className="text-muted-foreground">Account</dt><dd className="truncate">{s.account_email ?? s.expected_email ?? "Not set"}</dd>
            <dt className="text-muted-foreground">Folder read</dt><dd>{s.folder}</dd>
            <dt className="text-muted-foreground">New conversations</dt><dd>{s.inbound_mailbox === "sales" ? "Sales mailbox" : "Purchase mailbox"} (replies follow their thread)</dd>
            <dt className="text-muted-foreground">Connected since</dt><dd>{s.connected_at ? formatDateTime(s.connected_at) : "Not connected"}</dd>
            <dt className="text-muted-foreground">Last sync</dt><dd>{s.last_sync_at ? formatAge(s.last_sync_at) : "Never"}</dd>
          </dl>
        )}
        {s.last_error && <InlineWarning tone="warning" className="mt-3">{s.last_error}</InlineWarning>}
        {connected && <p className="text-support mt-3 text-muted-foreground">Only mail received after connecting is read. Earlier mail in the mailbox is never imported.</p>}
        {canWrite && s.configured && (
          <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
            <Button size="sm" variant={connected ? "outline" : "default"} onClick={() => connect.mutate()} disabled={connect.isPending}>
              <Link2 aria-hidden /> {connected || s.status === "error" ? "Reconnect" : "Connect Outlook"}
            </Button>
            {connected && (
              <Button size="sm" variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
                <RefreshCw aria-hidden className={sync.isPending ? "animate-spin" : undefined} /> Sync now
              </Button>
            )}
            {s.status !== "disconnected" && (
              <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}><Link2Off aria-hidden /> Disconnect</Button>
            )}
          </div>
        )}
      </Panel>
      <Panel title="Sending" description="Approved quotations, RFQs and POs. Set on the server; this screen cannot turn it on.">
        <div className="grid gap-3 text-[0.8125rem]">
          <div>
            {s.send_enabled
              ? <Pill tone="warning">On: approved mail is sent from Outlook</Pill>
              : <Pill tone="simulated">Off: approved mail stays in the simulator outbox</Pill>}
          </div>
          <div>
            <div className="text-muted-foreground">Allowed recipients</div>
            {s.allowed_recipients.length > 0
              ? <ul className="mt-1 flex flex-wrap gap-1.5">{s.allowed_recipients.map((r) => <li key={r}><code className="rounded bg-surface-secondary px-1.5 py-0.5 text-[0.75rem]">{r}</code></li>)}</ul>
              : <p className="mt-1">None. Outside production every real send is refused.</p>}
          </div>
          <p className="text-support text-muted-foreground">Real sending needs MAIL_MODE=outlook and ALLOW_EXTERNAL_SEND=true, and every send still needs its approval.</p>
        </div>
      </Panel>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        destructive
        title="Disconnect Outlook?"
        description="The stored sign-in is deleted and the mailbox is no longer read. Mail already imported stays. You can also remove the app's access in your Microsoft account settings."
        confirmLabel="Disconnect"
        pending={disconnect.isPending}
        onConfirm={async () => { await disconnect.mutateAsync(); setConfirm(false); }}
      />
    </div>
  );
}
