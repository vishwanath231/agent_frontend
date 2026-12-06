import { useContext, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SheetClose, SheetDescription } from "@/components/ui/sheet";
import { AuthContext } from "@/features/auth/auth-context";
import { ALL_SCREENS, canAccess, matchScreen } from "@/constants/screens";
import type { PageHelpNextStep, ResolvedPageHelp } from "@/constants/page-help";
import { PageHelpWorkflow } from "./page-help-workflow";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-panel text-foreground">{title}</h3>
      {children}
    </section>
  );
}

/**
 * The explanation itself: purpose, what you can do, how it works and the next step. Rendered inside `PageHelpPanel`
 * (the purpose is the dialog's accessible description).
 */
export function PageHelpContent({ help }: { help: ResolvedPageHelp }) {
  return (
    <div className="grid gap-5">
      <Section title="Purpose">
        <SheetDescription className="text-[0.8125rem] leading-5 text-foreground">{help.purpose}</SheetDescription>
      </Section>
      <Section title="What you can do">
        <ul className="grid list-disc gap-1.5 pl-4 text-[0.8125rem] leading-5 text-foreground marker:text-subtle-foreground">
          {help.capabilities.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Section>
      <Section title="How it works">
        <PageHelpWorkflow steps={help.workflow} />
      </Section>
      {help.next && <NextStep next={help.next} />}
    </div>
  );
}

function NextStep({ next }: { next: PageHelpNextStep }) {
  // Read the session without requiring it: page tests render pages without an AuthProvider, and then no link is offered.
  const auth = useContext(AuthContext);
  const target = next.to ? matchScreen(next.to.split("?")[0], ALL_SCREENS)?.screen : undefined;
  const showLink = !!(next.to && target && auth?.user && canAccess(target, auth.user.permissions, auth.user.roles));
  return (
    <section className="grid gap-1.5 rounded-lg bg-surface-sunken px-3.5 py-3">
      <h3 className="text-panel text-foreground">Next step</h3>
      <p className="text-[0.8125rem] leading-5 text-muted-foreground">{next.text}</p>
      {showLink && (
        <SheetClose asChild>
          <Link to={next.to!} className="inline-flex items-center gap-1 justify-self-start rounded-sm text-label text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
            {next.linkLabel ?? target!.label}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </SheetClose>
      )}
    </section>
  );
}
