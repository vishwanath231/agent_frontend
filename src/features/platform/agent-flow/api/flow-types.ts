// Agent Flow (PROPOSED): the read-only catalog and execution records served by /api/v1/flow (agent-backend
// app/api/flow.py). Relationships come from the registered code; nothing here is computed from business data.

/** Where a relationship starts: a console action, a scheduled job, a capability, an event or the platform. */
export interface FlowSource {
  kind: "api" | "job" | "capability" | "event" | "platform" | "workflow_step" | string;
  ref: string;
  label: string;
  agent: string | null;
}

export interface FlowNotification {
  kind: string;
  audience: string[];
}

export interface FlowAgent {
  id: string;
  name: string;
  label: string;
  purpose: string | null;
  kind: "assistant" | "restricted_interface";
  stub: boolean;
  capabilities: string[];
  workflows: string[];
  skills: string[];
  tools: string[];
  triggers: FlowSource[];
  data: string[];
  related_agents: string[];
}

export interface FlowCapability {
  name: string;
  agent_id: string;
  level: string;
  timeout_s: number;
  title: string;
  summary: string;
  description: string;
  enqueues: string[];
  events: { type: string; producer: string }[];
  workflow_starts: string[];
  signals: string[];
  approvals_requested: string[];
  approvals_required: string[];
  external_sends: string[];
  skills: { id: string; source: string; purpose?: string | null }[];
  tools: { id: string; source: string }[];
  notifications: FlowNotification[];
  data: string[];
  triggers: FlowSource[];
  stats?: { tasks: Record<string, number>; last_status?: string; last_at?: string | null };
  availability?: { status: string; note: string | null } | null;
}

export interface FlowSkill {
  id: string;
  name: string;
  version: string;
  kind: "instruction" | "template" | "reference" | "rules" | "guardrail" | string;
  ai_powered: boolean;
  description: string;
  agents: string[];
  owner: string | null;
  required: boolean;
  capabilities: string[] | null;
  purposes: string[];
  always_include_for: string[];
  includes: string[];
  allowed_tools: string[];
  approval_actions: string[];
  model_alias: string | null;
  allowed_model_aliases: string[];
  fallback_aliases: string[];
  output_fields: string[];
  templates: number;
  references: number;
  enabled?: boolean;
  stats?: { executions?: Record<string, number>; last_status?: string; last_at?: string | null };
}

export interface FlowTool {
  id: string;
  name: string;
  kind: "llm" | "code" | "exec" | string;
  effect: "read" | "write_internal" | "write_external" | string;
  classification: "read" | "validation" | "action" | string;
  agents: string[];
  timeout_s: number;
  retry_attempts: number;
  description: string;
  inputs: { name: string; type: string; required: boolean }[];
  outputs: string[];
  model_callable: boolean;
  execution_service_only: boolean;
  approval_controlled: boolean;
  approval_actions: string[];
  external: boolean;
  data: string[];
  used_by: string[];
  skills: string[];
  stats?: { calls: Record<string, number>; last_status?: string; last_error_code?: string | null; last_at?: string | null };
  availability?: { status: string; note: string | null };
}

export interface FlowBranch {
  kind: "goto" | "tasks" | "approved" | "rejected" | "event" | "human" | "finish" | string;
  target: string | null;
  label: string;
  key?: string | null;
  key_label?: string;
  timeout?: boolean;
  status?: string;
  resumed_by?: FlowSource[];
}

export interface FlowStep {
  name: string;
  label: string;
  description: string;
  kind: "action" | "tasks" | "decision" | "approval" | "human" | "event" | "end" | string;
  capabilities: string[];
  agents: string[];
  branches: FlowBranch[];
  approvals?: string[];
}

export interface FlowWorkflow {
  id: string;
  title: string;
  summary: string;
  owner_agent: string;
  first: string;
  started_by: FlowSource[];
  steps: FlowStep[];
  manual_resumes: { from: string[]; to: string; wait_kind: string; key: string | null; source: FlowSource }[];
}

