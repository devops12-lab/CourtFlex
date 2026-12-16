import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import { ErrorBoundary, ImageLightboxProvider, ToastProvider } from "@courtflex/ui";
import { InstallAppAlert } from "@courtflex/features";
import { ApiError } from "@courtflex/api";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) =>
        !(error instanceof ApiError && error.status < 500 && error.status > 0) && count < 2,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ImageLightboxProvider>
            <RouterProvider router={router} />
            <InstallAppAlert registerSw />
          </ImageLightboxProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
