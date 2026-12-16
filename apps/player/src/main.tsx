import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi, installErrorReporter, prefetchAdvertisements } from "@courtflex/api";
import { hideSplash } from "@courtflex/ui";
// Register the install listener before the app renders: Chrome fires
// `beforeinstallprompt` once, and a late listener would miss it.
import "./app/install";
import { App, queryClient } from "./app/App";
import "./styles.css";

configureApi({
  baseUrl: import.meta.env.VITE_API_URL ?? "/api/v1",
  sanctum: true,
});

installErrorReporter();

// The home's sponsored banner is a public feed: fetch it while the session
// check runs, so signing in shows the carousel with the page, not after it.
void prefetchAdvertisements(queryClient);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
hideSplash();
