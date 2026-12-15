import { createFileRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";

// Dev-only studio route: production builds drop the dynamic import below and 404 here.
export const Route = createFileRoute("/studio/collections")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Collections — AVP Creative Studio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: import.meta.env.DEV
    ? lazyRouteComponent(
        () => import("@/components/studio/studio-collections"),
        "StudioCollections",
      )
    : () => null,
});
