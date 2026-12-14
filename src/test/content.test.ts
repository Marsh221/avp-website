import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import collectionsData from "@/content/collections.json";
import artworksData from "@/content/artworks.json";
import { collections } from "@/lib/art-content";
import { loadContent, toPublicCollections } from "@/lib/content/repository";

const raw = () => structuredClone({ collections: collectionsData, artworks: artworksData });

describe("content files", () => {
  it("validate against the Zod schema", () => {
    expect(() => loadContent()).not.toThrow();
  });

  it("reference image files that exist in public/", () => {
    const { collections: cs, artworks } = loadContent();
    for (const path of [...cs.map((c) => c.coverImage), ...artworks.map((a) => a.image)]) {
      expect(existsSync(`public/${path}`), path).toBe(true);
    }
  });

  it("produce the six AVP 2.0 collections with four artworks each, in order", () => {
    expect(collections.map((c) => c.slug)).toEqual([
      "dark-fantasy",
      "fantasy-mythology",
      "divine-realms",
      "cyberpunk-future-worlds",
      "nature-elemental-worlds",
      "surreal-experimental",
    ]);
    for (const c of collections) {
      expect(c.artworks).toHaveLength(4);
      expect(c.image).toBe(c.artworks[0]!.image);
      expect(c.title).toBe(c.artworks[0]!.title);
    }
  });

  it("reject duplicate ids, unknown collections and unsafe image paths", () => {
    const dup = raw();
    dup.artworks[1]!.id = dup.artworks[0]!.id;
    expect(() => loadContent(dup)).toThrow(/Duplicate id/);

    const orphan = raw();
    orphan.artworks[0]!.collectionId = "missing";
    expect(() => loadContent(orphan)).toThrow(/Unknown collection/);

    const unsafe = raw();
    unsafe.artworks[0]!.image = "images/../../secret.webp";
    expect(() => loadContent(unsafe)).toThrow();

    const extra = raw() as { artworks: Record<string, unknown>[] };
    extra.artworks[0]!["pricee"] = 5;
    expect(() => loadContent(extra)).toThrow();
  });

  it("hide draft records from the public site", () => {
    const data = loadContent(raw());
    data.artworks[0]!.status = "draft";
    data.collections[5]!.status = "draft";
    const pub = toPublicCollections(data);
    expect(pub).toHaveLength(5);
    expect(pub[0]!.artworks).toHaveLength(3);
  });

  it("only accept https Payhip product links", () => {
    const ok = raw() as { artworks: Record<string, unknown>[] };
    ok.artworks[0]!["payhipUrl"] = "https://payhip.com/b/abc12";
    expect(() => loadContent(ok)).not.toThrow();
    ok.artworks[0]!["payhipUrl"] = "https://evil.example/payhip.com";
    expect(() => loadContent(ok)).toThrow();
  });
});
