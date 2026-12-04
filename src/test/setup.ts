import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { server } from "@/mocks/server";

// findBy* / waitFor budget. Mock handlers add 120-250 ms per request and a screen often chains two (session, then data):
// about 0.5 s on an idle machine, so the 1 s default failed under load (mail-connection-panel). Same 5 s that several
// tests already passed explicitly; it only bounds waiting, every assertion is unchanged.
configure({ asyncUtilTimeout: 5000 });

// MSW (Node) serves the same Chapter 13 handlers as the browser mock mode. Unhandled requests fail the test.
const nativeFetch = globalThis.fetch;
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  // The app uses same-origin relative URLs (/api/v1/...); Node's fetch needs an absolute URL.
  const patched = globalThis.fetch;
  // jsdom's AbortSignal is not the one Node's fetch accepts, so cancellation is dropped in tests.
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const { signal: _signal, ...rest } = init ?? {};
    void _signal;
    return patched(typeof input === "string" && input.startsWith("/") ? new URL(input, window.location.origin).toString() : input, rest);
  }) as typeof fetch;
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  globalThis.fetch = nativeFetch;
});

// Radix and Recharts rely on browser APIs jsdom lacks.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
