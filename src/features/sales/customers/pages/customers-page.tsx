import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Customer } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Pill } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { DataTable, SortableHeader } from "@/components/data-table";
import { useAuth } from "@/features/auth";
import { formatInr } from "@/utils/currency";
import { formatDate } from "@/utils/date";
import { useCustomers } from "../../api/sales-queries";

/** UI-SA-04 customer list. Outstanding AR is present only when the server sends it (sales_head, finance, management). */
export function CustomersPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const q = useCustomers();
  const columns = useMemo<ColumnDef<Customer, unknown>[]>(() => {
    const cols: ColumnDef<Customer, unknown>[] = [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Customer ID" />, cell: ({ getValue }) => <span className="font-medium tabular">{String(getValue())}</span>, meta: { label: "ID" } },
      { accessorKey: "name", header: ({ column }) => <SortableHeader column={column} title="Name" />, cell: ({ row }) => <span className="flex items-center gap-2">{row.original.name}<SimulatedBadge mode={row.original.data_mode} /></span>, meta: { label: "Name" } },
      { accessorKey: "city", header: "City", meta: { label: "City" } },
      { accessorKey: "gstin", header: "GSTIN", cell: ({ getValue }) => <span className="font-mono text-[0.75rem]">{(getValue() as string) ?? "—"}</span>, meta: { label: "GSTIN" } },
      { accessorKey: "segment", header: "Segment", meta: { label: "Segment" } },
      { accessorKey: "payment_terms", header: "Payment terms", meta: { label: "Payment terms" } },
      { accessorKey: "owner_user_id", header: "Owner", meta: { label: "Owner" } },
      {
        id: "credit",
        accessorFn: (r) => (r.credit_hold ? "hold" : "ok"),
        header: "Credit",
        cell: ({ row }) => row.original.credit_hold ? <Pill tone="danger">Hold{row.original.credit_override_until ? ` · override to ${formatDate(row.original.credit_override_until)}` : ""}</Pill> : <Pill tone="success">OK</Pill>,
        filterFn: "equalsString",
        meta: { label: "Credit" },
      },
    ];
    if (can("customer.ar_view"))
      cols.push({ accessorKey: "outstanding_ar", header: ({ column }) => <SortableHeader column={column} title="Outstanding AR" align="right" />, sortingFn: (a, b) => Number(a.original.outstanding_ar ?? 0) - Number(b.original.outstanding_ar ?? 0), cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, meta: { align: "right", label: "Outstanding AR" } });
    return cols;
  }, [can]);
  return (
    <Page>
      <PageHeader title="Customers" screenId="UI-SA-04" description="Customer master with credit status. Open a customer for enquiries, quotations, orders and contacts." />
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(c) => nav(`/sales/customers/${c.id}`)}
        urlKey="cust"
        searchPlaceholder="Search name, ID, city or GSTIN…"
        filters={[{ columnId: "credit", label: "Credit", options: [{ value: "hold", label: "On hold" }, { value: "ok", label: "No hold" }] }]}
        initialHidden={["segment"]}
        emptyTitle="No customers"
        caption="Customers"
      />
    </Page>
  );
}
