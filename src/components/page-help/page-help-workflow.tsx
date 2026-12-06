import type { LucideIcon } from "lucide-react";
import { Bot, ShieldCheck, UserRound } from "lucide-react";
import { Pill, type Tone } from "@/components/shared/status-badge";
import type { PageHelpActor, PageHelpStep } from "@/constants/page-help";

/**
 * Actor tags use status tones, which meet AA in both themes: automated work in info blue, approvals amber (as pending
 * approvals elsewhere), a person's action neutral. Not `brand`: bg-primary/10 text is below 4.5:1 in the dark theme.
 */
const ACTORS: Record<PageHelpActor, { label: string; tone: Tone; icon: LucideIcon }> = {
  assistant: { label: "Automated", tone: "info", icon: Bot },
  you: { label: "You", tone: "neutral", icon: UserRound },
  approval: { label: "Approval", tone: "warning", icon: ShieldCheck },
};

/**
 * "How it works": the page's place in the business process as a compact numbered flow. Each step may carry a tag that
 * separates automated assistant work from a person's action or a required approval.
 */
export function PageHelpWorkflow({ steps }: { steps: readonly PageHelpStep[] }) {
  return (
    <ol className="grid">
      {steps.map((step, i) => {
        const actor = step.actor ? ACTORS[step.actor] : null;
        const Icon = actor?.icon;
        return (
          <li key={step.label} className="relative flex gap-3 pb-3 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className="absolute top-6 bottom-0.5 left-[0.6875rem] w-px bg-hairline" />}
            <span aria-hidden className="grid size-[1.375rem] shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-0.5">
              <span className="text-label text-foreground">{step.label}</span>
              {actor && Icon && (
                <Pill tone={actor.tone}>
                  <Icon aria-hidden />
                  {actor.label}
                </Pill>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
