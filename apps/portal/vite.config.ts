import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * The portal is one app mounted twice on the player's address: `/owner` for owners and
 * managers, `/staff` for front desk, court attendant and scorer accounts. Development runs
 * it once per base, and the player server (http://localhost:5174/owner/) passes each base
 * through to the matching server.
 */
export const portalConfig = ({ base, port }: { base: string; port: number }) =>
  defineConfig({
    base,
    envDir: "../..",
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      port,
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
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
    },
  });

export default portalConfig({ base: "/owner/", port: 5173 });
