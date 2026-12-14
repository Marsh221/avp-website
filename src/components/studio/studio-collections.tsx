import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { StatusBadge, StudioHeader } from "./studio-layout";
import { getStudioContent, pad } from "./studio-data";

export function StudioCollections() {
  const { collections } = getStudioContent();
  return (
    <>
      <StudioHeader eyebrow={`${pad(collections.length)} collections`} title="Collections">
        Each collection as stored in src/content/collections.json.
      </StudioHeader>
      <div className="studio-collection-list">
        {collections.map((c) => (
          <article key={c.id} className="studio-panel studio-collection">
            <img
              className="studio-collection-cover"
              src={c.coverUrl}
              alt={c.title}
              loading="lazy"
            />
            <div className="studio-collection-body">
              <div className="studio-panel-head">
                <div>
                  <div className="studio-eyebrow">{c.category}</div>
                  <h2>{c.name}</h2>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <p className="studio-muted">{c.description}</p>
              <dl className="studio-meta">
                <div>
                  <dt>Slug</dt>
                  <dd>{c.slug}</dd>
                </div>
                <div>
                  <dt>Featured</dt>
                  <dd>{c.title}</dd>
                </div>
                <div>
                  <dt>Order</dt>
                  <dd>{pad(c.sortOrder)}</dd>
                </div>
              </dl>
              <div className="studio-thumbs">
                {c.artworks.map((a) => (
                  <figure key={a.id}>
                    <img src={a.imageUrl} alt={a.title} loading="lazy" width="576" height="1024" />
                    <figcaption>{a.title}</figcaption>
                  </figure>
                ))}
              </div>
              <Link to="/collections/$slug" params={{ slug: c.slug }} className="studio-quiet-link">
                Open public page <ArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
