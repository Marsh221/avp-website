// @lovable.dev/vite-tanstack-config supplies the shared TanStack, React, Tailwind,
// TypeScript-path, and Nitro plugins. Keep the GitHub Pages overrides in this file.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { nitro } from "nitro/vite";

export default defineConfig({
  tanstackStart: {
    // Use a Node-compatible Nitro preset during prerendering so the build can
    // generate static HTML for GitHub Pages.
    server: { entry: "server" },
    prerender: {
      enabled: true,
      autoSubfolderIndex: true,
      autoStaticPathsDiscovery: true,
      crawlLinks: true,
      filter: ({ path }) =>
        !/^\/(?:avp-website\/)?(?:studio|downloads)(?:\/|$)/.test(path),
      concurrency: 4,
      retryCount: 2,
      failOnError: true,
    },
  },
  vite: {
    // Vercel serves the site at the domain root; GitHub project Pages uses a subpath.
    base: process.env.VERCEL === "1" ? "/" : "/avp-website/",
    // Override the wrapper's default Cloudflare preset for static prerendering.
    plugins: [nitro({ preset: "node-server" })],
  },
});
