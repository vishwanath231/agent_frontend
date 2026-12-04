import { useMemo, useState, type ReactNode } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/feedback/spinner";
import { cn } from "@/lib/utils";

export interface ComboOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  meta?: ReactNode;
}

interface ComboboxProps {
  options: ComboOption[];
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  loading?: boolean;
  /** Server search: called with the (debounced by caller) query; disables client filtering. */
  onSearch?: (q: string) => void;
  clearable?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}

/** Searchable select (Command + Popover). Keyboard: type to filter, arrows to move, Enter to choose, Esc to close. */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No results",
  loading,
  onSearch,
  clearable = true,
  disabled,
  id,
  className,
  ...aria
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={aria["aria-invalid"]}
            // role=combobox takes no name from its content: fall back to the placeholder when no <label for> exists.
            aria-label={aria["aria-label"] ?? (id ? undefined : placeholder)}
            disabled={disabled}
            className={cn("h-9 w-full justify-between px-3 font-normal aria-invalid:border-destructive", !selected && "text-muted-foreground", clearable && selected && "pr-14")}
          >
            <span className="truncate">{selected ? selected.label : value || placeholder}</span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-60" />
          </Button>
        </PopoverTrigger>
        {clearable && value && !disabled && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute top-1/2 right-8 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-surface-secondary hover:text-foreground"
            aria-label="Clear selection"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[16.25rem] p-0" align="start">
        <Command shouldFilter={!onSearch}>
          <CommandInput placeholder={searchPlaceholder} onValueChange={onSearch} />
          <CommandList className="max-h-[18.75rem]">
            {loading ? (
              <div className="flex items-center gap-2 px-3 py-6 text-[0.8125rem] text-muted-foreground" aria-live="polite">
                <Spinner className="size-4" /> Loading…
              </div>
            ) : (
              <CommandEmpty>{emptyText}</CommandEmpty>
            )}
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.value} ${o.description ?? ""}`}
                  disabled={o.disabled}
                  onSelect={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <Check aria-hidden className={cn("size-4", o.value === value ? "opacity-100" : "opacity-0")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.description && <span className="block truncate text-support text-muted-foreground">{o.description}</span>}
                  </span>
                  {o.meta}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
