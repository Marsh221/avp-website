import { createFileRoute } from "@tanstack/react-router";
import { CollectionGrid, PageIntro } from "@/components/art-gallery";
import { catalogueFilename, catalogueUrl, pageHead } from "@/lib/art-content";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/collections")({
  head: () =>
    pageHead(
      "Art Collections",
      "Explore six curated digital art worlds, from dark fantasy to cosmic and surreal art.",
    ),
  component: Collections,
});
function Collections() {
  return (
    <main className="inner-page">
      <PageIntro eyebrow="The AVP collections" title="Worlds worth getting lost in.">
        Six perspectives. One boundless imagination. Explore our curated visual worlds.
      </PageIntro>
      <div className="mb-8">
        <Button asChild variant="editorialOutline">
          <a href={catalogueUrl} download={catalogueFilename}>
            <Download /> Download catalogue ZIP
          </a>
        </Button>
        <p className="text-muted-foreground text-sm mt-3">Collection titles and descriptions · No artwork files</p>
      </div>
      <CollectionGrid />
    </main>
  );
}
