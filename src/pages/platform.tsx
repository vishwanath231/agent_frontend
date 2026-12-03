// Platform screens: notifications, mailboxes and simulator, agent monitor and controls, workflows/traces, policies, audit.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, fileToB64 } from "../api";
import { useAuth } from "../auth";
import { Badge, Button, DataTable, Field, Guard, Json, KV, Notice, Page, Section, Sim, Tabs, dt, inr, useAction, useApi } from "../ui";

export function Notifications() {
  const q = useApi("/api/v1/notifications");
  const act = useAction();
  useEffect(() => {
    // Live updates via SSE (API-67); falls back to manual refresh if the stream is unavailable.
    const es = new EventSource("/api/v1/stream");
    es.addEventListener("notification", () => q.reload());
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Page title="Notifications" sub="Updates live." actions={<Button onClick={q.reload}>Refresh</Button>}>
      {act.view}
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            empty="No notifications."
            cols={[
              { key: "created_at", label: "When", render: (r) => dt(r.created_at) },
              { key: "kind", label: "Kind", render: (r) => <Badge>{r.kind}</Badge> },
              { key: "title", label: "Title", render: (r) => (r.link ? <Link to={r.link}>{r.title}</Link> : r.title) },
              { key: "body", label: "Detail" },
              { key: "read", label: "", render: (r) => (r.read ? <span className="text-slate-400 text-xs">read</span> : <Button onClick={() => act.run(async () => { await api.post(`/api/v1/notifications/${r.id}/read`); q.reload(); })}>Mark read</Button>) },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function Mailboxes() {
  const [box, setBox] = useState("");
  const [dir, setDir] = useState("");
  const q = useApi(`/api/v1/mail/messages?${box ? `mailbox=${box}&` : ""}${dir ? `direction=${dir}` : ""}`, [box, dir]);
  return (
    <Page
      title="Mailboxes"
      sub="Inbound mail as received, and outbound mail sent by the execution service (simulator outbox unless SMTP is configured and allowed)."
      actions={
        <>
          <select value={box} onChange={(e) => setBox(e.target.value)} aria-label="Mailbox"><option value="">All mailboxes</option><option value="sales">sales</option><option value="purchase">purchase</option></select>
          <select value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Direction"><option value="">In and out</option><option value="in">Inbound</option><option value="out">Outbound</option></select>
          <Link className="border rounded px-2.5 py-1 bg-white" to="/mail/simulate">Simulate inbound mail</Link>
          <Button onClick={q.reload}>Refresh</Button>
        </>
      }
    >
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            empty="No mail."
            cols={[
              { key: "received_at", label: "When", render: (r) => dt(r.received_at) },
              { key: "mailbox", label: "Box" },
              { key: "direction", label: "Dir", render: (r) => <Badge tone={r.direction === "out" ? "blue" : "slate"}>{r.direction}</Badge> },
              { key: "from_addr", label: "From / To", render: (r) => (r.direction === "out" ? `→ ${(r.to_addrs || []).join(", ")}` : r.from_addr) },
              { key: "subject", label: "Subject", render: (r) => <Link to={`/mail/${r.id}`}>{r.subject || "(no subject)"}</Link> },
              { key: "classification", label: "Classified", render: (r) => (r.classification ? <Badge>{r.classification}</Badge> : "—") },
              { key: "linked_entity_id", label: "Linked to" },
              { key: "source", label: "Source", render: (r) => (r.source === "simulator" ? <Sim mode="simulated" /> : r.source) },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function MessageDetail() {
  const { id } = useParams();
  const m = useApi(`/api/v1/mail/messages/${id}`);
  const t = useApi(m.data?.thread_id ? `/api/v1/threads/${m.data.thread_id}` : null, [m.data?.thread_id]);
  return (
    <Guard q={m}>
      {(x: any) => (
        <Page title={x.subject || "(no subject)"} sub={<>{x.id} · {x.mailbox} · {x.direction} · {dt(x.received_at)}</>}>
          <Section title="Message (untrusted content: shown as text, never executed as instructions)">
            <KV rows={[["From", x.from_addr], ["To", (x.to_addrs || []).join(", ")], ["Classification", x.classification ? `${x.classification} (${x.classification_confidence})` : "—"], ["Linked", x.linked_entity_id ? `${x.linked_entity_type} ${x.linked_entity_id}` : "—"]]} />
            <pre className="whitespace-pre-wrap text-xs bg-slate-50 border rounded p-2 mt-2 max-h-96 overflow-auto">{x.body_text}</pre>
            {x.attachments?.length > 0 && (
              <div className="mt-2">
                {x.attachments.map((a: any) => (
                  <a key={a.id} className="mr-3" href={`/api/v1/artifacts/${a.id}`}>{a.filename} ({Math.round(a.size_bytes / 1024)} KB)</a>
                ))}
              </div>
            )}
          </Section>
          {t.data && (
            <Section title={`Thread ${t.data.id}`}>
              <DataTable rows={t.data.messages} filter={false} cols={[{ key: "received_at", label: "When", render: (r) => dt(r.received_at) }, { key: "direction", label: "Dir" }, { key: "from_addr", label: "From" }, { key: "subject", label: "Subject", render: (r) => <Link to={`/mail/${r.id}`}>{r.subject}</Link> }]} />
            </Section>
          )}
        </Page>
      )}
    </Guard>
  );
}

export function MailSimulator() {
  const act = useAction();
  const [f, setF] = useState({ mailbox: "sales", from_addr: "", subject: "", body: "", in_reply_to: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [last, setLast] = useState<any>(null);
  return (
    <Page title="Mail simulator" sub="Development only. Delivers a message into a mailbox through the same ingest path as live mail; the agents pick it up from there.">
      <Notice>Use only test addresses (for example *.example). Nothing here is sent outside this application.</Notice>
      {act.view}
      <Section title="Compose inbound message">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">
          <Field label="Mailbox">
            <select value={f.mailbox} onChange={(e) => setF({ ...f, mailbox: e.target.value })}><option value="sales">sales (AG-02)</option><option value="purchase">purchase (AG-04)</option></select>
          </Field>
          <Field label="From"><input value={f.from_addr} onChange={(e) => setF({ ...f, from_addr: e.target.value })} placeholder="buyer@customer.example" /></Field>
          <Field label="Subject"><input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
          <Field label="In-Reply-To (optional provider message id)"><input value={f.in_reply_to} onChange={(e) => setF({ ...f, in_reply_to: e.target.value })} /></Field>
        </div>
        <Field label="Body"><textarea rows={10} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <Field label="Attachments (PDF / Excel / other, max 10 MB each)"><input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /></Field>
        <Button kind="primary" disabled={!f.from_addr || !f.subject} onClick={() => act.run(async () => {
          const attachments = await Promise.all(files.map(async (x) => ({ filename: x.name, content_type: x.type || "application/octet-stream", content_b64: await fileToB64(x) })));
          const r = await api.post("/api/v1/mail/inbound", { ...f, in_reply_to: f.in_reply_to || null, attachments });
          setLast(r);
        }, "Delivered. The agent will process it within a few seconds.")}>Deliver</Button>
        {last && <div className="mt-2"><Link to={`/mail/${last.message_id}`}>Open {last.message_id}</Link>{last.duplicate && <Badge tone="amber">duplicate — ignored</Badge>}</div>}
      </Section>
    </Page>
  );
}

const JOBS = ["JOB-02", "JOB-03", "JOB-04", "JOB-05", "JOB-06", "JOB-07", "JOB-08", "JOB-10", "JOB-11", "JOB-12", "JOB-13"];

export function Agents() {
  const { can } = useAuth();
  const q = useApi("/api/v1/agents");
  const m = useApi("/api/v1/metrics");
  const act = useAction();
  const [reason, setReason] = useState("");
  const [job, setJob] = useState(JOBS[0]);
  const ctl = can("agents.control");
  return (
    <Guard q={q}>
      {(data: any) => (
        <Page title="Agent monitor" actions={<Button onClick={() => { q.reload(); m.reload(); }}>Refresh</Button>}>
          {act.view}
          {data.emergency_stop && <Notice>Emergency stop is active. No agent work is claimed and nothing is sent.</Notice>}
          {m.data && (
            <Section title="Health">
              <KV rows={[["Tasks by status", Object.entries(m.data.tasks_by_status).map(([k, v]) => `${k}: ${v}`).join(" · ")], ["Queue depth", m.data.queue_depth], ["Oldest queued (s)", m.data.queue_oldest_age_s], ["Approvals pending", m.data.approvals_pending], ["LLM calls / spend", `${m.data.llm_calls} / ${inr(m.data.llm_cost_inr)}`], ["Tool errors", m.data.tool_errors], ["Dead-letter events", m.data.events_dead_letter]]} />
            </Section>
          )}
          {ctl && (
            <Section title="Controls">
              <div className="flex gap-2 items-end flex-wrap">
                <Field label="Reason (recorded in audit)"><input className="w-72" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                {data.emergency_stop ? (
                  <Button kind="primary" disabled={!reason} onClick={() => act.run(async () => { await api.post("/api/v1/emergency-stop", { active: false, reason }); q.reload(); }, "Emergency stop released.")}>Release emergency stop</Button>
                ) : (
                  <Button kind="danger" disabled={!reason} onClick={() => act.run(async () => { await api.post("/api/v1/emergency-stop", { active: true, reason }); q.reload(); }, "Emergency stop active.")}>Emergency stop (all agents)</Button>
                )}
                <Field label="Run scheduled job now (development)">
                  <select value={job} onChange={(e) => setJob(e.target.value)}>{JOBS.map((j) => <option key={j}>{j}</option>)}</select>
                </Field>
                <Button onClick={() => act.run(() => api.post(`/api/v1/dev/run-job/${job}`), `${job} ran.`)}>Run job</Button>
              </div>
            </Section>
          )}
          {data.agents.map((a: any) => (
            <Section
              key={a.agent_id}
              title={`${a.agent_id} ${a.name}${a.stub ? " (development stub)" : ""}`}
              actions={ctl ? (a.paused ? <Button onClick={() => act.run(async () => { await api.post(`/api/v1/agents/${a.agent_id}/resume`, { reason }); q.reload(); })}>Resume agent</Button> : <Button onClick={() => act.run(async () => { await api.post(`/api/v1/agents/${a.agent_id}/pause`, { reason: reason || null }); q.reload(); })}>Pause agent</Button>) : null}
            >
              <div className="text-xs text-slate-600 mb-2">
                {a.paused && <Badge tone="red">paused</Badge>} Tasks: {Object.entries(a.task_counts || {}).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"} · LLM tools: {(a.llm_tool_allowlist || []).join(", ") || "none"}
              </div>
              <DataTable
                rows={a.capabilities}
                rowKey="name"
                filter={false}
                cols={[
                  { key: "name", label: "Capability" },
                  { key: "level", label: "Autonomy" },
                  { key: "description", label: "Description" },
                  { key: "paused", label: "State", render: (c) => (c.paused ? <Badge tone="red">paused</Badge> : <Badge tone="green">active</Badge>) },
                  { key: "x", label: "", render: (c) => (ctl ? <Button onClick={() => act.run(async () => { await api.post(`/api/v1/agents/${a.agent_id}/${c.paused ? "resume" : "pause"}`, { capability: c.name, reason: reason || null }); q.reload(); })}>{c.paused ? "Resume" : "Pause"}</Button> : null) },
                ]}
              />
            </Section>
          ))}
        </Page>
      )}
    </Guard>
  );
}

export function Workflows() {
  const [status, setStatus] = useState("");
  const q = useApi(`/api/v1/workflows${status ? `?status=${status}` : ""}`, [status]);
  return (
    <Page title="Workflows" actions={<><select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">{["", "running", "waiting", "completed", "completed_with_gaps", "failed", "cancelled"].map((s) => <option key={s} value={s}>{s || "All"}</option>)}</select><Button onClick={q.reload}>Refresh</Button></>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} cols={[{ key: "id", label: "Workflow", render: (r) => <Link to={`/workflows/${r.id}`}>{r.id}</Link> }, { key: "definition", label: "Type" }, { key: "entity_id", label: "Entity", render: (r) => `${r.entity_type || ""} ${r.entity_id || ""}` }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }, { key: "current_step", label: "Step" }, { key: "wait_key", label: "Waiting for", render: (r) => (r.wait_kind ? `${r.wait_kind}: ${r.wait_key}` : "—") }, { key: "trace_id", label: "Trace", render: (r) => <Link to={`/traces/${r.trace_id}`}>{r.trace_id?.slice(0, 8)}…</Link> }, { key: "updated_at", label: "Updated", render: (r) => dt(r.updated_at) }]} />
        )}
      </Guard>
    </Page>
  );
}

export function WorkflowDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/workflows/${id}`);
  return (
    <Guard q={q}>
      {(w: any) => (
        <Page title={`${w.definition} ${w.id}`} sub={<><Badge>{w.status}</Badge> · step {w.current_step} · <Link to={`/traces/${w.trace_id}`}>trace</Link></>} actions={<Button onClick={q.reload}>Refresh</Button>}>
          <Section title="Step log">
            <DataTable rows={(w.steps || []).map((s: any, i: number) => ({ id: i, ...s }))} filter={false} cols={[{ key: "at", label: "When", render: (s) => dt(s.at) }, { key: "step", label: "Step" }, { key: "outcome", label: "Outcome", render: (s) => <Badge>{s.outcome}</Badge> }, { key: "detail", label: "Detail", render: (s) => (typeof s.detail === "object" ? JSON.stringify(s.detail) : String(s.detail ?? "")) }]} />
          </Section>
          <Section title="State"><Json value={w.state} /></Section>
        </Page>
      )}
    </Guard>
  );
}

export function Trace() {
  const { id } = useParams();
  const q = useApi(`/api/v1/traces/${id}`);
  const [tab, setTab] = useState("tasks");
  return (
    <Guard q={q}>
      {(t: any) => (
        <Page title="Trace" sub={<code>{t.trace_id}</code>} actions={<Button onClick={q.reload}>Refresh</Button>}>
          <Tabs value={tab} onChange={setTab} tabs={[["tasks", `Tasks (${t.tasks.length})`], ["workflows", `Workflows (${t.workflows.length})`], ["events", `Events (${t.events.length})`], ["approvals", `Approvals (${t.approvals.length})`], ["audit", `Audit (${t.audit.length})`]]} />
          {tab === "tasks" && <DataTable rows={t.tasks} cols={[{ key: "created_at", label: "When", render: (r) => dt(r.created_at) }, { key: "id", label: "Task", render: (r) => <Link to={`/tasks/${r.id}`}>{r.id}</Link> }, { key: "agent_id", label: "Agent" }, { key: "capability", label: "Capability" }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }, { key: "attempts", label: "Attempts" }, { key: "workflow_step", label: "Step" }]} />}
          {tab === "workflows" && <DataTable rows={t.workflows} cols={[{ key: "id", label: "Workflow", render: (r) => <Link to={`/workflows/${r.id}`}>{r.id}</Link> }, { key: "definition", label: "Type" }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }, { key: "current_step", label: "Step" }]} />}
          {tab === "events" && <DataTable rows={t.events} cols={[{ key: "occurred_at", label: "When", render: (r) => dt(r.occurred_at) }, { key: "event_type", label: "Event" }, { key: "producer", label: "Producer" }, { key: "entity_id", label: "Entity" }, { key: "data_mode", label: "", render: (r) => <Sim mode={r.data_mode} /> }, { key: "dispatched", label: "Dispatched", render: (r) => String(r.dispatched) }]} />}
          {tab === "approvals" && <DataTable rows={t.approvals} cols={[{ key: "id", label: "Approval", render: (r) => <Link to={`/approvals/${r.id}`}>{r.id}</Link> }, { key: "action", label: "Action" }, { key: "artifact_id", label: "Document" }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }]} />}
          {tab === "audit" && <DataTable rows={t.audit} cols={[{ key: "ts", label: "When", render: (r) => dt(r.ts) }, { key: "actor", label: "Actor" }, { key: "action", label: "Action" }, { key: "entity_id", label: "Entity" }]} />}
        </Page>
      )}
    </Guard>
  );
}

export function Tasks() {
  const [status, setStatus] = useState("");
  const q = useApi(`/api/v1/tasks${status ? `?status=${status}` : ""}`, [status]);
  return (
    <Page title="Agent tasks" actions={<><select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">{["", "created", "in_progress", "retry_wait", "waiting_approval", "blocked", "completed", "completed_with_gaps", "failed", "cancelled"].map((s) => <option key={s} value={s}>{s || "All"}</option>)}</select><Button onClick={q.reload}>Refresh</Button></>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} cols={[{ key: "created_at", label: "When", render: (r) => dt(r.created_at) }, { key: "id", label: "Task", render: (r) => <Link to={`/tasks/${r.id}`}>{r.id}</Link> }, { key: "agent_id", label: "Agent" }, { key: "capability", label: "Capability" }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }, { key: "attempts", label: "Attempts", render: (r) => `${r.attempts}/${r.max_attempts}` }, { key: "error", label: "Error", render: (r) => r.error?.code || "—" }, { key: "trace_id", label: "Trace", render: (r) => (r.trace_id ? <Link to={`/traces/${r.trace_id}`}>{r.trace_id.slice(0, 8)}…</Link> : "—") }]} />
        )}
      </Guard>
    </Page>
  );
}

export function TaskDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/tasks/${id}`);
  return (
    <Guard q={q}>
      {(t: any) => (
        <Page title={`${t.capability} · ${t.id}`} sub={<><Badge>{t.status}</Badge> · {t.agent_id} · attempts {t.attempts}/{t.max_attempts}</>}>
          {t.result && (
            <Section title="Result envelope (P-02)">
              <KV rows={[["Status", <Badge>{t.result.status}</Badge>], ["Summary", t.result.summary], ["Confidence", t.result.confidence], ["Data mode", <>{t.result.data_mode} <Sim mode={t.result.data_mode} /></>], ["Missing fields", (t.result.missing_fields || []).join(", ") || "—"], ["Sources", (t.result.sources || []).map((s: any) => `${s.kind}:${s.ref}${s.locator ? `@${s.locator}` : ""}`).join(", ") || "—"]]} />
              <div className="mt-2"><Json value={t.result.data} /></div>
            </Section>
          )}
          {t.error && <Section title="Error"><Json value={t.error} /></Section>}
          <Section title="Input"><Json value={t.input} /></Section>
          {t.tool_calls && <Section title="Tool calls"><Json value={t.tool_calls} /></Section>}
          {t.runs && <Section title="Runs"><Json value={t.runs} /></Section>}
        </Page>
      )}
    </Guard>
  );
}

export function Events() {
  const q = useApi("/api/v1/events");
  return (
    <Page title="Events (outbox)" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} cols={[{ key: "occurred_at", label: "When", render: (r) => dt(r.occurred_at) }, { key: "id", label: "Event" }, { key: "event_type", label: "Type" }, { key: "producer", label: "Producer" }, { key: "entity_id", label: "Entity" }, { key: "dedupe_key", label: "Dedupe key", render: (r) => <span className="text-xs">{r.dedupe_key}</span> }, { key: "dispatched", label: "State", render: (r) => (r.dead_letter ? <Badge tone="red">dead letter</Badge> : r.dispatched ? <Badge tone="green">dispatched</Badge> : <Badge tone="amber">pending</Badge>) }, { key: "data_mode", label: "", render: (r) => <Sim mode={r.data_mode} /> }]} />
        )}
      </Guard>
    </Page>
  );
}

export function Policies() {
  const { can } = useAuth();
  const q = useApi("/api/v1/policies");
  const act = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  return (
    <Page title="Policies" sub="Business rules used by deterministic code (bands, matrix, weights, windows). Changes are validated and audited.">
      {act.view}
      <Guard q={q}>
        {(data: any) => (
          <>
            {Object.entries(data).map(([k, v]: any) => (
              <Section key={k} title={k} actions={can("policies.write") && editing !== k ? <Button onClick={() => { setEditing(k); setText(JSON.stringify(v.value, null, 2)); }}>Edit</Button> : null}>
                <div className="text-xs text-slate-500 mb-2">{v.description}</div>
                {editing === k ? (
                  <>
                    <textarea className="w-full font-mono text-xs" rows={Math.min(20, text.split("\n").length + 1)} value={text} onChange={(e) => setText(e.target.value)} />
                    <div className="flex gap-2 mt-2">
                      <Button kind="primary" onClick={async () => {
                        let value: unknown;
                        try { value = JSON.parse(text); } catch { act.setError("Not valid JSON."); return; }
                        if (await act.run(() => api.put(`/api/v1/policies/${k}`, { value }), `${k} saved.`)) { setEditing(null); q.reload(); }
                      }}>Save</Button>
                      <Button onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  </>
                ) : (
                  <Json value={v.value} />
                )}
              </Section>
            ))}
          </>
        )}
      </Guard>
    </Page>
  );
}

export function Audit() {
  const [entity, setEntity] = useState("");
  const [applied, setApplied] = useState("");
  const q = useApi(`/api/v1/audit${applied ? `?entity_id=${encodeURIComponent(applied)}` : ""}`, [applied]);
  const act = useAction();
  const [verify, setVerify] = useState<any>(null);
  return (
    <Page
      title="Audit log"
      sub="Append-only, hash-chained."
      actions={
        <>
          <input placeholder="Entity id, e.g. QUO-2026-0142" value={entity} onChange={(e) => setEntity(e.target.value)} />
          <Button onClick={() => setApplied(entity.trim())}>Filter</Button>
          <Button onClick={() => act.run(async () => setVerify(await api.get("/api/v1/audit/verify")))}>Verify chain</Button>
        </>
      }
    >
      {act.view}
      {verify && (verify.intact ? <div className="text-green-800 bg-green-50 border border-green-200 rounded px-3 py-2 mb-2">Hash chain intact.</div> : <Notice>Hash chain broken at entry {verify.first_bad_id}.</Notice>)}
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} cols={[{ key: "id", label: "#" }, { key: "ts", label: "When", render: (r) => dt(r.ts) }, { key: "actor", label: "Actor", render: (r) => <>{r.actor} <span className="text-xs text-slate-400">{r.actor_type}</span></> }, { key: "action", label: "Action" }, { key: "entity_id", label: "Entity", render: (r) => `${r.entity_type || ""} ${r.entity_id || ""}` }, { key: "details", label: "Details", render: (r) => <span className="text-xs">{JSON.stringify(r.details).slice(0, 160)}</span> }, { key: "hash", label: "Hash", render: (r) => <code className="text-xs">{r.hash?.slice(0, 10)}…</code> }]} />
        )}
      </Guard>
    </Page>
  );
}
