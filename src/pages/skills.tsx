// Runtime business skills: registry view, enable/disable (audited), skill content and execution traces.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Badge, Button, DataTable, Field, Guard, KV, Notice, Page, Section, Tabs, dt, useAction, useApi } from "../ui";

const KIND_TONE: Record<string, string> = { instruction: "blue", guardrail: "red", rules: "purple", template: "green", reference: "slate" };

function ExecutionsTable({ rows }: { rows: any[] }) {
  return (
    <DataTable
      rows={rows}
      empty="No executions recorded yet."
      cols={[
        { key: "created_at", label: "When", render: (r) => dt(r.created_at) },
        { key: "skill_id", label: "Skill", render: (r) => <Link className="whitespace-nowrap" to={`/skills/${r.skill_id}`}>{r.skill_id}</Link> },
        { key: "skill_version", label: "Version" },
        { key: "agent_id", label: "Agent" },
        { key: "capability", label: "Capability / purpose", render: (r) => <span className="text-xs">{r.capability || "—"}<br /><span className="text-slate-500">{r.purpose}</span></span> },
        { key: "model", label: "Model", render: (r) => (r.llm_calls ? <span className="text-xs">{r.provider}/{r.model}<br />{r.input_tokens} in · {r.output_tokens} out</span> : "—") },
        { key: "tools_invoked", label: "Tools", render: (r) => <span className="text-xs">{(r.tools_invoked || []).join(", ") || "—"}{(r.tools_denied || []).length ? <><br /><Badge tone="red">denied {r.tools_denied.join(", ")}</Badge></> : null}</span> },
        { key: "duration_ms", label: "ms" },
        { key: "status", label: "Status", render: (r) => <Badge tone={r.status === "ok" ? "green" : "red"}>{r.status}{r.error_code ? `: ${r.error_code}` : ""}</Badge> },
        { key: "trace_id", label: "Trace", render: (r) => (r.trace_id ? <Link className="text-xs" to={`/traces/${r.trace_id}`}>{r.trace_id.slice(0, 8)}…</Link> : "—") },
      ]}
    />
  );
}

export function Skills() {
  const { can } = useAuth();
  const q = useApi("/api/v1/skills");
  const ex = useApi("/api/v1/skills/executions?limit=100");
  const act = useAction();
  const [tab, setTab] = useState("registry");
  const [reason, setReason] = useState("");
  const ctl = can("agents.control");
  const toggle = (s: any) =>
    act.run(async () => {
      await api.post(`/api/v1/skills/${s.id}/${s.enabled ? "disable" : "enable"}`, { reason: reason || null });
      q.reload();
    }, `${s.id} ${s.enabled ? "disabled" : "enabled"}.`);
  return (
    <Page
      title="Runtime skills"
      sub="Versioned SKILL.md instructions, templates and reference data used by AG-02 and AG-04. Skills narrow what an agent may do; they never grant tools, approvals or prices."
      actions={<Button onClick={() => { q.reload(); ex.reload(); }}>Refresh</Button>}
    >
      {act.view}
      <Tabs tabs={[["registry", "Registry"], ["executions", "Executions"]]} value={tab} onChange={setTab} />
      {tab === "registry" ? (
        <Guard q={q}>
          {(data: any) => (
            <>
              {data.discovery_errors?.length > 0 && <Notice>Skill discovery errors: {data.discovery_errors.join("; ")}</Notice>}
              {ctl && (
                <div className="mb-2">
                  <Field label="Reason (required to disable; recorded in audit)"><input className="w-96" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                </div>
              )}
              <DataTable
                rows={data.skills}
                cols={[
                  { key: "id", label: "Skill", render: (s) => <Link className="whitespace-nowrap" to={`/skills/${s.id}`}>{s.id}</Link> },
                  { key: "name", label: "Name", render: (s) => <span>{s.name}<br /><span className="text-xs text-slate-500">v{s.version}</span></span> },
                  { key: "kind", label: "Kind", render: (s) => <Badge tone={KIND_TONE[s.kind]}>{s.kind}</Badge> },
                  { key: "agents", label: "Agents", render: (s) => s.agents.join(", ") },
                  { key: "capabilities", label: "Used by", render: (s) => <span className="text-xs">{s.capabilities.join(", ") || (s.always_include_for.length ? `every ${s.always_include_for.join("/")} prompt` : "included by other skills")}</span> },
                  { key: "allowed_tools", label: "Tools", render: (s) => <span className="text-xs whitespace-nowrap">{s.allowed_tools.join(", ") || "none"}</span> },
                  { key: "executions", label: "Runs", render: (s) => <span>{s.executions}{s.errors ? <> · <Badge tone="red">{s.errors} error</Badge></> : null}</span> },
                  { key: "enabled", label: "State", render: (s) => (s.enabled ? <Badge tone="green">enabled</Badge> : <Badge tone="red" >disabled</Badge>) },
                  {
                    key: "x", label: "", render: (s) =>
                      ctl ? (
                        s.required ? <span className="text-xs text-slate-500" title="Guardrail and rules skills cannot be disabled">required</span>
                          : <Button kind={s.enabled ? "danger" : "default"} disabled={s.enabled && !reason.trim()} title={s.enabled && !reason.trim() ? "Enter a reason first" : undefined} onClick={() => toggle(s)}>{s.enabled ? "Disable" : "Enable"}</Button>
                      ) : null,
                  },
                ]}
              />
            </>
          )}
        </Guard>
      ) : (
        <Guard q={ex}>{(data: any) => <ExecutionsTable rows={data.items} />}</Guard>
      )}
    </Page>
  );
}

