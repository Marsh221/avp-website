import { describe, expect, it } from "vitest";
import {
  ContentError,
  deleteCollection,
  moveCollection,
  saveArtwork,
  saveCollection,
  type ArtworkInput,
} from "@/lib/content/mutations";
import { loadContent } from "@/lib/content/repository";

const fresh = () => loadContent();
const IMG = "images/collections/dark-fantasy/AVP2_Dark_Fantasy_02_2x.webp";
const newArtwork = (over: Partial<ArtworkInput> = {}): ArtworkInput => ({
  title: "Storm Over the Citadel",
  image: IMG,
  collectionId: "dark-fantasy",
  tags: ["storm"],
  status: "draft",
  ...over,
});

function expectFieldError(fn: () => unknown, field: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentError);
    expect((error as ContentError).fieldErrors).toHaveProperty(field);
    return;
  }
  throw new Error(`Expected a ContentError on "${field}"`);
}

describe("artwork mutations", () => {
  it("creates an artwork with a unique slug id, appended to its collection", () => {
    const before = fresh();
    const { data, record } = saveArtwork(before, newArtwork({ price: 12.5, description: "New" }));
    expect(record).toMatchObject({
      id: "storm-over-the-citadel",
      slug: "storm-over-the-citadel",
      sortOrder: 5,
      width: 576,
      height: 1024,
      price: 12.5,
    });
    expect(data.artworks).toHaveLength(before.artworks.length + 1);
    // Every existing record is preserved unchanged.
    expect(data.artworks.slice(0, before.artworks.length)).toEqual(before.artworks);
    expect(data.collections).toEqual(before.collections);

    const again = saveArtwork(data, newArtwork()).record;
    expect(again.id).toBe("storm-over-the-citadel-2");
  });

  it("edits an artwork, keeping id, slug, dimensions and position", () => {
    const before = fresh();
    const original = before.artworks[1]!;
    const { data, record } = saveArtwork(before, {
      id: original.id,
      title: "Throne of Ashes (Remastered)",
      image: original.image,
      collectionId: original.collectionId,
      tags: ["throne", "ashes"],
      status: "published",
      payhipUrl: "https://payhip.com/b/AbC12",
    });
    expect(record).toEqual({
      ...original,
      title: "Throne of Ashes (Remastered)",
      tags: ["throne", "ashes"],
      payhipUrl: "https://payhip.com/b/AbC12",
    });
    expect(data.artworks.filter((a) => a.id !== original.id)).toEqual(
      before.artworks.filter((a) => a.id !== original.id),
    );
  });

  it("clears optional fields that are emptied and moves artworks between collections", () => {
    const withLink = saveArtwork(fresh(), {
      ...newArtwork(),
      id: "dark-fantasy-01",
      payhipUrl: "https://payhip.com/b/x",
    }).data;
    const { record } = saveArtwork(withLink, {
      ...newArtwork({ collectionId: "divine-realms" }),
      id: "dark-fantasy-01",
    });
    expect(record).not.toHaveProperty("payhipUrl");
    expect(record.collectionId).toBe("divine-realms");
    expect(record.sortOrder).toBe(5);
  });

  it("rejects invalid artwork input with field errors", () => {
    expectFieldError(() => saveArtwork(fresh(), newArtwork({ title: "  " })), "title");
    expectFieldError(() => saveArtwork(fresh(), newArtwork({ image: "../secret.png" })), "image");
    expectFieldError(
      () => saveArtwork(fresh(), newArtwork({ image: "https://x.com/a.png" })),
      "image",
    );
    expectFieldError(() => saveArtwork(fresh(), newArtwork({ price: -1 })), "price");
    expectFieldError(() => saveArtwork(fresh(), newArtwork({ price: 1.234 })), "price");
    expectFieldError(
      () => saveArtwork(fresh(), newArtwork({ payhipUrl: "http://payhip.com/b/x" })),
      "payhipUrl",
    );
    expectFieldError(
      () => saveArtwork(fresh(), newArtwork({ payhipUrl: "https://payhip.com.evil.io/b" })),
      "payhipUrl",
    );
    expectFieldError(
      () => saveArtwork(fresh(), newArtwork({ collectionId: "nope" })),
      "collectionId",
    );
    expectFieldError(
      () => saveArtwork(fresh(), newArtwork({ status: "live" as "draft" })),
      "status",
    );
    expect(() => saveArtwork(fresh(), { ...newArtwork(), id: "missing" })).toThrow(
      /no longer exists/,
    );
  });
});

