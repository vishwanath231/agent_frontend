import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/feedback/states";

/** Small static table for detail tabs (few rows; no sorting needed). `align` 1 = right-aligned numeric column. */
export function SimpleTable({ head, rows, empty, align = [] }: { head: string[]; rows: ReactNode[][]; empty: string; align?: number[] }) {
  if (!rows.length) return <div className="rounded-lg border bg-card shadow-panel"><EmptyState title={empty} /></div>;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card shadow-panel">
      <Table>
        <TableHeader>
          <TableRow>{head.map((h, i) => <TableHead key={h} className={align[i] ? "text-right" : undefined}>{h}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>{r.map((c, j) => <TableCell key={j} className={align[j] ? "text-right tabular" : undefined}>{c}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
