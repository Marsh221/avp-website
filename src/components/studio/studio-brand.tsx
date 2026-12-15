import { useEffect, useRef, useState } from "react";
import { Copy, Download, ExternalLink, Save } from "lucide-react";
import { toast } from "sonner";
import { saveBrandAssetFn } from "@/lib/brand/brand-api";
import {
  ASSET_DIR,
  PRODUCT_COVER_SIZE,
  STORE_URL,
  aboutText,
  aboutTitle,
  brandAssets,
  heroHeadline,
  heroSubheadline,
  homepageSections,
  palette,
  productCoverFile,
  shopCategories,
  shortDescription,
  storeBuilderSteps,
  storeName,
  storeTagline,
} from "@/lib/brand/payhip-kit";
import { productTypeLabel, type Product } from "@/lib/products/schema";
import type { ContentData } from "@/lib/content/schema";
import {
  BANNER_ART,
  drawAbout,
  drawBanner,
  drawProductCover,
  drawProfile,
  loadFonts,
  loadImage,
} from "./brand-render";
import { copyText, useProducts } from "./products-data";
import { imageUrlFor } from "./studio-data";
import { StudioGate } from "./studio-form";
import { StudioHeader } from "./studio-layout";

type Job = {
  file: string;
  label: string;
  width: number;
  height: number;
  use: string;
  render: (ctx: CanvasRenderingContext2D) => Promise<void>;
};

const images = (paths: string[]) => Promise.all(paths.map((p) => loadImage(imageUrlFor(p))));

function productMeta(p: Product) {
  const n = p.artworkIds.length;
  if (p.type === "printable-poster") return `${n} printable artworks · print guide included`;
  if (p.type === "phone-wallpaper") return `${n} high-resolution phone wallpapers · 2304 × 4096`;
  return `${n} original artworks · instant download`;
}

/** Up to 8 artworks for a cover: the first of each collection, then the rest. */
function coverArt(p: Product, content: ContentData) {
  const arts = p.artworkIds
    .map((id) => content.artworks.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a);
  if (arts.length <= 4) return arts.map((a) => a.image);
  const firsts = p.collectionIds
    .map((c) => arts.find((a) => a.collectionId === c))
    .filter((a): a is NonNullable<typeof a> => !!a);
  const rest = arts.filter((a) => !firsts.includes(a));
  return [...firsts, ...rest].slice(0, 8).map((a) => a.image);
}

function buildJobs(products: Product[], content: ContentData): Job[] {
  const spec = (id: string) => brandAssets.find((a) => a.id === id)!;
  const kit: Job[] = [
    { ...spec("profile"), render: async (ctx) => drawProfile(ctx, spec("profile").width) },
    {
      ...spec("banner"),
      render: async (ctx) =>
        drawBanner(ctx, spec("banner").width, spec("banner").height, await images(BANNER_ART)),
    },
    {
      ...spec("banner-art"),
      render: async (ctx) =>
        drawBanner(
          ctx,
          spec("banner-art").width,
          spec("banner-art").height,
          await images(BANNER_ART),
          {
            withText: false,
          },
        ),
    },
    {
      ...spec("about"),
      render: async (ctx) =>
        drawAbout(
          ctx,
          spec("about").width,
          spec("about").height,
          await images([BANNER_ART[0]!, BANNER_ART[2]!, BANNER_ART[4]!]),
        ),
    },
  ];
  const covers: Job[] = products.map((p) => ({
    file: productCoverFile(p.id),
    label: p.title,
    width: PRODUCT_COVER_SIZE,
    height: PRODUCT_COVER_SIZE,
    use: `Payhip product cover for “${p.title}”.`,
    render: async (ctx) =>
      drawProductCover(ctx, PRODUCT_COVER_SIZE, {
        title: p.title,
        typeLabel: productTypeLabel(p.type),
        meta: productMeta(p),
        art: await images(coverArt(p, content)),
      }),
  }));
  return [...kit, ...covers];
}

