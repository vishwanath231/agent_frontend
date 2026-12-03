import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { OctagonX, Play } from "lucide-react";
import type { SkillSummary } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { SimpleTable } from "@/components/shared/simple-table";
import { DataTable } from "@/components/data-table";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { ReasonDialog } from "@/components/forms/reason-dialog";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useSystemInfo } from "@/hooks/use-system-info";
import { useUrlState } from "@/hooks/use-url-state";
import { useApiQuery } from "@/hooks/use-api";
import { formatAge } from "@/utils/date";
import { useAgents, useEmergencyStop, useSkills, useToggleSkill } from "@/features/platform/agent-monitor/api/agent-queries";
import { usePolicies } from "../api/policy-queries";
import { PolicyEditor } from "../components/policy-editor";
import { MailConnectionPanel } from "../components/mail-connection-panel";

const KEYS = ["tab", "outlook"] as const;

/** UI-PL-06 Admin and policies: emergency stop, policy values, skills, users and (PROPOSED) the Outlook mailbox. Every action is re-checked by the API. */
export function AdminPage() {
  const { can } = useAuth();
  const [u, setU] = useUrlState(KEYS);
  const tab = u.tab || "controls";
  return (
    <Page>
      <PageHeader title="Admin and policies" screenId="UI-PL-06" description="Platform controls, business policies (bands, margins, weights, timers) and the skills the agents use." />
      <Tabs value={tab} onValueChange={(v) => setU({ tab: v === "controls" ? null : v, outlook: null })}>
        <TabsList>
          <TabsTrigger value="controls">Controls</TabsTrigger>
          <TabsTrigger value="policies">Policies</TabsTrigger>
          {can("agents.read") && <TabsTrigger value="skills">Skills</TabsTrigger>}
          <TabsTrigger value="users">Users</TabsTrigger>
          {can("policies.read") && <TabsTrigger value="mail">Mail</TabsTrigger>}
        </TabsList>
        <TabsContent value="controls"><ControlsTab /></TabsContent>
        <TabsContent value="policies"><PoliciesTab /></TabsContent>
        {can("agents.read") && <TabsContent value="skills"><SkillsTab /></TabsContent>}
        <TabsContent value="users"><UsersTab /></TabsContent>
        {can("policies.read") && <TabsContent value="mail"><MailConnectionPanel result={u.outlook} /></TabsContent>}
      </Tabs>
    </Page>
  );
}

function ControlsTab() {
  const { can } = useAuth();
  const sys = useSystemInfo();
  const agents = useAgents();
  const stop = useEmergencyStop();
  const [open, setOpen] = useState(false);
  const active = sys.data?.emergency_stop ?? agents.data?.emergency_stop ?? false;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title="Emergency stop" description="Halts every agent task claim and every outgoing send immediately. Use it when something is going wrong.">
        <div className="grid gap-3">
          <div className="flex items-center gap-2 text-[13px]">Status {active ? <Pill tone="danger">Active: agents halted</Pill> : <Pill tone="success">Released: agents running</Pill>}</div>
          {can("emergency_stop") ? (
            <Button variant={active ? "outline" : "destructive"} className="justify-self-start" onClick={() => setOpen(true)}>
              {active ? <><Play aria-hidden /> Release emergency stop</> : <><OctagonX aria-hidden /> Activate emergency stop</>}
            </Button>
          ) : <p className="text-support text-muted-foreground">You do not have the emergency_stop permission.</p>}
        </div>
      </Panel>
      <Panel title="Environment" description="As reported by the server.">
        {sys.data ? (
          <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-[13px]">
            <dt className="text-muted-foreground">Environment</dt><dd>{sys.data.env}</dd>
            <dt className="text-muted-foreground">Mail</dt><dd>{sys.data.mail_mode === "simulator" ? <Pill tone="simulated">Simulator: nothing leaves the system</Pill> : <Pill tone="warning">{sys.data.mail_mode === "outlook" ? "Outlook" : "SMTP"}: real email</Pill>}</dd>
            <dt className="text-muted-foreground">LLM provider</dt><dd>{sys.data.llm_provider}</dd>
            <dt className="text-muted-foreground">ERP</dt><dd>{sys.data.erp_mode === "fixture" ? <Pill tone="simulated">Fixture data</Pill> : sys.data.erp_mode}</dd>
          </dl>
        ) : <TableSkeleton rows={3} columns={2} withToolbar={false} />}
        {sys.data?.data_notice && <InlineWarning tone="info" className="mt-3">{sys.data.data_notice}</InlineWarning>}
      </Panel>
      <p className="text-support text-muted-foreground xl:col-span-2">Pause or resume single agents and capabilities from the Agent monitor.</p>
      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        destructive={!active}
        title={active ? "Release the emergency stop?" : "Activate the emergency stop?"}
        description={active ? "Agents start claiming tasks again and approved sends resume." : "Every agent stops claiming tasks and no email, RFQ or PO is sent until the stop is released."}
        confirmLabel={active ? "Release" : "Activate stop"}
        minLength={5}
        pending={stop.isPending}
        onConfirm={(reason) => stop.mutateAsync({ active: !active, reason })}
      />
    </div>
  );
}

