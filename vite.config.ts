import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    // Same forward as vercel.json: /api/drinks/* -> turbolife.ro Store API.
    proxy: {
      "/api/drinks": {
        target: "https://turbolife.ro",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/drinks/, "/wp-json/wc/store/v1"),
      },
    },
  },
  plugins: [
    react(),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split the long-lived vendors out of the entry chunk so app changes
        // don't invalidate them, and so they download in parallel.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          firebase: ["firebase/app", "firebase/firestore", "firebase/auth"],
        },
      },
    },
  },
}));
