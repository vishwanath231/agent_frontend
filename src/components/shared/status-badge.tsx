// Status chips: icon + text (never colour alone, P-09 §6). Semantic colours only for real status meaning.
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock,
  FileEdit,
  Hourglass,
  Loader2,
  PauseCircle,
  RotateCw,
  Send,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand" | "simulated";

export const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-success-subtle text-success border-success/20",
  warning: "bg-warning-subtle text-warning border-warning/25",
  danger: "bg-danger-subtle text-danger border-danger/20",
  info: "bg-info-subtle text-info border-info/20",
  neutral: "bg-neutral-subtle text-subtle-foreground border-border",
  brand: "bg-primary-subtle text-primary border-primary/15",
  simulated: "bg-simulated-subtle text-simulated border-simulated/20",
};

const STATUS: Record<string, [Tone, LucideIcon]> = {
  // generic / tasks (P-01 §5, P-02 §3.1)
  completed: ["success", CheckCircle2],
  completed_with_gaps: ["warning", AlertTriangle],
  waiting_peer: ["info", Hourglass],
  waiting_approval: ["warning", Clock],
  waiting: ["info", Hourglass],
  running: ["info", Loader2],
  in_progress: ["info", Loader2],
  processing: ["info", Loader2],
  assigned: ["info", CircleDot],
  created: ["neutral", CircleDashed],
  queued: ["neutral", CircleDashed],
  retry_wait: ["warning", RotateCw],
  retrying: ["warning", RotateCw],
  blocked: ["danger", Ban],
  failed: ["danger", XCircle],
  cancelled: ["neutral", Ban],
  paused: ["warning", PauseCircle],
  // approvals
  pending: ["warning", Clock],
  approved: ["success", CheckCircle2],
  rejected: ["danger", XCircle],
  changes_requested: ["warning", FileEdit],
  request_changes: ["warning", FileEdit],
  expired: ["neutral", Clock],
  superseded: ["neutral", CircleDashed],
  // sales
  received: ["neutral", CircleDot],
  extracted: ["info", CircleDot],
  needs_info: ["warning", AlertTriangle],
  pack_building: ["info", Loader2],
  quote_draft: ["brand", FileEdit],
  quoted: ["brand", Send],
  draft: ["neutral", FileEdit],
  pending_approval: ["warning", Clock],
  sent: ["success", Send],
  revised: ["info", FileEdit],
  won: ["success", CheckCircle2],
  lost: ["danger", XCircle],
  closed_not_enquiry: ["neutral", Ban],
  new: ["neutral", CircleDot],
  qualified: ["info", CircleDot],
  negotiation: ["brand", CircleDot],
  drafted: ["neutral", FileEdit],
  scheduled: ["info", Clock],
  // procurement
  validated: ["info", CheckCircle2],
  rfq_open: ["info", Send],
  quotes_in: ["brand", CircleDot],
  recommended: ["brand", CheckCircle2],
  selected: ["success", CheckCircle2],
  pending_selection: ["warning", Clock],
  ordered: ["success", CheckCircle2],
  closed: ["neutral", CheckCircle2],
  open: ["info", CircleDot],
  responded: ["success", CheckCircle2],
  reminded: ["warning", RotateCw],
  regret: ["neutral", Ban],
  no_response: ["danger", Clock],
  conflict: ["danger", AlertTriangle],
  parse_failed: ["danger", XCircle],
  accepted_for_comparison: ["success", CheckCircle2],
  confirmed: ["success", CheckCircle2],
  unconfirmed: ["warning", Clock],
  delayed: ["danger", AlertTriangle],
  pr_raised: ["info", CheckCircle2],
  provisional: ["warning", Clock],
  // health / severity
  healthy: ["success", CheckCircle2],
  degraded: ["warning", AlertTriangle],
  down: ["danger", XCircle],
  high: ["danger", AlertTriangle],
  medium: ["warning", AlertTriangle],
  low: ["neutral", CircleDot],
};

export const humanize = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function statusTone(status: string | null | undefined): Tone {
  return STATUS[String(status)]?.[0] ?? "neutral";
}

interface StatusBadgeProps {
  status: string | null | undefined;
  label?: string;
  tone?: Tone;
  className?: string;
  icon?: boolean;
}

export function StatusBadge({ status, label, tone, className, icon = true }: StatusBadgeProps) {
  if (!status) return <span className="text-muted-foreground">—</span>;
  const [t, Icon] = STATUS[status] ?? ["neutral", CircleDot];
  const finalTone = tone ?? t;
  const animated = Icon === Loader2;
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1 rounded-[5px] border px-1.5 text-[12px] font-medium whitespace-nowrap",
        TONE_CLASSES[finalTone],
        className,
      )}
    >
      {icon && <Icon aria-hidden className={cn("size-3.5", animated && "animate-spin [animation-duration:1.6s]")} />}
      {label ?? humanize(status)}
    </span>
  );
}

export function Pill({ tone = "neutral", children, className, title }: { tone?: Tone; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn("inline-flex h-[22px] items-center gap-1 rounded-[5px] border px-1.5 text-[12px] font-medium whitespace-nowrap", TONE_CLASSES[tone], className)}
    >
      {children}
    </span>
  );
}
