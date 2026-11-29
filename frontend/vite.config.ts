import { defineConfig } from "vite";
export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    proxy: {
      "/api": { target: process.env.AJAX_API_URL || "http://127.0.0.1:8765" },
    },
  },
});
