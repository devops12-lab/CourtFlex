import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi, installErrorReporter } from "@courtflex/api";
import { hideSplash } from "@courtflex/ui";
import { App } from "./app/App";
import { isStaffPortal } from "./app/portal-base";
import "./styles.css";

// One app, two mounts: the tab title follows whichever base this page load came in on.
document.title = isStaffPortal() ? "CourtFlex staff portal" : "CourtFlex owner portal";

configureApi({
  baseUrl: import.meta.env.VITE_API_URL ?? "/api/v1",
  sanctum: true,
});

installErrorReporter();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
hideSplash();
