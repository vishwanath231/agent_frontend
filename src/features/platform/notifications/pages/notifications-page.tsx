import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import type { Notification } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Pill, humanize } from "@/components/shared/status-badge";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useUrlState } from "@/hooks/use-url-state";
import { consoleLink } from "@/lib/links";
import { formatAge, formatDateTime } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useMarkNotificationRead, useNotifications } from "../api/notification-queries";

const KEYS = ["show", "kind"] as const;

/** UI-PL-07 Notifications: everything sent to you or your roles. Live updates arrive over the event stream. */
export function NotificationsPage() {
  const nav = useNavigate();
  const [u, setU] = useUrlState(KEYS);
  const show = u.show || "all";
  const q = useNotifications();
  const mark = useMarkNotificationRead();
  const kinds = useMemo(() => Array.from(new Set((q.data?.items ?? []).map((n) => n.kind))).sort(), [q.data]);
  const items = (q.data?.items ?? []).filter((n) => (show === "unread" ? !n.read : true) && (!u.kind || n.kind === u.kind));
  const unread = (q.data?.items ?? []).filter((n) => !n.read);
  const open = (n: Notification) => {
    if (!n.read) mark.mutate(n.id);
    const to = consoleLink(n.link);
    if (to) nav(to);
  };
  return (
    <Page>
      <PageHeader title="Notifications" screenId="UI-PL-07" meta={<span>{q.data?.unread ?? 0} unread</span>}
        actions={unread.length > 0 && <Button variant="outline" disabled={mark.isPending} onClick={() => unread.forEach((n) => mark.mutate(n.id))}><CheckCheck aria-hidden /> Mark all read</Button>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ToggleGroupLite label="Show" value={show} onChange={(v) => setU({ show: v === "all" ? null : v })} options={[{ value: "all", label: "All" }, { value: "unread", label: "Unread" }]} />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Kind">
          <Button size="xs" variant={!u.kind ? "secondary" : "ghost"} onClick={() => setU({ kind: null })}>All kinds</Button>
          {kinds.map((k) => <Button key={k} size="xs" variant={u.kind === k ? "secondary" : "ghost"} onClick={() => setU({ kind: k })}>{humanize(k)}</Button>)}
        </div>
      </div>
      <div className="rounded-lg border bg-card shadow-panel">
        {q.isLoading ? <div className="p-4"><FeedSkeleton rows={8} /></div> : q.error ? <ErrorState compact error={q.error} onRetry={() => void q.refetch()} /> : items.length === 0 ? (
          <EmptyState icon={<Bell aria-hidden />} title={show === "unread" ? "You're all caught up" : "No notifications"} />
        ) : (
          <ul className="divide-y divide-hairline">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className={cn("flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-hover", !n.read && "bg-primary-subtle/40")}>
                  <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2"><span className={cn("text-[0.8125rem]", !n.read && "font-semibold")}>{n.title}</span><Pill tone="neutral">{humanize(n.kind)}</Pill>{n.role && <span className="text-support text-muted-foreground">for {humanize(n.role)}</span>}</span>
                    {n.body && <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{n.body}</span>}
                  </span>
                  <time className="shrink-0 text-support text-muted-foreground" dateTime={n.created_at} title={formatDateTime(n.created_at)}>{formatAge(n.created_at)}</time>
                  <span className="sr-only">{n.read ? "Read" : "Unread"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
