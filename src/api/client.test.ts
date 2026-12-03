import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { api, setCsrfToken } from "./client";
import { ApiError } from "./error-mapper";

function capture(method: "get" | "post" | "patch") {
  const seen: { url: string; headers: Headers; credentials: RequestCredentials; body: string }[] = [];
  server.use(
    http[method]("/api/v1/test-echo", async ({ request }) => {
      seen.push({ url: request.url, headers: request.headers, credentials: request.credentials, body: await request.text() });
      return HttpResponse.json({ ok: true });
    }),
  );
  return seen;
}

describe("api client", () => {
  it("sends the CSRF token on mutations only", async () => {
    setCsrfToken("tok-123");
    const posts = capture("post");
    await api.post("/api/v1/test-echo", { a: 1 });
    expect(posts[0].headers.get("X-CSRF-Token")).toBe("tok-123");
    expect(posts[0].body).toBe('{"a":1}');
    const gets = capture("get");
    await api.get("/api/v1/test-echo");
    expect(gets[0].headers.get("X-CSRF-Token")).toBeNull();
  });
  it("sends If-Match and Idempotency-Key when given", async () => {
    const seen = capture("patch");
    await api.patch("/api/v1/test-echo", { x: 1 }, { ifMatch: 7, idempotencyKey: "key-1" });
    expect(seen[0].headers.get("If-Match")).toBe("7");
    expect(seen[0].headers.get("Idempotency-Key")).toBe("key-1");
  });
  it("stays same-origin", async () => {
    const seen = capture("get");
    await api.get("/api/v1/test-echo");
    expect(new URL(seen[0].url).origin).toBe(window.location.origin);
    expect(seen[0].credentials).toBe("same-origin");
  });
  it("maps problem+json errors to ApiError with the code", async () => {
    server.use(
      http.post("/api/v1/test-echo", () =>
        HttpResponse.json({ title: "Conflict", detail: "Changed", code: "VERSION_CONFLICT", status: 409 }, { status: 409, headers: { "Content-Type": "application/problem+json" } }),
      ),
    );
    const e = (await api.post("/api/v1/test-echo", {}).catch((x: unknown) => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(409);
    expect(e.code).toBe("VERSION_CONFLICT");
  });
});
