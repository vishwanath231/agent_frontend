import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { api, setCsrfToken } from "@/api/client";

export function renderWithProviders(ui: ReactElement, { route = "/" }: { route?: string } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { qc, ...render(ui, { wrapper: Wrapper }) };
}

/** Signs in to the MSW mock API as a demo user (any non-empty password is accepted by the mock only). */
export async function mockLogin(email: string) {
  const r = await api.post<{ csrf_token: string }>("/api/v1/auth/login", { email, password: "mock" });
  setCsrfToken(r.csrf_token);
}
