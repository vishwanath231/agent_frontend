import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMarkNotificationRead, useNotifications } from "@/features/platform/notifications/api/notification-queries";
import { consoleLink } from "@/lib/links";
import { formatAge } from "@/utils/date";
import { cn } from "@/lib/utils";
import { Bone } from "@/components/feedback/skeletons";

export function NotificationBell() {
  const q = useNotifications();
  const mark = useMarkNotificationRead();
  const nav = useNavigate();
  const unread = q.data?.unread ?? 0;
  const items = (q.data?.items ?? []).slice(0, 12);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell aria-hidden className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white tabular">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="text-panel">Notifications</div>
          <span className="text-support text-muted-foreground">{unread} unread</span>
        </div>
        <ScrollArea className="max-h-[360px]">
          {q.isLoading ? (
            <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Bone key={i} className="h-10" />)}</div>
          ) : !items.length ? (
            <div className="px-4 py-10 text-center text-[13px] text-muted-foreground">You are all caught up.</div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => {
                const to = consoleLink(n.link);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-surface-hover focus-visible:bg-surface-hover", !n.read && "bg-primary-subtle/50")}
                      onClick={() => {
                        if (!n.read) mark.mutate(n.id);
                        if (to) nav(to);
                      }}
                    >
                      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{n.title}</span>
                        {n.body && <span className="line-clamp-2 text-support text-muted-foreground">{n.body}</span>}
                        <span className="text-support text-muted-foreground">{formatAge(n.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
        <div className="flex items-center justify-between border-t px-2 py-1.5">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/platform/notifications">View all</Link>
          </Button>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => items.filter((n) => !n.read).forEach((n) => mark.mutate(n.id))}
            >
              <CheckCheck aria-hidden /> Mark shown as read
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
