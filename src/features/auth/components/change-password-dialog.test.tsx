import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { renderWithProviders } from "@/test/render";
import { ChangePasswordDialog } from "./change-password-dialog";

describe("Change password", () => {
  it("checks the fields before sending anything", async () => {
    let calls = 0;
    server.use(http.post("*/api/v1/auth/password", () => { calls += 1; return HttpResponse.json({ ok: true, other_sessions_revoked: 0 }); }));
    const user = userEvent.setup();
    renderWithProviders(<ChangePasswordDialog open onOpenChange={() => {}} />);
    await user.type(screen.getByLabelText(/new password/i, { selector: "#pw-new" }), "short");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Enter your current password")).toBeInTheDocument();
    expect(screen.getByText("Use at least 12 characters")).toBeInTheDocument();
    expect(screen.getByText("The two new passwords differ")).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it("sends the change and closes; shows the server's refusal otherwise", async () => {
    const bodies: unknown[] = [];
    let refuse = true;
    server.use(http.post("*/api/v1/auth/password", async ({ request }) => {
      bodies.push(await request.json());
      if (refuse) return HttpResponse.json({ status: 400, code: "INVALID_CURRENT_PASSWORD", detail: "current password is wrong" }, { status: 400 });
      return HttpResponse.json({ ok: true, other_sessions_revoked: 1 });
    }));
    const closed = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ChangePasswordDialog open onOpenChange={closed} />);
    await user.type(screen.getByLabelText(/current password/i), "old-password-1");
    await user.type(screen.getByLabelText(/^new password/i), "Tall-river-stone-31");
    await user.type(screen.getByLabelText(/repeat the new password/i), "Tall-river-stone-31");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("current password is wrong")).toBeInTheDocument();
    expect(closed).not.toHaveBeenCalled();
    refuse = false;
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(closed).toHaveBeenCalledWith(false));
    expect(bodies.at(-1)).toEqual({ current_password: "old-password-1", new_password: "Tall-river-stone-31" });
  });
});
