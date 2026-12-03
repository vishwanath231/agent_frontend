import { useMemo } from "react";
import { queryKeys } from "@/api/query-keys";
import type { Customer, Item, List, Supplier, SupplierLookup } from "@/api/types";
import { useApiQuery } from "@/hooks/use-api";
import { Combobox, type ComboOption } from "./combobox";
import { SimulatedBadge } from "@/components/shared/simulated-badge";

type Base = { value: string | null | undefined; onChange: (v: string | null) => void; id?: string; disabled?: boolean; "aria-invalid"?: boolean; placeholder?: string };

export const useItems = () => useApiQuery<List<Item>>(queryKeys.items, "/api/v1/items", { staleTime: 5 * 60_000 });

export function ItemCombobox({ filter, ...p }: Base & { filter?: (i: Item) => boolean }) {
  const q = useItems();
  const options = useMemo<ComboOption[]>(
    () =>
      (q.data?.items ?? [])
        .filter((i) => i.active !== false && (!filter || filter(i)))
        .map((i) => ({ value: i.id, label: `${i.id} · ${i.description}`, description: `${i.item_type} · ${i.uom}${i.spec ? ` · ${i.spec}` : ""}`, meta: <SimulatedBadge mode={i.data_mode} /> })),
    [q.data, filter],
  );
  return <Combobox {...p} options={options} loading={q.isLoading} placeholder={p.placeholder ?? "Select item"} searchPlaceholder="Search item code or description" emptyText="No matching item" />;
}

export function CustomerCombobox(p: Base) {
  const q = useApiQuery<List<Customer>>(queryKeys.sales.customers({}), "/api/v1/sales/customers", { staleTime: 60_000 });
  const options = useMemo<ComboOption[]>(
    () => (q.data?.items ?? []).map((c) => ({ value: c.id, label: c.name, description: [c.id, c.city, c.gstin].filter(Boolean).join(" · ") })),
    [q.data],
  );
  return <Combobox {...p} options={options} loading={q.isLoading} placeholder={p.placeholder ?? "Select customer"} searchPlaceholder="Search customer name, ID or GSTIN" emptyText="No matching customer" />;
}

export function SupplierCombobox({ itemId, ...p }: Base & { itemId?: string | null }) {
  const url = `/api/v1/procurement/suppliers${itemId ? `?item_id=${encodeURIComponent(itemId)}` : ""}`;
  const q = useApiQuery<List<Supplier> | SupplierLookup>(queryKeys.procurement.suppliers({ item_id: itemId ?? undefined }), url, { staleTime: 60_000 });
  const options = useMemo<ComboOption[]>(() => {
    const d = q.data;
    if (!d) return [];
    if ("suppliers" in d)
      return d.suppliers.map((s) => ({
        value: s.supplier_id,
        label: `${s.supplier_id} · ${s.name}`,
        description: [s.approved ? "Approved for item" : "Not approved for item", ...(s.risk_flags ?? []).map((f) => f.replace(/_/g, " "))].join(" · "),
      }));
    return d.items.map((s) => ({
      value: s.id,
      label: `${s.id} · ${s.name}`,
      description: [s.approved ? "Approved" : "Not approved", s.city].filter(Boolean).join(" · "),
    }));
  }, [q.data]);
  return <Combobox {...p} options={options} loading={q.isLoading} placeholder={p.placeholder ?? "Select supplier"} searchPlaceholder="Search supplier" emptyText="No matching supplier" />;
}
