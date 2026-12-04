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
          <Bell aria-hidden className="size-4" />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[0.625rem] leading-none font-semibold text-white ring-2 ring-background tabular">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[min(23.75rem,calc(100vw-1rem))] gap-0 overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-hairline bg-primary-soft px-4 py-3">
          <div className="text-sm font-semibold text-foreground">Notifications</div>
          <span className="text-xs text-subtle-foreground">{unread} unread</span>
        </div>
        <ScrollArea className="max-h-[22.5rem]">
          {q.isLoading ? (
            <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Bone key={i} className="h-10" />)}</div>
          ) : !items.length ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">You are all caught up.</div>
          ) : (
            <ul className="divide-y divide-hairline">
              {items.map((n) => {
                const to = consoleLink(n.link);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors duration-150 outline-none hover:bg-muted focus-visible:bg-muted", !n.read && "bg-primary-soft")}
                      onClick={() => {
                        if (!n.read) mark.mutate(n.id);
                        if (to) nav(to);
                      }}
                    >
                      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.8125rem] font-medium text-foreground">{n.title}</span>
                        {n.body && <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-subtle-foreground">{formatAge(n.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
        <div className="flex items-center justify-between border-t border-hairline bg-muted/50 px-2 py-1.5">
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
