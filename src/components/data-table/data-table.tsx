// Shared enterprise data table: one implementation for every list in Sales, Procurement and Platform.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronLeft, ChevronRight, Columns3, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/feedback";
import { cn } from "@/lib/utils";
import { useSearchParams } from "react-router-dom";
import type { FacetFilter } from "./types";
import "./types";

const VIRTUALIZE_AFTER = 120;
const ROW_HEIGHT = 34;

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[] | undefined;
  getRowId?: (row: T, index: number) => string;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Rows are focusable; Enter or click activates. */
  onRowClick?: (row: T) => void;
  isRowActive?: (row: T) => boolean;
  rowClassName?: (row: T) => string | undefined;
  searchPlaceholder?: string;
  filters?: FacetFilter[];
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  initialSorting?: SortingState;
  initialHidden?: string[];
  pageSize?: number;
  /** Persist search, filters, sort and page in the URL under this prefix. */
  urlKey?: string;
  enableSelection?: boolean;
  onSelectionChange?: (rows: T[]) => void;
  /** Hide the search/filter toolbar (embedded tables). */
  minimal?: boolean;
  /** Fixed-height scroll area (enables sticky header within the table). */
  maxHeight?: number | string;
  caption?: string;
  className?: string;
  /** Server-side pagination: the table shows `data` as the current page. */
  server?: { page: number; pageSize: number; total: number; onPageChange: (p: number) => void };
}

function useTableUrlState(urlKey?: string) {
  const [sp, setSp] = useSearchParams();
  const k = (n: string) => `${urlKey}_${n}`;
  const read = () => {
    if (!urlKey) return { q: "", sort: [] as SortingState, filters: [] as ColumnFiltersState, page: 0 };
    const sort = sp.get(k("sort"));
    const f = sp.get(k("f"));
    let filters: ColumnFiltersState = [];
    try {
      filters = f ? (JSON.parse(f) as ColumnFiltersState) : [];
    } catch {
      filters = [];
    }
    return {
      q: sp.get(k("q")) ?? "",
      sort: sort ? [{ id: sort.replace(/^-/, ""), desc: sort.startsWith("-") }] : [],
      filters,
      page: Number(sp.get(k("p")) ?? 0) || 0,
    };
  };
  const write = (s: { q: string; sort: SortingState; filters: ColumnFiltersState; page: number }) => {
    if (!urlKey) return;
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        const set = (key: string, v: string) => (v ? n.set(k(key), v) : n.delete(k(key)));
        set("q", s.q);
        set("sort", s.sort[0] ? `${s.sort[0].desc ? "-" : ""}${s.sort[0].id}` : "");
        set("f", s.filters.length ? JSON.stringify(s.filters) : "");
        set("p", s.page ? String(s.page) : "");
        return n;
      },
      { replace: true },
    );
  };
  return { read, write };
}

