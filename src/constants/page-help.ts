// "About this page" content for every sidebar page, keyed by the sidebar item's path (`NAV` in ./screens).
// The page header shows the trigger when the current path is a sidebar page (see `findPageHelp`); the icon and the link
// targets come from `NAV`, so they never drift from the sidebar. Static text: no API request, nothing computed.
//
// Writing rules (enforced in page-help.test.ts): plain business language, about 60–100 words per page, a purpose of one or
// two sentences, three or four capabilities, three to five workflow steps. Describe only what the page does today. Use
// the assistants' names ("sales assistant", "procurement assistant"), never agent codes, API names or approval codes.
import type { LucideIcon } from "lucide-react";
import { ALL_SCREENS } from "./screens";

/**
 * Who performs a workflow step, so the panel separates automated work from human work:
 * `assistant` = done automatically by an assistant or system; `you` = a person on this page; `approval` = waits for a
 * person's approval before anything happens.
 */
export type PageHelpActor = "assistant" | "you" | "approval";

export interface PageHelpStep {
  label: string;
  actor?: PageHelpActor;
}

export interface PageHelpNextStep {
  text: string;
  /** A sidebar page (optionally with a view or tab query). Shown only to users who can open it. */
  to?: string;
  linkLabel?: string;
}

type Three<T> = [T, T, T];
type ThreeOrFour<T> = Three<T> | [...Three<T>, T];
type ThreeToFive<T> = ThreeOrFour<T> | [...Three<T>, T, T];

export interface PageHelpEntry {
  /** The page's own heading, as shown in its header. */
  title: string;
  /** What the page is for, in one or two short sentences. */
  purpose: string;
  /** What you can do here: three or four short, actionable points. */
  capabilities: ThreeOrFour<string>;
  /** How the page fits the business process: three to five short steps. */
  workflow: ThreeToFive<PageHelpStep>;
  /** The next business action or related page. Omit when it adds nothing. */
  next?: PageHelpNextStep;
  /** The same page also answers on sub-paths (Master data: `/master-data/<type>`). */
  includesSubpaths?: boolean;
}

export interface ResolvedPageHelp extends PageHelpEntry {
  /** The sidebar path the entry belongs to. */
  path: string;
  /** The sidebar item's icon. */
  icon: LucideIcon;
}

const REPORT_STEPS: Three<PageHelpStep> = [{ label: "Choose a report" }, { label: "Review the figures" }, { label: "Export to CSV" }];
const OVERVIEW_STEPS: ThreeToFive<PageHelpStep> = [
  { label: "Review today's tiles" },
  { label: "Spot items needing attention" },
  { label: "Open the record" },
  { label: "Take action" },
];

