import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi, installErrorReporter } from "@courtflex/api";
import { keepPortalOffline } from "@courtflex/features";
import { App } from "./app/App";
import "./styles.css";

configureApi({
  baseUrl: import.meta.env.VITE_API_URL ?? "/api/v1",
  sanctum: true,
});

installErrorReporter();

// Once loaded, keep every admin page on the device so moving between them stays quick.
window.addEventListener("load", () => {
  setTimeout(() => void keepPortalOffline("admin"), 2000);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
