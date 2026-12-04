import { cn } from "@/lib/utils";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

/** Round avatar with the user's initials on the orange highlight. */
export function UserAvatar({ name, className }: { name: string; className?: string }) {
  return (
    // Initials are drawn by CSS (decorative): the trigger's accessible name stays "<name>, account menu".
    <span
      aria-hidden
      data-initials={initials(name)}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full bg-highlight text-xs font-semibold text-highlight-foreground ring-1 ring-black/5 before:content-[attr(data-initials)]",
        className,
      )}
    />
  );
}
