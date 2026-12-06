import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { ALL_SCREENS, matchScreen } from "@/constants/screens";

const EXTRA: Record<string, string> = {
  "/platform/agents/tasks": "Tasks",
  "/platform/agents/workflows": "Workflows",
  "/platform/agents/traces": "Traces",
  "/platform/admin/skills": "Skills",
  "/platform/mail": "Mailboxes",
  "/platform/mail/threads": "Threads",
  "/platform/notifications": "Notifications",
};

export function RouteBreadcrumbs() {
  const { pathname } = useLocation();
  const m = matchScreen(pathname, ALL_SCREENS);
  const screen = m?.screen;
  const crumbs: { label: string; to?: string }[] = [];
  if (m && screen) {
    if (screen.section !== "Work") crumbs.push({ label: screen.section });
    crumbs.push({ label: screen.label, to: screen.path });
    // A detail route that belongs to this item without sitting under its path (e.g. a comparison under RFQs)
    // ("" marks a path that is the same item under its former prefix, e.g. approval details: no extra crumb)
    if (m.prefix !== screen.path && screen.also?.[m.prefix] !== "") crumbs.push({ label: screen.also?.[m.prefix] ?? m.prefix });
    const rest = pathname.slice(m.prefix.length).split("/").filter(Boolean);
    let acc = m.prefix;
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
  // Narrow headers keep the direct parent and the record; grandparents need >=1440px (Stage 3 adds intermediate crumbs).
  const hide = (i: number) => (i === 0 && last > 1 ? "hidden 2xl:inline-flex" : i < last - 1 ? "hidden min-[90rem]:inline-flex" : "");
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap overflow-hidden text-sm">
        {crumbs.map((c, i) => (
          <Fragment key={`${c.label}-${i}`}>
            {i > 0 && <BreadcrumbSeparator className={hide(i - 1)} />}
            <BreadcrumbItem className={`whitespace-nowrap min-w-0 ${hide(i)}`}>
              {i === last || !c.to ? (
                i === last ? <BreadcrumbPage className="block max-w-[16rem] truncate font-medium">{c.label}</BreadcrumbPage> : <span className="block min-w-0 truncate text-muted-foreground" title={c.label}>{c.label}</span>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={c.to} className="block min-w-0 max-w-[12rem] truncate" title={c.label}>{c.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