function PoliciesTab() {
  const { can } = useAuth();
  const q = usePolicies();
  if (!can("policies.read")) return <p className="text-[13px] text-muted-foreground">You do not have permission to read policies.</p>;
  if (q.isLoading) return <TableSkeleton rows={6} columns={2} withToolbar={false} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const canWrite = can("policies.write");
  return (
    <div className="grid gap-3">
      {!canWrite && <InlineWarning tone="info">Read only. Changing policies needs policies.write.</InlineWarning>}
      <Accordion type="multiple" className="rounded-lg border bg-card">
        {Object.entries(q.data).map(([k, e]) => (
          <AccordionItem key={k} value={k} className="px-4">
            <AccordionTrigger><span className="flex flex-col items-start gap-0.5 text-left"><code className="text-[13px] font-semibold">{k}</code><span className="text-support font-normal text-muted-foreground">{e.description}</span></span></AccordionTrigger>
            <AccordionContent><PolicyEditor name={k} entry={e} canWrite={canWrite} /></AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

function SkillsTab() {
  const nav = useNavigate();
  const { can } = useAuth();
  const q = useSkills();
  const toggle = useToggleSkill();
  const [target, setTarget] = useState<SkillSummary | null>(null);
  const columns = useMemo<ColumnDef<SkillSummary, unknown>[]>(() => [
    { accessorKey: "id", header: "Skill", cell: ({ row }) => <span><span className="font-medium">{row.original.id}</span> <span className="text-muted-foreground">{row.original.name}</span></span>, meta: { label: "Skill" } },
    { accessorKey: "version", header: "Version", meta: { label: "Version" } },
    { accessorKey: "kind", header: "Kind", cell: ({ getValue }) => humanize(getValue() as string), filterFn: "equalsString", meta: { label: "Kind" } },
    { id: "agents", accessorFn: (s) => s.agents.join(", "), header: "Agents", meta: { label: "Agents" } },
    { accessorKey: "enabled", header: "State", cell: ({ row }) => (row.original.enabled ? <Pill tone="success">Enabled</Pill> : <Pill tone="warning" title={row.original.disabled_reason ?? undefined}>Disabled</Pill>), meta: { label: "State" } },
    { accessorKey: "executions", header: "Runs", cell: ({ row }) => <span className="tabular">{row.original.executions}{row.original.errors > 0 && <span className="text-danger"> · {row.original.errors} errors</span>}</span>, meta: { align: "right", label: "Runs" } },
    { accessorKey: "last_execution_at", header: "Last run", cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() ? formatAge(getValue() as string) : "Never"}</span>, meta: { label: "Last run" } },
    {
      id: "act", enableSorting: false, header: () => <span className="sr-only">Actions</span>, meta: { label: "Actions" },
      cell: ({ row }) => can("agents.control") && !row.original.required ? <Button size="xs" variant="outline" onClick={(e) => { e.stopPropagation(); setTarget(row.original); }}>{row.original.enabled ? "Disable" : "Enable"}</Button> : row.original.required ? <Pill tone="neutral" title="Required skills cannot be disabled">Required</Pill> : null,
    },
  ], [can]);
  return (
    <div className="grid gap-3">
      {q.data?.discovery_errors.length ? <InlineWarning tone="danger">Skill discovery errors: {q.data.discovery_errors.join("; ")}</InlineWarning> : null}
      <DataTable columns={columns} data={q.data?.skills} isLoading={q.isLoading} error={q.error} onRetry={() => void q.refetch()} onRowClick={(s) => nav(`/platform/admin/skills/${s.id}`)}
        urlKey="sk" searchPlaceholder="Search skills…" filters={[{ columnId: "kind", label: "Kind", options: Array.from(new Set((q.data?.skills ?? []).map((s) => s.kind))).map((k) => ({ value: k, label: humanize(k) })) }]}
        emptyTitle="No skills discovered" caption="Skills" />
      {q.data && <p className="text-support text-muted-foreground">Skill runtime {q.data.runtime_version}</p>}
      <ReasonDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`${target?.enabled ? "Disable" : "Enable"} ${target?.id}?`}
        description={target?.enabled ? "Capabilities that use this skill fail safely (and route to a person) until it is enabled again." : "Agents may use this skill again."}
        confirmLabel={target?.enabled ? "Disable skill" : "Enable skill"}
        destructive={!!target?.enabled}
        reasonRequired={!!target?.enabled}
        pending={toggle.isPending}
        onConfirm={(reason) => toggle.mutateAsync({ id: target!.id, enable: !target!.enabled, reason: reason || null })}
      />
    </div>
  );
}

function UsersTab() {
  const q = useApiQuery<{ items: { id: string; name: string; roles: string[] }[] }>(["platform", "users"], "/api/v1/users");
  if (q.isLoading) return <TableSkeleton rows={6} columns={3} withToolbar={false} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <div className="grid gap-2">
      <SimpleTable head={["User", "Name", "Roles"]} rows={q.data.items.map((x) => [<code className="text-[12px]">{x.id}</code>, x.name, <span className="flex flex-wrap gap-1">{x.roles.map((r) => <StatusBadge key={r} status={r} icon={false} tone="neutral" />)}</span>])} empty="No users." />
      <p className="text-support text-muted-foreground">Read only. Users and roles are managed in the backend; the API offers no user administration.</p>
    </div>
  );
}
