import { useMemo, useState } from "react";
import { StatusBadge, StudioHeader } from "./studio-layout";
import { getStudioContent, pad } from "./studio-data";

export function StudioArtworks() {
  const { collections, artworks } = useMemo(getStudioContent, []);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(artworks[0]?.id);
  const q = query.trim().toLowerCase();
  const shown = artworks.filter(
    (a) =>
      (filter === "all" || a.collectionId === filter) &&
      (!q || a.title.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q))),
  );
  const selected = artworks.find((a) => a.id === selectedId);

  return (
    <>
      <StudioHeader eyebrow={`${pad(artworks.length)} artworks`} title="Artworks">
        Browse every artwork record. Filters only change this view.
      </StudioHeader>
      <div className="studio-toolbar">
        <div className="studio-chips" role="group" aria-label="Filter by collection">
          {[{ id: "all", name: "All" }, ...collections].map((c) => (
            <button
              key={c.id}
              type="button"
              className="studio-chip"
              aria-pressed={filter === c.id}
              onClick={() => setFilter(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="studio-search"
          placeholder="Search titles or tags"
          aria-label="Search artworks"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="studio-artwork-layout">
        <div className="studio-artwork-grid">
          {shown.map((a) => (
            <button
              key={a.id}
              type="button"
              className="studio-artwork-card"
              aria-pressed={a.id === selectedId}
              onClick={() => setSelectedId(a.id)}
            >
              <img src={a.imageUrl} alt={a.title} loading="lazy" width="576" height="1024" />
              <span className="studio-artwork-caption">
                <strong>{a.title}</strong>
                <span>{a.collectionName}</span>
              </span>
            </button>
          ))}
          {shown.length === 0 && <p className="studio-muted">No artworks match this view.</p>}
        </div>
        {selected && (
          <aside className="studio-panel studio-detail" aria-label="Artwork details">
            <img src={selected.imageUrl} alt={selected.title} width="576" height="1024" />
            <div className="studio-panel-head">
              <h2>{selected.title}</h2>
              <StatusBadge status={selected.status} />
            </div>
            <dl className="studio-meta">
              <div>
                <dt>Collection</dt>
                <dd>{selected.collectionName}</dd>
              </div>
              <div>
                <dt>ID</dt>
                <dd>{selected.id}</dd>
              </div>
              <div>
                <dt>Size</dt>
                <dd>
                  {selected.width} × {selected.height}
                </dd>
              </div>
              <div>
                <dt>File</dt>
                <dd className="studio-break">{selected.image}</dd>
              </div>
              <div>
                <dt>Tags</dt>
                <dd>{selected.tags.length ? selected.tags.join(", ") : "None yet"}</dd>
              </div>
              <div>
                <dt>Payhip</dt>
                <dd className="studio-break">{selected.payhipUrl ?? "Not linked"}</dd>
              </div>
            </dl>
          </aside>
        )}
      </div>
    </>
  );
}
