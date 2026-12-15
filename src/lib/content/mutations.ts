import { z } from "zod";
import {
  artworkSchema,
  collectionSchema,
  contentSchema,
  type ArtworkRecord,
  type CollectionRecord,
  type ContentData,
} from "./schema";

/**
 * Pure content mutations. Each takes the current dataset and returns a new,
 * fully validated dataset; nothing here touches the file system, so the same
 * rules can later run against Supabase.
 */

export class ContentError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ContentError";
  }
}

/** Flattens Zod issues into { "title": "Too short", ... } keyed by field. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key =
      issue.path
        .filter((p) => typeof p !== "number")
        .at(-1)
        ?.toString() ?? "form";
    out[key] ??= issue.message;
  }
  return out;
}

function validate(data: ContentData): ContentData {
  const result = contentSchema.safeParse(data);
  if (!result.success) {
    throw new ContentError("The content did not pass validation.", fieldErrorsOf(result.error));
  }
  return result.data;
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");
}

function uniqueId(base: string, taken: Set<string>) {
  const root = base || "untitled";
  let id = root;
  for (let n = 2; taken.has(id); n++) id = `${root}-${n}`;
  return id;
}

const nextSort = (rows: { sortOrder: number }[]) =>
  rows.reduce((max, r) => Math.max(max, r.sortOrder), 0) + 1;

// ---- Artworks -------------------------------------------------------------

export const artworkInputSchema = artworkSchema
  .pick({
    title: true,
    description: true,
    image: true,
    collectionId: true,
    price: true,
    payhipUrl: true,
    tags: true,
    status: true,
  })
  .extend({ id: z.string().optional() });
export type ArtworkInput = z.input<typeof artworkInputSchema>;

/** Creates (no id) or updates (existing id) one artwork. Returns the data and saved record. */
export function saveArtwork(data: ContentData, input: ArtworkInput) {
  const parsed = artworkInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ContentError("Please fix the highlighted fields.", fieldErrorsOf(parsed.error));
  }
  const { id, ...fields } = parsed.data;
  if (!data.collections.some((c) => c.id === fields.collectionId)) {
    throw new ContentError("Choose an existing collection.", {
      collectionId: "Unknown collection",
    });
  }
  const inCollection = (cid: string) => data.artworks.filter((a) => a.collectionId === cid);

  let record: ArtworkRecord;
  let artworks: ArtworkRecord[];
  if (id) {
    const existing = data.artworks.find((a) => a.id === id);
    if (!existing) throw new ContentError(`Artwork "${id}" no longer exists.`);
    const moved = existing.collectionId !== fields.collectionId;
    // id, slug, dimensions and any fields not on the form are preserved.
    record = {
      ...existing,
      ...fields,
      sortOrder: moved ? nextSort(inCollection(fields.collectionId)) : existing.sortOrder,
    };
    for (const key of ["description", "price", "payhipUrl"] as const) {
      if (fields[key] === undefined) delete record[key];
    }
    artworks = data.artworks.map((a) => (a.id === id ? record : a));
  } else {
    const taken = new Set(data.artworks.flatMap((a) => [a.id, a.slug]));
    const newId = uniqueId(slugify(fields.title), taken);
    record = {
      id: newId,
      slug: newId,
      ...fields,
      width: 576,
      height: 1024,
      sortOrder: nextSort(inCollection(fields.collectionId)),
    };
    artworks = [...data.artworks, record];
  }
  return { data: validate({ ...data, artworks }), record };
}

// ---- Collections ----------------------------------------------------------

export const collectionInputSchema = collectionSchema
  .pick({
    slug: true,
    name: true,
    title: true,
    description: true,
    category: true,
    coverImage: true,
    status: true,
  })
  .extend({ id: z.string().optional() });
export type CollectionInput = z.input<typeof collectionInputSchema>;

/** Creates (no id) or updates (existing id) one collection. Slugs are fixed once created. */
export function saveCollection(data: ContentData, input: CollectionInput) {
  const parsed = collectionInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ContentError("Please fix the highlighted fields.", fieldErrorsOf(parsed.error));
  }
  const { id, ...fields } = parsed.data;
  let record: CollectionRecord;
  let collections: CollectionRecord[];
  if (id) {
    const existing = data.collections.find((c) => c.id === id);
    if (!existing) throw new ContentError(`Collection "${id}" no longer exists.`);
    if (fields.slug !== existing.slug) {
      throw new ContentError("A collection's URL slug cannot change once created.", {
        slug: "Slugs are fixed so public links keep working",
      });
    }
    record = { ...existing, ...fields };
    collections = data.collections.map((c) => (c.id === id ? record : c));
  } else {
    if (data.collections.some((c) => c.id === fields.slug || c.slug === fields.slug)) {
      throw new ContentError("That slug is already used.", {
        slug: "Already used by another collection",
      });
    }
    record = { id: fields.slug, ...fields, sortOrder: nextSort(data.collections) };
    collections = [...data.collections, record];
  }
  return { data: validate({ ...data, collections }), record };
}

/** Moves a collection one place up or down and renumbers sortOrder 1..n. */
export function moveCollection(data: ContentData, id: string, direction: "up" | "down") {
  const ordered = [...data.collections].sort((a, b) => a.sortOrder - b.sortOrder);
  const from = ordered.findIndex((c) => c.id === id);
  if (from < 0) throw new ContentError(`Collection "${id}" no longer exists.`);
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ordered.length) return { data };
  [ordered[from], ordered[to]] = [ordered[to]!, ordered[from]!];
  const order = new Map(ordered.map((c, i) => [c.id, i + 1]));
  const collections = data.collections.map((c) => ({ ...c, sortOrder: order.get(c.id)! }));
  return { data: validate({ ...data, collections }) };
}

/**
 * Deletes a collection. If it still holds artworks, `reassignTo` must name a
 * different existing collection; its artworks are appended there, never deleted.
 */
export function deleteCollection(data: ContentData, id: string, reassignTo?: string) {
  const target = data.collections.find((c) => c.id === id);
  if (!target) throw new ContentError(`Collection "${id}" no longer exists.`);
  const contained = data.artworks.filter((a) => a.collectionId === id);
  let artworks = data.artworks;
  if (contained.length > 0) {
    if (!reassignTo || reassignTo === id || !data.collections.some((c) => c.id === reassignTo)) {
      throw new ContentError(
        `"${target.name}" still contains ${contained.length} artwork(s). Choose another collection to move them to first.`,
        { reassignTo: "Choose where its artworks should go" },
      );
    }
    let sort = nextSort(data.artworks.filter((a) => a.collectionId === reassignTo));
    const moved = new Map(
      [...contained].sort((a, b) => a.sortOrder - b.sortOrder).map((a) => [a.id, sort++]),
    );
    artworks = data.artworks.map((a) =>
      moved.has(a.id) ? { ...a, collectionId: reassignTo, sortOrder: moved.get(a.id)! } : a,
    );
  }
  const collections = data.collections.filter((c) => c.id !== id);
  return { data: validate({ collections, artworks }), moved: contained.length };
}
