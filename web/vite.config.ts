/**
 * vite.config.ts
 * Vite dev server config. Requests to /api are forwarded to the Express
 * API on port 3001, so the frontend can call "/api/..." with no CORS setup.
 */

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
