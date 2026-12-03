import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorState } from "./states";

/**
 * Renders loading skeleton / error banner / content for one query. When a refetch fails while data exists, the
 * error banner is shown above the stale data with its as-of time (partial data stays visible).
 */
export function QueryState<T>({ query, skeleton, children }: { query: UseQueryResult<T, Error>; skeleton: ReactNode; children: (data: T) => ReactNode }) {
  if (query.isPending) return <>{skeleton}</>;
  if (query.isError && query.data === undefined) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <>
      {query.isError && <ErrorState className="mb-4" error={query.error} onRetry={() => void query.refetch()} staleAt={query.dataUpdatedAt} />}
      {children(query.data as T)}
    </>
  );
}
