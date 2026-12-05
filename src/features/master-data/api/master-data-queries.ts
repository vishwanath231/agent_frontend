import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { ApiError } from "@/api/error-mapper";

/** Field descriptor served by GET /api/v1/master-data/types (backend app/platform/mdm.py). */
export interface MdField {
  name: string;
  label: string;
  kind: "str" | "code" | "email" | "domain" | "gstin" | "int" | "dec" | "bool" | "date" | "datetime" | "enum" | "ref" | "list" | "currency";
  required: boolean;
  max_len: number | null;
  options: string[];
  ref: string | null;
  readonly: boolean;
  generated: boolean;
  default: unknown;
  help: string;
  min: string | null;
  max: string | null;
}

export interface MdType {
  name: string;
  label: string;
  group: string;
  description: string;
  used_by: string;
  key: string[];
  pk: string;
  can_create: boolean;
  can_write: boolean;
  columns: string[];
  search: string[];
  fields: MdField[];
}

/** A master record as served: field values plus `_pk`, `_row_version`, `_data_mode`, `_source_system`, `_as_of`, `active`. */
export type MdRecord = Record<string, unknown> & { _pk: string; _row_version: number | null; _data_mode: string | null; active: boolean };

export interface MdHistoryEntry {
  id: number;
  ts: string;
  actor: string;
  action: string;
  details: { changes?: Record<string, [unknown, unknown]>; reason?: string; source?: string };
}

export interface MdDetail {
  record: MdRecord;
  references: Record<string, number>;
  history: MdHistoryEntry[];
  can_write: boolean;
}

export interface ImportRow {
  row: number;
  action: "create" | "update" | "unchanged" | "error";
  key: Record<string, unknown>;
  errors: string[];
  changes: Record<string, [unknown, unknown]>;
}

export interface ImportPreview {
  type: string;
  filename: string;
  sha256: string;
  rows_total: number;
  header_errors: string[];
  summary: { create: number; update: number; unchanged: number; error: number };
  rows: ImportRow[];
  truncated: boolean;
  update_existing: boolean;
  can_commit: boolean;
}

export interface ImportResult {
  type: string;
  artifact_id: string;
  created: number;
  updated: number;
  unchanged: number;
  rows: number;
}

const base = "/api/v1/master-data";
const key = {
  types: ["master-data", "types"] as const,
  list: (t: string) => ["master-data", t, "list"] as const,
  one: (t: string, pk: string) => ["master-data", t, "record", pk] as const,
};

export const useMdTypes = () => useQuery({ queryKey: key.types, queryFn: ({ signal }) => api.get<{ types: MdType[] }>(`${base}/types`, { signal }) });

export const useMdRecords = (t: string | null) =>
  useQuery({
    queryKey: key.list(t ?? ""),
    queryFn: ({ signal }) => api.get<{ items: MdRecord[]; total: number }>(`${base}/${t}`, { signal }),
    enabled: !!t,
  });

export const useMdRecord = (t: string, pk: string | null) =>
  useQuery({
    queryKey: key.one(t, pk ?? ""),
    queryFn: ({ signal }) => api.get<MdDetail>(`${base}/${t}/${encodeURIComponent(pk ?? "")}`, { signal }),
    enabled: !!pk,
  });

function useInvalidate(t: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["master-data", t] });
}

export function useSaveMd(t: string) {
  const invalidate = useInvalidate(t);
  return useMutation({
    mutationFn: (v: { pk?: string; rowVersion?: number | null; values: Record<string, unknown> }) =>
      v.pk
        ? api.patch<{ record: MdRecord }>(`${base}/${t}/${encodeURIComponent(v.pk)}`, { values: v.values }, { ifMatch: v.rowVersion ?? undefined })
        : api.post<{ record: MdRecord }>(`${base}/${t}`, { values: v.values }),
    onSuccess: () => void invalidate(),
  });
}

export function useSetMdStatus(t: string) {
  const invalidate = useInvalidate(t);
  return useMutation({
    mutationFn: (v: { pk: string; rowVersion: number | null; active: boolean; reason: string }) =>
      api.post<{ record: MdRecord }>(`${base}/${t}/${encodeURIComponent(v.pk)}/status`, { active: v.active, reason: v.reason }, { ifMatch: v.rowVersion ?? undefined }),
    onSuccess: () => void invalidate(),
  });
}

function importForm(file: File, updateExisting: boolean, extra: Record<string, string> = {}) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("update_existing", String(updateExisting));
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  return fd;
}

export const previewImport = (t: string, file: File, updateExisting: boolean) =>
  api.post<ImportPreview>(`${base}/${t}/import/preview`, importForm(file, updateExisting));

export function useCommitImport(t: string) {
  const invalidate = useInvalidate(t);
  return useMutation({
    mutationFn: (v: { file: File; sha256: string; updateExisting: boolean }) =>
      api.post<ImportResult>(`${base}/${t}/import/commit`, importForm(v.file, v.updateExisting, { expected_sha256: v.sha256, confirm: "true" })),
    onSuccess: () => void invalidate(),
  });
}

/** Downloads an export or template through the same-origin session (the browser keeps the cookie). */
export async function downloadMd(path: string, fallbackName: string) {
  const res = await fetch(`${base}/${path}`, { credentials: "same-origin" });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => ({})));
  const cd = res.headers.get("Content-Disposition") ?? "";
  const name = /filename="([^"]+)"/.exec(cd)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
