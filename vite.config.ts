import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const configDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const { PORT = "4000" } = loadEnv(mode, resolve(configDir, "../backend"), "PORT");
  return {
    plugins: [react()],
    server: { port: 9000, proxy: { "/api": { target: `http://localhost:${PORT}`, changeOrigin: false } } },
  };
});
