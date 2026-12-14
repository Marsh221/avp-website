import { readdirSync, readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { collections } from "@/lib/art-content";
import { loadContent } from "@/lib/content/repository";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    basepath: base,
    history: createMemoryHistory({ initialEntries: [`${base}${path}`] }),
    context: { queryClient: new QueryClient() },
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}

const { artworks } = loadContent();

describe("studio dashboard (development only)", () => {
  it("shows the overview with real counts and its own shell, without the public header", async () => {
    const page = await renderAt("studio");
    try {
      await screen.findByRole("heading", { level: 1, name: "Overview" });
      const nav = screen.getByRole("navigation");
      for (const label of ["Overview", "Collections", "Artworks", "Settings"]) {
        expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
      }
      const stats = screen.getByRole("region", { name: "Content summary" });
      expect(stats).toHaveTextContent("06Collections");
      expect(stats).toHaveTextContent(`${artworks.length}Artworks`);
      expect(document.querySelector(".site-header")).toBeNull();
      expect(document.querySelector(".site-footer")).toBeNull();
    } finally {
      page.unmount();
    }
  });

  it("lists every collection with its artworks", async () => {
    const page = await renderAt("studio/collections");
    try {
      await screen.findByRole("heading", { level: 1, name: "Collections" });
      for (const c of collections) {
        expect(screen.getByRole("heading", { level: 2, name: c.name })).toBeInTheDocument();
        for (const a of c.artworks) {
          expect(document.querySelector(`img[src="${a.image}"]`)).not.toBeNull();
        }
      }
    } finally {
      page.unmount();
    }
  });

  it("filters artworks by collection and shows details, with no editing controls", async () => {
    const page = await renderAt("studio/artworks");
    try {
      await screen.findByRole("heading", { level: 1, name: "Artworks" });
      const cards = () => document.querySelectorAll(".studio-artwork-card");
      expect(cards()).toHaveLength(artworks.length);
      fireEvent.click(screen.getByRole("button", { name: "Dark Fantasy" }));
      expect(cards()).toHaveLength(4);
      fireEvent.click(screen.getByRole("button", { name: /Throne of Ashes/ }));
      const detail = screen.getByRole("complementary", { name: "Artwork details" });
      expect(within(detail).getByRole("heading", { name: "Throne of Ashes" })).toBeInTheDocument();
      expect(document.querySelector("form, textarea, input[type=file]")).toBeNull();
      expect(
        screen.queryByRole("button", { name: /save|delete|upload|edit/i }),
      ).not.toBeInTheDocument();
    } finally {
      page.unmount();
    }
  });

  it("keeps /studio out of the public navigation", async () => {
    const page = await renderAt("");
    try {
      await screen.findAllByRole("link");
      for (const link of screen.getAllByRole("link")) {
        expect(link.getAttribute("href") ?? "").not.toMatch(/studio/);
      }
    } finally {
      page.unmount();
    }
  });

  it("gates every studio route file on import.meta.env.DEV", () => {
    const files = [
      "src/routes/studio.tsx",
      ...readdirSync("src/routes/studio").map((f) => `src/routes/studio/${f}`),
    ];
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      expect(src, file).toContain("if (!import.meta.env.DEV) throw notFound();");
      expect(src, file).toMatch(/component: import\.meta\.env\.DEV\s*\?\s*lazyRouteComponent\(/);
      expect(src, file).toContain('"noindex, nofollow"');
    }
  });
});
