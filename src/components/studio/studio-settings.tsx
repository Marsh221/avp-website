import { PAYHIP_STORE_URL, studioEmail } from "@/lib/art-content";
import { StudioHeader } from "./studio-layout";

const rows = () => [
  { label: "Content source", value: "src/content/*.json (validated with Zod)" },
  { label: "Site base path", value: import.meta.env.BASE_URL },
  { label: "Payhip storefront", value: PAYHIP_STORE_URL || "Not set" },
  { label: "Studio email", value: studioEmail },
  { label: "Studio availability", value: "Local development only — excluded from production" },
  {
    label: "Editing",
    value: "Artworks and collections, saved to src/content by the local dev server",
  },
];

export function StudioSettings() {
  return (
    <>
      <StudioHeader eyebrow="Configuration" title="Settings">
        Current configuration, shown for reference. Change these in code for now.
      </StudioHeader>
      <section className="studio-panel">
        <dl className="studio-meta studio-meta-wide">
          {rows().map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd className="studio-break">{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
