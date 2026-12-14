import collectionsData from "@/content/collections.json";
import artworksData from "@/content/artworks.json";
import {
  contentSchema,
  type ArtworkRecord,
  type CollectionRecord,
  type ContentData,
} from "./schema";

/**
 * The single read path for collection and artwork content.
 *
 * Today the source is the JSON files in src/content (validated at module load,
 * so invalid content fails tests and the build). A later Supabase source only
 * needs to return the same validated `ContentData`; the view models below and
 * every public page stay unchanged.
 */
export function loadContent(
  raw: unknown = { collections: collectionsData, artworks: artworksData },
): ContentData {
  return contentSchema.parse(raw);
}

/** Resolves a stored "images/..." path against the deployed base path. */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export type PublicArtwork = { title: string; image: string };
export type PublicCollection = {
  slug: string;
  name: string;
  image: string;
  title: string;
  description: string;
  category: string;
  artworks: PublicArtwork[];
};

const bySort = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

/** Builds the view model the public site renders. Only published records are shown. */
export function toPublicCollections({ collections, artworks }: ContentData): PublicCollection[] {
  const published = <T extends CollectionRecord | ArtworkRecord>(r: T) => r.status === "published";
  return collections
    .filter(published)
    .sort(bySort)
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      image: assetUrl(c.coverImage),
      title: c.title,
      description: c.description,
      category: c.category,
      artworks: artworks
        .filter((a) => a.collectionId === c.id && published(a))
        .sort(bySort)
        .map((a) => ({ title: a.title, image: assetUrl(a.image) })),
    }));
}