export function SkillDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/skills/${id}`, [id]);
  const [file, setFile] = useState<{ path: string; content: string } | null>(null);
  const act = useAction();
  return (
    <Guard q={q}>
      {(s: any) => (
        <Page title={`${s.id} ${s.name}`} sub={s.description} actions={<Link className="border rounded px-2.5 py-1 bg-white" to="/skills">All skills</Link>}>
          {act.view}
          {!s.enabled && <Notice>Disabled{s.disabled_reason ? `: ${s.disabled_reason}` : ""}. Capabilities that use this skill fail visibly until it is enabled again.</Notice>}
          <Section title="Metadata">
            <KV rows={[
              ["Version", `v${s.version}`], ["Kind", <Badge key="k" tone={KIND_TONE[s.kind]}>{s.kind}</Badge>], ["Agents", s.agents.join(", ")],
              ["Requirements", s.requirement_ids.join(", ")], ["Owner", s.owner],
              ["Capabilities", s.capabilities.join(", ") || "—"], ["Model purposes", s.purposes.join(", ") || "—"],
              ["Model tier", s.model_tier || "—"], ["Included in", s.always_include_for.length ? `every ${s.always_include_for.join(" and ")} prompt` : "—"],
              ["Includes", s.includes.join(", ") || "—"], ["Allowed tools", s.allowed_tools.join(", ") || "none"],
              ["Approval actions", s.approval_actions.join(", ") || "—"], ["Can be disabled", s.required ? "no (guardrail / rules)" : "yes"],
              ["Content hash", <code key="h" className="text-xs">{s.content_hash}</code>], ["Evaluation set", s.has_eval ? "yes" : "no"],
            ]} />
          </Section>
          <Section title="Instructions and rules">
            {Object.entries(s.sections).map(([name, text]: [string, any]) => (
              <details key={name} className="mb-1" open={["Objective", "Instructions", "Business rules"].includes(name)}>
                <summary className="cursor-pointer font-medium">{name}</summary>
                <pre className="whitespace-pre-wrap text-sm bg-slate-50 border rounded p-2 mt-1">{text}</pre>
              </details>
            ))}
          </Section>
          {s.files.length > 0 && (
            <Section title="Files">
              <div className="flex gap-2 flex-wrap mb-2">
                {s.files.map((f: string) => (
                  <Button key={f} onClick={() => act.run(async () => setFile(await api.get(`/api/v1/skills/${s.id}/files/${f}`)))}>{f}</Button>
                ))}
              </div>
              {file && <pre className="whitespace-pre-wrap text-xs bg-slate-50 border rounded p-2 max-h-96 overflow-auto">{file.content}</pre>}
            </Section>
          )}
          <Section title="Recent executions"><ExecutionsTable rows={s.recent_executions} /></Section>
        </Page>
      )}
    </Guard>
  );
}
