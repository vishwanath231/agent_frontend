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
        "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground focus-visible:outline-2",
        align === "right" && "flex-row-reverse",
      )}
      aria-label={`Sort by ${title}${dir ? (dir === "asc" ? ", ascending" : ", descending") : ""}`}
    >
      {title}
      {dir === "asc" ? <ArrowUp aria-hidden className="size-3.5" /> : dir === "desc" ? <ArrowDown aria-hidden className="size-3.5" /> : <ChevronsUpDown aria-hidden className="size-3.5 opacity-40" />}
    </button>
  );
}
