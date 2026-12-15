import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight, ArrowLeft } from "lucide-react";
import { collections, pageHead } from "@/lib/art-content";
import { productForCollection } from "@/lib/storefront-content";
import { PageIntro } from "@/components/art-gallery";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/collections_/$slug")({
  loader: ({ params }) => {
    const c = collections.find((c) => c.slug === params.slug);
    if (!c) throw notFound();
    return c;
  },
  head: ({ loaderData: c }) =>
    pageHead(
      c?.name ?? "Collection unavailable",
      c?.description ?? "Discover the Art Visionary Pixel collections.",
      c?.image,
    ),
  component: Collection,
});

type SelectedArtwork = { title: string; image: string } | null;

function Collection() {
  const c = Route.useLoaderData();
  const product = productForCollection(c.slug);
  const [selectedArtwork, setSelectedArtwork] = useState<SelectedArtwork>(null);

  return (
    <main className="inner-page">
      <Link to="/collections" className="editorial-link mb-8">
        <ArrowLeft className="size-4" /> All collections
      </Link>
      <PageIntro eyebrow={`Curated collection · ${String(c.artworks.length).padStart(2, "0")} artworks`} title={c.name}>
        {c.description}
      </PageIntro>
      <section className="collection-detail-intro">
        <div>
          <div className="eyebrow">Featured artwork</div>
          <h2 className="font-display text-5xl mt-4 mb-5">{c.title}</h2>
          <p className="body-copy">Explore all four artworks in this AVP collection. Each image is presented in its original vertical composition.</p>
          <p className="art-meta mt-6">DIGITAL ART COLLECTION · AVP STUDIO</p>
          <div className="mt-7 flex flex-wrap gap-4">
            {product ? (
              <Button asChild variant="editorial">
                <a href={product.payhipUrl} target="_blank" rel="noopener noreferrer">
                  Buy the {product.typeLabel.toLowerCase()} <ArrowUpRight />
                </a>
              </Button>
            ) : (
              <Button asChild variant="editorial">
                <Link to="/shop">Visit the shop <ArrowUpRight /></Link>
              </Button>
            )}
            <Link to="/contact" className="editorial-link">Enquire about this collection</Link>
          </div>
        </div>
        <button
          type="button"
          className="collection-artwork-trigger collection-feature-trigger"
          onClick={() => setSelectedArtwork({ title: c.title, image: c.image })}
          aria-label={`View ${c.title} full size`}
        >
          <img className="collection-feature-art" src={c.image} alt={c.title} />
        </button>
      </section>
      <section className="collection-artworks-section">
        <div className="section-top">
          <div>
            <div className="eyebrow">The complete collection</div>
            <h2>Four works. One world.</h2>
          </div>
          <span className="art-meta">{String(c.artworks.length).padStart(2, "0")} ORIGINAL VISUALS</span>
        </div>
        <div className="collection-artworks-grid">
          {c.artworks.map((artwork, index) => (
            <figure className="collection-artwork" key={artwork.image}>
              <button
                type="button"
                className="collection-artwork-trigger"
                onClick={() => setSelectedArtwork({ title: artwork.title, image: artwork.image })}
                aria-label={`View ${artwork.title} full size`}
              >
                <span className="collection-artwork-frame">
                  <img src={artwork.image} alt={artwork.title} loading="lazy" width="576" height="1024" />
                </span>
              </button>
              <figcaption>
                <span className="art-meta">{String(index + 1).padStart(2, "0")} / 04</span>
                <h3>{artwork.title}</h3>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section className="collection-next-link">
        <p className="art-meta">DISCOVER MORE FROM AVP</p>
        <Link to="/collections" className="editorial-link mt-4">Explore all collections <ArrowUpRight className="size-4" /></Link>
      </section>

      <Dialog open={Boolean(selectedArtwork)} onOpenChange={(open) => {
        if (!open) setSelectedArtwork(null);
      }}>
        <DialogContent className="max-w-5xl border-border bg-background/95 p-4 sm:p-6">
          <DialogTitle className="sr-only">{selectedArtwork?.title ?? "Artwork preview"}</DialogTitle>
          <DialogDescription className="sr-only">Full-size artwork preview. Close to return to the collection.</DialogDescription>
          {selectedArtwork && (
            <img
              src={selectedArtwork.image}
              alt={selectedArtwork.title}
              className="mx-auto max-h-[82vh] w-auto max-w-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
