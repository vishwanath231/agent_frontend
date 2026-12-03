import { useState } from "react";
import { RouterProvider } from "react-router-dom";
import { AppProvider } from "@/app/providers/app-provider";
import { createAppRouter } from "@/app/router/router";

export function App() {
  const [router] = useState(createAppRouter);
  return (
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
