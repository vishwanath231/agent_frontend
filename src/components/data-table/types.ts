import type { RowData } from "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Right-align numbers, money and quantities. */
    align?: "left" | "right" | "center";
    /** Label used by the column-visibility menu when the header is not a string. */
    label?: string;
    className?: string;
    headerClassName?: string;
    /** Sticky first column for wide comparison tables. */
    sticky?: boolean;
  }
}

export interface FacetFilter {
  columnId: string;
  label: string;
  options: { label: string; value: string }[];
}
