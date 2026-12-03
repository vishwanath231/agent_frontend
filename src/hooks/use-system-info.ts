import { queryKeys } from "@/api/query-keys";
import type { SystemInfo } from "@/api/types";
import { useApiQuery } from "@/hooks/use-api";

/** API system/info: environment, mail/ERP/LLM modes and the emergency-stop flag. Polled so a stop shows quickly. */
export const useSystemInfo = (enabled = true) =>
  useApiQuery<SystemInfo>(queryKeys.systemInfo, enabled ? "/api/v1/system/info" : null, { refetchInterval: 30_000, staleTime: 20_000 });
