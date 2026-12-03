import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { ALL_SCREENS } from "@/constants/screens";
import { activeScreenPath } from "./app-sidebar";

const EXTRA: Record<string, string> = {
  "/platform/agents/tasks": "Tasks",
  "/platform/agents/workflows": "Workflows",
  "/platform/agents/traces": "Traces",
  "/platform/admin/skills": "Skills",
  "/platform/mail": "Mailboxes",
  "/platform/mail/threads": "Threads",
  "/procurement/delays": "Delays",
  "/procurement/reports": "Reports",
};

export function RouteBreadcrumbs() {
  const { pathname } = useLocation();
  const screenPath = activeScreenPath(pathname, ALL_SCREENS);
  const screen = ALL_SCREENS.find((s) => s.path === screenPath);
  const crumbs: { label: string; to?: string }[] = [];
  if (screen) {
    crumbs.push({ label: screen.section });
    crumbs.push({ label: screen.label, to: screen.path });
    const rest = pathname.slice(screen.path.length).split("/").filter(Boolean);
    let acc = screen.path;
    for (const seg of rest) {
      acc += `/${seg}`;
      crumbs.push({ label: EXTRA[acc] ?? decodeURIComponent(seg), to: acc });
    }
  } else {
    const extra = Object.keys(EXTRA).filter((k) => pathname.startsWith(k)).sort((a, b) => b.length - a.length)[0];
    if (extra) {
      crumbs.push({ label: "Platform" }, { label: EXTRA[extra], to: extra });
      const tail = pathname.slice(extra.length).split("/").filter(Boolean);
      if (tail.length) crumbs.push({ label: decodeURIComponent(tail[tail.length - 1]) });
    }
  }
  if (!crumbs.length) return null;
  const last = crumbs.length - 1;
  // Narrower screens drop the leading crumbs first; each separator follows the crumb before it.
  const hide = (i: number) => (i === 0 && last > 1 ? "hidden 2xl:inline-flex" : i < last - 1 ? "hidden xl:inline-flex" : "");
  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap overflow-hidden text-[13px]">
        {crumbs.map((c, i) => (
          <Fragment key={`${c.label}-${i}`}>
            {i > 0 && <BreadcrumbSeparator className={hide(i - 1)} />}
            <BreadcrumbItem className={`whitespace-nowrap ${i === last ? "shrink-0" : "min-w-0"} ${hide(i)}`}>
              {i === last || !c.to ? (
                i === last ? <BreadcrumbPage className="block max-w-[16rem] truncate font-medium">{c.label}</BreadcrumbPage> : <span className="text-muted-foreground">{c.label}</span>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={c.to} className="block max-w-[12rem] truncate" title={c.label}>{c.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
