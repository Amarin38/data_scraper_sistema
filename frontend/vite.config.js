import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: "100.72.116.128",
    port: 5173,
    proxy: { "/api": process.env.VITE_API_TARGET ?? "http://127.0.0.1:8002" },
  },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // React y el router en un chunk propio: casi nunca cambian, así que su nombre
        // (hash) se mantiene entre deploys y el navegador no los vuelve a bajar
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
