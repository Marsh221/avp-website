import { assetUrl, loadContent } from "@/lib/content/repository";
import type { ArtworkRecord, CollectionRecord } from "@/lib/content/schema";

/** Read-only studio view of the validated content repository (all statuses). */
export type StudioArtwork = ArtworkRecord & { imageUrl: string; collectionName: string };
export type StudioCollection = CollectionRecord & {
  coverUrl: string;
  artworks: StudioArtwork[];
};

const bySort = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

export function getStudioContent() {
  const { collections, artworks } = loadContent();
  const names = new Map(collections.map((c) => [c.id, c.name]));
  const allArtworks: StudioArtwork[] = [...artworks]
    .sort(
      (a, b) =>
        collections.findIndex((c) => c.id === a.collectionId) -
          collections.findIndex((c) => c.id === b.collectionId) || bySort(a, b),
    )
    .map((a) => ({
      ...a,
      imageUrl: assetUrl(a.image),
      collectionName: names.get(a.collectionId) ?? a.collectionId,
    }));
  const allCollections: StudioCollection[] = [...collections].sort(bySort).map((c) => ({
    ...c,
    coverUrl: assetUrl(c.coverImage),
    artworks: allArtworks.filter((a) => a.collectionId === c.id),
  }));
  return { collections: allCollections, artworks: allArtworks };
}

export const pad = (n: number) => String(n).padStart(2, "0");
