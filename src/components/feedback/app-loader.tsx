import { BrandMark } from "@/components/layout/brand-mark";
import { APP_NAME } from "@/app/config/env";

/**
 * Shown only while the session/bootstrap request is genuinely in flight. No artificial delay. The orbit carries the
 * motion; the status text stays still at full contrast (pulsing its opacity dropped it to about 1.7:1, under WCAG 1.4.3).
 */
export function AppLoader({ message = "Checking your session" }: { message?: string }) {
  return (
    <div className="grid min-h-svh place-items-center bg-background animate-fade-in" aria-busy="true">
      <div className="flex flex-col items-center gap-5">
        <div className="relative grid size-14 place-items-center">
          <svg aria-hidden viewBox="0 0 56 56" className="absolute inset-0 loader-orbit text-primary">
            <circle cx="28" cy="28" r="26" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="2" />
            <path d="M54 28A26 26 0 0 0 28 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <BrandMark className="size-8" />
        </div>
        <div className="text-center">
          <div className="text-[0.875rem] font-semibold text-foreground">{APP_NAME}</div>
          <div role="status" className="mt-1 text-support text-muted-foreground">
            {message}…
          </div>
        </div>
      </div>
    </div>
  );
}
