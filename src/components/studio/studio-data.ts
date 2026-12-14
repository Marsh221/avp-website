import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { assetUrl } from "@/lib/content/repository";
import type { ArtworkRecord, CollectionRecord, ContentData } from "@/lib/content/schema";
import { fetchStudioContent, type StudioResult } from "@/lib/content/studio-api";

/** Studio view of the content (all statuses, with resolved image URLs). */
export type StudioArtwork = ArtworkRecord & { imageUrl: string; collectionName: string };
export type StudioCollection = CollectionRecord & {
  coverUrl: string;
  artworks: StudioArtwork[];
};
export type StudioView = { collections: StudioCollection[]; artworks: StudioArtwork[] };

const bySort = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

export function buildStudioView({ collections, artworks }: ContentData): StudioView {
  const ordered = [...collections].sort(bySort);
  const rank = new Map(ordered.map((c, i) => [c.id, i]));
  const names = new Map(collections.map((c) => [c.id, c.name]));
  const allArtworks: StudioArtwork[] = [...artworks]
    .sort((a, b) => rank.get(a.collectionId)! - rank.get(b.collectionId)! || bySort(a, b))
    .map((a) => ({
      ...a,
      imageUrl: assetUrl(a.image),
      collectionName: names.get(a.collectionId) ?? a.collectionId,
    }));
  return {
    collections: ordered.map((c) => ({
      ...c,
      coverUrl: assetUrl(c.coverImage),
      artworks: allArtworks.filter((a) => a.collectionId === c.id),
    })),
    artworks: allArtworks,
  };
}

export const STUDIO_QUERY_KEY = ["studio-content"] as const;
type Snapshot = Awaited<ReturnType<typeof fetchStudioContent>>;

/** Loads content from the local dev server; `apply` folds a save result into the cache. */
export function useStudioContent() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: STUDIO_QUERY_KEY,
    queryFn: () => fetchStudioContent(),
    staleTime: 5_000,
    refetchOnWindowFocus: true,
  });
  const apply = useCallback(
    (result: StudioResult<object>) => {
      if (!result.ok) return;
      queryClient.setQueryData<Snapshot>(STUDIO_QUERY_KEY, (prev) =>
        prev ? { ...prev, data: result.data, revision: result.revision } : prev,
      );
    },
    [queryClient],
  );
  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: STUDIO_QUERY_KEY }),
    [queryClient],
  );
  const snapshot = query.data;
  return {
    view: snapshot ? buildStudioView(snapshot.data) : undefined,
    revision: snapshot?.revision,
    images: snapshot?.images ?? [],
    error: query.error,
    isLoading: query.isLoading,
    apply,
    reload,
  };
}

export const pad = (n: number) => String(n).padStart(2, "0");
export const imageUrlFor = (path: string) => assetUrl(path);
