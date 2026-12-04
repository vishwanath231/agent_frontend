import { agentMonitorUsage, procurementCommunications, procurementTracking, salesActivity, salesCommunications, withQuery } from "./legacy-redirects";

const sp = (s: string) => new URLSearchParams(s);

describe("Stage 3 route migration", () => {
  it("carries query parameters and record ids across a redirect", () => {
    expect(withQuery("/sales/enquiries?view=open_rfqs", sp("srfq_q=Kaveri"))).toBe("/sales/enquiries?srfq_q=Kaveri&view=open_rfqs");
    expect(withQuery("/procurement/requisitions?tab=shortages", sp("focus=SHT-2026-0031"))).toBe("/procurement/requisitions?focus=SHT-2026-0031&tab=shortages");
    expect(withQuery("/procurement/rfqs?view=quotes_to_review", sp("queue=all"), {}, ["queue"])).toBe("/procurement/rfqs?view=quotes_to_review");
  });

  it("sends old sales communication links to the follow-up or its queue", () => {
    expect(salesCommunications(sp("id=FUP-2026-0001"))).toBe("/sales/followups/FUP-2026-0001");
    expect(salesCommunications(sp(""))).toBe("/sales/quotations?view=followups");
    expect(salesCommunications(sp("tab=done"))).toBe("/sales/quotations?view=followups&fstate=done");
    expect(salesCommunications(sp("tab=quotes"))).toBe("/sales/quotations?view=awaiting_approval");
  });

  it("sends old activity links to the record's own history", () => {
    expect(salesActivity(sp("entity=ENQ-2026-000418"))).toBe("/sales/enquiries/ENQ-2026-000418");
    expect(salesActivity(sp("entity=QUO-2026-0418"))).toBe("/sales/quotations/QUO-2026-0418");
    expect(salesActivity(sp("entity=CUST-0042"))).toBe("/sales/customers/CUST-0042?tab=activity");
    expect(salesActivity(sp(""))).toBe("/sales/reports?report=activity");
  });

  it("maps PO tracking tabs to purchase order views", () => {
    expect(procurementTracking(sp(""))).toBe("/procurement/purchase-orders?view=open");
    expect(procurementTracking(sp("tab=delays"))).toBe("/procurement/purchase-orders?view=delays");
  });

  it("maps supplier communications to the follow-up, the thread or the purchase mailbox", () => {
    expect(procurementCommunications(sp("tab=followups&fup=SFU-2026-0001"))).toBe("/procurement/supplier-followups/SFU-2026-0001");
    expect(procurementCommunications(sp("thread=THR-2026-0007"))).toBe("/platform/mail/threads/THR-2026-0007");
    expect(decodeURIComponent(procurementCommunications(sp("")))).toBe('/platform/mail?mb_f=[{"id":"mailbox","value":"purchase"}]');
  });

  it("sends the interim Agent monitor AI usage tab back to Operations & cost with its filters", () => {
    expect(agentMonitorUsage(sp("tab=usage"))).toBe("/platform/operations?tab=cost");
    expect(agentMonitorUsage(sp("tab=usage&udays=30"))).toBe("/platform/operations?days=30&tab=cost");
    expect(agentMonitorUsage(sp("tab=usage&udays=30&uagent=AG-04&upage=2"))).toBe("/platform/operations?days=30&agent=AG-04&page=2&tab=history");
  });
});
