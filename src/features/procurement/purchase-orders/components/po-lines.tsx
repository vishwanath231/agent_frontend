import type { PurchaseOrder } from "@/api/types";
import { formatInr, formatPercent, formatUnitPrice } from "@/utils/currency";
import { formatQty } from "@/utils/quantity";

/** PO lines and the server's totals. Amounts are shown exactly as the API computed them. */
export function PoLinesTable({ po }: { po: PurchaseOrder }) {
  const lines = po.lines ?? [];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">Lines of {po.id}</caption>
        <thead className="bg-surface-secondary text-left text-[0.75rem] text-subtle-foreground">
          <tr><th className="px-3 py-2 font-medium">#</th><th className="px-3 py-2 font-medium">Item</th><th className="px-3 py-2 text-right font-medium">Qty</th><th className="px-3 py-2 text-right font-medium">Unit price</th><th className="px-3 py-2 text-right font-medium">GST</th><th className="px-3 py-2 text-right font-medium">Amount</th></tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {lines.map((l) => (
            <tr key={l.id}>
              <td className="px-3 py-2 tabular text-muted-foreground">{l.line_no}</td>
              <td className="px-3 py-2"><span className="font-medium">{l.item_id}</span> <span className="text-muted-foreground">{l.description}</span></td>
              <td className="px-3 py-2 text-right tabular">{formatQty(l.qty, l.uom)}</td>
              <td className="px-3 py-2 text-right tabular">{formatUnitPrice(l.unit_price)}</td>
              <td className="px-3 py-2 text-right tabular">{formatPercent(l.gst_pct, 0)}</td>
              <td className="px-3 py-2 text-right tabular">{formatInr(l.amount)}</td>
            </tr>
          ))}
          {!lines.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No lines returned.</td></tr>}
        </tbody>
        <tfoot className="text-[0.8125rem]">
          {[["Subtotal", po.subtotal], ["Freight", po.freight], ["GST", po.tax_total]].map(([k, v]) => (
            <tr key={k}><td colSpan={5} className="px-3 py-1.5 text-right text-muted-foreground">{k}</td><td className="px-3 py-1.5 text-right tabular">{formatInr(v)}</td></tr>
          ))}
          <tr className="border-t"><td colSpan={5} className="px-3 py-2 text-right font-semibold">Grand total</td><td className="px-3 py-2 text-right text-[0.9375rem] font-semibold tabular">{formatInr(po.grand_total)}</td></tr>
        </tfoot>
      </table>
    </div>
  );
}
