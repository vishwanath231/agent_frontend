import type { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function SortableHeader<T>({ column, title, align }: { column: Column<T, unknown>; title: string; align?: "left" | "right" | "center" }) {
  if (!column.getCanSort()) return <span>{title}</span>;
  const dir = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        "group/sort -mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        align === "right" && "flex-row-reverse",
        dir && "text-foreground",
      )}
      aria-label={`Sort by ${title}${dir ? (dir === "asc" ? ", ascending" : ", descending") : ""}`}
    >
      {title}
      {dir === "asc" ? <ArrowUp aria-hidden className="size-3 shrink-0" /> : dir === "desc" ? <ArrowDown aria-hidden className="size-3 shrink-0" /> : <ChevronsUpDown aria-hidden className="size-3 shrink-0 opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60" />}
    </button>
  );
}
