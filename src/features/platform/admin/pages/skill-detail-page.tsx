import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FileCode2 } from "lucide-react";
import type { SkillDetail } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { HashDisplay } from "@/components/shared/hash-display";
import { SimpleTable } from "@/components/shared/simple-table";
import { SideMenu } from "@/components/shared/side-menu";
import { Bone, DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApiQuery } from "@/hooks/use-api";
import { formatDateTimeShort, formatDuration } from "@/utils/date";
import { formatNumber } from "@/utils/quantity";
import { useSkill } from "@/features/platform/agent-monitor/api/agent-queries";
import { agentName } from "@/lib/agents";

/** UI-PL-06 skill detail: metadata, instructions, declared files (read-only) and recent executions. */
export function SkillDetailPage() {
  const { id = "" } = useParams();
  const q = useSkill(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <SkillView s={q.data} />;
}

const list = (xs: string[]) => (xs.length ? xs.join(", ") : "—");

function SkillView({ s }: { s: SkillDetail }) {
  const [file, setFile] = useState<string | null>(s.files[0] ?? null);
  return (
    <Page>
      <PageHeader title={`${s.id} · ${s.name}`} screenId="UI-PL-06"
        meta={<><span>v{s.version}</span>{s.enabled ? <Pill tone="success">Enabled</Pill> : <Pill tone="warning">Disabled{s.disabled_reason ? `: ${s.disabled_reason}` : ""}</Pill>}{s.required && <Pill tone="neutral">Required</Pill>}{s.has_eval && <Pill tone="info">Has eval</Pill>}<HashDisplay hash={s.content_hash} /></>}
        actions={<Link className="text-[0.8125rem] text-primary hover:underline" to="/platform/admin?tab=skills">All skills</Link>} />
      <p className="mb-4 max-w-3xl text-[0.8125rem] text-muted-foreground">{s.description}</p>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Tabs defaultValue="instructions">
          <TabsList><TabsTrigger value="instructions">Instructions</TabsTrigger><TabsTrigger value="files">Files ({s.files.length})</TabsTrigger><TabsTrigger value="runs">Recent runs ({s.recent_executions.length})</TabsTrigger></TabsList>
          <TabsContent value="instructions" className="grid gap-3">
            {Object.entries(s.sections).map(([k, v]) => (
              <Panel key={k} title={humanize(k)}><pre className="whitespace-pre-wrap break-words font-sans text-[0.8125rem] leading-relaxed">{v}</pre></Panel>
            ))}
            {!Object.keys(s.sections).length && <p className="text-[0.8125rem] text-muted-foreground">No sections.</p>}
          </TabsContent>
          <TabsContent value="files">
            <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
              {s.files.length ? (
                <SideMenu
                  label="Skill files"
                  current="true"
                  labelClassName="font-mono text-xs"
                  items={s.files.map((f) => ({ value: f, label: f, icon: FileCode2 }))}
                  value={file ?? ""}
                  onChange={setFile}
                />
              ) : (
                <p className="text-sm text-muted-foreground">No declared files.</p>
              )}
              {file && <SkillFile skillId={s.id} path={file} />}
            </div>
          </TabsContent>
          <TabsContent value="runs">
            <SimpleTable head={["Run", "Agent", "Capability", "Model", "Tokens", "Tools", "Duration", "Status", "At"]} align={[0, 0, 0, 0, 1, 0, 1, 0, 0]}
              rows={s.recent_executions.map((e) => [
                e.task_id ? <Link className="text-primary hover:underline" to={`/platform/agents/tasks/${e.task_id}`}>{e.id}</Link> : e.id,
                agentName(e.agent_id), e.capability ?? "—", e.model ?? "—", `${formatNumber(e.input_tokens)} / ${formatNumber(e.output_tokens)}`,
                <span className="text-support">{list(e.tools_invoked)}{e.tools_denied.length > 0 && <span className="text-danger"> · denied {e.tools_denied.join(", ")}</span>}</span>,
                formatDuration(e.duration_ms), <span className="grid gap-0.5"><StatusBadge status={e.status} />{e.error_code && <span className="text-support text-danger">{e.error_code}</span>}</span>, formatDateTimeShort(e.created_at),
              ])}
              empty="Not run yet." />
          </TabsContent>
        </Tabs>
        <Panel title="Definition">
          <KeyValueList items={[
            ["Kind", humanize(s.kind)], ["Owner", s.owner], ["Agents", list(s.agents)], ["Capabilities", list(s.capabilities)], ["Purposes", list(s.purposes)],
            ["Always included for", list(s.always_include_for)], ["Includes", list(s.includes)], ["Allowed tools", list(s.allowed_tools)], ["Model tier", s.model_tier ?? "—"],
            ["Approval actions", list(s.approval_actions)], ["Requirements", list(s.requirement_ids)], ["Runs", `${s.executions} (${s.errors} errors)`],
          ]} />
        </Panel>
      </div>
    </Page>
  );
}

function SkillFile({ skillId, path }: { skillId: string; path: string }) {
  const q = useApiQuery<{ path: string; content: string }>(["platform", "skill-file", skillId, path], `/api/v1/skills/${skillId}/files/${path.split("/").map(encodeURIComponent).join("/")}`);
  if (q.isLoading) return <Bone className="h-64 w-full" />;
  if (q.error || !q.data) return <ErrorState compact error={q.error} onRetry={() => void q.refetch()} />;
  return <pre tabIndex={0} role="region" aria-label="File content" className="max-h-[70vh] overflow-auto rounded-md border border-hairline bg-surface-secondary/60 p-3 font-mono text-[0.75rem] leading-relaxed scrollbar-thin">{q.data.content}</pre>;
}