describe("collection mutations", () => {
  const newCollection = {
    slug: "ocean-myths",
    name: "Ocean Myths",
    title: "Siren of the Deep Sea",
    description: "Legends from beneath the waves.",
    category: "Mythical art collections",
    coverImage: IMG,
    status: "draft" as const,
  };

  it("creates a collection at the end of the order", () => {
    const before = fresh();
    const { data, record } = saveCollection(before, newCollection);
    expect(record).toMatchObject({ id: "ocean-myths", sortOrder: 7 });
    expect(data.collections.slice(0, 6)).toEqual(before.collections);
    expect(data.artworks).toEqual(before.artworks);
  });

  it("edits a collection but never its slug", () => {
    const before = fresh();
    const c = before.collections[0]!;
    const { sortOrder: _order, ...editable } = c;
    const { record } = saveCollection(before, { ...editable, name: "Dark Fantasy II" });
    expect(record).toEqual({ ...c, name: "Dark Fantasy II" });
    expectFieldError(() => saveCollection(before, { ...editable, slug: "renamed" }), "slug");
  });

  it("rejects duplicate slugs and invalid fields", () => {
    expectFieldError(
      () => saveCollection(fresh(), { ...newCollection, slug: "dark-fantasy" }),
      "slug",
    );
    expectFieldError(() => saveCollection(fresh(), { ...newCollection, slug: "Bad Slug" }), "slug");
    expectFieldError(() => saveCollection(fresh(), { ...newCollection, name: "" }), "name");
    expectFieldError(
      () => saveCollection(fresh(), { ...newCollection, coverImage: "images/x.gif" }),
      "coverImage",
    );
  });

  it("reorders collections and renumbers sortOrder", () => {
    const { data } = moveCollection(fresh(), "fantasy-mythology", "up");
    const order = [...data.collections].sort((a, b) => a.sortOrder - b.sortOrder);
    expect(order.map((c) => c.id).slice(0, 2)).toEqual(["fantasy-mythology", "dark-fantasy"]);
    expect(order.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(moveCollection(fresh(), "dark-fantasy", "up").data).toEqual(fresh());
  });

  it("refuses to delete a collection with artworks unless they are reassigned", () => {
    expectFieldError(() => deleteCollection(fresh(), "dark-fantasy"), "reassignTo");
    expectFieldError(() => deleteCollection(fresh(), "dark-fantasy", "dark-fantasy"), "reassignTo");
    expectFieldError(() => deleteCollection(fresh(), "dark-fantasy", "missing"), "reassignTo");

    const before = fresh();
    const { data, moved } = deleteCollection(before, "dark-fantasy", "divine-realms");
    expect(moved).toBe(4);
    expect(data.collections.map((c) => c.id)).not.toContain("dark-fantasy");
    expect(data.artworks).toHaveLength(before.artworks.length);
    const divine = data.artworks
      .filter((a) => a.collectionId === "divine-realms")
      .sort((a, b) => a.sortOrder - b.sortOrder);
    expect(divine.map((a) => a.sortOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(divine.slice(4).map((a) => a.id)).toEqual([
      "dark-fantasy-01",
      "dark-fantasy-02",
      "dark-fantasy-03",
      "dark-fantasy-04",
    ]);
  });

  it("deletes an empty collection directly", () => {
    const withEmpty = saveCollection(fresh(), newCollection).data;
    const { data, moved } = deleteCollection(withEmpty, "ocean-myths");
    expect(moved).toBe(0);
    expect(data).toEqual(fresh());
  });
});
