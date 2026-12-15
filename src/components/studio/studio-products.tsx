import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FolderOpen,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { fieldErrorsOf } from "@/lib/content/mutations";
import type { ContentData } from "@/lib/content/schema";
import {
  listingChecklist,
  listingText,
  productInputSchema,
  type ProductInput,
} from "@/lib/products/mutations";
import {
  buildPackageFn,
  deleteProductFn,
  listProductFilesFn,
  markListedFn,
  markUnlistedFn,
  saveProductFn,
} from "@/lib/products/products-api";
import {
  PAYHIP_STORE_URL,
  payhipKeyFromUrl,
  productStatusLabel,
  productStatuses,
  productTypeLabel,
  productTypes,
  type Product,
} from "@/lib/products/schema";
import { printSize } from "@/lib/products/image-size";
import { imageUrlFor, pad } from "./studio-data";
import { Field, FormBanner, ImagePathField, StudioGate, type FieldErrors } from "./studio-form";
import { StudioHeader } from "./studio-layout";
import {
  copyText,
  formatBytes,
  runProductAction,
  useProducts,
  type ProductsSnapshot,
} from "./products-data";

/** Full-resolution original for a public preview path (images/… → originals/…). */
const originalOf = (image: string) => `originals/${image.replace(/^images\//, "")}`;

type Mode = { kind: "view" } | { kind: "add" } | { kind: "edit"; id: string };

