import { readdirSync, readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collections } from "@/lib/art-content";
import { loadContent } from "@/lib/content/repository";
import type { ArtworkInput, CollectionInput } from "@/lib/content/mutations";
import type { ContentData } from "@/lib/content/schema";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});

// In-memory stand-in for the dev-server functions, using the real mutation rules.
const server = vi.hoisted(() => ({
  data: undefined as unknown as ContentData,
  revision: 1,
  calls: [] as string[],
}));
vi.mock("@/lib/content/studio-api", async () => {
  const m = await import("@/lib/content/mutations");
  const rev = () => String(server.revision).padStart(16, "0");
  const run =
    <I extends { revision: string }>(name: string, fn: (d: ContentData, i: I) => object) =>
    async ({ data: input }: { data: I }) => {
      server.calls.push(name);
      if (input.revision !== rev()) return { ok: false, message: "stale", fieldErrors: {} };
      try {
        const result = fn(server.data, input) as { data: ContentData };
        server.data = result.data;
        server.revision++;
        return { ok: true, message: `${name} ok`, ...result, revision: rev() };
      } catch (e) {
        const err = e as InstanceType<typeof m.ContentError>;
        return { ok: false, message: err.message, fieldErrors: err.fieldErrors ?? {} };
      }
    };
  return {
    fetchStudioContent: async () => ({
      data: server.data,
      revision: rev(),
      images: ["images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp"],
    }),
    saveArtworkFn: run("saveArtwork", (d, i: { artwork: ArtworkInput; revision: string }) =>
      m.saveArtwork(d, i.artwork),
    ),
    saveCollectionFn: run(
      "saveCollection",
      (d, i: { collection: CollectionInput; revision: string }) =>
        m.saveCollection(d, i.collection),
    ),
    moveCollectionFn: run(
      "moveCollection",
      (d, i: { id: string; direction: "up" | "down"; revision: string }) =>
        m.moveCollection(d, i.id, i.direction),
    ),
    deleteCollectionFn: run(
      "deleteCollection",
      (d, i: { id: string; reassignTo?: string; revision: string }) =>
        m.deleteCollection(d, i.id, i.reassignTo),
    ),
  };
});

// The first render compiles the lazily loaded studio routes.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => {
  server.data = loadContent();
  server.revision = 1;
  server.calls = [];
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
const field = (form: HTMLElement, label: string) => within(form).getByLabelText(label);
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

