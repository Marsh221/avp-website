import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight, ArrowLeft, Download } from "lucide-react";
import { catalogueFilename, catalogueUrl, collections, pageHead } from "@/lib/art-content";
import { PageIntro } from "@/components/art-gallery";
import { Button } from "@/components/ui/button";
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
function Collection() {
  const c = Route.useLoaderData();
  return (
    <main className="inner-page">
      <Link to="/collections" className="editorial-link mb-8">
        <ArrowLeft className="size-4" /> All collections
      </Link>
      <PageIntro eyebrow="Curated collection · 01 work" title={c.name}>
        {c.description}
      </PageIntro>
      <div className="detail-grid">
        <img className="detail-art" src={c.image} alt={c.title} />
        <div>
          <h2 className="font-display text-5xl mb-6">{c.title}</h2>
          <p className="body-copy">{c.description}</p>
          <p className="art-meta my-6">CONCEPT ART · AVP STUDIO</p>
          <Link to="/shop" className="editorial-link">
            Shop <ArrowUpRight className="size-4" />
          </Link>
          <div className="mt-8">
            <Button asChild variant="editorialOutline">
              <a href={catalogueUrl} download={catalogueFilename}>
                <Download /> Download catalogue ZIP
              </a>
            </Button>
            <p className="text-muted-foreground text-sm mt-3">All six collection summaries · No artwork files</p>
          </div>
        </div>
      </div>
    </main>
  );
}