export interface FlowEvent {
  type: string;
  label: string;
  producers: FlowSource[];
  subscribers: { name: string; summary: string; enqueues: string[]; signals: string[]; notifications: FlowNotification[] }[];
}

export interface FlowApproval {
  action: string;
  label: string;
  requested_by: FlowSource[];
  gates: FlowSource[];
  /** Approval roles by band (or the communication rule); null when the user may not read policies. */
  roles: Record<string, unknown> | null;
}

export interface FlowJob {
  id: string;
  name: string;
  every_s: number | null;
  /** Daily run time in IST as [hour, minute], for scheduled jobs. */
  at_ist: [number, number] | null;
  enqueues: string[];
  signals: string[];
}

export interface FlowEnvironment {
  app_env: string;
  standalone: boolean;
  llm_mode: string;
  llm_runtime: string;
  mail_mode: string;
  outlook_enabled: boolean;
  external_send_allowed: boolean;
  erp: string;
}

export interface FlowOutcome {
  when: string;
  then: string;
  evidence: string;
}

export interface FlowCatalog {
  agents: FlowAgent[];
  capabilities: FlowCapability[];
  skills: FlowSkill[];
  tools: FlowTool[];
  workflows: FlowWorkflow[];
  events: FlowEvent[];
  signals: Record<string, FlowSource[]>;
  approvals: FlowApproval[];
  jobs: FlowJob[];
  schemas: Record<string, string>;
  environment: FlowEnvironment;
  outcomes: Record<string, FlowOutcome[]>;
  cross_agent: Record<string, { title: string; summary: string }>;
}

// ------------------------------------------------------------------ execution (persisted records only)
export interface FlowExecTaskBase {
  id: string;
  agent_id: string;
  capability: string;
  status: string;
  workflow_id: string | null;
  workflow_step: string | null;
  parent_task_id: string | null;
  requested_by: string | null;
  attempts: number;
  max_attempts: number;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  error: { code: string; message: string } | null;
}

export interface FlowExecLlm {
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cost_inr: string;
  retries: number;
  failed: number;
  models: string[];
  aliases: string[];
  routes: string[];
}

export interface FlowExecTask extends FlowExecTaskBase {
  llm: FlowExecLlm | null;
  tool_calls: { tool_id: string; tool_name: string; status: string; error_code: string | null; attempts: number; latency_ms: number; at: string | null }[];
  skills: { skill_id: string; version: string; status: string; error_code: string | null; model: string | null; llm_calls: number; tools_invoked: string[]; tools_denied: string[]; duration_ms: number; at: string | null }[];
}

export interface FlowExecWorkflow {
  id: string;
  definition: string;
  status: string;
  current_step: string | null;
  wait_kind: string | null;
  wait_key: string | null;
  parent_workflow_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  trace_id: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface FlowLogEntry {
  step: string;
  outcome: string;
  detail: string | string[] | null;
  at: string | null;
}

export interface FlowExecution {
  focus: { kind: "task" | "workflow"; id: string; task: FlowExecTaskBase | null };
  trace_id: string | null;
  workflow: (FlowExecWorkflow & { log: FlowLogEntry[] }) | null;
  tasks: FlowExecTask[];
  related_workflows: FlowExecWorkflow[];
  related_tasks: FlowExecTaskBase[];
  approvals: {
    id: string; action: string; label: string; status: string; band: string | null; stage: number; stages: number;
    artifact_type: string; artifact_id: string; artifact_version: number; workflow_id: string | null;
    execution_status: string | null; created_at: string | null; decided_at: string | null;
  }[];
  events: {
    id: string; type: string; label: string; producer: string; occurred_at: string | null; workflow_id: string | null;
    entity_type: string | null; entity_id: string | null; data_mode: string; dispatched: boolean; dead_letter: boolean;
  }[];
}
