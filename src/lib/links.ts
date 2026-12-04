// Backend notification links use the API's historic route names. Map them to console routes.
const RULES: [RegExp, string][] = [
  [/^\/approvals\/(.+)$/, "/platform/approvals/$1"],
  [/^\/approvals\/?$/, "/platform/approvals"],
  [/^\/agents\/tasks\/(.+)$/, "/platform/agents/tasks/$1"],
  [/^\/agents\/?$/, "/platform/agents"],
  [/^\/sales\/inbox\/(.+)$/, "/platform/mail/$1"],
  [/^\/procurement\/mail\/(.+)$/, "/platform/mail/$1"],
  [/^\/procurement\/quotes\/(.+)$/, "/procurement/quotations/$1"],
  [/^\/sales\/followups\/?$/, "/sales/quotations?view=followups"], // older links had no id; /sales/followups/:id resolves
  [/^\/mail\/(.+)$/, "/platform/mail/$1"],
];

export function consoleLink(link: string | null | undefined): string | null {
  if (!link) return null;
  if (!link.startsWith("/")) return null; // never follow absolute/external links from server text
  for (const [re, to] of RULES) if (re.test(link)) return link.replace(re, to);
  return link;
}
