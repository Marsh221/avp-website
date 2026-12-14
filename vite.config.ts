// @lovable.dev/vite-tanstack-config supplies the shared TanStack, React, Tailwind,
// TypeScript-path, and Nitro plugins. Keep the GitHub Pages overrides conditional.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { nitro } from "nitro/vite";

export default defineConfig({
  tanstackStart: {
    // Preserve prerendering for GitHub Pages while Nitro selects the
    // deployment preset automatically on Vercel.
    server: { entry: "server" },
    prerender: {
      enabled: true,
      autoSubfolderIndex: true,
      autoStaticPathsDiscovery: true,
      crawlLinks: true,
      filter: ({ path }) => !path.includes("/downloads/"),
      concurrency: 4,
      retryCount: 2,
      failOnError: true,
    },
  },
  vite: {
    // GitHub Pages hosts this repo in a subdirectory; Vercel serves from root.
    base: process.env.VERCEL ? "/" : "/avp-website/",
    // Let Nitro detect Vercel and select its Vercel Functions preset.
    plugins: [nitro()],
  },
});
