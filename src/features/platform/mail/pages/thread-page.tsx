import { useParams } from "react-router-dom";
import { Page } from "@/components/layout/page";
import { ThreadView } from "../components/thread-view";

/** A mail thread, oldest message first. */
export function ThreadPage() {
  const { id = "" } = useParams();
  return <Page><div className="mx-auto max-w-[960px]"><ThreadView id={id} /></div></Page>;
}