export function DataTable<T>({
  columns,
  data,
  getRowId,
  isLoading,
  error,
  onRetry,
  onRowClick,
  isRowActive,
  rowClassName,
  searchPlaceholder = "Search…",
  filters = [],
  toolbar,
  emptyTitle = "No records",
  emptyDescription,
  emptyAction,
  initialSorting = [],
  initialHidden = [],
  pageSize = 25,
  urlKey,
  enableSelection,
  onSelectionChange,
  minimal,
  maxHeight,
  caption,
  className,
  server,
}: DataTableProps<T>) {
  const url = useTableUrlState(urlKey);
  const initial = useMemo(() => url.read(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [globalFilter, setGlobalFilter] = useState(initial.q);
  const [sorting, setSorting] = useState<SortingState>(initial.sort.length ? initial.sort : initialSorting);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initial.filters);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() => Object.fromEntries(initialHidden.map((c) => [c, false])));
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState({ pageIndex: initial.page, pageSize });

  const allColumns = useMemo<ColumnDef<T, unknown>[]>(() => {
    if (!enableSelection) return columns;
    return [
      {
        id: "_select",
        size: 36,
        enableSorting: false,
        enableHiding: false,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all rows on this page"
            checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} onClick={(e) => e.stopPropagation()} />
        ),
      },
      ...columns,
    ];
  }, [columns, enableSelection]);

  const table = useReactTable({
    data: data ?? [],
    columns: allColumns,
    getRowId,
    state: { sorting, globalFilter, columnFilters, columnVisibility, rowSelection, pagination },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getPaginationRowModel: server ? undefined : getPaginationRowModel(),
    manualPagination: !!server,
    autoResetPageIndex: false,
    globalFilterFn: "includesString",
    enableRowSelection: !!enableSelection,
  });

  // Persist state in the URL (shareable views; survives background refreshes).
  useEffect(() => {
    url.write({ q: globalFilter, sort: sorting, filters: columnFilters, page: pagination.pageIndex });
  }, [globalFilter, sorting, columnFilters, pagination.pageIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset to the first page when the result set shrinks below the current page.
  const filteredCount = table.getFilteredRowModel().rows.length;
  useEffect(() => {
    if (!server && pagination.pageIndex > 0 && pagination.pageIndex * pagination.pageSize >= filteredCount) {
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    }
  }, [filteredCount, pagination.pageIndex, pagination.pageSize, server]);

  useEffect(() => {
    if (onSelectionChange) onSelectionChange(table.getSelectedRowModel().rows.map((r) => r.original));
  }, [rowSelection]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = table.getRowModel().rows;
  const virtual = rows.length > VIRTUALIZE_AFTER;
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: virtual ? rows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });

  const hasFilters = !!globalFilter || columnFilters.length > 0;
  const clearFilters = () => {
    setGlobalFilter("");
    setColumnFilters([]);
  };

  const showToolbar = !minimal;
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && c.id !== "_select");

  const renderRow = (row: Row<T>, style?: React.CSSProperties, measureRef?: (el: HTMLTableRowElement | null) => void, index?: number) => {
    const active = isRowActive?.(row.original);
    return (
      <tr
        key={row.id}
        ref={measureRef}
        data-index={index}
        style={style}
        data-state={row.getIsSelected() ? "selected" : active ? "active" : undefined}
        tabIndex={onRowClick ? 0 : undefined}
        onClick={onRowClick ? (e) => {
          if ((e.target as HTMLElement).closest("a,button,input,[role=checkbox],[role=menuitem]")) return;
          onRowClick(row.original);
        } : undefined}
        onKeyDown={onRowClick ? (e) => {
          if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row.original);
        } : undefined}
        className={cn(
          "group border-b border-hairline transition-colors duration-150 outline-none last:border-b-0 hover:bg-surface-sunken/70",
          onRowClick && "cursor-pointer focus-visible:bg-accent focus-visible:shadow-[inset_0_0_0_2px_var(--ring)] focus-visible:outline-none",
          active && "bg-accent shadow-[inset_2px_0_0_0_var(--primary)] hover:bg-accent",
          row.getIsSelected() && "bg-accent hover:bg-accent",
          rowClassName?.(row.original),
        )}
      >
        {row.getVisibleCells().map((cell) => {
          const meta = cell.column.columnDef.meta;
          return (
            <td
              key={cell.id}
              className={cn(
                "px-4 py-2.5 align-middle text-[0.8125rem] whitespace-nowrap",
                meta?.align === "right" && "text-right tabular",
                meta?.align === "center" && "text-center",
                meta?.sticky && "sticky left-0 z-[1] bg-card",
                meta?.className,
              )}
              style={{ width: cell.column.getSize() !== 150 ? cell.column.getSize() : undefined }}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </td>
          );
        })}
      </tr>
    );
  };

  const totalRows = server ? server.total : filteredCount;
  const pageCount = server ? Math.max(1, Math.ceil(server.total / server.pageSize)) : table.getPageCount() || 1;
  const pageIndex = server ? server.page - 1 : pagination.pageIndex;

  return (
    <div className={cn("min-w-0 overflow-hidden rounded-lg border bg-card", !minimal && "shadow-panel", className)}>
      {showToolbar && (
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
          <div className="relative w-full sm:w-64">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle-foreground" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder.replace("…", "")}
              className="h-8 rounded-md bg-card pl-8 text-[0.8125rem] shadow-xs placeholder:text-subtle-foreground focus-visible:ring-ring/15 md:text-[0.8125rem]"
            />
          </div>
          {filters.map((f) => {
            const col = table.getColumn(f.columnId);
            if (!col) return null;
            const v = (col.getFilterValue() as string) ?? "";
            return (
              <Select key={f.columnId} value={v || "__all"} onValueChange={(nv) => col.setFilterValue(nv === "__all" ? undefined : nv)}>
                <SelectTrigger className="min-w-36" aria-label={`Filter by ${f.label}`}>
                  <span className="text-muted-foreground">{f.label}:</span>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All</SelectItem>
                  {f.options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            );
          })}
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden />
              Clear
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {toolbar}
            {hideable.length > 3 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="Choose columns">
                    <Columns3 aria-hidden />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-80 w-52 overflow-y-auto">
                  <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {hideable.map((c) => (
                    <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                      {c.columnDef.meta?.label ?? (typeof c.columnDef.header === "string" ? c.columnDef.header : c.id)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      )}

      {error && data !== undefined ? <ErrorState className="m-3" error={error} onRetry={onRetry} compact /> : null}

      {isLoading && data === undefined ? (
        <TableSkeleton rows={6} columns={Math.min(allColumns.length, 7)} withToolbar={false} />
      ) : error && data === undefined ? (
        <div className="p-3">
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="relative overflow-auto scrollbar-thin"
          style={{ maxHeight: maxHeight ?? (virtual ? 640 : undefined) }}
          aria-busy={isLoading || undefined}
        >
          <table className="w-full caption-bottom border-collapse text-left text-[0.8125rem]">
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead className="sticky top-0 z-[2] bg-surface-sunken">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b">
                  {hg.headers.map((h) => {
                    const meta = h.column.columnDef.meta;
                    const sorted = h.column.getIsSorted();
                    return (
                      <th
                        key={h.id}
                        scope="col"
                        aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
                        className={cn(
                          "h-9 px-4 text-xs font-medium whitespace-nowrap text-subtle-foreground",
                          meta?.align === "right" && "text-right",
                          meta?.align === "center" && "text-center",
                          meta?.sticky && "sticky left-0 z-[3] bg-surface-sunken",
                          meta?.headerClassName,
                        )}
                      >
                        {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={table.getVisibleLeafColumns().length}>
                    <EmptyState
                      title={hasFilters ? "No records match these filters" : emptyTitle}
                      description={hasFilters ? undefined : emptyDescription}
                      action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : emptyAction}
                    />
                  </td>
                </tr>
              ) : virtual ? (
                <>
                  {virtualizer.getVirtualItems()[0]?.start ? <tr aria-hidden style={{ height: virtualizer.getVirtualItems()[0].start }} /> : null}
                  {virtualizer.getVirtualItems().map((vi) => renderRow(rows[vi.index], undefined, virtualizer.measureElement, vi.index))}
                  {(() => {
                    const items = virtualizer.getVirtualItems();
                    const last = items[items.length - 1];
                    const rest = last ? virtualizer.getTotalSize() - last.end : 0;
                    return rest > 0 ? <tr aria-hidden style={{ height: rest }} /> : null;
                  })()}
                </>
              ) : (
                rows.map((r) => renderRow(r))
              )}
            </tbody>
          </table>
        </div>
      )}

      {(data?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
          <span className="tabular" aria-live="polite">
            {enableSelection && Object.keys(rowSelection).length > 0 ? `${Object.keys(rowSelection).length} selected · ` : ""}
            {totalRows.toLocaleString("en-IN")} {totalRows === 1 ? "record" : "records"}
          </span>
          <div className="flex items-center gap-2">
            {!server && (
              <Select value={String(pagination.pageSize)} onValueChange={(v) => setPagination({ pageIndex: 0, pageSize: Number(v) })}>
                <SelectTrigger size="sm" className="w-[7.25rem]" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[25, 50, 100, 10000].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n === 10000 ? "All rows" : `${n} / page`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <span className="tabular">
              Page {pageIndex + 1} of {pageCount}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous page"
              disabled={pageIndex <= 0}
              onClick={() => (server ? server.onPageChange(server.page - 1) : table.previousPage())}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next page"
              disabled={pageIndex + 1 >= pageCount}
              onClick={() => (server ? server.onPageChange(server.page + 1) : table.nextPage())}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
