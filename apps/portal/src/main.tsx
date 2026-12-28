import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi, installErrorReporter } from "@courtflex/api";
import { keepPortalOffline } from "@courtflex/features";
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

// Once loaded, keep this portal's page and files on the device so it opens without internet.
window.addEventListener("load", () => {
  setTimeout(() => void keepPortalOffline(isStaffPortal() ? "staff" : "owner"), 2000);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
