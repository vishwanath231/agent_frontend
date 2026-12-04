import { Link } from "react-router-dom";
import type { SendAuthorisationRecord } from "@/api/types";
import { Panel } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { formatDateTime } from "@/utils/date";

/**
 * P-04 §8 authorisation record of an approval-gated outbound message (S-2 customer follow-ups, S-3 supplier follow-ups):
 * who approved which exact version, under which role and basis, every send attempt and the audit history. Read-only;
 * everything comes from the backend (immutable snapshot, approval decisions, executions, audit log).
 */
export function AuthorisationRecordPanel({ data, isLoading, error }: { data?: SendAuthorisationRecord; isLoading: boolean; error: unknown }) {
  return (
    <Panel title="Authorisation record" description="Approvals of each message version, send attempts and history (read-only)">
      {isLoading ? <DetailSkeleton /> : error ? <ErrorState error={error} compact /> : !data ? null : (
        <div className="grid gap-4 text-[0.8125rem]">
          <section aria-label="Approvals">
            <h3 className="mb-1.5 font-medium">Approvals</h3>
            {data.approvals.length === 0 ? <p className="text-muted-foreground">No approval requested yet.</p> : (
              <ul className="grid gap-2">
                {data.approvals.map((a) => (
                  <li key={a.approval_id} className="rounded-md border border-hairline px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/platform/approvals/${a.approval_id}`} className="font-medium text-primary tabular hover:underline">{a.approval_id}</Link>
                      <StatusBadge status={a.status} />
                      <span className="text-muted-foreground">message version {a.content_version}</span>
                      <span className="ml-auto font-mono text-[0.6875rem] text-subtle-foreground" title={a.content_hash}>{a.content_hash.slice(0, 12)}…</span>
                    </div>
                    <ul className="mt-1 grid gap-0.5 text-support text-subtle-foreground">
                      {a.decisions.map((d, i) => (
                        <li key={i}>
                          {humanize(d.decision)} by <span className="text-foreground">{d.by}</span>
                          {d.roles?.length ? ` as ${d.roles.map(humanize).join(", ")}` : ""}
                          {d.basis ? ` (${humanize(d.basis)})` : ""} · {formatDateTime(d.at)}
                          {d.reason ? ` · “${d.reason}”` : ""}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label="Send attempts">
            <h3 className="mb-1.5 font-medium">Send attempts</h3>
            {data.executions.length === 0 ? <p className="text-muted-foreground">Not sent.</p> : (
              <ul className="grid gap-1">
                {data.executions.map((e) => (
                  <li key={e.execution_id} className="flex flex-wrap items-center gap-2">
                    <span className="tabular">{e.execution_id}</span>
                    <StatusBadge status={e.status} />
                    <span className="text-muted-foreground">to {e.recipient ?? "—"} · {e.mode ?? "—"} · {e.attempts} attempt{e.attempts === 1 ? "" : "s"}</span>
                    {e.error && <span className="text-danger">{e.error}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label="History">
            <h3 className="mb-1.5 font-medium">History</h3>
            <ol className="grid gap-0.5 text-support">
              {data.history.map((h, i) => (
                <li key={i} className="flex flex-wrap gap-x-2"><span className="tabular text-muted-foreground">{formatDateTime(h.at)}</span><span className="font-medium">{h.action}</span><span className="text-subtle-foreground">{h.actor}</span></li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Panel>
  );
}
