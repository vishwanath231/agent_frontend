// Thin wrappers over TanStack Query so features declare a key + URL and get cancellation, typed data and the
// centralised error mapping. Mutations never report success before the server confirms (no optimistic approvals,
// sends or financial changes).
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/api/client";
import { describeError } from "@/api/error-mapper";

type QueryOpts<T> = Omit<UseQueryOptions<T, Error, T, QueryKey>, "queryKey" | "queryFn">;

export function useApiQuery<T>(key: QueryKey, url: string | null, opts: QueryOpts<T> = {}) {
  return useQuery<T, Error, T, QueryKey>({
    queryKey: key,
    queryFn: ({ signal }) => api.get<T>(url as string, { signal }),
    enabled: !!url && (opts.enabled ?? true),
    ...opts,
  });
}

export interface ApiMutationOptions<TVars, TResult> {
  mutationFn: (vars: TVars) => Promise<TResult>;
  /** Query-key prefixes to invalidate after the server confirms. */
  invalidate?: QueryKey[];
  /** Also invalidate after an error: for actions whose failure the server records (e.g. a failed send). */
  invalidateOnError?: boolean;
  success?: string | ((r: TResult, v: TVars) => string | null) | null;
  /** When false the caller shows the error inline instead of a toast. */
  toastError?: boolean;
  onSuccess?: (r: TResult, v: TVars) => void;
  onError?: (e: Error, v: TVars) => void;
}

export function useApiMutation<TVars = void, TResult = unknown>(o: ApiMutationOptions<TVars, TResult>) {
  const qc = useQueryClient();
  return useMutation<TResult, Error, TVars>({
    mutationFn: o.mutationFn,
    onSuccess: async (r, v) => {
      await Promise.all((o.invalidate || []).map((k) => qc.invalidateQueries({ queryKey: k })));
      const msg = typeof o.success === "function" ? o.success(r, v) : o.success;
      if (msg) toast.success(msg);
      o.onSuccess?.(r, v);
    },
    onError: (e, v) => {
      if (o.invalidateOnError) for (const k of o.invalidate || []) void qc.invalidateQueries({ queryKey: k });
      if (o.toastError !== false) {
        const d = describeError(e);
        toast.error(d.title, { description: `${d.message}${d.code && d.code !== "ERROR" ? ` · ${d.code}` : ""}` });
      }
      o.onError?.(e, v);
    },
  });
}
