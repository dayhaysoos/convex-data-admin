import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "convex",
          include: ["convex/**/*.test.ts"],
          environment: "edge-runtime",
          setupFiles: ["./test/vitest.setup.ts"],
          server: {
            deps: {
              inline: ["convex-test"],
            },
          },
        },
      },
      {
        test: {
          name: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          environment: "node",
          setupFiles: ["./test/vitest.setup.ts"],
        },
      },
    ],
  },
});
