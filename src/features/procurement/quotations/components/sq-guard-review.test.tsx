import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { SupplierQuotation } from "@/api/types";
import { server } from "@/mocks/server";
import { renderWithProviders } from "@/test/render";
import { SqGuardReview, requiredCorrections, type GuardReason } from "./sq-guard-review";

const DISCOUNT: GuardReason = {
  code: "DISCOUNT_UNSUPPORTED", fingerprint: "a1b2c3d4e5f60718", guard: "SQ0/2", blocking: true, field: "unit_price",
  locator: "body", values: ["Special discount: 2% on unit price"], note: "the document states a discount",
};

function quote(conflicts: unknown[], over: Partial<SupplierQuotation> = {}): SupplierQuotation {
  return {
    id: "SQ-2026-0399", rfq_id: "RFQ-2026-0199", supplier_id: "SUP-011", supplier_name: "Nilgiri Alloys", status: "conflict",
    source_type: "email", unit_price: "279.00", qty: "100", uom: "kg", freight: "1500", other_charges: null, tax_amount: "5292",
    total: "34692", conflicts, missing_fields: [], field_sources: {}, row_version: 3,
    ...over,
  } as unknown as SupplierQuotation;
}

describe("SQ-0 review reasons (SQ0/2)", () => {
  it("maps each reason code to the corrections the server requires", () => {
    expect(requiredCorrections(DISCOUNT)).toEqual(["unit_price"]);
    expect(requiredCorrections({ ...DISCOUNT, code: "UOM_MISMATCH" })).toEqual(["uom", "unit_price"]);
    expect(requiredCorrections({ ...DISCOUNT, code: "QTY_BASIS_MISMATCH" })).toEqual(["qty", "unit_price"]);
    expect(requiredCorrections({ ...DISCOUNT, code: "CHARGE_UNCLASSIFIED", field: "freight" })).toEqual(["freight"]);
  });

  it("shows nothing when the guard found nothing", () => {
    const { container } = renderWithProviders(<SqGuardReview q={quote([{ field: "total", note: "totals do not add up" }])} canWrite />);
    expect(container).toBeEmptyDOMElement();
  });

  it("refuses to resolve without an evidence document, and sends nothing", async () => {
    let calls = 0;
    server.use(http.patch("*/api/v1/procurement/supplier-quotations/:id", () => { calls += 1; return HttpResponse.json({}); }));
    const user = userEvent.setup();
    renderWithProviders(<SqGuardReview q={quote([DISCOUNT])} canWrite />);
    const list = screen.getByRole("list", { name: "Review reasons" });
    expect(within(list).getByText("Discount or rebate stated")).toBeInTheDocument();
    expect(within(list).getByText("Open")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    await user.type(screen.getByLabelText(/What the evidence shows/), "net price confirmed by the supplier");
    await user.click(screen.getByRole("button", { name: "Resolve with evidence" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Upload the supplier's corrected or clarifying document/);
    expect(calls).toBe(0);
  });

  it("sends the reason, the evidence file and the corrected value", async () => {
    let body: Record<string, unknown> | null = null;
    let ifMatch: string | null = null;
    server.use(http.patch("*/api/v1/procurement/supplier-quotations/:id", async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      ifMatch = request.headers.get("If-Match");
      return HttpResponse.json(quote([{ ...DISCOUNT, resolved: { kind: "corrected_evidence", by: "USR-PE-01" } }], { status: "accepted_for_comparison" }));
    }));
    const user = userEvent.setup();
    renderWithProviders(<SqGuardReview q={quote([DISCOUNT])} canWrite />);
    await user.click(screen.getByRole("checkbox"));
    const price = screen.getByLabelText(/Net unit price/);
    await user.clear(price);
    await user.type(price, "273.42");
    await user.upload(screen.getByLabelText(/Evidence document/), new File(["Net unit price 273.42 per kg"], "nilgiri.txt", { type: "text/plain" }));
    await user.type(screen.getByLabelText(/What the evidence shows/), "net price confirmed in writing");
    await user.click(screen.getByRole("button", { name: "Resolve with evidence" }));
    await waitFor(() => expect(body).not.toBeNull());
    expect(body).toMatchObject({ resolve: ["a1b2c3d4e5f60718"], unit_price: "273.42", note: "net price confirmed in writing" });
    const ev = (body as unknown as { evidence: { filename: string; content_b64: string } }).evidence;
    expect(ev.filename).toBe("nilgiri.txt");
    expect(atob(ev.content_b64)).toBe("Net unit price 273.42 per kg");
    expect(ifMatch).toBe("3");
  });

  it("shows who resolved what with which evidence, and voided resolutions", () => {
    const resolved: GuardReason = {
      ...DISCOUNT,
      resolved: { kind: "corrected_evidence", by: "USR-PE-01", at: "2026-12-05T10:00:00+05:30", note: "net price from supplier",
        evidence: { artifact_id: "ART-2026-000123", filename: "nilgiri.txt" }, corrected: { unit_price: "273.42" } },
      void_resolutions: [{ by: "USR-PE-01", note: "phone", voided: "resolution without corrected commercial evidence is not accepted (SQ0/2)" }],
    };
    renderWithProviders(<SqGuardReview q={quote([resolved], { status: "accepted_for_comparison" })} canWrite />);
    expect(screen.getByText("Resolved with evidence")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Evidence: nilgiri.txt/ })).toHaveAttribute("href", "/api/v1/artifacts/ART-2026-000123");
    expect(screen.getByText(/voided: resolution without corrected commercial evidence/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resolve with evidence" })).toBeNull();
  });

  it("offers no resolution form to read-only users", () => {
    renderWithProviders(<SqGuardReview q={quote([DISCOUNT])} canWrite={false} />);
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resolve with evidence" })).toBeNull();
  });
});
