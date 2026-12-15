import { createFileRoute } from "@tanstack/react-router";
import { getStudioSessionState } from "@/lib/studio-auth";
import { StudioPrivate } from "@/components/studio/studio-private";

export const Route = createFileRoute("/studio")({
  loader: () => getStudioSessionState(),
  head: () => ({
    meta: [
      { title: "AVP Creative Studio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StudioRoute,
});

function StudioRoute() {
  const state = Route.useLoaderData();
  return <StudioPrivate configured={state.configured} authenticated={state.authenticated} />;
}
