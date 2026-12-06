import { lazy, Suspense } from "react";
import { Workflow } from "lucide-react";
import { useTheme } from "@/app/providers/theme-provider";
import { Bone } from "@/components/feedback/skeletons";
import { EmptyState } from "@/components/feedback/states";
import type { FlowCanvasProps } from "./flow-canvas";

// The diagram library and layout engine load here, on first use, never with the login page or the app shell.
const FlowCanvas = lazy(() => import("./flow-canvas"));

/** Lazily loaded, read-only diagram that follows the console theme (light / dark). */
export function LazyFlowCanvas(props: Omit<FlowCanvasProps, "colorMode">) {
  const { resolvedTheme } = useTheme();
  if (!props.graph.nodes.length) {
    return <EmptyState icon={<Workflow aria-hidden />} title="Nothing to show for this selection" description="No relationships are registered in the code for it." className="rounded-lg border bg-card" />;
  }
  return (
    <Suspense fallback={<div role="status" aria-label="Loading diagram" style={{ height: props.height ?? "34rem" }}><Bone className="h-full w-full rounded-lg" /></div>}>
      <FlowCanvas {...props} colorMode={resolvedTheme} />
    </Suspense>
  );
}
