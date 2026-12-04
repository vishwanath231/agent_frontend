import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The design system's type scale (globals.css: text-page-title … text-support) is a set of font sizes. Without this,
 * tailwind-merge reads `text-kpi` as a text colour and drops it when a colour such as `text-warning` follows.
 */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["page-title", "section", "panel", "kpi", "label", "support"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
