// Approval queue and decision screen. The decision is bound to the artifact hash shown here (P-04).
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Badge, Button, DataTable, Field, Guard, Json, KV, Notice, Page, Section, Tabs, d, dt, inr, useAction, useApi } from "../ui";

const ARTIFACT_LINK: Record<string, (id: string) => string> = {
  quotation: (id) => `/sales/quotations/${id}`,
  rfq: (id) => `/procurement/rfqs/${id}`,
  comparison: (id) => `/procurement/comparisons/${id}`,
  purchase_order: (id) => `/procurement/purchase-orders/${id}`,
};

export function Approvals() {
  const [tab, setTab] = useState("mine");
  const url = tab === "mine" ? "/api/v1/approvals?mine=true" : `/api/v1/approvals?status=${tab}`;
  const q = useApi(url, [tab]);
  return (
    <Page title="Approvals" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Tabs value={tab} onChange={setTab} tabs={[["mine", "Waiting for me"], ["pending", "All pending"], ["approved", "Approved"], ["rejected", "Rejected"], ["all", "All"]]} />
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            empty="No approvals."
            cols={[
              { key: "id", label: "Approval", render: (r) => <Link to={`/approvals/${r.id}`}>{r.id}</Link> },
              { key: "action", label: "Action" },
              { key: "artifact_id", label: "Document", render: (r) => <Link to={(ARTIFACT_LINK[r.artifact_type] || (() => "#"))(r.artifact_id)}>{r.artifact_id} v{r.artifact_version}</Link> },
              { key: "amount", label: "Amount", render: (r) => inr(r.amount) },
              { key: "band", label: "Band", render: (r) => <Badge>{r.band}</Badge> },
              { key: "current_stage_roles", label: "Waiting on", render: (r) => (r.status === "pending" ? (r.current_stage_roles || []).join(" or ") : "—") },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "created_at", label: "Requested", render: (r) => dt(r.created_at) },
              { key: "expires_at", label: "Expires", render: (r) => d(r.expires_at) },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

// Package keys look like "4_policy_checks" -> "4. Policy checks" (P-04 ten-section package).
const sectionTitle = (k: string) => {
  const m = k.match(/^(\d+)_(.*)$/);
  const t = (m ? m[2] : k).replace(/_/g, " ");
  return `${m ? m[1] + ". " : ""}${t.charAt(0).toUpperCase()}${t.slice(1)}`;
};

export function ApprovalDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/approvals/${id}`);
  const act = useAction();
  const [reason, setReason] = useState("");
  return (
    <Guard q={q}>
      {(a: any) => {
        const decide = (decision: string) =>
          act.run(async () => {
            await api.post(`/api/v1/approvals/${a.id}/decision`, { decision, reason: reason || null, artifact_hash: a.artifact_hash });
            setReason("");
            q.reload();
          }, `Decision recorded: ${decision}.`);
        const link = ARTIFACT_LINK[a.artifact_type]?.(a.artifact_id);
        return (
          <Page
            title={`${a.action} · ${a.id}`}
            sub={<><Badge>{a.status}</Badge> · band <Badge>{a.band}</Badge> · {inr(a.amount)} · stage {a.stage + 1} of {a.required_roles?.length}</>}
            actions={<>{link && <Link className="border rounded px-2.5 py-1 bg-white" to={link}>Open {a.artifact_id}</Link>}<Button onClick={q.reload}>Refresh</Button></>}
          >
            {act.view}
            {a.artifact_changed && <Notice>The document changed after this approval was requested. This approval can no longer be used; a new one is required.</Notice>}
            <Section title="Binding">
              <KV rows={[
                ["Document", `${a.artifact_type} ${a.artifact_id} version ${a.artifact_version}`],
                ["Approved content hash (SHA-256)", <code className="text-xs break-all">{a.artifact_hash}</code>],
                ["Current content hash", <code className="text-xs break-all">{a.current_artifact_hash || "—"}</code>],
                ["Required approvers", (a.required_roles || []).map((s: string[], i: number) => `stage ${i + 1}: ${s.join(" or ")}`).join(" → ")],
                ["Requested by", `${a.requested_by}${a.requested_for_user ? ` for ${a.requested_for_user}` : ""}`],
                ["Expires", dt(a.expires_at)],
                ["Execution", a.execution_status || "—"],
              ]} />
            </Section>
            {a.actionable && (
              <Section title="Your decision">
                <Field label="Reason (required to reject or request changes)">
                  <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <div className="flex gap-2">
                  <Button kind="primary" onClick={() => decide("approve")}>Approve exactly this version</Button>
                  <Button onClick={() => decide("request_changes")} disabled={!reason}>Request changes</Button>
                  <Button kind="danger" onClick={() => decide("reject")} disabled={!reason}>Reject</Button>
                </div>
              </Section>
            )}
            {!a.actionable && a.status === "pending" && <Notice>You cannot decide this approval (not your role or stage, or you requested it — self-approval is not allowed).</Notice>}
            {Object.entries(a.package || {}).sort(([x], [y]) => parseInt(x) - parseInt(y)).map(([k, v]) => (
              <Section key={k} title={sectionTitle(k)}>
                {v && typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every((x) => typeof x !== "object" || x === null) ? (
                  <KV rows={Object.entries(v as object).map(([kk, vv]) => [kk.replace(/_/g, " "), /total|amount|price|cost|gst|tax/.test(kk) && vv !== null && !isNaN(Number(vv)) ? inr(vv as string) : String(vv ?? "—")])} />
                ) : (
                  <Json value={v} />
                )}
              </Section>
            ))}
            <Section title="Decisions">
              <DataTable rows={(a.decisions || []).map((x: any, i: number) => ({ id: i, ...x }))} filter={false} empty="No decisions yet." cols={[{ key: "at", label: "When", render: (x) => dt(x.at) }, { key: "by", label: "By" }, { key: "on_behalf_of", label: "On behalf of" }, { key: "decision", label: "Decision", render: (x) => <Badge>{x.decision}</Badge> }, { key: "stage", label: "Stage" }, { key: "reason", label: "Reason" }]} />
            </Section>
          </Page>
        );
      }}
    </Guard>
  );
}
