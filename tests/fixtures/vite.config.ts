// The same site built with other contact details and another address, into .qa-dist.
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const root = fileURLToPath(new URL("../..", import.meta.url));
export default defineConfig({ root, plugins: [react()], publicDir: "static", logLevel: "error", resolve: { alias: [{ find: /^\.{1,2}\/(\.\.\/)*site\.ts$/, replacement: fileURLToPath(new URL("site.ts", import.meta.url)) }] }, build: { outDir: ".qa-dist", target: "es2022", emptyOutDir: true, chunkSizeWarningLimit: 1400 } });
