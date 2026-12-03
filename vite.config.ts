import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Backend: Spring Boot on :8080 (see backend application.yaml).
const BACKEND_URL = "http://localhost:8080";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Single source of truth for the "@/..." alias: tsconfig.app.json "paths".
    tsconfigPaths: true,
  },
  server: {
    port: 5173,
    proxy: {
      // Proxying /api keeps the browser on one origin, so the backend's
      // httpOnly refresh-token cookie (Path=/api/auth) is sent without CORS.
      "/api": {
        target: BACKEND_URL,
        changeOrigin: true,
        configure: (proxy) => {
          // Same-origin from the browser's view; don't let Spring treat it as CORS.
          proxy.on("proxyReq", (proxyReq) => proxyReq.removeHeader("origin"));
        },
      },
    },
  },
});