describe("studio dashboard (development only)", () => {
  it("shows the overview with real counts and its own shell, without the public header", async () => {
    const page = await renderAt("studio");
    try {
      await screen.findByRole("heading", { level: 1, name: "Overview" });
      const nav = screen.getByRole("navigation");
      for (const label of ["Overview", "Collections", "Artworks", "Settings"]) {
        expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
      }
      const stats = await screen.findByRole("region", { name: "Content summary" });
      expect(stats).toHaveTextContent("06Collections");
      expect(stats).toHaveTextContent(`${artworks.length}Artworks`);
      expect(document.querySelector(".site-header")).toBeNull();
      expect(document.querySelector(".site-footer")).toBeNull();
    } finally {
      page.unmount();
    }
  });

  it("filters artworks by collection and shows details", async () => {
    const page = await renderAt("studio/artworks");
    try {
      await screen.findByRole("button", { name: /Throne of Ashes/ });
      const cards = () => document.querySelectorAll(".studio-artwork-card");
      expect(cards()).toHaveLength(artworks.length);
      fireEvent.click(screen.getByRole("button", { name: "Dark Fantasy" }));
      expect(cards()).toHaveLength(4);
      fireEvent.click(screen.getByRole("button", { name: /Throne of Ashes/ }));
      const detail = screen.getByRole("complementary", { name: "Artwork details" });
      expect(within(detail).getByRole("heading", { name: "Throne of Ashes" })).toBeInTheDocument();
    } finally {
      page.unmount();
    }
  });

  it("creates an artwork with a live preview", async () => {
    const page = await renderAt("studio/artworks");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add artwork/ }));
      const form = screen.getByRole("form", { name: "Add artwork" });
      type(field(form, "Title"), "Storm Over the Citadel");
      type(
        field(form, "Image path"),
        "images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp",
      );
      type(field(form, "Price"), "15");
      type(field(form, "Tags"), "storm, citadel, storm");
      expect(within(form).getByText("Storm Over the Citadel")).toBeInTheDocument();
      fireEvent.click(within(form).getByRole("button", { name: "Save artwork" }));
      await waitFor(() => expect(screen.queryByRole("form")).toBeNull());
      const saved = server.data.artworks.at(-1)!;
      expect(saved).toMatchObject({
        id: "storm-over-the-citadel",
        collectionId: "dark-fantasy",
        price: 15,
        tags: ["storm", "citadel"],
        status: "draft",
      });
      const detail = await screen.findByRole("complementary", { name: "Artwork details" });
      expect(
        within(detail).getByRole("heading", { name: "Storm Over the Citadel" }),
      ).toBeInTheDocument();
    } finally {
      page.unmount();
    }
  });

  it("edits an artwork and can cancel without saving", async () => {
    const page = await renderAt("studio/artworks");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Throne of Ashes/ }));
      fireEvent.click(screen.getByRole("button", { name: "Edit" }));
      let form = screen.getByRole("form", { name: "Edit artwork" });
      type(field(form, "Title"), "Discarded change");
      fireEvent.click(within(form).getByRole("button", { name: "Cancel" }));
      expect(server.calls).toEqual([]);

      fireEvent.click(screen.getByRole("button", { name: "Edit" }));
      form = screen.getByRole("form", { name: "Edit artwork" });
      expect(field(form, "Title")).toHaveValue("Throne of Ashes");
      type(field(form, "Payhip URL"), "https://payhip.com/b/Throne1");
      type(field(form, "Status"), "draft");
      fireEvent.click(within(form).getByRole("button", { name: "Save artwork" }));
      await waitFor(() => expect(server.calls).toEqual(["saveArtwork"]));
      const saved = server.data.artworks.find((a) => a.id === "dark-fantasy-02")!;
      expect(saved).toEqual({
        ...artworks.find((a) => a.id === "dark-fantasy-02"),
        payhipUrl: "https://payhip.com/b/Throne1",
        status: "draft",
      });
    } finally {
      page.unmount();
    }
  });

  it("shows validation errors without contacting the server", async () => {
    const page = await renderAt("studio/artworks");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add artwork/ }));
      const form = screen.getByRole("form", { name: "Add artwork" });
      type(field(form, "Image path"), "images/nope.gif");
      type(field(form, "Price"), "-3");
      type(field(form, "Payhip URL"), "http://example.com");
      fireEvent.click(within(form).getByRole("button", { name: "Save artwork" }));
      expect(within(form).getByRole("alert")).toHaveTextContent(
        "Please fix the highlighted fields.",
      );
      for (const label of ["Title", "Image path", "Price", "Payhip URL"]) {
        expect(field(form, label)).toHaveAttribute("aria-invalid", "true");
      }
      expect(server.calls).toEqual([]);
    } finally {
      page.unmount();
    }
  });

  it("shows server-side errors such as a duplicate collection slug", async () => {
    const page = await renderAt("studio/collections");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add collection/ }));
      const form = screen.getByRole("form", { name: "Add collection" });
      type(field(form, "Name"), "Dark Fantasy");
      expect(field(form, "URL slug")).toHaveValue("dark-fantasy");
      type(field(form, "Category"), "Fantasy");
      type(field(form, "Featured artwork title"), "Again");
      type(field(form, "Description"), "Duplicate");
      type(
        field(form, "Cover image"),
        "images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp",
      );
      fireEvent.click(within(form).getByRole("button", { name: "Save collection" }));
      await waitFor(() =>
        expect(within(form).getByRole("alert")).toHaveTextContent("That slug is already used."),
      );
      expect(field(form, "URL slug")).toHaveAttribute("aria-invalid", "true");
      expect(server.data.collections).toHaveLength(6);
    } finally {
      page.unmount();
    }
  });

  it("creates and edits collections, with fixed slugs on edit", async () => {
    const page = await renderAt("studio/collections");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Add collection/ }));
      let form = screen.getByRole("form", { name: "Add collection" });
      type(field(form, "Name"), "Ocean Myths");
      type(field(form, "Category"), "Mythical art collections");
      type(field(form, "Featured artwork title"), "Siren of the Deep Sea");
      type(field(form, "Description"), "Legends from beneath the waves.");
      type(
        field(form, "Cover image"),
        "images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp",
      );
      fireEvent.click(within(form).getByRole("button", { name: "Save collection" }));
      await screen.findByRole("heading", { level: 2, name: "Ocean Myths" });
      expect(server.data.collections.at(-1)).toMatchObject({ id: "ocean-myths", sortOrder: 7 });

      const card = screen.getByRole("article", { name: "Ocean Myths" });
      fireEvent.click(within(card).getByRole("button", { name: "Edit" }));
      form = screen.getByRole("form", { name: "Edit Ocean Myths" });
      expect(field(form, "URL slug")).toHaveAttribute("readonly");
      type(field(form, "Name"), "Ocean Legends");
      type(field(form, "Status"), "published");
      fireEvent.click(within(form).getByRole("button", { name: "Save collection" }));
      await screen.findByRole("heading", { level: 2, name: "Ocean Legends" });
      expect(server.data.collections.at(-1)).toMatchObject({
        id: "ocean-myths",
        slug: "ocean-myths",
        name: "Ocean Legends",
        status: "published",
      });
    } finally {
      page.unmount();
    }
  });

  it("reorders collections", async () => {
    const page = await renderAt("studio/collections");
    try {
      fireEvent.click(await screen.findByRole("button", { name: "Move Fantasy & Mythology up" }));
      await waitFor(() => expect(server.calls).toEqual(["moveCollection"]));
      expect(screen.getAllByRole("article")[0]).toHaveAccessibleName("Fantasy & Mythology");
    } finally {
      page.unmount();
    }
  });

  it("requires confirmation and reassignment before deleting a collection with artworks", async () => {
    const page = await renderAt("studio/collections");
    try {
      const card = await screen.findByRole("article", { name: "Dark Fantasy" });
      fireEvent.click(within(card).getByRole("button", { name: /Delete/ }));
      const confirm = within(card).getByRole("group", { name: "Delete Dark Fantasy" });
      const yes = within(confirm).getByRole("button", { name: "Yes, delete collection" });
      expect(yes).toBeDisabled();
      fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
      expect(server.calls).toEqual([]);

      fireEvent.click(within(card).getByRole("button", { name: /Delete/ }));
      const again = within(card).getByRole("group", { name: "Delete Dark Fantasy" });
      type(within(again).getByLabelText("Move its 4 artwork(s) to"), "divine-realms");
      fireEvent.click(within(again).getByRole("button", { name: "Yes, delete collection" }));
      await waitFor(() =>
        expect(screen.queryByRole("article", { name: "Dark Fantasy" })).toBeNull(),
      );
      expect(server.data.artworks).toHaveLength(artworks.length);
      expect(server.data.artworks.filter((a) => a.collectionId === "divine-realms")).toHaveLength(
        8,
      );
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

  it("still lists every collection on the public site", () => {
    expect(collections).toHaveLength(6);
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

  it("refuses to run studio server functions outside development", () => {
    const guard = readFileSync("src/lib/content/studio-guard.server.ts", "utf8");
    expect(guard).toContain("if (!import.meta.env.DEV) throw new Error(");
    expect(guard).toContain("isAllowedStudioRequest(getRequest())");
  });

  it("keeps server-only modules out of browser-imported server-function files", () => {
    // These files are imported by studio UI code, so the browser bundle sees them.
    // Server-only code may only be loaded inside createServerFn handlers, which
    // TanStack strips from the client build.
    for (const file of [
      "src/lib/content/studio-api.ts",
      "src/lib/products/products-api.ts",
      "src/lib/brand/brand-api.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/^import [^;]*(\.server|react-start\/server|node:)/m);
      const handlers = src.match(/\.handler\(/g)?.length ?? 0;
      const guards = src.match(/await import\("[^"]*guard\.server"\)/g)?.length ?? 0;
      expect(guards, file).toBe(handlers);
      expect(src, file).not.toMatch(
        /^export (async )?function[^\n]*\n(?:(?!^\S)[\s\S])*?import\("[^"]*(server|node:)/m,
      );
    }
  });
});
