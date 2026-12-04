import { useEffect, useState } from "react";
import { FileWarning } from "lucide-react";
import { Bone } from "@/components/feedback/skeletons";
import { cn } from "@/lib/utils";

/**
 * Inline PDF preview. The API sends X-Frame-Options: DENY / frame-ancestors 'none' on every response, so a PDF URL
 * cannot be framed directly. The bytes are fetched same-origin (session cookie) and shown from a local blob: URL;
 * nothing is relaxed on the server. Only application/pdf responses are displayed.
 */
export function PdfPreview({ url, title, version, className }: { url: string; title: string; version?: string | number; className?: string }) {
  const [state, setState] = useState<{ key: string; src: string | null; error: string | null }>({ key: "", src: null, error: null });
  const key = `${url}#${version ?? ""}`;
  useEffect(() => {
    const ctrl = new AbortController();
    let objectUrl: string | null = null;
    fetch(url, { credentials: "same-origin", signal: ctrl.signal, headers: { Accept: "application/pdf" } })
      .then(async (r) => {
        const type = r.headers.get("Content-Type") ?? "";
        if (!r.ok) throw new Error(r.status === 404 ? "No PDF is available for this version yet." : `The PDF could not be loaded (HTTP ${r.status}).`);
        if (!type.includes("application/pdf")) throw new Error("The server did not return a PDF.");
        objectUrl = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: "application/pdf" }));
        setState({ key, src: objectUrl, error: null });
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setState({ key, src: null, error: e.message });
      });
    return () => {
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, key]);
  const current = state.key === key ? state : { src: null, error: null };
  if (current.error)
    return (
      <div className={cn("grid place-items-center gap-2 p-8 text-center text-[0.8125rem] text-muted-foreground", className)} role="status">
        <FileWarning aria-hidden className="size-5" />
        {current.error}
      </div>
    );
  if (!current.src) return <Bone className={cn("h-[40rem] w-full", className)} />;
  return <iframe title={title} src={current.src} className={cn("h-[45rem] w-full border-0 bg-surface-secondary", className)} />;
}
