import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173, proxy: { "/api": { target: "http://localhost:4180", changeOrigin: false } } },
  build: {
    outDir: process.env.OUT_DIR || "dist",
    chunkSizeWarningLimit: 900,
    // two pages: the app (index.html) and the pitch deck (deck.html, served at /deck)
    rollupOptions: { input: { main: "index.html", deck: "deck.html" } },
  },
});
