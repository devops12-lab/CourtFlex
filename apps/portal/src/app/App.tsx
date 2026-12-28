import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import { ErrorBoundary, ImageLightboxProvider, ToastProvider } from "@courtflex/ui";
import { InstallAppAlert } from "@courtflex/features";
import { ApiError, isOfflineSyncEnabled } from "@courtflex/api";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Offline, reads still run and fall back to what's saved on the device.
      networkMode: isOfflineSyncEnabled() ? "offlineFirst" : "online",
      retry: (count, error) =>
        !(error instanceof ApiError && error.status < 500 && error.status > 0) && count < 2,
    },
    // Changes never wait silently for a connection: the ones that work offline save on the
    // device, the others say at once that they need the internet.
    mutations: { networkMode: isOfflineSyncEnabled() ? "always" : "online" },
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
