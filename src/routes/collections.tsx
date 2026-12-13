import { createFileRoute } from "@tanstack/react-router";
import { CollectionGrid, PageIntro } from "@/components/art-gallery";
import { pageHead } from "@/lib/art-content";
export const Route = createFileRoute("/collections")({
  head: () =>
    pageHead(
      "Art Collections",
      "Explore six curated AVP art worlds, from dark fantasy and mythology to cyberpunk, elemental and surreal art.",
    ),
  component: Collections,
});
function Collections() {
  return (
    <main className="inner-page">
      <PageIntro eyebrow="The AVP collections" title="Worlds worth getting lost in.">
        Six distinct art worlds. Four original digital artworks in each collection. Explore the worlds, discover the artwork and find your next favourite.
      </PageIntro>
      <CollectionGrid />
    </main>
  );
}
