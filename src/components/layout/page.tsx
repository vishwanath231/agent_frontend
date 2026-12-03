import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Page container: 24px padding, wide desktop canvas (1280–1920), content capped for readability on ultrawide. */
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn("mx-auto w-full p-6 animate-fade-in", wide ? "max-w-none" : "max-w-[1720px]", className)}>{children}</div>;
}
