import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Paperclip, Send, X } from "lucide-react";
import { fileToBase64 } from "@/api/client";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimpleTable } from "@/components/shared/simple-table";
import { SubmitButton } from "@/components/feedback/submit-button";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useSystemInfo } from "@/hooks/use-system-info";
import { useInjectMail, useMailMessages } from "@/features/platform/mail/api/mail-queries";
import { formatDateTimeShort } from "@/utils/date";
import { cn } from "@/lib/utils";
import { FIXTURES, fill, type MailFixture } from "../fixtures/chapter13";

const MAX_BYTES = 10 * 1024 * 1024;
type Att = { file: File };

/** UI-PL-08 Mail simulator (development/demo only): deliver inbound mail through the real ingest path; view the simulated outbox. */
export function MailSimulatorPage() {
  const { can } = useAuth();
  const sys = useSystemInfo();
  const inject = useInjectMail();
  const [fx, setFx] = useState<MailFixture | null>(null);
  const [vars, setVars] = useState({ rfq: "", po: "" });
  const [mailbox, setMailbox] = useState<"sales" | "purchase">(can("sales.read") ? "sales" : "purchase");
  const [from, setFrom] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [inReplyTo, setInReplyTo] = useState("");
  const [atts, setAtts] = useState<Att[]>([]);
  const [touched, setTouched] = useState(false);
  const [last, setLast] = useState<{ message_id: string; thread_id: string; duplicate: boolean } | null>(null);
  const isDev = ["development", "test", "demo"].includes(sys.data?.env ?? "");
  const unfilled = /\{(rfq|po)\}/.test(subject + body);
  const errors = {
    from: !/^[^\s@]+@[^\s@]+$/.test(from.trim()) ? "Enter a sender address" : null,
    subject: !subject.trim() ? "Enter a subject" : null,
    body: !body.trim() && !atts.length ? "Enter a body or attach a file" : unfilled ? "Fill in the RFQ or PO number first" : null,
    atts: atts.some((a) => a.file.size > MAX_BYTES) ? "Each attachment must be 10 MB or less" : null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const load = (f: MailFixture) => {
    setFx(f); setMailbox(f.mailbox); setFrom(f.from_addr); setSubject(fill(f.subject, vars)); setBody(fill(f.body, vars)); setAtts([]); setTouched(false);
  };
  const applyVars = (v: typeof vars) => { setVars(v); if (fx) { setSubject(fill(fx.subject, v)); setBody(fill(fx.body, v)); } };
  const deliver = async () => {
    setTouched(true);
    if (!valid) return;
    const attachments = await Promise.all(atts.map(async (a) => ({ filename: a.file.name, content_type: a.file.type || "application/octet-stream", content_b64: await fileToBase64(a.file) })));
    const r = await inject.mutateAsync({ mailbox, from_addr: from.trim(), subject: subject.trim(), body, in_reply_to: inReplyTo.trim() || null, attachments });
    setLast(r);
  };

  return (
    <Page wide>
      <PageHeader title="Mail simulator" screenId="UI-PL-08" meta={<SimulatedBadge />} description="Deliver test email into the sales or purchase mailbox. It goes through the same ingest path as real mail and is treated as untrusted." />
      {sys.data && !isDev && <InlineWarning tone="danger" className="mb-4">The server is running in {sys.data.env}. The simulator is disabled outside development and demo; deliveries will be refused.</InlineWarning>}
      <Tabs defaultValue="compose">
        <TabsList><TabsTrigger value="compose">Deliver mail</TabsTrigger><TabsTrigger value="outbox">Simulated outbox</TabsTrigger></TabsList>
        <TabsContent value="compose">
          <div className="grid gap-4 xl:grid-cols-[22.5rem_minmax(0,1fr)]">
            <Panel title="Chapter 13 scenario" description="Load a message, check it, then deliver. Order matters: the supplier replies need the RFQ to be sent first.">
              <div className="mb-3 grid grid-cols-2 gap-2">
                <Field label="RFQ number" htmlFor="sim-rfq" hint="e.g. RFQ-2026-0121"><Input id="sim-rfq" value={vars.rfq} onChange={(e) => applyVars({ ...vars, rfq: e.target.value.trim() })} /></Field>
                <Field label="PO number" htmlFor="sim-po" hint="e.g. PO-2026-0412"><Input id="sim-po" value={vars.po} onChange={(e) => applyVars({ ...vars, po: e.target.value.trim() })} /></Field>
              </div>
              <ul className="grid gap-1.5">
                {FIXTURES.filter((f) => can(f.mailbox === "sales" ? "sales.read" : "procurement.read")).map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => load(f)} aria-pressed={fx?.id === f.id}
                      className={cn("w-full rounded-md border border-hairline px-3 py-2 text-left text-[0.8125rem] hover:bg-surface-hover", fx?.id === f.id && "border-primary bg-primary-subtle/60")}>
                      <span className="flex items-center gap-2"><span className="font-medium">{f.label}</span></span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-support text-muted-foreground">{f.step} · {f.mailbox} mailbox{f.attachmentHint && <Pill tone="info">attachment</Pill>}{f.needs?.map((n) => <Pill key={n} tone="neutral">needs {n.toUpperCase()}</Pill>)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Message" actions={<Button variant="ghost" size="sm" onClick={() => { setFx(null); setFrom(""); setSubject(""); setBody(""); setAtts([]); setInReplyTo(""); setTouched(false); }}>Clear</Button>}>
              <div className="grid gap-4">
                <div className="grid gap-3 md:grid-cols-[10rem_1fr]">
                  <Field label="Mailbox" htmlFor="sim-box" required>
                    <select id="sim-box" value={mailbox} onChange={(e) => setMailbox(e.target.value as "sales" | "purchase")} className="h-9 rounded-md border border-input bg-card px-2 text-[0.8125rem]">
                      {can("sales.read") && <option value="sales">Sales</option>}
                      {can("procurement.read") && <option value="purchase">Purchase</option>}
                    </select>
                  </Field>
                  <Field label="From" htmlFor="sim-from" required error={touched ? errors.from : null}><Input id="sim-from" type="email" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
                </div>
                <Field label="Subject" htmlFor="sim-subj" required error={touched ? errors.subject : null}><Input id="sim-subj" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
                <Field label="Body" htmlFor="sim-body" error={touched ? errors.body : null}><Textarea id="sim-body" rows={12} className="font-mono text-[0.75rem]" value={body} onChange={(e) => setBody(e.target.value)} /></Field>
                <Field label="In reply to" htmlFor="sim-irt" hint="Optional provider message id, to thread the reply explicitly."><Input id="sim-irt" value={inReplyTo} onChange={(e) => setInReplyTo(e.target.value)} /></Field>
                <div className="grid gap-2">
                  <span className="text-label">Attachments</span>
                  {fx?.attachmentHint && <p className="text-support text-muted-foreground">{fx.attachmentHint}</p>}
                  <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-hairline px-3 py-1.5 text-[0.8125rem] hover:bg-surface-hover focus-within:outline-2 focus-within:outline-ring">
                    <Paperclip aria-hidden className="size-4" /> Add files
                    <input type="file" multiple className="sr-only" accept=".pdf,.xlsx,.xls,.csv,.txt,.eml,.png,.jpg" onChange={(e) => { const fs = Array.from(e.target.files ?? []); setAtts((a) => [...a, ...fs.map((file) => ({ file }))]); e.target.value = ""; }} />
                  </label>
                  {atts.length > 0 && <ul className="flex flex-wrap gap-2">{atts.map((a, i) => <li key={i} className="inline-flex items-center gap-1.5 rounded-md border border-hairline px-2 py-1 text-[0.75rem]">{a.file.name}<span className="text-muted-foreground">{Math.ceil(a.file.size / 1024)} KB</span><button type="button" aria-label={`Remove ${a.file.name}`} onClick={() => setAtts((x) => x.filter((_, j) => j !== i))}><X className="size-3.5" /></button></li>)}</ul>}
                  {touched && errors.atts && <p className="text-support text-danger">{errors.atts}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <SubmitButton pending={inject.isPending} onClick={() => void deliver()} disabled={!can("mail.simulate")}><Send aria-hidden /> Deliver to {mailbox} mailbox</SubmitButton>
                  {last && <span className="text-[0.8125rem]">{last.duplicate ? "Duplicate, ignored: " : "Delivered: "}<RecordLink id={last.message_id} /> in <Link className="text-primary hover:underline" to={`/platform/mail/threads/${last.thread_id}`}>{last.thread_id}</Link></span>}
                </div>
              </div>
            </Panel>
          </div>
        </TabsContent>
        <TabsContent value="outbox"><Outbox /></TabsContent>
      </Tabs>
    </Page>
  );
}

function Outbox() {
  const { can } = useAuth();
  const q = useMailMessages({ direction: "out" });
  const items = useMemo(() => (q.data?.items ?? []).filter((m) => can(m.mailbox === "sales" ? "sales.read" : "procurement.read")), [q.data, can]);
  if (q.isLoading) return <TableSkeleton rows={6} columns={5} withToolbar={false} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <div className="grid gap-2">
      <InlineWarning tone="info">Everything here was "sent" by the execution service after an approval. In simulator mode nothing leaves the system.</InlineWarning>
      <SimpleTable head={["Message", "Mailbox", "To", "Subject", "Linked to", "Sent"]}
        rows={items.map((m) => [<Link className="text-primary hover:underline" to={`/platform/mail/${m.id}`}>{m.id}</Link>, m.mailbox, m.to_addrs.join(", "), m.subject, <RecordLink id={m.linked_entity_id} />, formatDateTimeShort(m.received_at)])}
        empty="Nothing sent yet." />
    </div>
  );
}