function canvasToBase64(canvas: HTMLCanvasElement) {
  return canvas.toDataURL("image/png").split(",")[1] ?? "";
}

export function StudioBrand() {
  const studio = useProducts();
  const snapshot = studio.snapshot;
  const jobs = snapshot ? buildJobs(snapshot.products, snapshot.content) : [];
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const [savingAll, setSavingAll] = useState(false);

  async function save(job: Job) {
    const canvas = canvases.current.get(job.file);
    if (!canvas || canvas.dataset["ready"] !== "true") {
      toast.error(`${job.label} has not finished rendering yet.`);
      return false;
    }
    try {
      const r = await saveBrandAssetFn({ data: { file: job.file, data: canvasToBase64(canvas) } });
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      return r.ok;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
      return false;
    }
  }

  async function saveAll() {
    setSavingAll(true);
    let saved = 0;
    for (const job of jobs) if (await save(job)) saved++;
    setSavingAll(false);
    toast.success(`Saved ${saved} of ${jobs.length} images to ${ASSET_DIR}/.`);
  }

  return (
    <>
      <div className="studio-header-row">
        <StudioHeader eyebrow="Payhip storefront" title="Payhip kit">
          Finished images and copy for the AVP Payhip store, rendered from the real artwork. Save
          them to <code>{ASSET_DIR}/</code>, then apply them in Payhip using the steps below.
          Nothing here changes Payhip itself.
        </StudioHeader>
        <button
          type="button"
          className="studio-button studio-button-primary"
          onClick={saveAll}
          disabled={!snapshot || savingAll}
        >
          <Save aria-hidden="true" /> {savingAll ? "Saving…" : "Save all images to project"}
        </button>
      </div>
      <StudioGate error={studio.error} isLoading={studio.isLoading}>
        <section className="studio-panel" aria-label="Brand images">
          <div className="studio-panel-head">
            <h2>Brand images</h2>
          </div>
          <div className="studio-kit-grid">
            {jobs.slice(0, brandAssets.length).map((job) => (
              <AssetCard
                key={job.file}
                job={job}
                canvases={canvases.current}
                onSave={() => save(job)}
                wide={job.width > job.height}
              />
            ))}
          </div>
        </section>

        <section className="studio-panel" aria-label="Store copy">
          <div className="studio-panel-head">
            <h2>Store copy</h2>
          </div>
          <CopyBlock label="Store name" text={storeName} />
          <CopyBlock label="Tagline" text={`${storeName} | ${storeTagline}`} />
          <CopyBlock
            label={`Short profile description (${shortDescription.length} characters)`}
            text={shortDescription}
          />
          <CopyBlock label="Hero headline" text={heroHeadline} />
          <CopyBlock label="Hero subheadline" text={heroSubheadline} />
          <CopyBlock label={aboutTitle} text={aboutText} />
        </section>

        <section className="studio-panel" aria-label="Homepage sections">
          <div className="studio-panel-head">
            <h2>Homepage, in order</h2>
          </div>
          <ol className="studio-kit-sections">
            {homepageSections.map((s) => (
              <li key={s.order}>
                <div className="studio-eyebrow">
                  {s.order}. {s.section}
                </div>
                {s.heading && <strong>{s.heading}</strong>}
                {s.body && <p className="studio-muted studio-prewrap">{s.body}</p>}
                {s.button && (
                  <p className="studio-muted">
                    Button: <strong>{s.button.label}</strong> → {s.button.target}
                  </p>
                )}
                {s.image && <p className="studio-muted">Image: {s.image}</p>}
                <p className="studio-field-hint">{s.notes}</p>
                <button
                  type="button"
                  className="studio-link-button"
                  onClick={() =>
                    copyText(s.section, [s.heading, s.body].filter(Boolean).join("\n\n"))
                  }
                >
                  Copy text
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="studio-panel" aria-label="Shop categories">
          <div className="studio-panel-head">
            <h2>Shop categories (Payhip collections)</h2>
          </div>
          <div className="studio-table-wrap">
            <table className="studio-table">
              <thead>
                <tr>
                  <th>Collection</th>
                  <th>Description</th>
                  <th>Products</th>
                </tr>
              </thead>
              <tbody>
                {shopCategories.map((c) => (
                  <tr key={c.name}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td>{c.description}</td>
                    <td>
                      {c.productIds
                        .map((id) => snapshot?.products.find((p) => p.id === id)?.title ?? id)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="studio-panel" aria-label="Product covers">
          <div className="studio-panel-head">
            <h2>Product covers</h2>
            <span className="studio-mono">1600 × 1600 · square</span>
          </div>
          <div className="studio-kit-grid studio-kit-covers">
            {jobs.slice(brandAssets.length).map((job) => (
              <AssetCard
                key={job.file}
                job={job}
                canvases={canvases.current}
                onSave={() => save(job)}
              />
            ))}
          </div>
        </section>

        <section className="studio-panel" aria-label="Payhip Store Builder steps">
          <div className="studio-panel-head">
            <h2>Apply it in Payhip</h2>
            <a className="studio-quiet-link" href={STORE_URL} target="_blank" rel="noreferrer">
              Open the store <ExternalLink aria-hidden="true" />
            </a>
          </div>
          <dl className="studio-meta studio-kit-palette">
            {(
              [
                ["Background", palette.charcoal],
                ["Text", palette.text],
                ["Accent / buttons", palette.teal],
                ["Metallic detail", palette.gold],
                ["Deep teal", palette.deepTeal],
              ] as const
            ).map(([name, hex]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <span className="studio-swatch" style={{ background: hex }} aria-hidden="true" />{" "}
                  {hex}
                </dd>
              </div>
            ))}
          </dl>
          {storeBuilderSteps.map((group) => (
            <div key={group.title} className="studio-subsection">
              <h3>{group.title}</h3>
              <ol className="studio-steps">
                {group.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </StudioGate>
    </>
  );
}

function AssetCard({
  job,
  canvases,
  onSave,
  wide = false,
}: {
  job: Job;
  canvases: Map<string, HTMLCanvasElement>;
  onSave: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"rendering" | "ready" | "error">("rendering");
  const [error, setError] = useState<string>();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvases.set(job.file, canvas);
    let cancelled = false;
    (async () => {
      const ctx = canvas.getContext?.("2d") ?? null;
      if (!ctx) throw new Error("This browser cannot draw on canvas.");
      await loadFonts();
      await job.render(ctx);
      if (!cancelled) {
        canvas.dataset["ready"] = "true";
        setState("ready");
      }
    })().catch((e: unknown) => {
      if (!cancelled) {
        setError(e instanceof Error ? e.message : "Rendering failed.");
        setState("error");
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.file]);

  function download() {
    ref.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = job.file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  return (
    <figure className={`studio-kit-card${wide ? " is-wide" : ""}`}>
      <canvas ref={ref} width={job.width} height={job.height} aria-label={`${job.label} preview`} />
      <figcaption>
        <strong>{job.label}</strong>
        <span className="studio-mono">
          {job.file} · {job.width} × {job.height}
        </span>
        <span className="studio-muted">{job.use}</span>
        {state === "rendering" && <span className="studio-muted">Rendering…</span>}
        {state === "error" && <span className="studio-field-error">{error}</span>}
        <span className="studio-actions">
          <button
            type="button"
            className="studio-button"
            onClick={download}
            disabled={state !== "ready"}
          >
            <Download aria-hidden="true" /> PNG
          </button>
          <button
            type="button"
            className="studio-button"
            onClick={onSave}
            disabled={state !== "ready"}
          >
            <Save aria-hidden="true" /> Save to project
          </button>
        </span>
      </figcaption>
    </figure>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="studio-copy-block">
      <div className="studio-copy-head">
        <span className="studio-eyebrow">{label}</span>
        <button type="button" className="studio-link-button" onClick={() => copyText(label, text)}>
          <Copy aria-hidden="true" /> Copy
        </button>
      </div>
      <p className="studio-prewrap">{text}</p>
    </div>
  );
}
