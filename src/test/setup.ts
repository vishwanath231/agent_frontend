import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { server } from "@/mocks/server";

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
