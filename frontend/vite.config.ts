import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/debug.html": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/mqtt.min.js": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/chart.min.js": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
