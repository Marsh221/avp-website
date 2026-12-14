import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContentError, saveArtwork, saveCollection } from "@/lib/content/mutations";
import { createContentStore } from "@/lib/content/store.server";
import { isAllowedStudioRequest } from "@/lib/content/studio-api";

let root: string;
const IMG = "images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp";
const files = () => ({
  collections: readFileSync(join(root, "src/content/collections.json"), "utf8"),
  artworks: readFileSync(join(root, "src/content/artworks.json"), "utf8"),
});

beforeEach(() => {
  // A throwaway copy of the real content; the repository files are never touched.
  root = mkdtempSync(join(tmpdir(), "avp-store-"));
  mkdirSync(join(root, "src"), { recursive: true });
  cpSync("src/content", join(root, "src/content"), { recursive: true });
  for (const p of JSON.parse(readFileSync("src/content/artworks.json", "utf8")) as {
    image: string;
  }[]) {
    mkdirSync(join(root, "public", p.image, ".."), { recursive: true });
    writeFileSync(join(root, "public", p.image), "");
  }
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const art = {
  title: "Storm Over the Citadel",
  image: IMG,
  collectionId: "dark-fantasy",
  tags: [],
  status: "draft" as const,
};

describe("content store", () => {
  it("writes a validated change and keeps existing records and formatting", async () => {
    const store = createContentStore(root);
    const before = files();
    const { revision } = await store.read();
    const result = await store.update(revision, (d) => saveArtwork(d, art));
    const after = files();
    expect(after.collections).toBe(before.collections);
    expect(after.artworks.startsWith(before.artworks.slice(0, -3))).toBe(true);
    expect(after.artworks.endsWith("\n")).toBe(true);
    expect(JSON.parse(after.artworks)).toHaveLength(25);
    expect((await store.read()).revision).toBe(result.revision);
    expect(readdirSync(join(root, "src/content")).sort()).toEqual([
      "artworks.json",
      "collections.json",
    ]);
  });

  it("leaves files byte-identical when a change fails validation", async () => {
    const store = createContentStore(root);
    const before = files();
    const { revision } = await store.read();
    await expect(
      store.update(revision, (d) => saveArtwork(d, { ...art, title: "" })),
    ).rejects.toThrow(ContentError);
    await expect(
      store.update(revision, (d) => ({
        data: { ...d, artworks: [...d.artworks, d.artworks[0]!] },
      })),
    ).rejects.toThrow();
    expect(files()).toEqual(before);
  });

  it("rejects references to image files that do not exist", async () => {
    const store = createContentStore(root);
    const before = files();
    const { revision } = await store.read();
    await expect(
      store.update(revision, (d) => saveArtwork(d, { ...art, image: "images/missing.webp" })),
    ).rejects.toThrow(/Image file not found/);
    expect(files()).toEqual(before);
  });

  it("refuses stale saves instead of overwriting newer content", async () => {
    const store = createContentStore(root);
    const { revision } = await store.read();
    await store.update(revision, (d) => saveArtwork(d, art));
    const after = files();
    await expect(
      store.update(revision, (d) =>
        saveCollection(d, {
          id: "dark-fantasy",
          slug: "dark-fantasy",
          name: "Overwritten",
          title: "t",
          description: "d",
          category: "c",
          coverImage: IMG,
          status: "published",
        }),
      ),
    ).rejects.toThrow(/changed since/);
    expect(files()).toEqual(after);
  });

  it("serialises concurrent writes so only one stale-free save wins", async () => {
    const store = createContentStore(root);
    const { revision } = await store.read();
    const results = await Promise.allSettled([
      store.update(revision, (d) => saveArtwork(d, art)),
      store.update(revision, (d) => saveArtwork(d, { ...art, title: "Second" })),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(JSON.parse(files().artworks)).toHaveLength(25);
  });

  it("lists only usable image paths", async () => {
    writeFileSync(join(root, "public/images/collections/dark-fantasy/x.webp:Zone.Identifier"), "");
    writeFileSync(join(root, "public/images/has space.png"), "");
    const images = await createContentStore(root).listImages();
    expect(images).toContain(IMG);
    expect(images.some((p) => p.includes(":") || p.includes(" "))).toBe(false);
  });
});

describe("studio request guard", () => {
  const req = (url: string, headers: Record<string, string> = {}) =>
    new Request(url, { method: "POST", headers });
  it("accepts same-origin localhost requests", () => {
    expect(
      isAllowedStudioRequest(
        req("http://localhost:5173/_serverFn/x", {
          origin: "http://localhost:5173",
          "sec-fetch-site": "same-origin",
        }),
      ),
    ).toBe(true);
    expect(isAllowedStudioRequest(req("http://127.0.0.1:5173/_serverFn/x"))).toBe(true);
  });
  it("rejects cross-site and non-local requests", () => {
    expect(
      isAllowedStudioRequest(
        req("http://localhost:5173/_serverFn/x", {
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
        }),
      ),
    ).toBe(false);
    expect(
      isAllowedStudioRequest(
        req("http://localhost:5173/_serverFn/x", { origin: "http://localhost:3000" }),
      ),
    ).toBe(false);
    expect(isAllowedStudioRequest(req("http://attacker.example:5173/_serverFn/x"))).toBe(false);
    expect(isAllowedStudioRequest(req("http://192.168.1.20:5173/_serverFn/x"))).toBe(false);
  });
});
