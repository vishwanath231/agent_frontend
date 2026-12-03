/** Thin top progress bar while a lazy route chunk loads; the shell stays mounted. */
export function RouteProgress() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5" role="progressbar" aria-label="Loading page" aria-busy="true">
      <div className="route-progress h-full w-full bg-primary" />
    </div>
  );
}
