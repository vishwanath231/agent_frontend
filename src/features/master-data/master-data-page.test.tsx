import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { server } from "@/mocks/server";
import { TooltipProvider } from "@/components/ui/tooltip";
import { mockLogin, renderWithProviders } from "@/test/render";
import { api } from "@/api/client";
import { MasterDataPage } from "./pages/master-data-page";

const page = () =>
  renderWithProviders(<TooltipProvider><Routes><Route path="/master-data/:type?" element={<MasterDataPage />} /></Routes></TooltipProvider>, { route: "/master-data/customers" });

describe("Master data", () => {
  it("lists the maintained types and records, with create only for maintainers", async () => {
    await mockLogin("sales.exec@company.example");
    page();
    expect(await screen.findByText("Kaveri Motion Systems Pvt Ltd")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Master data types" })).toHaveTextContent("Materials and items");
    expect(screen.queryByRole("button", { name: /new/i })).not.toBeInTheDocument();  // sales_exec reads, never writes
    expect(screen.queryByRole("button", { name: /import/i })).not.toBeInTheDocument();
  });

  it("creates a record and shows the server's validation", async () => {
    await mockLogin("sales.head@company.example");
    const user = userEvent.setup();
    page();
    await user.click(await screen.findByRole("button", { name: /new/i }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("Name is required")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^Name/), "Lakshmi Precision Works");
    await user.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Lakshmi Precision Works")).toBeInTheDocument();
  });

  it("imports only after a clean preview and an explicit confirmation", async () => {
    await mockLogin("sales.head@company.example");
    let clean = false;
    const commits: string[] = [];
    server.use(
      http.post("*/api/v1/master-data/customers/import/preview", () => HttpResponse.json({
        type: "customers", filename: "c.csv", sha256: "abc", rows_total: 1, header_errors: [], truncated: false, update_existing: false,
        summary: clean ? { create: 1, update: 0, unchanged: 0, error: 0 } : { create: 0, update: 0, unchanged: 0, error: 1 },
        rows: [{ row: 2, action: clean ? "create" : "error", key: { id: null }, errors: clean ? [] : ["gstin: GSTIN must be 2 digits followed by 13 letters or digits"], changes: {} }],
        can_commit: clean,
      })),
      http.post("*/api/v1/master-data/customers/import/commit", async ({ request }) => {
        commits.push(request.url);
        return HttpResponse.json({ type: "customers", artifact_id: "ART-1", created: 1, updated: 0, unchanged: 0, rows: 1 });
      }),
    );
    const post = vi.spyOn(api, "post");
    const user = userEvent.setup();
    page();
    await user.click(await screen.findByRole("button", { name: /import/i }));
    const dialog = await screen.findByRole("dialog");
    await user.upload(within(dialog).getByLabelText("Import file"), new File(["id,name,gstin\n,A,BAD\n"], "c.csv", { type: "text/csv" }));
    await user.click(within(dialog).getByRole("button", { name: "Preview" }));
    expect(await within(dialog).findByText(/GSTIN must be 2 digits/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Confirm import" })).toBeDisabled();
    expect(commits).toHaveLength(0);
    clean = true;
    await user.click(within(dialog).getByRole("button", { name: "Preview" }));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Confirm import" })).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Confirm import" }));
    await waitFor(() => expect(commits).toHaveLength(1));
    const call = post.mock.calls.find(([url]) => String(url).endsWith("/import/commit"));
    const fd = call?.[1] as FormData;
    expect([fd.get("expected_sha256"), fd.get("confirm"), fd.get("update_existing")]).toEqual(["abc", "true", "false"]);
    post.mockRestore();
  });
});
