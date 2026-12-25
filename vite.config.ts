import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [react()], publicDir: "static", build: { outDir: "dist", target: "es2022", chunkSizeWarningLimit: 1400 }, server: { port: 5174 }, preview: { port: 4174 } });
