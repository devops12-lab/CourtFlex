import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi, installErrorReporter } from "@courtflex/api";
import { hideSplash } from "@courtflex/ui";
import { App } from "./app/App";
import "./styles.css";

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
