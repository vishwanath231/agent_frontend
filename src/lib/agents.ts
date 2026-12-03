/**
 * Plain-language names for the agents. The server identifies agents by short codes (AG-02, AG-04 …);
 * those codes stay in the data and API calls, but people on screen should only ever see these names.
 */
export const AGENT_NAMES: Record<string, string> = {
  "AG-02": "Sales assistant",
  "AG-03": "Inventory system",
  "AG-04": "Procurement assistant",
  "AG-05": "Production planning",
  "AG-07": "Quality system",
  "AG-08": "Finance system",
};

/** Readable name for an agent code; anything else (user ids, emails, null) is returned unchanged. */
export function agentName(id: string | null | undefined): string {
  if (!id) return "—";
  return AGENT_NAMES[id] ?? id;
}

/** Finds the agent code for a name someone typed (e.g. "sales assistant" → "AG-02"), so searches still work. */
export function agentIdFromName(text: string): string {
  const t = text.trim().toLowerCase();
  const hit = Object.entries(AGENT_NAMES).find(([, name]) => name.toLowerCase() === t);
  return hit ? hit[0] : text.trim();
}
