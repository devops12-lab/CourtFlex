import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The Super Admin portal lives under /admin on the same address as the player app.
// In development, open it through the player server (http://localhost:5174/admin/),
// which passes /admin through to this one.
export default defineConfig({
  base: "/admin/",
  envDir: "../..",
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
    allowedHosts: ["boardease.online", "localhost", "127.0.0.1"],
    // Laravel API (backend/), proxied so the browser sees one origin.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000" },
      "/api/v1": { target: "http://127.0.0.1:8000" },
      "/sanctum": { target: "http://127.0.0.1:8000" },
      "/storage": { target: "http://127.0.0.1:8000" },
      // The player app has the only manifest.
      "/manifest.webmanifest": { target: "http://127.0.0.1:5174" },
      // So are the tutorial videos.
      "/guides": { target: "http://127.0.0.1:5174" },
    },
  },
});
