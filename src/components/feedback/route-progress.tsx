/** Hairline indeterminate bar across the top of the content column while a lazy route chunk loads; the shell stays mounted. */
export function RouteProgress() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-40" role="progressbar" aria-label="Loading page" aria-busy="true">
      <div className="h-0.5 w-full overflow-hidden bg-transparent">
        <div className="indeterminate-bar h-full w-1/3 bg-primary" />
      </div>
    </div>
  );
}
