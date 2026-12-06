// Lazy entry points for other screens (agent monitor Flow tab, task detail Execution flow tab). Importing this module
// loads neither the diagram library nor the builders: each component is fetched when it first renders.
import { lazy } from "react";

export const LazyAgentFlowPanel = lazy(() => import("./components/agent-flow-panel"));
export const LazyExecutionView = lazy(() => import("./components/execution-view").then((m) => ({ default: m.ExecutionView })));
