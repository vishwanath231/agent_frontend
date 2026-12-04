import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FileText, Search } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { SEARCH_SCREENS, canAccess } from "@/constants/screens";
import { useAuth } from "@/features/auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useApiQuery } from "@/hooks/use-api";
import { queryKeys } from "@/api/query-keys";
import type { Customer, Enquiry, Page } from "@/api/types";
import { hrefFor } from "@/components/shared/record-link";
import { Spinner } from "@/components/feedback/spinner";

const ID_RE = /^(ENQ|QUO|CUST|PR|RFQ|SQ|CMP|PO|SUP|DLY|APR|TSK|WF|MSG|THR|OPP|SHT)-[\w-]+$/i;

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebouncedValue(q.trim(), 250);
  const nav = useNavigate();
  const { user, can } = useAuth();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const screens = useMemo(() => (user ? SEARCH_SCREENS.filter((s) => canAccess(s, user.permissions, user.roles)) : []), [user]);
  const searchSales = open && can("sales.read") && dq.length >= 2;
  const enquiries = useApiQuery<Page<Enquiry>>(queryKeys.sales.enquiries({ q: dq, search: 1 }), searchSales ? `/api/v1/sales/enquiries?q=${encodeURIComponent(dq)}&page_size=6` : null);
  const customers = useApiQuery<Page<Customer> | { items: Customer[] }>(queryKeys.sales.customers({ q: dq }), searchSales ? `/api/v1/sales/customers?q=${encodeURIComponent(dq)}` : null);
  const idHref = ID_RE.test(dq) ? hrefFor(dq.toUpperCase()) : null;

  const go = (to: string) => {
    setOpen(false);
    setQ("");
    nav(to);
  };
  const loading = enquiries.isFetching || customers.isFetching;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-[min(360px,20vw)] 2xl:w-[360px] justify-start gap-2 px-3 text-[13px] font-normal text-muted-foreground"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search aria-hidden className="size-4" />
        <span className="truncate">Search screens, enquiries, customers…</span>
        <kbd className="ml-auto hidden rounded border border-border bg-surface-secondary px-1.5 font-mono text-[11px] text-subtle-foreground lg:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search screens and records you can access" shouldFilter={!searchSales}>
        <CommandInput placeholder="Type a screen, ID (e.g. QUO-2026-0142), customer or enquiry…" value={q} onValueChange={setQ} />
        <CommandList className="max-h-[320px]">
          <CommandEmpty>{loading ? <span className="inline-flex items-center gap-2"><Spinner className="size-4" /> Searching…</span> : "No results."}</CommandEmpty>
          {idHref && (
            <CommandGroup heading="Open record">
              <CommandItem value={`open ${dq}`} onSelect={() => go(idHref)}>
                <ArrowRight aria-hidden /> Open {dq.toUpperCase()}
              </CommandItem>
            </CommandGroup>
          )}
          <CommandGroup heading="Screens">
            {screens
              .filter((s) => !searchSales || `${s.label} ${s.section} ${s.id} ${s.keywords ?? ""}`.toLowerCase().includes(dq.toLowerCase()))
              .map((s) => (
                <CommandItem key={s.id} value={`${s.label} ${s.section} ${s.id} ${s.keywords ?? ""}`} onSelect={() => go(s.path)}>
                  <s.icon aria-hidden />
                  <span>{s.label}</span>
                  <span className="text-support text-muted-foreground">{s.section}</span>
                  <CommandShortcut>{s.id}</CommandShortcut>
                </CommandItem>
              ))}
          </CommandGroup>
          {searchSales && !!enquiries.data?.items.length && (
            <CommandGroup heading="Enquiries">
              {enquiries.data.items.map((e) => (
                <CommandItem key={e.id} value={`enq ${e.id}`} onSelect={() => go(`/sales/enquiries/${e.id}`)}>
                  <FileText aria-hidden />
                  <span className="tabular">{e.id}</span>
                  <span className="truncate text-muted-foreground">{e.customer_text ?? e.customer_id ?? ""}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {searchSales && !!customers.data?.items.length && (
            <CommandGroup heading="Customers">
              {customers.data.items.slice(0, 6).map((c) => (
                <CommandItem key={c.id} value={`cust ${c.id}`} onSelect={() => go(`/sales/customers/${c.id}`)}>
                  <span className="tabular">{c.id}</span>
                  <span className="truncate text-muted-foreground">{c.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
