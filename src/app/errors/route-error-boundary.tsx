import { Component, type ErrorInfo, type ReactNode } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isStaleChunkError } from "./stale-chunk";

function Fallback({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center px-6 py-20 text-center">
      <span className="mb-4 grid size-11 place-items-center rounded-full bg-danger-subtle text-danger">
        <AlertTriangle aria-hidden className="size-5" />
      </span>
      <h1 className="text-section">{title}</h1>
      <p className="mt-2 text-[0.8125rem] text-muted-foreground">{message}</p>
      <div className="mt-6 flex gap-2">
        {onRetry && (
          <Button onClick={onRetry}>
            <RotateCw aria-hidden /> Try again
          </Button>
        )}
        <Button variant="outline" asChild>
          <Link to="/">Go to start page</Link>
        </Button>
      </div>
    </div>
  );
}

/** Catches render errors inside a route so the shell (sidebar, topbar) stays usable. */
export class RouteErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Route render error", error, info.componentStack);
  }
  render() {
    if (this.state.error) {
      const chunk = isStaleChunkError(this.state.error);
      return (
        <Fallback
          title={chunk ? "This page could not be loaded" : "Something went wrong on this page"}
          message={chunk ? "A newer version of the console may have been deployed. Reload to continue." : "The error was logged. You can retry, or continue elsewhere in the console."}
          onRetry={() => (chunk ? window.location.reload() : this.setState({ error: null }))}
        />
      );
    }
    return this.props.children;
  }
}

/** errorElement for the data router (loader / unmatched errors). */
export function RouterErrorElement() {
  const err = useRouteError();
  if (isRouteErrorResponse(err) && err.status === 404) return <NotFound />;
  if (isStaleChunkError(err)) {
    return <Fallback title="A new version is available" message="The console was updated while this page was open. Reload to continue." onRetry={() => window.location.reload()} />;
  }
  return <Fallback title="Something went wrong" message={err instanceof Error ? err.message : "Unexpected error"} onRetry={() => window.location.reload()} />;
}

export function NotFound() {
  return <Fallback title="Page not found" message="The address does not match any screen in the console, or the record link is out of date." />;
}

export function Forbidden({ what }: { what?: string }) {
  return (
    <Fallback
      title="You do not have access to this screen"
      message={`${what ? `${what} requires` : "This screen requires"} a role your account does not have. The server enforces the same rule, so ask an administrator if you need access.`}
    />
  );
}
