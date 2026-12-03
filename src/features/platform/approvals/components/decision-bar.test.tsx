import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { approvals } from "@/mocks/data";
import type { ApprovalDetail } from "@/api/types";
import { renderWithProviders } from "@/test/render";
import { DecisionBar } from "./decision-bar";

const base: ApprovalDetail = { ...approvals[0], status: "pending", actionable: true, artifact_changed: false };

function captureDecision() {
  const bodies: Record<string, unknown>[] = [];
  server.use(
    http.post("/api/v1/approvals/:id/decision", async ({ request }) => {
      bodies.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({ ...base, status: "approved" });
    }),
  );
  return bodies;
}

describe("DecisionBar (UI-PL-03)", () => {
  it("offers no decision buttons when the API says the approval is not actionable", () => {
    renderWithProviders(<DecisionBar a={{ ...base, actionable: false }} />);
    expect(screen.queryByRole("button", { name: /approve/i })).toBeNull();
    expect(screen.getByText(/cannot decide it/i)).toBeInTheDocument();
  });

  it("blocks deciding when the artifact changed after the request (stale approval)", () => {
    renderWithProviders(<DecisionBar a={{ ...base, artifact_changed: true }} />);
    expect(screen.queryByRole("button", { name: /approve/i })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(/artifact changed/i);
  });

  it("blocks deciding when the artifact version cannot be verified", () => {
    renderWithProviders(<DecisionBar a={{ ...base, artifact_changed: null }} />);
    expect(screen.queryByRole("button", { name: /approve/i })).toBeNull();
  });

  it("renders nothing for a decided approval", () => {
    const { container } = renderWithProviders(<DecisionBar a={{ ...base, status: "approved" }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("requires a comment to reject and sends it with the artifact hash", async () => {
    const bodies = captureDecision();
    const user = userEvent.setup();
    renderWithProviders(<DecisionBar a={base} />);
    await user.click(screen.getByRole("button", { name: /reject/i }));
    const submit = screen.getByRole("button", { name: /^reject$/i });
    await user.click(submit);
    expect(await screen.findByText(/comment of at least 5 characters/i)).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    await user.type(screen.getByLabelText(/reason for rejection/i), "Margin below policy floor");
    await user.click(submit);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ decision: "reject", reason: "Margin below policy floor", artifact_hash: base.artifact_hash });
  });

  it("approves only after explicit confirmation, bound to the hash", async () => {
    const bodies = captureDecision();
    const user = userEvent.setup();
    renderWithProviders(<DecisionBar a={base} />);
    await user.click(screen.getByRole("button", { name: /approve/i }));
    expect(bodies).toHaveLength(0);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(base.artifact_hash.slice(0, 16));
    await user.click(screen.getAllByRole("button", { name: /^approve$/i }).at(-1)!);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ decision: "approve", artifact_hash: base.artifact_hash });
  });
});
