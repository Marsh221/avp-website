import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { PAYHIP_STORE_URL } from "@/lib/art-content";
import { StatusBadge, StudioHeader } from "./studio-layout";
import { pad, useStudioContent } from "./studio-data";
import { StudioGate } from "./studio-form";

export function StudioOverview() {
  const studio = useStudioContent();
  const { collections, artworks } = studio.view ?? { collections: [], artworks: [] };
  const published = artworks.filter((a) => a.status === "published").length;
  const linked = artworks.filter((a) => a.payhipUrl).length;
  const stats = [
    { label: "Collections", value: collections.length },
    { label: "Artworks", value: artworks.length },
    { label: "Published", value: published },
    { label: "Linked to Payhip", value: linked },
  ];
  return (
    <>
      <StudioHeader eyebrow="AVP Creative Studio" title="Overview">
        A snapshot of the content repository that powers the public site.
      </StudioHeader>
      <StudioGate error={studio.error} isLoading={studio.isLoading}>
        <section className="studio-stats" aria-label="Content summary">
          {stats.map((s) => (
            <div className="studio-stat" key={s.label}>
              <span className="studio-stat-value">{pad(s.value)}</span>
              <span className="studio-stat-label">{s.label}</span>
            </div>
          ))}
        </section>
        <section className="studio-panel">
          <div className="studio-panel-head">
            <h2>Collections</h2>
            <Link to="/studio/collections" className="studio-quiet-link">
              View all <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          <ul className="studio-rows">
            {collections.map((c) => (
              <li key={c.id} className="studio-row">
                <img src={c.coverUrl} alt="" loading="lazy" width="48" height="85" />
                <div className="studio-row-main">
                  <strong>{c.name}</strong>
                  <span>{c.category}</span>
                </div>
                <span className="studio-mono">{pad(c.artworks.length)} works</span>
                <StatusBadge status={c.status} />
              </li>
            ))}
          </ul>
        </section>
        <section className="studio-panel">
          <div className="studio-panel-head">
            <h2>Store</h2>
          </div>
          <p className="studio-muted">
            Payhip storefront:{" "}
            {PAYHIP_STORE_URL ? (
              <a
                href={PAYHIP_STORE_URL}
                target="_blank"
                rel="noreferrer"
                className="studio-quiet-link"
              >
                {PAYHIP_STORE_URL} <ArrowUpRight aria-hidden="true" />
              </a>
            ) : (
              "not set"
            )}
          </p>
          <p className="studio-muted">
            {linked} of {artworks.length} artworks have an individual Payhip product link.
          </p>
        </section>
      </StudioGate>
    </>
  );
}