export function StudioProducts() {
  const studio = useProducts();
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const [selectedId, setSelectedId] = useState<string>();
  const [statusFilter, setStatusFilter] = useState("all");
  const snapshot = studio.snapshot;
  const products = snapshot?.products ?? [];
  const shown = products.filter((p) => statusFilter === "all" || p.status === statusFilter);
  const selected = products.find((p) => p.id === selectedId) ?? products[0];
  const editing = mode.kind === "edit" ? products.find((p) => p.id === mode.id) : undefined;
  const listed = products.filter((p) => p.payhip.listedAt).length;

  return (
    <>
      <div className="studio-header-row">
        <StudioHeader
          eyebrow={`${pad(products.length)} products · ${pad(listed)} listed`}
          title="Products"
        >
          Prepare digital products for the Payhip store. Listing on Payhip is a manual step; a
          product only counts as listed once you record its real Payhip link.
        </StudioHeader>
        <button
          type="button"
          className="studio-button studio-button-primary"
          onClick={() => setMode({ kind: "add" })}
          disabled={!snapshot}
        >
          <Plus aria-hidden="true" /> Add product
        </button>
      </div>
      <StudioGate error={studio.error} isLoading={studio.isLoading}>
        {snapshot && (
          <>
            <div className="studio-toolbar">
              <div className="studio-chips" role="group" aria-label="Filter by status">
                {[{ id: "all", label: "All" }, ...productStatuses].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="studio-chip"
                    aria-pressed={statusFilter === s.id}
                    onClick={() => setStatusFilter(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="studio-artwork-layout studio-products-layout">
              <ul className="studio-product-list" aria-label="Products">
                {shown.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="studio-product-item"
                      aria-pressed={mode.kind === "view" && p.id === selected?.id}
                      onClick={() => {
                        setSelectedId(p.id);
                        setMode({ kind: "view" });
                      }}
                    >
                      {p.coverImage ? (
                        <img src={imageUrlFor(p.coverImage)} alt="" loading="lazy" />
                      ) : (
                        <span className="studio-product-noimg" aria-hidden="true" />
                      )}
                      <span className="studio-row-main">
                        <strong>{p.title}</strong>
                        <span>
                          {productTypeLabel(p.type)} ·{" "}
                          {p.price !== undefined ? p.price.toFixed(2) : "no price"}
                        </span>
                      </span>
                      <ProductStatus product={p} />
                    </button>
                  </li>
                ))}
                {shown.length === 0 && (
                  <li className="studio-muted">No products match this view.</li>
                )}
              </ul>
              {mode.kind === "view" && selected && (
                <ProductDetail
                  key={selected.id}
                  product={selected}
                  snapshot={snapshot}
                  onEdit={() => setMode({ kind: "edit", id: selected.id })}
                  onChanged={studio.apply}
                  onReload={studio.reload}
                />
              )}
              {(mode.kind === "add" || editing) && (
                <ProductForm
                  key={editing?.id ?? "new"}
                  product={editing}
                  snapshot={snapshot}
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
          </>
        )}
      </StudioGate>
    </>
  );
}

function ProductStatus({ product }: { product: Product }) {
  const cls =
    product.status === "published"
      ? "studio-status-published"
      : product.status === "review"
        ? "studio-status-review"
        : "studio-status-draft";
  return <span className={`studio-status ${cls}`}>{productStatusLabel(product.status)}</span>;
}

// ---- Detail + listing workflow ---------------------------------------------

function ProductDetail({
  product,
  snapshot,
  onEdit,
  onChanged,
  onReload,
}: {
  product: Product;
  snapshot: ProductsSnapshot;
  onEdit: () => void;
  onChanged: (r: Awaited<ReturnType<typeof saveProductFn>>) => void;
  onReload: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const files = product.files.map(
    (f) =>
      snapshot.files[f] ?? {
        path: f,
        name: f.split("/").at(-1)!,
        format: "",
        size: 0,
        exists: false,
        private: f.startsWith("products/"),
      },
  );
  const totalSize = files.reduce((n, f) => n + f.size, 0);
  const artworkTitles = product.artworkIds.map(
    (id) => snapshot.content.artworks.find((a) => a.id === id)?.title ?? id,
  );
  const pkg = snapshot.packages[product.id];

  async function remove() {
    setBusy(true);
    const result = await runProductAction(() =>
      deleteProductFn({ data: { revision: snapshot.revision, id: product.id } }),
    );
    setBusy(false);
    onChanged(result);
  }

  async function build() {
    setBusy(true);
    try {
      const r = await buildPackageFn({ data: { id: product.id } });
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not build the package.");
    }
    setBusy(false);
    onReload();
  }

  return (
    <aside
      className="studio-panel studio-detail studio-product-detail"
      aria-label="Product details"
    >
      <div className="studio-panel-head">
        <div>
          <div className="studio-eyebrow">{productTypeLabel(product.type)}</div>
          <h2>{product.title}</h2>
        </div>
        <ProductStatus product={product} />
      </div>
      {product.coverImage && (
        <img
          className="studio-product-cover"
          src={imageUrlFor(product.coverImage)}
          alt={`${product.title} cover`}
        />
      )}
      {product.previewImages.length > 0 && (
        <div className="studio-preview-strip" aria-label="Preview images">
          {product.previewImages.map((p) => (
            <img key={p} src={imageUrlFor(p)} alt="" loading="lazy" />
          ))}
        </div>
      )}
      <p className="studio-muted studio-prewrap">{product.description || "No description yet."}</p>
      <dl className="studio-meta">
        <div>
          <dt>Price</dt>
          <dd>{product.price !== undefined ? product.price.toFixed(2) : "Not set"}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{product.category || "Not set"}</dd>
        </div>
        <div>
          <dt>Artworks</dt>
          <dd>{artworkTitles.length || "None"}</dd>
        </div>
        <div>
          <dt>Tags</dt>
          <dd>{product.tags.join(", ") || "None"}</dd>
        </div>
      </dl>

      <section className="studio-subsection" aria-label="Downloadable files">
        <h3>
          Downloadable files{" "}
          <span className="studio-mono">
            {files.length} · {formatBytes(totalSize)}
          </span>
        </h3>
        {files.length ? (
          <div className="studio-table-wrap">
            <table className="studio-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Format</th>
                  <th>Pixels</th>
                  <th>Size</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.path} className={f.exists ? undefined : "is-missing"}>
                    <td className="studio-break">{f.name}</td>
                    <td>{f.format}</td>
                    <td>{"width" in f && f.width ? `${f.width} × ${f.height}` : "—"}</td>
                    <td>{f.exists ? formatBytes(f.size) : "Missing"}</td>
                    <td>
                      {f.path.startsWith("originals/")
                        ? "Original"
                        : f.private
                          ? "Private"
                          : "Preview"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="studio-muted">
            No files yet. Put files in <code>studio-files/products/{product.id}/</code> and add them
            in Edit.
          </p>
        )}
        {product.type === "printable-poster" && <PrintGuide files={files} />}
        <div className="studio-actions">
          <button
            type="button"
            className="studio-button"
            onClick={build}
            disabled={busy || files.length === 0}
          >
            <PackagePlus aria-hidden="true" /> {pkg ? "Rebuild ZIP package" : "Build ZIP package"}
          </button>
          {pkg && (
            <span className="studio-muted">
              <code>{pkg.path}</code> · {formatBytes(pkg.size)}
            </span>
          )}
        </div>
      </section>

      <ListingPanel product={product} snapshot={snapshot} onChanged={onChanged} />

      {confirmDelete ? (
        <div className="studio-confirm" role="group" aria-label={`Delete ${product.title}`}>
          <p>
            <strong>Delete “{product.title}”?</strong> This removes the product record only. Its
            files in studio-files and the artwork library are not touched.
          </p>
          <div className="studio-form-actions">
            <button
              type="button"
              className="studio-button"
              onClick={() => setConfirmDelete(false)}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="studio-button studio-button-danger"
              onClick={remove}
              disabled={busy}
            >
              Yes, delete product
            </button>
          </div>
        </div>
      ) : (
        <div className="studio-actions">
          <button type="button" className="studio-button" onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit
          </button>
          <button
            type="button"
            className="studio-button studio-button-danger"
            onClick={() => setConfirmDelete(true)}
            disabled={!!product.payhip.listedAt}
            title={product.payhip.listedAt ? "Mark as not listed before deleting" : undefined}
          >
            <Trash2 aria-hidden="true" /> Delete
          </button>
        </div>
      )}
    </aside>
  );
}

function PrintGuide({ files }: { files: { name: string; width?: number; height?: number }[] }) {
  const images = files.filter(
    (f): f is { name: string; width: number; height: number } => !!f.width && !!f.height,
  );
  if (images.length === 0) {
    return (
      <p className="studio-muted">
        Print guide: add print files (PNG, JPG, TIFF or PDF) to see the largest print sizes.
      </p>
    );
  }
  const smallest = images.reduce((a, b) => (a.width * a.height <= b.width * b.height ? a : b));
  const at300 = printSize(smallest.width, smallest.height, 300);
  const at200 = printSize(smallest.width, smallest.height, 200);
  return (
    <p className="studio-muted" aria-label="Print guide">
      Print guide (smallest file, {smallest.width} × {smallest.height} px): up to {at300.inches} (
      {at300.cm}) at 300 DPI, or {at200.inches} ({at200.cm}) at 200 DPI.
    </p>
  );
}

function ListingPanel({
  product,
  snapshot,
  onChanged,
}: {
  product: Product;
  snapshot: ProductsSnapshot;
  onChanged: (r: Awaited<ReturnType<typeof saveProductFn>>) => void;
}) {
  const checks = listingChecklist(product, snapshot.files);
  const text = listingText(product, snapshot.content);
  const ready = checks.every((c) => c.ok);
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmUnlist, setConfirmUnlist] = useState(false);
  const [busy, setBusy] = useState(false);
  const listing = product.payhip;

  async function markListed(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await runProductAction(() =>
      markListedFn({
        data: {
          revision: snapshot.revision,
          id: product.id,
          url: url.trim(),
          ...(key.trim() ? { productKey: key.trim() } : {}),
        },
      }),
    );
    setBusy(false);
    if (!result.ok) setErrors(result.fieldErrors);
    onChanged(result);
  }

  async function unlist() {
    setBusy(true);
    const result = await runProductAction(() =>
      markUnlistedFn({ data: { revision: snapshot.revision, id: product.id } }),
    );
    setBusy(false);
    setConfirmUnlist(false);
    onChanged(result);
  }

  async function publish() {
    setBusy(true);
    const { payhip: _p, updatedAt: _u, ...fields } = product;
    const result = await runProductAction(() =>
      saveProductFn({
        data: { revision: snapshot.revision, product: { ...fields, status: "published" } },
      }),
    );
    setBusy(false);
    onChanged(result);
  }

  return (
    <section className="studio-subsection studio-listing" aria-label="Payhip listing">
      <h3>Payhip listing</h3>
      <ul className="studio-checklist">
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? "is-ok" : "is-todo"}>
            {c.ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
            <span>
              {c.label}
              {c.detail && <em> — {c.detail}</em>}
            </span>
          </li>
        ))}
      </ul>
      <p className="studio-muted">
        {ready
          ? "Ready to list. Copy the details below into Payhip’s Add Product form."
          : "Finish the items marked ✕ before listing."}
      </p>
      <div className="studio-actions">
        <button
          type="button"
          className="studio-button"
          onClick={() => copyText("Title", text.title)}
        >
          <Copy aria-hidden="true" /> Title
        </button>
        <button
          type="button"
          className="studio-button"
          onClick={() => copyText("Description", text.description)}
        >
          <Copy aria-hidden="true" /> Description
        </button>
        <button
          type="button"
          className="studio-button"
          disabled={!text.price}
          onClick={() => copyText("Price", text.price)}
        >
          <Copy aria-hidden="true" /> Price
        </button>
        <button type="button" className="studio-button" onClick={() => copyText("Tags", text.tags)}>
          <Copy aria-hidden="true" /> Tags
        </button>
        <button
          type="button"
          className="studio-button studio-button-primary"
          onClick={() => copyText("Listing", text.all)}
        >
          <Copy aria-hidden="true" /> Copy all
        </button>
      </div>
      <details className="studio-details">
        <summary>Show listing text</summary>
        <pre className="studio-pre">{text.all}</pre>
      </details>
      <ol className="studio-steps">
        <li>Sign in to Payhip and choose Add Product → Digital product.</li>
        <li>
          Paste the title, description and price. Upload the cover and preview images listed above.
        </li>
        <li>
          Upload the download: the built ZIP package{" "}
          {snapshot.packages[product.id] ? (
            <code>{snapshot.packages[product.id]!.path}</code>
          ) : (
            "(build it above)"
          )}{" "}
          or the individual files.
        </li>
        <li>Publish it in Payhip, open the product page, and record its link below.</li>
      </ol>
      <a className="studio-quiet-link" href={PAYHIP_STORE_URL} target="_blank" rel="noreferrer">
        Open the AVP Payhip storefront <ExternalLink aria-hidden="true" />
      </a>

      {listing.listedAt ? (
        <div className="studio-listed">
          <p>
            <strong>Recorded as listed on Payhip</strong> on{" "}
            {new Date(listing.listedAt).toLocaleDateString()}.
          </p>
          <p className="studio-break">
            <a className="studio-quiet-link" href={listing.url} target="_blank" rel="noreferrer">
              {listing.url} <ExternalLink aria-hidden="true" />
            </a>
            {listing.productKey && <span className="studio-mono"> · key {listing.productKey}</span>}
          </p>
          {confirmUnlist ? (
            <div className="studio-confirm" role="group" aria-label="Confirm not listed">
              <p>
                Remove the listing record? This does <strong>not</strong> change anything on Payhip;
                remove or hide the product there yourself if needed.
              </p>
              <div className="studio-form-actions">
                <button
                  type="button"
                  className="studio-button"
                  onClick={() => setConfirmUnlist(false)}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="studio-button studio-button-danger"
                  onClick={unlist}
                  disabled={busy}
                >
                  Yes, mark as not listed
                </button>
              </div>
            </div>
          ) : (
            <div className="studio-actions">
              {product.status !== "published" && (
                <button
                  type="button"
                  className="studio-button studio-button-primary"
                  onClick={publish}
                  disabled={busy}
                >
                  Set status to Published
                </button>
              )}
              <button
                type="button"
                className="studio-button"
                onClick={() => setConfirmUnlist(true)}
                disabled={busy}
              >
                Mark as not listed
              </button>
            </div>
          )}
        </div>
      ) : (
        <form
          className="studio-form"
          onSubmit={markListed}
          noValidate
          aria-label="Record Payhip listing"
        >
          <Field
            label="Payhip product URL"
            error={errors["url"]}
            hint="The live product page, e.g. https://payhip.com/b/AbC12"
          >
            {(p) => (
              <input
                {...p}
                className="studio-input"
                type="url"
                spellCheck={false}
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  const k = payhipKeyFromUrl(e.target.value.trim());
                  if (k) setKey(k);
                }}
              />
            )}
          </Field>
          <Field
            label="Product key"
            error={errors["productKey"]}
            hint="Filled in from the URL when possible"
          >
            {(p) => (
              <input
                {...p}
                className="studio-input"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            )}
          </Field>
          <div className="studio-form-actions">
            <button
              type="submit"
              className="studio-button studio-button-primary"
              disabled={busy || !url.trim()}
            >
              Mark as listed on Payhip
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

// ---- Form -------------------------------------------------------------------

type FormState = {
  title: string;
  type: Product["type"];
  description: string;
  price: string;
  category: string;
  tags: string;
  status: Product["status"];
  artworkIds: string[];
  coverImage: string;
  previewImages: string[];
  files: string[];
};

function toInput(form: FormState, content: ContentData, id?: string): ProductInput {
  const price = form.price.trim();
  const collectionIds = [
    ...new Set(
      form.artworkIds
        .map((a) => content.artworks.find((x) => x.id === a)?.collectionId)
        .filter((c): c is string => !!c),
    ),
  ];
  return {
    ...(id ? { id } : {}),
    title: form.title.trim(),
    type: form.type,
    description: form.description.trim(),
    price: price === "" ? undefined : Number(price),
    category: form.category.trim(),
    tags: [
      ...new Set(
        form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ],
    status: form.status,
    artworkIds: form.artworkIds,
    collectionIds,
    coverImage: form.coverImage.trim() || undefined,
    previewImages: form.previewImages,
    files: form.files,
  };
}

function ProductForm({
  product,
  snapshot,
  onCancel,
  onSaved,
}: {
  product?: Product | undefined;
  snapshot: ProductsSnapshot;
  onCancel: () => void;
  onSaved: (r: Awaited<ReturnType<typeof saveProductFn>>) => void;
}) {
  const { content } = snapshot;
  const [form, setForm] = useState<FormState>(() => ({
    title: product?.title ?? "",
    type: product?.type ?? "phone-wallpaper",
    description: product?.description ?? "",
    price: product?.price !== undefined ? String(product.price) : "",
    category: product?.category ?? "",
    tags: product?.tags.join(", ") ?? "",
    status: product?.status ?? "draft",
    artworkIds: product?.artworkIds ?? [],
    coverImage: product?.coverImage ?? "",
    previewImages: product?.previewImages ?? [],
    files: product?.files ?? [],
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [privateFiles, setPrivateFiles] =
    useState<{ path: string; name: string; size: number }[]>();
  const [folder, setFolder] = useState<string>();
  const [extraImage, setExtraImage] = useState("");
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const toggle = (list: string[], item: string) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  const listed = !!product?.payhip.listedAt;

  const collections = useMemo(
    () =>
      [...content.collections]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => ({
          ...c,
          artworks: content.artworks
            .filter((a) => a.collectionId === c.id)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        })),
    [content],
  );
  const selectedArtworks = form.artworkIds
    .map((id) => content.artworks.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a);

  async function loadPrivateFiles() {
    if (!product) return;
    try {
      const r = await listProductFilesFn({ data: { id: product.id } });
      if (r.ok) {
        setPrivateFiles(r.files);
        setFolder(r.folder);
      } else toast.error(r.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not list files.");
    }
  }
  useEffect(() => {
    void loadPrivateFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = toInput(form, content, product?.id);
    const check = productInputSchema.safeParse(input);
    const errs = check.success ? {} : fieldErrorsOf(check.error);
    if (input.status === "published" && !listed) {
      errs["status"] = "Record the Payhip listing first; then the product can be published.";
    }
    if (Object.keys(errs).length) {
      setErrors(errs);
      setBanner("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    const result = await runProductAction(() =>
      saveProductFn({ data: { revision: snapshot.revision, product: input } }),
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
      className="studio-panel studio-form studio-product-form"
      onSubmit={submit}
      noValidate
      aria-label={product ? "Edit product" : "Add product"}
    >
      <div className="studio-panel-head">
        <h2>{product ? "Edit product" : "Add product"}</h2>
      </div>
      <FormBanner message={banner} />
      <Field label="Title" error={errors["title"]}>
        {(p) => (
          <input
            {...p}
            className="studio-input"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
          />
        )}
      </Field>
      <div className="studio-field-pair">
        <Field label="Product type" error={errors["type"]}>
          {(p) => (
            <select
              {...p}
              className="studio-input"
              value={form.type}
              onChange={(e) => set("type", e.target.value as FormState["type"])}
            >
              {productTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="Status"
          error={errors["status"]}
          hint={listed ? "Listed on Payhip" : "Published requires a recorded Payhip listing"}
        >
          {(p) => (
            <select
              {...p}
              className="studio-input"
              value={form.status}
              onChange={(e) => set("status", e.target.value as FormState["status"])}
            >
              {productStatuses.map((s) => (
                <option key={s.id} value={s.id} disabled={s.id === "published" && !listed}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div className="studio-field-pair">
        <Field label="Price" error={errors["price"]} hint="Store currency, e.g. 4.00">
          {(p) => (
            <input
              {...p}
              className="studio-input"
              inputMode="decimal"
              value={form.price}
              onChange={(e) => set("price", e.target.value)}
            />
          )}
        </Field>
        <Field label="Category" error={errors["category"]} hint="e.g. Phone Wallpapers">
          {(p) => (
            <input
              {...p}
              className="studio-input"
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Description" error={errors["description"]}>
        {(p) => (
          <textarea
            {...p}
            className="studio-input"
            rows={5}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        )}
      </Field>
      <Field label="Tags" error={errors["tags"]} hint="Comma separated">
        {(p) => (
          <input
            {...p}
            className="studio-input"
            value={form.tags}
            onChange={(e) => set("tags", e.target.value)}
          />
        )}
      </Field>

      <fieldset className="studio-fieldset">
        <legend>
          Artworks <span className="studio-mono">{form.artworkIds.length} selected</span>
        </legend>
        {errors["artworkIds"] && <p className="studio-field-error">{errors["artworkIds"]}</p>}
        {collections.map((c) => {
          const ids = c.artworks.map((a) => a.id);
          const all = ids.every((id) => form.artworkIds.includes(id));
          return (
            <div key={c.id} className="studio-pick-group">
              <div className="studio-pick-head">
                <strong>{c.name}</strong>
                <button
                  type="button"
                  className="studio-link-button"
                  onClick={() =>
                    set(
                      "artworkIds",
                      all
                        ? form.artworkIds.filter((id) => !ids.includes(id))
                        : [
                            ...form.artworkIds,
                            ...ids.filter((id) => !form.artworkIds.includes(id)),
                          ],
                    )
                  }
                >
                  {all ? "Clear collection" : "Select whole collection"}
                </button>
              </div>
              <div className="studio-pick-grid">
                {c.artworks.map((a) => (
                  <label key={a.id} className="studio-pick">
                    <input
                      type="checkbox"
                      checked={form.artworkIds.includes(a.id)}
                      onChange={() => set("artworkIds", toggle(form.artworkIds, a.id))}
                    />
                    <img src={imageUrlFor(a.image)} alt="" loading="lazy" />
                    <span>{a.title}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </fieldset>

      <ImagePathField
        label="Cover image"
        value={form.coverImage}
        onChange={(v) => set("coverImage", v)}
        images={snapshot.images}
        error={errors["coverImage"]}
      />

      <fieldset className="studio-fieldset">
        <legend>
          Preview images <span className="studio-mono">{form.previewImages.length}</span>
        </legend>
        {errors["previewImages"] && <p className="studio-field-error">{errors["previewImages"]}</p>}
        <ul className="studio-path-list">
          {form.previewImages.map((p) => (
            <li key={p}>
              <img src={imageUrlFor(p)} alt="" />
              <span className="studio-break">{p}</span>
              <button
                type="button"
                className="studio-link-button"
                aria-label={`Remove preview ${p}`}
                onClick={() =>
                  set(
                    "previewImages",
                    form.previewImages.filter((x) => x !== p),
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="studio-actions">
          <button
            type="button"
            className="studio-button"
            disabled={selectedArtworks.length === 0}
            onClick={() =>
              set("previewImages", [
                ...new Set([...form.previewImages, ...selectedArtworks.map((a) => a.image)]),
              ])
            }
          >
            Use selected artworks
          </button>
          <input
            className="studio-input studio-inline-input"
            list="studio-product-images"
            placeholder="images/…"
            aria-label="Add preview image path"
            value={extraImage}
            onChange={(e) => setExtraImage(e.target.value.trim())}
          />
          <datalist id="studio-product-images">
            {snapshot.images.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <button
            type="button"
            className="studio-button"
            disabled={!extraImage}
            onClick={() => {
              set("previewImages", [...new Set([...form.previewImages, extraImage])]);
              setExtraImage("");
            }}
          >
            Add image
          </button>
        </div>
      </fieldset>

      <fieldset className="studio-fieldset">
        <legend>
          Downloadable files <span className="studio-mono">{form.files.length}</span>
        </legend>
        {errors["files"] && <p className="studio-field-error">{errors["files"]}</p>}
        <ul className="studio-path-list">
          {form.files.map((f) => (
            <li key={f}>
              <span className="studio-mono">{f.split(".").at(-1)?.toUpperCase()}</span>
              <span className="studio-break">{f}</span>
              <button
                type="button"
                className="studio-link-button"
                aria-label={`Remove file ${f}`}
                onClick={() =>
                  set(
                    "files",
                    form.files.filter((x) => x !== f),
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="studio-actions">
          <button
            type="button"
            className="studio-button"
            disabled={selectedArtworks.length === 0}
            onClick={() =>
              set("files", [
                ...new Set([...form.files, ...selectedArtworks.map((a) => originalOf(a.image))]),
              ])
            }
          >
            Add selected artwork originals
          </button>
        </div>
        {product ? (
          <div className="studio-private-files">
            <p className="studio-muted">
              <FolderOpen aria-hidden="true" /> Private folder:{" "}
              <code>{folder ?? `studio-files/products/${product.id}/`}</code> (not deployed, not
              committed). Add ZIP or image files there, then refresh.
            </p>
            <div className="studio-actions">
              <button type="button" className="studio-button" onClick={loadPrivateFiles}>
                <RefreshCw aria-hidden="true" /> Refresh files
              </button>
            </div>
            {privateFiles && privateFiles.length === 0 && (
              <p className="studio-muted">No files in the folder yet.</p>
            )}
            <ul className="studio-path-list">
              {privateFiles?.map((f) => (
                <li key={f.path}>
                  <span className="studio-break">{f.name}</span>
                  <span className="studio-mono">{formatBytes(f.size)}</span>
                  <button
                    type="button"
                    className="studio-link-button"
                    disabled={form.files.includes(f.path)}
                    onClick={() => set("files", [...form.files, f.path])}
                  >
                    {form.files.includes(f.path) ? "Added" : "Add"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="studio-muted">Save the product first to get its private file folder.</p>
        )}
      </fieldset>

      <div className="studio-preview" aria-label="Preview">
        <div className="studio-eyebrow">Preview</div>
        <div className="studio-product-preview">
          {form.coverImage ? (
            <img src={imageUrlFor(form.coverImage)} alt={form.title || "Product cover"} />
          ) : (
            <div className="studio-preview-empty">No cover image</div>
          )}
          <div>
            <strong>{form.title || "Untitled product"}</strong>
            <span className="studio-muted">
              {productTypeLabel(form.type)}
              {form.price.trim() && ` · ${form.price.trim()}`} · {form.files.length} file(s) ·{" "}
              {form.artworkIds.length} artwork(s)
            </span>
            <p className="studio-muted studio-prewrap">
              {form.description || "No description yet."}
            </p>
          </div>
        </div>
      </div>

      <div className="studio-form-actions">
        <button type="button" className="studio-button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="studio-button studio-button-primary" disabled={saving}>
          {saving ? "Saving…" : "Save product"}
        </button>
      </div>
    </form>
  );
}
