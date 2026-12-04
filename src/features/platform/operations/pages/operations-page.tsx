import { CalendarDays, RefreshCw } from "lucide-react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlState } from "@/hooks/use-url-state";
import { useUrlTab } from "@/hooks/use-url-tab";
import { formatDateTime } from "@/utils/date";
import { useUsageOperations } from "../api/usage-queries";
import { OperationsOverview } from "../components/operations-overview";
import { CostUsage } from "../components/cost-usage";
import { GatewayPanel } from "../components/gateway-panel";
import { HISTORY_KEYS, UsageHistory } from "../components/usage-history";

const TABS = ["overview", "cost", "gateway", "history"] as const;
const KEYS = ["days", ...HISTORY_KEYS] as const;
const WINDOWS = [
  { value: "1", label: "Today" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];

/**
 * Operations & Cost (PROPOSED-OPS-COST; not in the implementation document's screen list). Restored as its own screen
 * from the original b700c33 page. Aggregate operations, model usage and estimated cost, LiteLLM gateway
 * monitoring and component health, read from the backend (usage, llm and health APIs). The console never calls the
 * gateway and computes no totals. Individual executions, traces and retries stay on the Agent monitor.
 */
export function OperationsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useUrlTab(TABS);
  const [u, setU] = useUrlState(KEYS);
  const days = Number(u.days) || 7;
  const windowLabel = WINDOWS.find((w) => Number(w.value) === days)?.label.toLowerCase() ?? `${days} days`;
  const ops = useUsageOperations(days);
  const fetching = useIsFetching({ predicate: (q) => q.queryKey[0] === "usage" || q.queryKey[0] === "llm" }) > 0;
  const refresh = () => void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === "usage" || q.queryKey[0] === "llm" });

  return (
    <Page>
      <PageHeader
        screenId="PROPOSED-OPS-COST"
        title="Operations & cost"
        description="How the agents are running, what model usage costs (estimated), and the health of the gateway and integrations."
        meta={ops.data && <span>Updated {formatDateTime(ops.data.as_of)} · {ops.data.from} to {ops.data.to} (IST)</span>}
        actions={
          <>
            <Select value={String(days)} onValueChange={(v) => setU({ days: v === "7" ? null : v, page: null })}>
              <SelectTrigger className="w-[8.75rem]" aria-label="Time window"><CalendarDays aria-hidden className="size-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
              <SelectContent>{WINDOWS.map((w) => <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" onClick={refresh} disabled={fetching}><RefreshCw aria-hidden className={fetching ? "animate-spin" : undefined} /> Refresh</Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="cost">Cost & usage</TabsTrigger>
          <TabsTrigger value="gateway">Gateway</TabsTrigger>
          <TabsTrigger value="history">Usage history</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OperationsOverview days={days} windowLabel={windowLabel} /></TabsContent>
        <TabsContent value="cost"><CostUsage days={days} windowLabel={windowLabel} /></TabsContent>
        <TabsContent value="gateway"><GatewayPanel days={days} windowLabel={windowLabel} /></TabsContent>
        <TabsContent value="history"><UsageHistory days={days} u={u} setU={setU} /></TabsContent>
      </Tabs>
    </Page>
  );
}
