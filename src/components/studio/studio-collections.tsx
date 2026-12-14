import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  collectionInputSchema,
  fieldErrorsOf,
  slugify,
  type CollectionInput,
} from "@/lib/content/mutations";
import {
  deleteCollectionFn,
  moveCollectionFn,
  saveCollectionFn,
  type StudioResult,
} from "@/lib/content/studio-api";
import { StatusBadge, StudioHeader } from "./studio-layout";
import { pad, useStudioContent, type StudioCollection } from "./studio-data";
import {
  Field,
  FormBanner,
  ImagePathField,
  StatusSelect,
  StudioGate,
  type FieldErrors,
} from "./studio-form";
import { runAction } from "./studio-actions";

type Mode =
  | { kind: "view" }
  | { kind: "add" }
  | { kind: "edit"; id: string }
  | { kind: "delete"; id: string };

export function StudioCollections() {
  const studio = useStudioContent();
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const [busy, setBusy] = useState(false);
  const collections = studio.view?.collections ?? [];
  const revision = studio.revision;

  const done = (result: StudioResult<object>) => {
    studio.apply(result);
    if (result.ok) setMode({ kind: "view" });
  };

  async function move(id: string, direction: "up" | "down") {
    if (!revision) return;
    setBusy(true);
    studio.apply(await runAction(() => moveCollectionFn({ data: { revision, id, direction } })));
    setBusy(false);
  }

  return (
    <>
      <div className="studio-header-row">
        <StudioHeader eyebrow={`${pad(collections.length)} collections`} title="Collections">
          Add, edit and reorder collections. The order here is the order on the public site.
        </StudioHeader>
        <button
          type="button"
          className="studio-button studio-button-primary"
          onClick={() => setMode({ kind: "add" })}
          disabled={!revision}
        >
          <Plus aria-hidden="true" /> Add collection
        </button>
      </div>
      <StudioGate error={studio.error} isLoading={studio.isLoading}>
        {mode.kind === "add" && revision && (
          <CollectionForm
            images={studio.images}
            revision={revision}
            onCancel={() => setMode({ kind: "view" })}
            onSaved={done}
          />
        )}
        <div className="studio-collection-list">
          {collections.map((c, index) =>
            mode.kind === "edit" && mode.id === c.id && revision ? (
              <CollectionForm
                key={c.id}
                collection={c}
                images={studio.images}
                revision={revision}
                onCancel={() => setMode({ kind: "view" })}
                onSaved={done}
              />
            ) : (
              <article key={c.id} className="studio-panel studio-collection" aria-label={c.name}>
                <img
                  className="studio-collection-cover"
                  src={c.coverUrl}
                  alt={c.title}
                  loading="lazy"
                />
                <div className="studio-collection-body">
                  <div className="studio-panel-head">
                    <div>
                      <div className="studio-eyebrow">{c.category}</div>
                      <h2>{c.name}</h2>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="studio-muted">{c.description}</p>
                  <dl className="studio-meta">
                    <div>
                      <dt>Slug</dt>
                      <dd>{c.slug}</dd>
                    </div>
                    <div>
                      <dt>Featured</dt>
                      <dd>{c.title}</dd>
                    </div>
                    <div>
                      <dt>Position</dt>
                      <dd>{pad(index + 1)}</dd>
                    </div>
                  </dl>
                  <div className="studio-thumbs">
                    {c.artworks.map((a) => (
                      <figure key={a.id}>
                        <img
                          src={a.imageUrl}
                          alt={a.title}
                          loading="lazy"
                          width="576"
                          height="1024"
                        />
                        <figcaption>{a.title}</figcaption>
                      </figure>
                    ))}
                    {c.artworks.length === 0 && (
                      <p className="studio-muted">
                        No artworks yet. Assign them from the Artworks page.
                      </p>
                    )}
                  </div>
                  {mode.kind === "delete" && mode.id === c.id && revision ? (
                    <DeleteCollection
                      collection={c}
                      others={collections.filter((o) => o.id !== c.id)}
                      revision={revision}
                      onCancel={() => setMode({ kind: "view" })}
                      onDone={done}
                    />
                  ) : (
                    <div className="studio-actions">
                      <button
                        type="button"
                        className="studio-button"
                        onClick={() => setMode({ kind: "edit", id: c.id })}
                      >
                        <Pencil aria-hidden="true" /> Edit
                      </button>
                      <button
                        type="button"
                        className="studio-button studio-icon-button"
                        aria-label={`Move ${c.name} up`}
                        disabled={busy || index === 0}
                        onClick={() => move(c.id, "up")}
                      >
                        <ArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="studio-button studio-icon-button"
                        aria-label={`Move ${c.name} down`}
                        disabled={busy || index === collections.length - 1}
                        onClick={() => move(c.id, "down")}
                      >
                        <ArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="studio-button studio-button-danger"
                        onClick={() => setMode({ kind: "delete", id: c.id })}
                      >
                        <Trash2 aria-hidden="true" /> Delete
                      </button>
                      <Link
                        to="/collections/$slug"
                        params={{ slug: c.slug }}
                        className="studio-quiet-link"
                      >
                        Open public page <ArrowUpRight aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>
              </article>
            ),
          )}
        </div>
      </StudioGate>
    </>
  );
}

function DeleteCollection({
  collection,
  others,
  revision,
  onCancel,
  onDone,
}: {
  collection: StudioCollection;
  others: StudioCollection[];
  revision: string;
  onCancel: () => void;
  onDone: (result: StudioResult<object>) => void;
}) {
  const count = collection.artworks.length;
  const [reassignTo, setReassignTo] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const blocked = count > 0 && (!reassignTo || others.length === 0);

  async function confirm() {
    setBusy(true);
    const result = await runAction(() =>
      deleteCollectionFn({
        data: { revision, id: collection.id, ...(count > 0 ? { reassignTo } : {}) },
      }),
    );
    setBusy(false);
    if (!result.ok) setError(result.message);
    onDone(result);
  }

  return (
    <div className="studio-confirm" role="group" aria-label={`Delete ${collection.name}`}>
      <p>
        <strong>Delete “{collection.name}”?</strong> Its public page at /collections/
        {collection.slug} will stop working.
      </p>
      {count > 0 && (
        <Field
          label={`Move its ${count} artwork(s) to`}
          error={error}
          hint="Artworks are never deleted with a collection."
        >
          {(p) => (
            <select
              {...p}
              className="studio-input"
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
            >
              <option value="">Choose a collection…</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      {count === 0 && error && <FormBanner message={error} />}
      <div className="studio-form-actions">
        <button type="button" className="studio-button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className="studio-button studio-button-danger"
          onClick={confirm}
          disabled={busy || blocked}
        >
          {busy ? "Deleting…" : "Yes, delete collection"}
        </button>
      </div>
    </div>
  );
}

type FormState = Omit<Required<CollectionInput>, "id">;

function CollectionForm({
  collection,
  images,
  revision,
  onCancel,
  onSaved,
}: {
  collection?: StudioCollection | undefined;
  images: string[];
  revision: string;
  onCancel: () => void;
  onSaved: (result: StudioResult<object>) => void;
}) {
  const [form, setForm] = useState<FormState>(() => ({
    slug: collection?.slug ?? "",
    name: collection?.name ?? "",
    title: collection?.title ?? "",
    description: collection?.description ?? "",
    category: collection?.category ?? "",
    coverImage: collection?.coverImage ?? "",
    status: collection?.status ?? "draft",
  }));
  const [slugTouched, setSlugTouched] = useState(!!collection);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<string>();
  const [saving, setSaving] = useState(false);
  const set =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) =>
      setForm((f) => ({
        ...f,
        [key]: value,
        ...(key === "name" && !slugTouched ? { slug: slugify(String(value)) } : {}),
      }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input: CollectionInput = {
      ...(collection ? { id: collection.id } : {}),
      ...form,
      name: form.name.trim(),
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
    };
    const check = collectionInputSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      setBanner("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    const result = await runAction(() =>
      saveCollectionFn({ data: { revision, collection: input } }),
    );
    setSaving(false);
    if (!result.ok) {
      setErrors(result.fieldErrors);
      setBanner(result.message);
    }
    onSaved(result);
  }

  return (
    <form
      className="studio-panel studio-form studio-form-wide"
      onSubmit={submit}
      noValidate
      aria-label={collection ? `Edit ${collection.name}` : "Add collection"}
    >
      <div className="studio-panel-head">
        <h2>{collection ? `Edit ${collection.name}` : "Add collection"}</h2>
      </div>
      <FormBanner message={banner} />
      <div className="studio-form-grid">
        <div>
          <Field label="Name" error={errors["name"]}>
            {(p) => (
              <input
                {...p}
                className="studio-input"
                value={form.name}
                onChange={(e) => set("name")(e.target.value)}
              />
            )}
          </Field>
          <Field
            label="URL slug"
            error={errors["slug"]}
            hint={
              collection
                ? "Fixed after creation so public links keep working."
                : `Public page: /collections/${form.slug || "…"}`
            }
          >
            {(p) => (
              <input
                {...p}
                className="studio-input"
                value={form.slug}
                readOnly={!!collection}
                spellCheck={false}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug")(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Category" error={errors["category"]} hint="e.g. Fantasy art collections">
            {(p) => (
              <input
                {...p}
                className="studio-input"
                value={form.category}
                onChange={(e) => set("category")(e.target.value)}
              />
            )}
          </Field>
          <Field label="Featured artwork title" error={errors["title"]}>
            {(p) => (
              <input
                {...p}
                className="studio-input"
                value={form.title}
                onChange={(e) => set("title")(e.target.value)}
              />
            )}
          </Field>
          <Field label="Description" error={errors["description"]}>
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
          <StatusSelect value={form.status} onChange={set("status")} error={errors["status"]} />
        </div>
        <ImagePathField
          label="Cover image"
          value={form.coverImage}
          onChange={set("coverImage")}
          images={images}
          error={errors["coverImage"]}
        />
      </div>
      <div className="studio-form-actions">
        <button type="button" className="studio-button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="studio-button studio-button-primary" disabled={saving}>
          {saving ? "Saving…" : "Save collection"}
        </button>
      </div>
    </form>
  );
}