export const PAGE_HELP = {
  "/approvals": {
    title: "Approvals",
    purpose:
      "Actions the assistants have prepared that need a person's decision, such as sending a quotation, an RFQ or a purchase order. Nothing is sent until it is approved.",
    capabilities: [
      "See what is waiting for you, with SLA and expiry times.",
      "Open an approval to review its full package.",
      "Approve, reject or request changes, one at a time.",
      "Delegate your approvals while you are away.",
    ],
    workflow: [
      { label: "Assistant prepares the action", actor: "assistant" },
      { label: "You review the package", actor: "you" },
      { label: "You approve, reject or ask for changes", actor: "approval" },
      { label: "Approved action is carried out", actor: "assistant" },
    ],
    next: { text: "Rejected or returned items go back to their owner to rework." },
  },

  // ---- Sales & CRM ----
  "/sales": {
    title: "Sales overview",
    purpose: "A daily summary of sales work: new enquiries, quotations awaiting approval or a customer reply, follow-ups due and the pipeline.",
    capabilities: [
      "Check today's workload; click a tile to open the matching list.",
      "Work through items that need attention, oldest first.",
      "See approvals waiting for your decision.",
      "Track opportunities by stage and age.",
    ],
    workflow: OVERVIEW_STEPS,
    next: { text: "New customer emails wait in the Enquiries inbox.", to: "/sales/enquiries", linkLabel: "Open Enquiries" },
  },
  "/sales/enquiries": {
    title: "Customer enquiries",
    purpose: "Every customer enquiry and RFQ the sales assistant captured from the sales mailbox, with what it extracted and what is still missing.",
    capabilities: [
      "Filter by New, Needs info or Open RFQs.",
      "Spot gaps, conflicts and low-confidence details.",
      "Preview an enquiry, or open it to correct details and check stock.",
      "Mark an email that is not a real enquiry.",
    ],
    workflow: [
      { label: "Customer emails the sales mailbox" },
      { label: "Assistant extracts the details", actor: "assistant" },
      { label: "You fill gaps or correct details", actor: "you" },
      { label: "Assistant builds the quote pack", actor: "assistant" },
    ],
    next: { text: "A complete quote pack becomes a draft quotation.", to: "/sales/quotations", linkLabel: "Open Quotations" },
  },
  "/sales/quotations": {
    title: "Quotations",
    purpose: "Quotations drafted by the sales assistant, from review and approval to sending and follow-up.",
    capabilities: [
      "Find quotations by stage: draft, awaiting approval, awaiting customer or closed.",
      "Open one to check lines, terms, policy checks and the PDF, then submit it.",
      "Review follow-up drafts due 3 and 7 days after sending.",
    ],
    workflow: [
      { label: "Assistant drafts the quotation", actor: "assistant" },
      { label: "You review and submit it", actor: "you" },
      { label: "Sending is approved", actor: "approval" },
      { label: "Quotation is emailed to the customer", actor: "assistant" },
      { label: "Follow-ups are drafted", actor: "assistant" },
    ],
    next: { text: "Follow-ups also need approval. When the customer decides, close the opportunity.", to: "/sales/opportunities", linkLabel: "Open Pipeline" },
  },
  "/sales/opportunities": {
    title: "Opportunities",
    purpose: "Sales opportunities by stage, from a new enquiry to won or lost.",
    capabilities: [
      "Switch between a board and a table.",
      "Move an opportunity to another stage from its menu or by dragging.",
      "Close as won with the customer's PO, or as lost with a reason.",
      "Open an opportunity for its details and history.",
    ],
    workflow: [
      { label: "New: created from an enquiry", actor: "assistant" },
      { label: "Qualified" },
      { label: "Quoted" },
      { label: "Negotiation" },
      { label: "Won or lost", actor: "you" },
    ],
    next: { text: "Winning with the customer's PO confirms the material demand for Procurement." },
  },
  "/sales/customers": {
    title: "Customers",
    purpose: "Your customers and their credit status, with a complete view of each customer's history.",
    capabilities: [
      "Search by name, ID, city or GSTIN.",
      "Filter customers on credit hold.",
      "Open a customer for enquiries, quotations, orders, contacts and activity.",
      "Finance can override a credit hold until a set date, with a reason.",
    ],
    workflow: [{ label: "Find the customer" }, { label: "Open their record" }, { label: "Review their history" }],
    next: { text: "Customer details are maintained in Master data.", to: "/master-data", linkLabel: "Open Master data" },
  },
  "/sales/reports": {
    title: "Sales reports",
    purpose: "Ready-made sales reports: pipeline, pending quotations, customer orders, lost analysis and daily activity.",
    capabilities: ["Pick a report from the list.", "Review figures, charts and linked records.", "Export any report to CSV."],
    workflow: REPORT_STEPS,
  },

  // ---- Procurement ----
  "/procurement": {
    title: "Procurement overview",
    purpose: "A daily summary of purchasing: what must be bought, what is waiting on suppliers and what is late.",
    capabilities: [
      "Check shortages, requisitions, supplier replies, approvals and unconfirmed orders.",
      "Work through items that need attention, oldest first.",
      "See supplier reply ageing and deliveries due in the next 14 days.",
    ],
    workflow: OVERVIEW_STEPS,
    next: { text: "Start with shortages that have no requisition yet.", to: "/procurement/requisitions?tab=shortages", linkLabel: "Open Shortages" },
  },
  "/procurement/requisitions": {
    title: "Requisitions",
    purpose: "Material shortages reported by the inventory system, and the purchase requisitions raised to cover them.",
    capabilities: [
      "Review each shortage and how it was calculated.",
      "Raise a requisition from a shortage, or create one by hand.",
      "Track status, and whether demand is provisional or confirmed.",
      "Open a requisition to see how its quantity was sized.",
    ],
    workflow: [
      { label: "Inventory system reports a shortage", actor: "assistant" },
      { label: "Requisition raised automatically or by you" },
      { label: "Assistant checks and sizes it", actor: "assistant" },
      { label: "Assistant drafts the RFQ", actor: "assistant" },
    ],
    next: { text: "Checked requisitions move on as RFQs to suppliers.", to: "/procurement/rfqs", linkLabel: "Open RFQs" },
  },
  "/procurement/rfqs": {
    title: "RFQs",
    purpose: "Requests for quotation to suppliers: sending them, collecting replies and comparing prices until a supplier is selected.",
    capabilities: [
      "Confirm the suppliers and submit the RFQ for send approval.",
      "Review replies with conflicts, missing values or reading problems.",
      "Compare quotations on landed cost and score, then select a supplier.",
      "Follow emails and reminders for each supplier.",
    ],
    workflow: [
      { label: "Assistant drafts the RFQ", actor: "assistant" },
      { label: "Sending is approved", actor: "approval" },
      { label: "Assistant reads and compares replies", actor: "assistant" },
      { label: "You select a supplier", actor: "you" },
      { label: "Selection is approved", actor: "approval" },
    ],
    next: { text: "Once the selection is approved, the assistant drafts the purchase order.", to: "/procurement/purchase-orders", linkLabel: "Open Purchase orders" },
  },
  "/procurement/purchase-orders": {
    title: "Purchase orders",
    purpose: "Purchase orders drafted after a supplier is selected, tracked until the goods arrive.",
    capabilities: [
      "Track open orders against committed and need-by dates.",
      "Record a supplier confirmation or a goods receipt.",
      "Review late orders and delay records.",
      "Open an order for its lines, PDF, emails and follow-ups.",
    ],
    workflow: [
      { label: "Assistant drafts the PO", actor: "assistant" },
      { label: "Issuing the PO is approved", actor: "approval" },
      { label: "PO is sent to the supplier", actor: "assistant" },
      { label: "Confirmations and ETAs are tracked", actor: "assistant" },
      { label: "Goods are received", actor: "you" },
    ],
    next: { text: "A later ETA opens a delay record and alerts the sales owner of affected customer orders." },
  },
  "/procurement/suppliers": {
    title: "Suppliers",
    purpose: "Your supplier directory, with approval status and delivery performance.",
    capabilities: [
      "Choose an item to see its suppliers, last price, lead time and risk flags.",
      "Compare on-time delivery and quality incidents over 12 months.",
      "Open a supplier for items, quotes, orders, emails and history.",
    ],
    workflow: [{ label: "Choose an item or supplier" }, { label: "Compare performance" }, { label: "Open the supplier's profile" }],
    next: { text: "Supplier details are maintained in Master data.", to: "/master-data", linkLabel: "Open Master data" },
  },
  "/procurement/reports": {
    title: "Procurement reports",
    purpose: "Ready-made purchasing reports: pending RFQs and orders, supplier performance, price variation and expected deliveries.",
    capabilities: ["Pick a report from the list.", "Review figures, charts and linked records.", "Export any report to CSV."],
    workflow: REPORT_STEPS,
  },

  // ---- Master data ----
  "/master-data": {
    title: "Master data",
    purpose: "The customer, material, supplier, stock, price, exchange rate and credit records the assistants rely on. Only active records are used.",
    capabilities: [
      "Choose a record type, then search and filter.",
      "Add, edit, activate or deactivate records, if you have permission.",
      "Import from a file, with a preview before anything is saved.",
      "Export records or download an import template.",
    ],
    workflow: [
      { label: "Choose a record type", actor: "you" },
      { label: "Edit or import records", actor: "you" },
      { label: "Preview and confirm imports", actor: "you" },
      { label: "Assistants use active records", actor: "assistant" },
    ],
    includesSubpaths: true,
  },

  // ---- Admin ----
  "/platform/agents": {
    title: "Agent monitor",
    purpose: "A live view of what the sales and procurement assistants are doing: queue health, tasks, workflows, events and scheduled jobs.",
    capabilities: [
      "Check queue depth, errors and running workflows at a glance.",
      "Filter by assistant and open any task, workflow or trace.",
      "Pause or resume an assistant, with a reason.",
      "Read the daily activity summaries.",
    ],
    workflow: [
      { label: "Assistants pick up tasks", actor: "assistant" },
      { label: "Activity is recorded live", actor: "assistant" },
      { label: "You spot failures or delays", actor: "you" },
      { label: "Drill in, or pause if needed", actor: "you" },
    ],
    next: { text: "For cost and usage totals, see Operations & cost.", to: "/platform/operations", linkLabel: "Open Operations & cost" },
  },
  "/platform/agent-flow": {
    title: "Agent Flow",
    purpose: "Diagrams of how the assistants, connected systems, skills, tools, approvals and workflows fit together, and how one run actually went.",
    capabilities: [
      "See the whole system, one assistant, or the handoffs between them.",
      "Select any skill, tool or step for its details.",
      "Follow one run step by step: times, status, model use and approvals.",
      "Switch between a business view and a technical view.",
    ],
    workflow: [
      { label: "Choose a view", actor: "you" },
      { label: "Select an item for details", actor: "you" },
      { label: "Open a run to see its path", actor: "you" },
    ],
    next: { text: "To act on a task or pause an assistant, open the Agent monitor.", to: "/platform/agents", linkLabel: "Open Agent monitor" },
  },
  "/platform/operations": {
    title: "Operations & cost",
    purpose: "How the assistants are running overall, what AI model usage costs (estimated), and the health of the gateway and integrations.",
    capabilities: [
      "Pick a time window: today, 7, 30 or 90 days.",
      "See estimated cost by assistant, model and skill.",
      "Check gateway and integration health.",
      "Browse the usage history.",
    ],
    workflow: [{ label: "Choose a time window" }, { label: "Review cost and usage" }, { label: "Check gateway and integration health" }],
    next: { text: "To inspect a single run, open the Agent monitor.", to: "/platform/agents", linkLabel: "Open Agent monitor" },
  },
  "/platform/mail": {
    title: "Mailboxes",
    purpose: "Every email in the sales and purchase mailboxes you can access, received and sent, with how the assistant classified it.",
    capabilities: [
      "Filter by mailbox, direction or classification.",
      "See which record each email is linked to.",
      "Open a message or its conversation, shown safely as plain text.",
    ],
    workflow: [
      { label: "Email is received or sent" },
      { label: "Assistant classifies and links it to a record", actor: "assistant" },
      { label: "You review the conversation", actor: "you" },
    ],
  },
  "/platform/audit": {
    title: "Audit log",
    purpose: "A permanent, tamper-evident record of every action taken by people and assistants.",
    capabilities: [
      "Filter by record ID or by actor.",
      "Open an entry for its details and trace.",
      "Verify the chain to confirm history has not been altered.",
      "Export entries to CSV.",
    ],
    workflow: [
      { label: "A person or assistant acts" },
      { label: "Entry is recorded and chained", actor: "assistant" },
      { label: "You search and review", actor: "you" },
      { label: "You verify the chain", actor: "you" },
    ],
  },
  "/platform/admin": {
    title: "Admin and policies",
    purpose: "Platform controls and business rules: the emergency stop, policies, assistant skills, users and the mail connection.",
    capabilities: [
      "Halt or resume all assistant work and sending with the emergency stop.",
      "Review policies such as approval bands, margins and timers; change them with a reason.",
      "Enable or disable assistant skills.",
      "View users, roles and the Outlook mail connection.",
    ],
    workflow: [
      { label: "Review the current settings", actor: "you" },
      { label: "Change with a reason", actor: "you" },
      { label: "Saved as a new version", actor: "assistant" },
      { label: "Assistants follow the new rules", actor: "assistant" },
    ],
  },
  "/platform/mail-simulator": {
    title: "Mail simulator",
    purpose: "Deliver test emails into the sales or purchase mailbox for development and demos. They are processed exactly like real mail.",
    capabilities: [
      "Load a ready-made scenario message, or write your own.",
      "Add attachments, or reply to an existing thread.",
      "See what the system would have sent in the simulated outbox.",
    ],
    workflow: [
      { label: "Load or write a message", actor: "you" },
      { label: "Deliver it to a mailbox", actor: "you" },
      { label: "Assistant processes it like real mail", actor: "assistant" },
      { label: "Check the result in Enquiries or RFQs", actor: "you" },
    ],
  },
} satisfies Record<string, PageHelpEntry>;

/** Sidebar paths with help content. */
export type PageHelpPath = keyof typeof PAGE_HELP;

const ENTRIES: [string, PageHelpEntry][] = Object.entries(PAGE_HELP);

/** The help for the sidebar page at `pathname` (exact path, or a sub-path where allowed), or null for any other route. */
export function findPageHelp(pathname: string): ResolvedPageHelp | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const hit = ENTRIES.find(([p, e]) => path === p || (e.includesSubpaths && path.startsWith(`${p}/`)));
  if (!hit) return null;
  const screen = ALL_SCREENS.find((s) => s.path === hit[0]);
  return screen ? { ...hit[1], path: hit[0], icon: screen.icon } : null;
}
