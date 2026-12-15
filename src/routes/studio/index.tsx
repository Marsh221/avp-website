import { createFileRoute } from "@tanstack/react-router";

// The parent /studio route owns authentication and renders the private workspace.
export const Route = createFileRoute("/studio/")({
  head: () => ({
    meta: [
      { title: "Overview — AVP Creative Studio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => null,
});
