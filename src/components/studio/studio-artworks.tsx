import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { artworkInputSchema, fieldErrorsOf, type ArtworkInput } from "@/lib/content/mutations";
import { saveArtworkFn } from "@/lib/content/studio-api";
import { StatusBadge, StudioHeader } from "./studio-layout";
import {
  imageUrlFor,
  pad,
  useStudioContent,
  type StudioArtwork,
  type StudioCollection,
} from "./studio-data";
import {
  Field,
  FormBanner,
  ImagePathField,
  StatusSelect,
  StudioGate,
  type FieldErrors,
} from "./studio-form";
import { runAction } from "./studio-actions";

type Mode = { kind: "view" } | { kind: "add" } | { kind: "edit"; id: string };

export function StudioArtworks() {
  const studio = useStudioContent();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const [mode, setMode] = useState<Mode>({ kind: "view" });

  const view = studio.view;
  const artworks = view?.artworks ?? [];
  const collections = view?.collections ?? [];
  const q = query.trim().toLowerCase();
  const shown = artworks.filter(
    (a) =>
      (filter === "all" || a.collectionId === filter) &&
      (!q || a.title.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q))),
  );
  const selected = artworks.find((a) => a.id === selectedId) ?? artworks[0];
  const editing = mode.kind === "edit" ? artworks.find((a) => a.id === mode.id) : undefined;

  return (
    <>
      <div className="studio-header-row">
        <StudioHeader eyebrow={`${pad(artworks.length)} artworks`} title="Artworks">
          Select an artwork to see its details, or add a new one.
        </StudioHeader>
        <button
          type="button"
          className="studio-button studio-button-primary"
          onClick={() => setMode({ kind: "add" })}
          disabled={!view}
        >
          <Plus aria-hidden="true" /> Add artwork
        </button>
      </div>
      <StudioGate error={studio.error} isLoading={studio.isLoading}>
        <div className="studio-toolbar">
          <div className="studio-chips" role="group" aria-label="Filter by collection">
            {[{ id: "all", name: "All" }, ...collections].map((c) => (
              <button
                key={c.id}
                type="button"
                className="studio-chip"
                aria-pressed={filter === c.id}
                onClick={() => setFilter(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="studio-search"
            placeholder="Search titles or tags"
            aria-label="Search artworks"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="studio-artwork-layout">
          <div className="studio-artwork-grid">
            {shown.map((a) => (
              <button
                key={a.id}
                type="button"
                className="studio-artwork-card"
                aria-pressed={mode.kind === "view" && a.id === selected?.id}
                onClick={() => {
                  setSelectedId(a.id);
                  setMode({ kind: "view" });
                }}
              >
                <img src={a.imageUrl} alt={a.title} loading="lazy" width="576" height="1024" />
                <span className="studio-artwork-caption">
                  <strong>{a.title}</strong>
                  <span>
                    {a.collectionName}
                    {a.status !== "published" && ` · ${a.status}`}
                  </span>
                </span>
              </button>
            ))}
            {shown.length === 0 && <p className="studio-muted">No artworks match this view.</p>}
          </div>
          {mode.kind === "view" && selected && (
            <ArtworkDetail
              artwork={selected}
              onEdit={() => setMode({ kind: "edit", id: selected.id })}
            />
          )}
          {(mode.kind === "add" || editing) && studio.revision && (
            <ArtworkForm
              key={editing?.id ?? "new"}
              artwork={editing}
              collections={collections}
              defaultCollectionId={filter !== "all" ? filter : collections[0]?.id}
              images={studio.images}
              revision={studio.revision}
              onCancel={() => setMode({ kind: "view" })}
              onSaved={(result) => {
                studio.apply(result);
                if (result.ok) {
                  setSelectedId(result.record.id);
                  setMode({ kind: "view" });
                }
              }}
            />
          )}
        </div>
      </StudioGate>
    </>
  );
}

function ArtworkDetail({ artwork, onEdit }: { artwork: StudioArtwork; onEdit: () => void }) {
  return (
    <aside className="studio-panel studio-detail" aria-label="Artwork details">
      <img src={artwork.imageUrl} alt={artwork.title} width="576" height="1024" />
      <div className="studio-panel-head">
        <h2>{artwork.title}</h2>
        <StatusBadge status={artwork.status} />
      </div>
      {artwork.description && <p className="studio-muted">{artwork.description}</p>}
      <dl className="studio-meta">
        <div>
          <dt>Collection</dt>
          <dd>{artwork.collectionName}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>{artwork.price !== undefined ? artwork.price.toFixed(2) : "Not set"}</dd>
        </div>
        <div>
          <dt>ID</dt>
          <dd>{artwork.id}</dd>
        </div>
        <div>
          <dt>File</dt>
          <dd className="studio-break">{artwork.image}</dd>
        </div>
        <div>
          <dt>Tags</dt>
          <dd>{artwork.tags.length ? artwork.tags.join(", ") : "None yet"}</dd>
        </div>
        <div>
          <dt>Payhip</dt>
          <dd className="studio-break">{artwork.payhipUrl ?? "Not linked"}</dd>
        </div>
      </dl>
      <button type="button" className="studio-button" onClick={onEdit}>
        <Pencil aria-hidden="true" /> Edit
      </button>
    </aside>
  );
}

type FormState = {
  title: string;
  description: string;
  image: string;
  collectionId: string;
  price: string;
  payhipUrl: string;
  tags: string;
  status: "draft" | "published" | "archived";
};

/** Converts form strings into the input the server validates. Blank optional fields are omitted. */
function toArtworkInput(form: FormState, id?: string): ArtworkInput {
  const price = form.price.trim();
  return {
    ...(id ? { id } : {}),
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    image: form.image.trim(),
    collectionId: form.collectionId,
    price: price === "" ? undefined : Number(price),
    payhipUrl: form.payhipUrl.trim() || undefined,
    tags: [
      ...new Set(
        form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ],
    status: form.status,
  };
}

function ArtworkForm({
  artwork,
  collections,
  defaultCollectionId,
  images,
  revision,
  onCancel,
  onSaved,
}: {
  artwork?: StudioArtwork | undefined;
  collections: StudioCollection[];
  defaultCollectionId?: string | undefined;
  images: string[];
  revision: string;
  onCancel: () => void;
  onSaved: (result: Awaited<ReturnType<typeof saveArtworkFn>>) => void;
}) {
  const [form, setForm] = useState<FormState>(() => ({
    title: artwork?.title ?? "",
    description: artwork?.description ?? "",
    image: artwork?.image ?? "",
    collectionId: artwork?.collectionId ?? defaultCollectionId ?? "",
    price: artwork?.price !== undefined ? String(artwork.price) : "",
    payhipUrl: artwork?.payhipUrl ?? "",
    tags: artwork?.tags.join(", ") ?? "",
    status: artwork?.status ?? "draft",
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<string>();
  const [saving, setSaving] = useState(false);
  const set =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) =>
      setForm((f) => ({ ...f, [key]: value }));
  const collectionName = collections.find((c) => c.id === form.collectionId)?.name;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = toArtworkInput(form, artwork?.id);
    const check = artworkInputSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      setBanner("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    const result = await runAction(() => saveArtworkFn({ data: { revision, artwork: input } }));
    setSaving(false);
    if (!result.ok) {
      setErrors(result.fieldErrors);
      setBanner(result.message);
    }
    onSaved(result);
  }

  return (
    <form
      className="studio-panel studio-form"
      onSubmit={submit}
      noValidate
      aria-label={artwork ? "Edit artwork" : "Add artwork"}
    >
      <div className="studio-panel-head">
        <h2>{artwork ? "Edit artwork" : "Add artwork"}</h2>
      </div>
      <FormBanner message={banner} />
      <Field label="Title" error={errors["title"]}>
        {(p) => (
          <input
            {...p}
            className="studio-input"
            value={form.title}
            onChange={(e) => set("title")(e.target.value)}
          />
        )}
      </Field>
      <Field label="Description" error={errors["description"]} hint="Optional">
        {(p) => (
          <textarea
            {...p}
            className="studio-input"
            rows={3}
            value={form.description}
            onChange={(e) => set("description")(e.target.value)}
          />
        )}
      </Field>
      <ImagePathField
        label="Image path"
        value={form.image}
        onChange={set("image")}
        images={images}
        error={errors["image"]}
      />
      <Field label="Collection" error={errors["collectionId"]}>
        {(p) => (
          <select
            {...p}
            className="studio-input"
            value={form.collectionId}
            onChange={(e) => set("collectionId")(e.target.value)}
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="studio-field-pair">
        <Field label="Price" error={errors["price"]} hint="Optional, e.g. 12.50">
          {(p) => (
            <input
              {...p}
              className="studio-input"
              inputMode="decimal"
              value={form.price}
              onChange={(e) => set("price")(e.target.value)}
            />
          )}
        </Field>
        <StatusSelect value={form.status} onChange={set("status")} error={errors["status"]} />
      </div>
      <Field
        label="Payhip URL"
        error={errors["payhipUrl"]}
        hint="Optional https://payhip.com/… product link"
      >
        {(p) => (
          <input
            {...p}
            className="studio-input"
            type="url"
            spellCheck={false}
            value={form.payhipUrl}
            onChange={(e) => set("payhipUrl")(e.target.value)}
          />
        )}
      </Field>
      <Field label="Tags" error={errors["tags"]} hint="Comma separated">
        {(p) => (
          <input
            {...p}
            className="studio-input"
            value={form.tags}
            onChange={(e) => set("tags")(e.target.value)}
          />
        )}
      </Field>

      <div className="studio-preview" aria-label="Preview">
        <div className="studio-eyebrow">Preview</div>
        <figure className="studio-preview-card">
          {form.image ? (
            <img src={imageUrlFor(form.image)} alt={form.title || "Artwork preview"} />
          ) : (
            <div className="studio-preview-empty">No image selected</div>
          )}
          <figcaption>
            <strong>{form.title || "Untitled artwork"}</strong>
            <span>
              {collectionName ?? "No collection"}
              {form.price.trim() && ` · ${form.price.trim()}`}
            </span>
          </figcaption>
        </figure>
      </div>

      <div className="studio-form-actions">
        <button type="button" className="studio-button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="studio-button studio-button-primary" disabled={saving}>
          {saving ? "Saving…" : "Save artwork"}
        </button>
      </div>
    </form>
  );
}
