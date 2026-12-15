import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { collections, studioEmail } from "@/lib/art-content";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});
const catalogueFilename = "avp-collection-catalogue.zip";

describe("public catalogue", () => {
  it.each(["collections", ...collections.map(({ slug }) => `collections/${slug}`)])(
    "renders %s with every artwork and no catalogue ZIP link (removed in AVP 2.0)",
    async (path) => {
      const router = createRouter({
        routeTree,
        basepath: base,
        history: createMemoryHistory({ initialEntries: [`${base}${path}`] }),
        context: { queryClient: new QueryClient() },
      });
      await router.load();
      const page = render(<RouterProvider router={router} />);
      try {
        await screen.findAllByRole("img");
        const slug = path.split("/")[1];
        const shown = collections.filter((c) => !slug || c.slug === slug);
        for (const c of shown) {
          const imgs = slug ? c.artworks.map((a) => a.image) : [c.image];
          for (const src of imgs) {
            expect(document.querySelector(`img[src="${src}"]`)).not.toBeNull();
            expect(src.startsWith(`${base}images/collections/${c.slug}/`)).toBe(true);
          }
        }
        expect(screen.queryByRole("link", { name: /catalogue ZIP/i })).toBeNull();
      } finally {
        page.unmount();
      }
    },
  );

  it("still serves the legacy pre-2.0 catalogue ZIP unchanged", () => {
    const archive = readFileSync(`public/downloads/${catalogueFilename}`);
    const entries = new Map<string, string>();
    let offset = 0;
    while (archive.readUInt32LE(offset) === 0x04034b50) {
      expect(archive.readUInt16LE(offset + 6) & 8).toBe(0);
      expect(archive.readUInt16LE(offset + 8)).toBe(0);
      const size = archive.readUInt32LE(offset + 18);
      const nameStart = offset + 30;
      const nameEnd = nameStart + archive.readUInt16LE(offset + 26);
      const dataStart = nameEnd + archive.readUInt16LE(offset + 28);
      const name = archive.toString("utf8", nameStart, nameEnd);
      expect(entries.has(name)).toBe(false);
      entries.set(name, archive.toString("utf8", dataStart, dataStart + size));
      offset = dataStart + size;
    }
    expect(archive.readUInt32LE(offset)).toBe(0x02014b50);
    expect(entries.get("README.txt")).toContain(studioEmail);
    expect(entries.get("README.txt")).toContain("does not include artwork image files");
    const legacy = [
      "dark-fantasy",
      "mythical-worlds",
      "cosmic-art",
      "digital-wallpapers",
      "cinematic-creations",
      "surreal-art",
    ];
    expect([...entries.keys()].sort()).toEqual(
      ["README.txt", ...legacy.map((s) => `${s}.txt`)].sort(),
    );
    for (const s of legacy) expect(entries.get(`${s}.txt`)).toMatch(/^ART VISIONARY PIXEL\n/);
  });
});

it("writes a static redirect and fallback link for each retired product URL", () => {
  const directory = mkdtempSync(join(tmpdir(), "avp-redirects-"));
  try {
    execFileSync(process.execPath, ["scripts/write-legacy-shop-redirects.mjs", directory]);
    const legacySlugs = [
      "dark-fantasy",
      "mythical-worlds",
      "cosmic-art",
      "digital-wallpapers",
      "cinematic-creations",
      "surreal-art",
    ];
    const shopUrl = new URL(`${base}shop/`, "https://example.com");
    for (const slug of legacySlugs) {
      const html = readFileSync(join(directory, "shop", slug, "index.html"), "utf8");
      const redirect = html.match(/http-equiv="refresh" content="0;url=([^"]+)"/)?.[1];
      const fallback = html.match(/<a href="([^"]+)">/)?.[1];
      const legacyUrl = new URL(`${slug}/`, shopUrl);
      expect(redirect).toBeDefined();
      expect(fallback).toBe(redirect);
      expect(new URL(redirect ?? "", legacyUrl).href).toBe(shopUrl.href);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
