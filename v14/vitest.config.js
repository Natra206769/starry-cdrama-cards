import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "v14",
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.js"]
  }
});